import { upgradePlan, keys } from "./tracks.ts";
import { changePrescription } from "./liveWorkout.ts";
import {
  initialPlan,
  isFoundation,
  foundationSession,
  migrateFoundationSession,
} from "./conditioning.ts";
import { formatText } from "./format.ts";
import { program, phases } from "./program.ts";
import { instructions } from "./instructions.ts";
import {
  newStore,
  uid,
  type Store,
  type Exercise,
  type Session,
} from "./core.ts";
const exerciseId = (e: any) =>
  `builtin:${e.id}:${e.name}${e.detail?.includes("chair") ? ":chair" : ""}`;
function convertExercise(e: any): Exercise {
  const h = instructions[e.id];
  let steps = h ? [...h.steps] : [];
  let cue = h?.cue;
  if (e.id === "squat") {
    if (
      e.id === "squat" &&
      e.name === "Goblet Squat" &&
      e.detail.includes("chair")
    )
      steps[2] =
        "Stand up without jerking. Keep your knees aligned with your toes.";
    else {
      cue =
        "Keep your heels on the floor and your knees aligned with your toes.";
      steps[0] =
        "Stand about shoulder-width apart with your toes slightly turned out. Hold the kettlebell with both hands at your chest.";
      steps[1] =
        "Bend your knees and hips while keeping your whole foot on the floor. Lower through a controlled range of motion.";
      steps[2] =
        "Stand up without jerking. Keep your knees aligned with your toes.";
    }
  }
  if (e.id === "deadlift")
    steps[0] = e.name.includes("Elevated")
      ? "Place the kettlebell on a stable raised surface between your feet."
      : "Place the kettlebell on the floor between your feet.";
  if (e.id === "split") {
    steps[0] =
      "Use a split stance with one foot forward and the rear heel raised." +
      (e.name.includes("Supported")
        ? " Hold a stable support with one hand."
        : "");
    steps[2] =
      "Stand up without moving your feet. Switch legs after the set." +
      (e.name.includes("Front Rack")
        ? " Hold the kettlebell at your shoulder."
        : "");
  }
  const name = e.name.includes("Heavy")
    ? "Heavy kettlebell squat"
    : e.detail || e.name;
  return {
    id: exerciseId(e),
    name,
    unit: e.unit,
    instruction: h ? [...steps, h.count, cue].join("\n") : "",
    helpKey: e.id,
  };
}
export function seed(): Store {
  const d = newStore();
  for (const [pi, groups] of program.entries()) {
    for (const [ki, items] of groups.entries()) {
      for (const e of items) {
        const ex = convertExercise(e);
        if (!d.exercises.some((x) => x.id === ex.id)) d.exercises.push(ex);
      }
      d.templates.push({
        id: `legacy-template-${pi}-${ki}`,
        name: formatText("Kettlebells {0} · {1}", ki ? "B" : "A", phases[pi]),
        items: items.map((e) => ({
          id: uid(),
          exerciseId: exerciseId(e),
          sets: e.sets,
          target: e.min,
          weight: 0,
        })),
      });
    }
  }
  d.programs = [
    {
      id: "kettlebells",
      name: "Kettlebells",
      templateIds: d.templates.map((t) => t.id),
      rules: [],
    },
  ];
  return d;
}
export function migrate(old: any): Store {
  const d = seed();
  const convert = (s: any, done: boolean): Session => ({
    id: s.id,
    name: formatText("Workout {0}", s.kind ? "B" : "A"),
    templateId: `legacy-template-${s.phase}-${s.kind}`,
    startedAt: s.start,
    endedAt: done ? s.start + s.duration * 1000 : null,
    note: [
      s.note,
      formatText(
        "RPE: {0}; discomfort: {1}; next morning: {2}",
        s.rpe,
        s.pain,
        s.morning || "not recorded",
      ),
    ]
      .filter(Boolean)
      .join("\n"),
    items: s.exercises.map((e: any) => {
      const preset = program[s.phase]?.[s.kind]?.find(
        (entry) => entry.id === e.id && entry.name === e.name,
      );
      const ex = convertExercise(preset || e);
      if (!d.exercises.some((x) => x.id === ex.id)) d.exercises.push(ex);
      return {
        id: uid(),
        exercise: ex,
        sets: e.logs.map((l: any) => ({
          weight: l.weight,
          value: l.reps,
          done: l.done,
        })),
      };
    }),
  });
  d.sessions = old.history.map((s: any) => convert(s, true));
  d.draft = old.active ? convert(old.active, false) : null;
  d.backupAt = old.backup;
  return d;
}

