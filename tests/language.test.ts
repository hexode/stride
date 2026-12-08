import { test } from "node:test";
import assert from "node:assert/strict";
import { seed, normalizeBuiltinContent } from "../src/seed.ts";
import { createSession, validStore } from "../src/core.ts";

test("built-in content is English and squat variants remain distinct", () => {
  const store = seed();
  assert.doesNotMatch(JSON.stringify(store), /\p{Script=Cyrillic}/u);
  const chair = store.exercises.find((exercise) =>
    exercise.id.endsWith(":chair"),
  )!;
  const squat = store.exercises.find(
    (exercise) => exercise.id === "builtin:squat:Goblet Squat",
  )!;
  assert.ok(chair && squat);
  assert.notEqual(chair.id, squat.id);
  assert.match(chair.instruction, /chair/);
  assert.doesNotMatch(squat.instruction, /chair/);
});

test("updating built-in labels preserves identifiers, records and custom content", () => {
  const store = seed();
  const original = store.exercises[0];
  const legacyId = "legacy:squat:Goblet Squat:Old chair label";
  store.exercises[0] = { ...original, id: legacyId, name: "Old chair label" };
  for (const template of store.templates)
    for (const item of template.items) {
      if (item.exerciseId === original.id) item.exerciseId = legacyId;
    }
  store.draft = createSession(store, store.templates[0]);
  store.draft.items[0].sets[0] = { weight: 8, value: 10, done: true };
  store.exercises.push({
    id: "custom",
    name: "My custom name",
    unit: "reps",
    instruction: "My notes",
  });
  store.templates[0].name = "My custom template";
  const result = normalizeBuiltinContent(store);
  assert.equal(result.exercises[0].id, legacyId);
  assert.equal(result.exercises[0].name, original.name);
  assert.equal(result.templates[0].items[0].exerciseId, legacyId);
  assert.equal(result.templates[0].name, "My custom template");
  assert.deepEqual(result.draft!.items[0].sets[0], {
    weight: 8,
    value: 10,
    done: true,
  });
  assert.equal(result.exercises.at(-1)!.name, "My custom name");
  assert.ok(validStore(result));
  assert.deepEqual(normalizeBuiltinContent(result), result);
});
