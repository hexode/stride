import {
  keys as trackKeys,
  validPlan,
  type Track,
  type Plan,
} from "./tracks.ts";
export type Unit = "reps" | "sec";
export type Exercise = {
  id: string;
  name: string;
  unit: Unit;
  instruction: string;
  helpKey?: string;
};
export type Item = {
  id: string;
  exerciseId: string;
  sets: number;
  target: number;
  weight: number;
};
export type Template = { id: string; name: string; items: Item[] };
export type SetRecord = { weight: number; value: number; done: boolean };
export type SessionItem = {
  level?: number;
  id: string;
  exercise: Exercise;
  sets: SetRecord[];
};
export type Session = {
  focusTrack?: Track;
  id: string;
  name: string;
  templateId: string | null;
  startedAt: number;
  endedAt: number | null;
  items: SessionItem[];
  note: string;
};
export type Metric = "sets" | "reps" | "seconds" | "volume";
export type Rule = {
  id: string;
  templateId: string;
  itemId: string;
  fromExerciseId: string;
  toExerciseId: string;
  metric: Metric;
  days: number;
  threshold: number;
  sets: number;
  target: number;
  weight: number;
  unlockedAt?: number;
  appliedAt?: number;
  before?: Item;
};
export type Program = {
  id: string;
  name: string;
  templateIds: string[];
  rules: Rule[];
};
export type Store = {
  foundation?: Plan;
  version: 2;
  exercises: Exercise[];
  templates: Template[];
  programs: Program[];
  activeProgramId: string | null;
  sessions: Session[];
  draft: Session | null;
  restUntil: number;
  backupAt: number;
};
export const uid = () => crypto.randomUUID();
export function newStore(): Store {
  return {
    version: 2,
    exercises: [],
    templates: [],
    programs: [],
    activeProgramId: null,
    sessions: [],
    draft: null,
    restUntil: 0,
    backupAt: 0,
  };
}
export function createSession(
  store: Store,
  template?: Template,
  now = Date.now(),
): Session {
  return {
    id: uid(),
    name: template?.name || "Workout",
    templateId: template?.id || null,
    startedAt: now,
    endedAt: null,
    note: "",
    items:
      template?.items.map((i) => ({
        id: uid(),
        exercise: structuredClone(
          store.exercises.find((e) => e.id === i.exerciseId)!,
        ),
        sets: Array.from({ length: i.sets }, () => ({
          weight: i.weight,
          value: i.target,
          done: false,
        })),
      })) || [],
  };
}
export const completed = (s: Session) =>
  s.items.reduce((n, i) => n + i.sets.filter((x) => x.done).length, 0);
export function measure(s: Session, metric: Metric, exerciseId?: string) {
  return s.items
    .filter((i) => !exerciseId || i.exercise.id === exerciseId)
    .reduce(
      (n, i) =>
        n +
        i.sets
          .filter((x) => x.done)
          .reduce(
            (a, x) =>
              a +
              (metric === "sets"
                ? 1
                : metric === "seconds"
                  ? i.exercise.unit === "sec"
                    ? x.value
                    : 0
                  : metric === "reps"
                    ? i.exercise.unit === "reps"
                      ? x.value
                      : 0
                    : i.exercise.unit === "reps"
                      ? x.weight * x.value
                      : 0),
            0,
          ),
      0,
    );
}
export function ruleValue(store: Store, rule: Rule, now = Date.now()) {
  return store.sessions
    .filter(
      (s) =>
        s.templateId === rule.templateId &&
        s.endedAt !== null &&
        s.endedAt >= now - rule.days * 86400000 &&
        s.endedAt <= now,
    )
    .reduce((n, s) => n + measure(s, rule.metric, rule.fromExerciseId), 0);
}
export function unlock(store: Store, now = Date.now()): Store {
  return {
    ...store,
    programs: store.programs.map((p) => ({
      ...p,
      rules: p.rules.map((r) =>
        r.unlockedAt
          ? r
          : ruleValue(store, r, now) >= r.threshold
            ? { ...r, unlockedAt: now }
            : r,
      ),
    })),
  };
}
export function finishSession(store: Store, now = Date.now()): Store {
  if (!store.draft || !completed(store.draft))
    throw Error("Mark at least one set as completed.");
  return unlock(
    {
      ...store,
      sessions: [
        ...store.sessions,
        {
          ...structuredClone(store.draft),
          endedAt: Math.max(now, store.draft.startedAt),
        },
      ],
      draft: null,
      restUntil: 0,
    },
    now,
  );
}
export function applyRule(
  store: Store,
  programId: string,
  ruleId: string,
  now = Date.now(),
): Store {
  const next = unlock(structuredClone(store), now);
  const p = next.programs.find((p) => p.id === programId);
  const r = p?.rules.find((r) => r.id === ruleId);
  if (!r?.unlockedAt || r.appliedAt)
    throw Error("The transition is unavailable.");
  const t = next.templates.find((t) => t.id === r.templateId);
  const i = t?.items.find((i) => i.id === r.itemId);
  if (!i || i.exerciseId !== r.fromExerciseId)
    throw Error("The template has changed. Create a new rule.");
  r.before = { ...i };
  Object.assign(i, {
    exerciseId: r.toExerciseId,
    sets: r.sets,
    target: r.target,
    weight: r.weight,
  });
  r.appliedAt = now;
  return next;
}
export function undoRule(
  store: Store,
  programId: string,
  ruleId: string,
): Store {
  const next = structuredClone(store);
  const r = next.programs
    .find((p) => p.id === programId)
    ?.rules.find((r) => r.id === ruleId);
  if (!r?.appliedAt || !r.before)
    throw Error("No transition has been applied.");
  const i = next.templates
    .find((t) => t.id === r.templateId)
    ?.items.find((i) => i.id === r.itemId);
  if (
    !i ||
    i.exerciseId !== r.toExerciseId ||
    i.sets !== r.sets ||
    i.target !== r.target ||
    i.weight !== r.weight
  )
    throw Error("The template was edited. Automatic undo is unavailable.");
  Object.assign(i, r.before);
  delete r.appliedAt;
  delete r.before;
  return next;
}
// Runtime checks apply equally to storage and imports. IDs in history are snapshots.
const text = (v: unknown) => typeof v === "string" && v.length <= 20000;
const name = (v: unknown) => text(v) && (v as string).trim().length > 0;
const id = name;
const num = (v: unknown, min = 0, max = 1e16) =>
  typeof v === "number" && Number.isFinite(v) && v >= min && v <= max;
