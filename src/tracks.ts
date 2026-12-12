export const tracks = {
  tilt: { name: "Pelvic tilt", steps: [1, 2, 3] },
  slide: { name: "Heel slide", steps: [1, 2, 3] },
  squat: { name: "Squat", steps: [1, 2, 3, 4, 5, 6, 7] },
  push: { name: "Push-up", steps: [1, 2, 4, 7, 9] },
  lunge: { name: "Reverse lunge", steps: [1, 2, 3, 4] },
  plank: { name: "Plank", steps: [1, 2, 7] },
  bridge: { name: "Glute bridge", steps: [1, 2, 8, 9] },
};
export type Track = keyof typeof tracks;
export const keys = Object.keys(tracks) as Track[];
export type Plan = Record<Track, { level: number; weight: number }>;
export function upgradePlan(p: Plan): Plan {
  if (!p || !("pull" in p) || Object.hasOwn(p, "lunge")) return p;
  const { pull: retired, ...rest } = p;
  return { ...rest, lunge: { level: 1, weight: 0 } };
}
export function validPlan(input: Plan) {
  const p = upgradePlan(input);
  return (
    p &&
    keys.every(
      (k) =>
        Number.isInteger(p[k]?.level) &&
        p[k].level >= 1 &&
        p[k].level <= tracks[k].steps.length &&
        Number.isFinite(p[k].weight) &&
        p[k].weight >= 0 &&
        p[k].weight <= 10000,
    )
  );
}
