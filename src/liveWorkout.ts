import { matches, routine } from "./conditioning.ts";
import { tracks, keys, type Plan, type Track } from "./tracks.ts";
import { uid, type Session, type SessionItem } from "./core.ts";

export function trackOf(item: SessionItem): Track | undefined {
  return keys.find((k) => matches(k, item.exercise.id));
}
export function changePrescription(
  session: Session,
  key: Track,
  setting: Plan[Track],
): Session {
  if (
    !Number.isInteger(setting.level) ||
    setting.level < 1 ||
    setting.level > tracks[key].steps.length ||
    !Number.isFinite(setting.weight) ||
    setting.weight < 0 ||
    setting.weight > 10000
  )
    throw Error("Invalid exercise settings");
  const active = session.items.filter((i) => trackOf(i) === key);
  if (!active.length) return session;
  const recorded = active
    .map((i) => ({ ...i, sets: i.sets.filter((s) => s.done) }))
    .filter((i) => i.sets.length);
  let alreadyDone = recorded.reduce((sum, i) => sum + i.sets.length, 0);
  const pending: SessionItem[] = [];
  for (const row of routine(key, setting)) {
    const skip = Math.min(alreadyDone, row.count);
    alreadyDone -= skip;
    if (row.count > skip)
      pending.push({
        id: uid(),
        exercise: row.exercise,
        level: setting.level,
        sets: Array.from({ length: row.count - skip }, () => ({
          value: row.value,
          weight: row.weight,
          done: false,
        })),
      });
  }
  return {
    ...session,
    items: session.items.flatMap((i) =>
      i === active[0]
        ? [...recorded, ...pending]
        : trackOf(i) === key
          ? []
          : [i],
    ),
  };
}
export function firstUnfinished(session: Session, after?: Track) {
  const index = after ? keys.indexOf(after) + 1 : 0;
  const order = [...keys.slice(index), ...keys.slice(0, index)];
  return order.find((k) =>
    session.items.some((i) => trackOf(i) === k && i.sets.some((s) => !s.done)),
  );
}
