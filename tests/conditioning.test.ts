import { test } from "node:test";
import assert from "node:assert/strict";
import { initialPlan, foundationSession, ready } from "../src/conditioning.ts";
import { newStore, validStore } from "../src/core.ts";
test("squat level and readiness are independent of assisted pull-ups", () => {
  const p = initialPlan([]);
  p.squat = { level: 5, weight: 4 };
  const s = foundationSession(p);
  assert.equal(s.name, "Foundation");
  const [free, loaded] = s.items.filter((i) =>
    /-(squat|goblet)$/.test(i.exercise.id),
  );
  assert.equal(free.sets.length, 2);
  assert.deepEqual(loaded.sets, [{ weight: 4, value: 6, done: false }]);
  assert.equal(
    s.items.find((i) => i.exercise.id === "conditioning-pull")?.level,
    1,
  );
  const day = 86400000;
  s.startedAt = day;
  s.endedAt = day;
  for (const i of [free, loaded]) i.sets.forEach((x) => (x.done = true));
  const later = { ...s, startedAt: 3 * day, endedAt: 3 * day };
  assert.ok(ready([s, later], "squat", 5, 8 * day));
  assert.ok(!ready([s, later], "pull", 1, 8 * day));
  const store = { ...newStore(), foundation: p, draft: foundationSession(p) };
  assert.ok(validStore(JSON.parse(JSON.stringify(store))));
});
test("previous program stages map to equivalent local exercise levels", () => {
  const s = foundationSession(initialPlan([]));
  s.templateId = "foundation-level-7";
  const p = initialPlan([s]);
  assert.equal(p.squat.level, 7);
  assert.equal(p.push.level, 4);
  assert.equal(p.pull.level, 2);
  assert.equal(p.tilt.level, 1);
});