const integer = (v: unknown, min = 1, max = 1000) =>
  num(v, min, max) && Number.isInteger(v);
function exercise(e: any): boolean {
  return (
    e &&
    id(e.id) &&
    name(e.name) &&
    ["reps", "sec"].includes(e.unit) &&
    text(e.instruction) &&
    (e.helpKey === undefined || text(e.helpKey))
  );
}
function item(i: any): boolean {
  return (
    i &&
    id(i.id) &&
    id(i.exerciseId) &&
    integer(i.sets, 1, 100) &&
    num(i.target, 1, 86400) &&
    num(i.weight, 0, 10000)
  );
}
function session(s: any): boolean {
  return (
    s &&
    id(s.id) &&
    (s.focusTrack === undefined ||
      trackKeys.includes(s.focusTrack) ||
      s.focusTrack === "pull") &&
    name(s.name) &&
    (s.templateId === null || text(s.templateId)) &&
    num(s.startedAt) &&
    (s.endedAt === null || num(s.endedAt, s.startedAt)) &&
    text(s.note) &&
    Array.isArray(s.items) &&
    s.items.length <= 200 &&
    new Set(s.items.map((i: any) => i.id)).size === s.items.length &&
    s.items.every(
      (i: any) =>
        i &&
        text(i.id) &&
        (i.level === undefined || integer(i.level, 1, 7)) &&
        exercise(i.exercise) &&
        Array.isArray(i.sets) &&
        i.sets.length <= 100 &&
        i.sets.every(
          (x: any) =>
            x &&
            num(x.weight, 0, 10000) &&
            num(x.value, 1, 86400) &&
            typeof x.done === "boolean",
        ),
    )
  );
}
export function validStore(d: any): d is Store {
  try {
    if (
      !(
        d?.version === 2 &&
        (d.foundation === undefined || validPlan(d.foundation)) &&
        Array.isArray(d.exercises) &&
        d.exercises.length <= 5000 &&
        d.exercises.every(exercise) &&
        Array.isArray(d.templates) &&
        d.templates.length <= 1000 &&
        d.templates.every(
          (t: any) =>
            t &&
            id(t.id) &&
            name(t.name) &&
            Array.isArray(t.items) &&
            t.items.length <= 200 &&
            t.items.every(item),
        ) &&
        Array.isArray(d.sessions) &&
        d.sessions.length <= 20000 &&
        d.sessions.every((s: any) => session(s) && s.endedAt !== null) &&
        (d.draft === null || (session(d.draft) && d.draft.endedAt === null)) &&
        num(d.restUntil) &&
        num(d.backupAt) &&
        Array.isArray(d.programs) &&
        d.programs.length <= 1000
      )
    )
      return false;
    const unique = (a: any[]) => new Set(a.map((x) => x.id)).size === a.length;
    if (
      !unique(d.exercises) ||
      !unique(d.templates) ||
      !unique(d.programs) ||
      !unique(d.sessions)
    )
      return false;
    if (d.draft && d.sessions.some((s: Session) => s.id === d.draft.id))
      return false;
    const ids = new Set(d.exercises.map((e: Exercise) => e.id));
    const tids = new Set(d.templates.map((t: Template) => t.id));
    if (
      d.templates.some(
        (t: Template) =>
          !unique(t.items) || t.items.some((i) => !ids.has(i.exerciseId)),
      )
    )
      return false;
    if (
      d.activeProgramId !== null &&
      !d.programs.some((p: Program) => p.id === d.activeProgramId)
    )
      return false;
    return d.programs.every(
      (p: any) =>
        p &&
        id(p.id) &&
        name(p.name) &&
        Array.isArray(p.templateIds) &&
        p.templateIds.every((id: any) => tids.has(id)) &&
        Array.isArray(p.rules) &&
        p.rules.length <= 1000 &&
        unique(p.rules) &&
        p.rules.every((r: any) => {
          const e = d.exercises.find(
            (e: Exercise) => e.id === r.fromExerciseId,
          );
          return (
            r &&
            id(r.id) &&
            p.templateIds.includes(r.templateId) &&
            text(r.itemId) &&
            ids.has(r.fromExerciseId) &&
            ids.has(r.toExerciseId) &&
            r.fromExerciseId !== r.toExerciseId &&
            ["sets", "reps", "seconds", "volume"].includes(r.metric) &&
            (r.metric === "sets" ||
              (r.metric === "seconds"
                ? e.unit === "sec"
                : e.unit === "reps")) &&
            integer(r.days, 1, 3650) &&
            num(r.threshold, 0.001, 1e10) &&
            item({
              id: r.itemId,
              exerciseId: r.toExerciseId,
              sets: r.sets,
              target: r.target,
              weight: r.weight,
            }) &&
            (r.unlockedAt === undefined || num(r.unlockedAt)) &&
            (r.appliedAt === undefined ||
              (num(r.appliedAt) && num(r.unlockedAt) && item(r.before)))
          );
        }),
    );
  } catch {
    return false;
  }
}
