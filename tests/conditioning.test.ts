import { test } from "node:test";
import assert from "node:assert/strict";
import { initialPlan, foundationSession, ready } from "../src/conditioning.ts";
import { newStore, validStore } from "../src/core.ts";
test("squat level and readiness are independent of lunges", () => {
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
    s.items.find((i) => i.exercise.id === "conditioning-lunge")?.level,
    1,
  );
  const day = 86400000;
  s.startedAt = day;
  s.endedAt = day;
  for (const i of [free, loaded]) i.sets.forEach((x) => (x.done = true));
  const later = { ...s, startedAt: 3 * day, endedAt: 3 * day };
  assert.ok(ready([s, later], "squat", 5, 8 * day));
  assert.ok(!ready([s, later], "lunge", 1, 8 * day));
  const store = { ...newStore(), foundation: p, draft: foundationSession(p) };
  assert.ok(validStore(JSON.parse(JSON.stringify(store))));
});
test("previous program stages map to equivalent local exercise levels", () => {
  const s = foundationSession(initialPlan([]));
  s.templateId = "foundation-level-7";
  const p = initialPlan([s]);
  assert.equal(p.squat.level, 7);
  assert.equal(p.push.level, 4);
  assert.equal(p.lunge.level, 1);
  assert.equal(p.tilt.level, 1);
});

import { normalizeBuiltinContent } from "../src/seed.ts";
test("existing drafts and history keep set data and show the mapped level on each exercise", () => {
  const original = foundationSession(initialPlan([]));
  original.name = "Foundation · Level 5";
  original.templateId = "foundation-level-5";
  original.items.forEach((i) => delete i.level);
  original.items[0].sets[0].done = true;
  const store = {
    ...newStore(),
    draft: original,
    sessions: [
      {
        ...structuredClone(original),
        id: "older",
        endedAt: original.startedAt,
      },
    ],
  };
  const result = normalizeBuiltinContent(store);
  for (const s of [result.draft!, result.sessions[0]]) {
    assert.equal(s.name, "Foundation");
    assert.equal(s.templateId, "foundation");
    assert.equal(
      s.items.find((i) => i.exercise.id === "conditioning-squat")?.level,
      5,
    );
    assert.equal(
      s.items.find((i) => i.exercise.id === "conditioning-lunge")?.level,
      1,
    );
    assert.deepEqual(
      s.items.map((i) => i.sets),
      original.items.map((i) => i.sets),
    );
  }
  assert.deepEqual(normalizeBuiltinContent(result), result);
});
import { changePrescription } from "../src/liveWorkout.ts";
test("changing squat level replaces only remaining work, preserving recorded levels and other exercises", () => {
  const p = initialPlan([]);
  p.squat = { level: 5, weight: 4 };
  const s = foundationSession(p);
  const squat = s.items.find((i) => i.exercise.id === "conditioning-squat")!;
  squat.sets.forEach((set) => (set.done = true));
  const next = changePrescription(s, "squat", { level: 4, weight: 4 });
  assert.deepEqual(
    next.items.find((i) => i.id === squat.id),
    squat,
  );
  const remaining = next.items.filter(
    (i) => i.exercise.id === "conditioning-squat" && i.level === 4,
  );
  assert.equal(remaining.length, 1);
  assert.deepEqual(remaining[0].sets, [{ done: false, value: 10, weight: 0 }]);
  assert.ok(!next.items.some((i) => i.exercise.id === "conditioning-goblet"));
  assert.deepEqual(
    s.items.filter((i) => i.exercise.id === "conditioning-lunge"),
    next.items.filter((i) => i.exercise.id === "conditioning-lunge"),
  );
  const reduced = changePrescription(next, "squat", { level: 1, weight: 0 });
  assert.equal(
    reduced.items
      .filter((i) => i.exercise.id === "conditioning-squat")
      .flatMap((i) => i.sets).length,
    2,
  );
  assert.ok(validStore({ ...newStore(), draft: reduced }));
});
test("level one has floor push-ups and two lunges per leg; old plans restore without requiring a bar", () => {
  const p = initialPlan([]),
    s = foundationSession(p);
  assert.deepEqual(
    s.items
      .find((i) => i.exercise.id === "conditioning-floorPush")
      ?.sets.map((x) => x.value),
    [5, 5, 5],
  );
  assert.deepEqual(
    s.items
      .find((i) => i.exercise.id === "conditioning-lunge")
      ?.sets.map((x) => x.value),
    [2, 2],
  );
  const old = JSON.parse(
    JSON.stringify({ ...newStore(), foundation: p, draft: s }),
  );
  old.foundation.pull = old.foundation.lunge;
  delete old.foundation.lunge;
  const item = old.draft.items.find(
    (i: { exercise: { id: string } }) => i.exercise.id === "conditioning-lunge",
  );
  item.exercise.id = "conditioning-pull";
  item.sets[0].done = true;
  old.draft.focusTrack = "pull";
  assert.ok(validStore(old));
  const next = normalizeBuiltinContent(old);
  assert.ok(validStore(next));
  assert.equal(next.draft?.focusTrack, "lunge");
  assert.equal(
    next.draft?.items.find((i) => i.exercise.id === "conditioning-pull")?.sets
      .length,
    1,
  );
  assert.deepEqual(normalizeBuiltinContent(next), next);
});
