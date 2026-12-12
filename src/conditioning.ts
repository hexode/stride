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
  goblet: [
    "Goblet Squat",
    "Hold a light kettlebell close to your chest. Squat through a comfortable range, then stand.",
  ],
} as const;

export const levelCount = 5;
export function prescription(level: number, weight = 0) {
  if (!Number.isInteger(level) || level < 1 || level > levelCount)
    throw Error("Invalid level");
  const row = (
    key: keyof typeof movements,
    count: number,
    value: number,
    kg = 0,
  ) => {
    const [name, instruction] = movements[key];
    const exercise: Exercise = {
      id: "conditioning-" + key,
      name,
      instruction,
      unit: key === "plank" ? "sec" : "reps",
    };
    return { exercise, count, value, weight: kg };
  };
  const sets = level < 3 ? 1 : 2;
  const rows = [
    row("tilt", 1, 5),
    row("slide", 1, 5),
    row("squat", level === 4 ? 3 : sets, level === 1 ? 5 : 6),
  ];
  if (level === 5)
    rows.push(weight > 0 ? row("goblet", 1, 6, weight) : row("squat", 1, 6));
  rows.push(
    row("push", level >= 4 ? 2 : 1, level === 1 ? 4 : 5),
    row("pull", 1, level === 1 ? 2 : 3),
    row("plank", 1, level === 1 ? 10 : 12),
    row("bridge", 1, level === 1 ? 5 : 6),
  );
  return rows;
}
export function levelSession(level: number, weight: number): Session {
  return {
    id: uid(),
    name: "Foundation · Level " + level,
    templateId: "foundation-level-" + level,
    startedAt: Date.now(),
    endedAt: null,
    note: "",
    items: prescription(level, weight).map((row) => ({
      id: uid(),
      exercise: row.exercise,
      sets: Array.from({ length: row.count }, () => ({
        done: false,
        value: row.value,
        weight: row.weight,
      })),
    })),
  };
}
export function levelOf(s: Session) {
  return Number(
    /^foundation-level-([1-5])$/.exec(s.templateId || "")?.[1] || 0,
  );
}
