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

export const levelCount = 9;
export function prescription(
  level: number,
  weight = 0,
  extra = { push: 0, pull: 0, bridge: 0 },
) {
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
      unit: key === "plank" || key === "floorPlank" ? "sec" : "reps",
    };
    return { exercise, count, value, weight: kg };
  };
  const sets = level < 3 ? 1 : 2;
  const rows = [row("tilt", 1, 5), row("slide", 1, 5)];
  const total = level >= 4 ? 3 : sets;
  const loaded = weight > 0 ? Math.min(3, Math.max(0, level - 4)) : 0;
  if (total > loaded)
    rows.push(row("squat", total - loaded, level === 1 ? 5 : 6));
  if (loaded) rows.push(row("goblet", loaded, 6, weight));
  rows.push(
    row(
      level >= 7 ? "floorPush" : "push",
      level >= 4 ? 2 : 1,
      level === 1 ? 4 : 5,
      level >= 9 ? extra.push : 0,
    ),
    row(
      level >= 8 ? "fullPull" : "pull",
      level >= 8 ? 2 : 1,
      level === 1 ? 2 : 3,
      level >= 9 ? extra.pull : 0,
    ),
    row(level >= 7 ? "floorPlank" : "plank", 1, level === 1 ? 10 : 12),
    row(
      "bridge",
      level >= 8 ? 2 : 1,
      level === 1 ? 5 : 6,
      level >= 9 ? extra.bridge : 0,
    ),
  );
  return rows;
}
export function levelSession(
  level: number,
  weight: number,
  extra = { push: 0, pull: 0, bridge: 0 },
): Session {
  return {
    id: uid(),
    name: "Foundation · Level " + level,
    templateId: "foundation-level-" + level,
    startedAt: Date.now(),
    endedAt: null,
    note: "",
    items: prescription(level, weight, extra).map((row) => ({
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
    /^foundation-level-([1-9])$/.exec(s.templateId || "")?.[1] || 0,
  );
}