export function normalizeBuiltinContent(input: Store): Store {
  const result = structuredClone(input);
  const defaults = seed();
  const catalog = new Map(
    defaults.exercises.map((exercise) => [exercise.id, exercise]),
  );
  const chairExerciseId = input.templates.find(
    (template) => template.id === "legacy-template-0-0",
  )?.items[0]?.exerciseId;
  const normalizeExercise = (exercise: Exercise): Exercise => {
    const match = /^legacy:([^:]+):([^:]+):(.+)$/.exec(exercise.id);
    let lookupId = exercise.id;
    if (match) {
      const chair =
        match[1] === "squat" &&
        match[2] === "Goblet Squat" &&
        (exercise.id === chairExerciseId || match[3].split(/\s+/).length > 3);
      lookupId = `builtin:${match[1]}:${match[2]}${chair ? ":chair" : ""}`;
    }
    const builtin = catalog.get(lookupId);
    if (!builtin || !match) return exercise;
    const defaultName =
      exercise.name === match[3] ||
      (match[2].includes("Heavy") &&
        /\p{Script=Cyrillic}/u.test(exercise.name));
    return {
      ...exercise,
      name: defaultName ? builtin.name : exercise.name,
      instruction: /\p{Script=Cyrillic}/u.test(exercise.instruction)
        ? builtin.instruction
        : exercise.instruction,
    };
  };
  result.exercises = result.exercises.map(normalizeExercise);
  const renamedTemplates = new Map<string, string>();
  for (const template of result.templates) {
    const builtin = defaults.templates.find(
      (candidate) => candidate.id === template.id,
    );
    if (builtin && /^\p{Script=Cyrillic}+ [AB] · /u.test(template.name)) {
      renamedTemplates.set(template.id, template.name);
      template.name = builtin.name;
    }
  }
  for (const program of result.programs) {
    if (
      program.id === "kettlebells" &&
      /^\p{Script=Cyrillic}+$/u.test(program.name)
    )
      program.name = "Kettlebells";
  }
  for (const session of [
    ...result.sessions,
    ...(result.draft ? [result.draft] : []),
  ]) {
    if (
      session.templateId &&
      renamedTemplates.get(session.templateId) === session.name
    ) {
      session.name = result.templates.find(
        (template) => template.id === session.templateId,
      )!.name;
    } else if (/^\p{Script=Cyrillic}+ [AB]$/u.test(session.name)) {
      session.name = `Workout ${session.name.slice(-1)}`;
    }
    for (const item of session.items)
      item.exercise = normalizeExercise(item.exercise);
  }
  result.sessions = result.sessions.map(migrateFoundationSession);
  if (result.draft) result.draft = migrateFoundationSession(result.draft);
  if (result.foundation) result.foundation = upgradePlan(result.foundation);
  const draft = result.draft;
  if (
    draft &&
    isFoundation(draft) &&
    !draft.items.some((i) => i.exercise.id === "conditioning-lunge") &&
    draft.items.some((i) =>
      ["conditioning-pull", "conditioning-fullPull"].includes(i.exercise.id),
    )
  ) {
    const plan = result.foundation ?? initialPlan([draft]);
    const items = draft.items
      .map((i) =>
        ["conditioning-pull", "conditioning-fullPull"].includes(i.exercise.id)
          ? { ...i, sets: i.sets.filter((set) => set.done) }
          : i,
      )
      .filter((i) => i.sets.length);
    const lunge = foundationSession(plan).items.find(
      (i) => i.exercise.id === "conditioning-lunge",
    )!;
    let next = { ...draft, items: [...items, lunge] };
    if (String(next.focusTrack) === "pull") next.focusTrack = "lunge";
    for (const k of keys) next = changePrescription(next, k, plan[k]);
    result.draft = next;
  }
  return result;
}
