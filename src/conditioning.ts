import { tracks, keys, type Plan, type Track } from "./tracks.ts";
import { uid, type Session, type Exercise } from "./core.ts";

const movements = {
  tilt: [
    "Pelvic tilt",
    "Lie on your back with knees bent. Gently rock your pelvis forward and back through a comfortable range.",
  ],
  slide: [
    "Heel slide",
    "Lie on your back. Slide one heel toward you, then extend the leg. Repeat on each side.",
  ],
  squat: [
    "Bodyweight squat",
    "Stand with feet comfortably apart. Bend your knees and hips as far as comfortable, then stand. Use a chair for support if needed.",
  ],
  push: [
    "Incline push-up",
    "Place your hands on a stable counter or wall. Bend your elbows to bring your chest toward the support, then press away.",
  ],
  pull: [
    "Foot-assisted pull-up",
    "Use a secure bar and a stable platform beneath your feet. Keep weight on your feet as you pull and lower. Skip if you do not have a safe setup.",
  ],
  plank: [
    "Incline plank",
    "Place your hands on a stable counter. Step back, keep a comfortable straight line and breathe throughout.",
  ],
  bridge: [
    "Glute bridge",
    "Lie on your back with knees bent. Press through your feet and lift your hips a comfortable distance. Lower slowly.",
  ],
  floorPush: [
    "Push-up",
    "Place hands on the floor and keep your body in line while lowering and pressing up. For added load use a secure weighted vest.",
  ],
  fullPull: [
    "Pull-up",
    "Use a secure bar. Pull up and lower under control. For added load use a secure vest or dip belt.",
  ],
  floorPlank: [
    "Forearm plank",
    "Rest on your forearms and toes. Keep breathing while holding a comfortable straight line.",
  ],
  goblet: [
    "Goblet Squat",
    "Hold a light kettlebell close to your chest. Squat through a comfortable range, then stand.",
  ],
} as const;

const variants: Record<Track, (keyof typeof movements)[]> = {
  tilt: ["tilt"],
  slide: ["slide"],
  squat: ["squat", "goblet"],
  push: ["push", "floorPush"],
  pull: ["pull", "fullPull"],
  plank: ["plank", "floorPlank"],
  bridge: ["bridge"],
};
export function matches(key: Track, id: string) {
  return variants[key].some((v) => "conditioning-" + v === id);
}
function legacyLevel(s: Session) {
  return Number(
    /^foundation-level-([1-9])$/.exec(s.templateId || "")?.[1] || 0,
  );
}
export function isFoundation(s: Session) {
  return s.templateId === "foundation" || !!legacyLevel(s);
}
function savedLevel(s: Session, key: Track) {
  const old = legacyLevel(s);
  if (old)
    return key === "slide" || key === "tilt"
      ? 1
      : tracks[key].steps.filter((step) => step <= old).length;
  return s.items.filter((i) => matches(key, i.exercise.id)).at(-1)?.level;
}
export function migrateFoundationSession(session: Session): Session {
  if (!legacyLevel(session)) return session;
  const items = session.items.map((item) => {
    const key = keys.find((key) => matches(key, item.exercise.id));
    return key
      ? { ...item, level: item.level ?? savedLevel(session, key) }
      : item;
  });
  return { ...session, name: "Foundation", templateId: "foundation", items };
}
export function initialPlan(history: Session[]): Plan {
  const latest = history.filter(isFoundation).at(-1);
  return Object.fromEntries(
    keys.map((k) => [
      k,
      {
        level: latest ? savedLevel(latest, k) || 1 : 1,
        weight: Math.max(
          0,
          ...(latest?.items
            .filter((i) => matches(k, i.exercise.id))
            .map((i) => i.sets[0]?.weight || 0) || []),
        ),
      },
    ]),
  ) as Plan;
}
export function ready(
  history: Session[],
  key: Track,
  level: number,
  now = Date.now(),
) {
  const days = new Set<string>();
  let first = Infinity;
  for (let n = history.length - 1; n >= 0; n--) {
    const s = history[n];
    if (!isFoundation(s)) continue;
    if (savedLevel(s, key) !== level) break;
    const rows = s.items.filter((i) => matches(key, i.exercise.id));
    if (
      rows.length &&
      rows.every(
        (i) =>
          (!i.level || i.level === level) &&
          i.sets.length &&
          i.sets.every((x) => x.done),
      )
    ) {
      days.add(new Date(s.startedAt).toDateString());
      first = Math.min(first, s.startedAt);
    }
  }
  return (
    level < tracks[key].steps.length &&
    days.size >= 2 &&
    now - first >= 7 * 86400000
  );
}
export function routine(key: Track, { level, weight }: Plan[Track]) {
  const step = tracks[key].steps[level - 1];
  const row = (
    variant: keyof typeof movements,
    count: number,
    value: number,
    kg = 0,
  ) => {
    const [name, instruction] = movements[variant];
    const exercise: Exercise = {
      id: "conditioning-" + variant,
      name,
      instruction,
      unit: key === "plank" ? "sec" : "reps",
    };
    return { exercise, count, value, weight: kg, level };
  };
  switch (key) {
    case "tilt":
    case "slide":
      return [row(key, 1, [5, 7, 9][level - 1])];
    case "squat": {
      const total = step < 3 ? 1 : step === 3 ? 2 : 3;
      const loaded = weight > 0 ? Math.max(0, step - 4) : 0;
      return [
        row("squat", total - loaded, step === 1 ? 5 : 6),
        row("goblet", loaded, 6, weight),
      ].filter((r) => r.count);
    }
    case "push":
      return [
        row(
          step >= 7 ? "floorPush" : "push",
          step >= 4 ? 2 : 1,
          step === 1 ? 4 : 5,
          step === 9 ? weight : 0,
        ),
      ];
    case "pull":
      return [
        row(
          step >= 8 ? "fullPull" : "pull",
          step >= 8 ? 2 : 1,
          step === 1 ? 2 : 3,
          step === 9 ? weight : 0,
        ),
      ];
    case "bridge":
      return [
        row(
          "bridge",
          step >= 8 ? 2 : 1,
          step === 1 ? 5 : 6,
          step === 9 ? weight : 0,
        ),
      ];
    case "plank":
      return [row(step >= 7 ? "floorPlank" : "plank", 1, step === 1 ? 10 : 12)];
  }
}
export function foundationSession(plan: Plan): Session {
  return {
    id: uid(),
    name: "Foundation",
    templateId: "foundation",
    startedAt: Date.now(),
    endedAt: null,
    note: "",
    items: keys
      .flatMap((k) => routine(k, plan[k]))
      .map((r) => ({
        id: uid(),
        exercise: r.exercise,
        level: r.level,
        sets: Array.from({ length: r.count }, () => ({
          weight: r.weight,
          value: r.value,
          done: false,
        })),
      })),
  };
}

export const foundationCatalog = Array.from(
  new Map(
    keys.flatMap((k) =>
      tracks[k].steps.flatMap((_, i) =>
        routine(k, { level: i + 1, weight: 1 }).map(
          (r) => [r.exercise.id, r.exercise] as const,
        ),
      ),
    ),
  ).values(),
);
