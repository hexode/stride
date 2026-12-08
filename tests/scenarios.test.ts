import { test } from "node:test";
import assert from "node:assert/strict";
import {
  newStore,
  createSession,
  finishSession,
  measure,
  applyRule,
  undoRule,
  unlock,
  validStore,
} from "../src/core.ts";
import { decodeBackup } from "../src/backup.ts";
test("full program lifecycle: custom exercise, editable template, timed rule, apply, next session, undo, backup", () => {
  let d = newStore();
  d.exercises = [
    { id: "a", name: "Hold", unit: "sec", instruction: "Hold the position." },
    { id: "b", name: "Next variation", unit: "reps", instruction: "Repeat." },
  ];
  d.templates = [
    {
      id: "t",
      name: "My template",
      items: [{ id: "i", exerciseId: "a", sets: 2, target: 30, weight: 6.5 }],
    },
  ];
  d.programs = [
    {
      id: "p",
      name: "Program",
      templateIds: ["t"],
      rules: [
        {
          id: "r",
          templateId: "t",
          itemId: "i",
          fromExerciseId: "a",
          toExerciseId: "b",
          metric: "seconds",
          days: 7,
          threshold: 60,
          sets: 1,
          target: 8,
          weight: 0,
        },
      ],
    },
  ];
  d.activeProgramId = "p";
  const start = 1800000000000;
  d.draft = createSession(d, d.templates[0], start);
  d.templates[0].items[0].target = 45;
  assert.equal(d.draft.items[0].sets[0].value, 30);
  d.draft.items[0].sets.forEach((s) => (s.done = true));
  d = finishSession(d, start + 60000);
  assert.equal(measure(d.sessions[0], "seconds"), 60);
  assert.ok(d.programs[0].rules[0].unlockedAt);
  d = applyRule(d, "p", "r", start + 60000);
  const next = createSession(d, d.templates[0]);
  assert.equal(next.items[0].exercise.id, "b");
  assert.equal(next.items[0].sets[0].value, 8);
  assert.equal(d.sessions[0].items[0].exercise.id, "a");
  d = decodeBackup(JSON.stringify(d));
  d = undoRule(d, "p", "r");
  assert.equal(d.templates[0].items[0].target, 45);
  assert.equal(d.templates[0].items[0].exerciseId, "a");
  assert.ok(validStore(d));
});
test("exercise replacement conflicts remain explicit instead of rewriting another rule output", () => {
  let d = newStore();
  d.exercises = ["a", "b", "c"].map((id) => ({
    id,
    name: id,
    unit: "reps" as const,
    instruction: "",
  }));
  d.templates = [
    {
      id: "t",
      name: "t",
      items: [{ id: "i", exerciseId: "a", sets: 1, target: 8, weight: 0 }],
    },
  ];
  const rule = {
    templateId: "t",
    itemId: "i",
    fromExerciseId: "a",
    metric: "sets" as const,
    days: 7,
    threshold: 1,
    sets: 1,
    target: 8,
    weight: 0,
  };
  d.programs = [
    {
      id: "p",
      name: "p",
      templateIds: ["t"],
      rules: [
        { ...rule, id: "r1", toExerciseId: "b" },
        { ...rule, id: "r2", toExerciseId: "c" },
      ],
    },
  ];
  d.draft = createSession(d, d.templates[0], 1000);
  d.draft.items[0].sets[0].done = true;
  d = finishSession(d, 2000);
  d = applyRule(d, "p", "r1", 2000);
  assert.throws(() => applyRule(d, "p", "r2", 2000));
  assert.equal(d.templates[0].items[0].exerciseId, "b");
});
test("partial sessions aggregate over days, but a different template does not unlock a rule", () => {
  let d = newStore();
  d.exercises = [
    { id: "a", name: "a", unit: "reps", instruction: "" },
    { id: "b", name: "b", unit: "reps", instruction: "" },
  ];
  d.templates = [
    {
      id: "t",
      name: "t",
      items: [{ id: "i", exerciseId: "a", sets: 2, target: 10, weight: 5 }],
    },
  ];
  d.programs = [
    {
      id: "p",
      name: "p",
      templateIds: ["t"],
      rules: [
        {
          id: "r",
          templateId: "t",
          itemId: "i",
          fromExerciseId: "a",
          toExerciseId: "b",
          metric: "volume",
          days: 7,
          threshold: 100,
          sets: 1,
          target: 8,
          weight: 0,
        },
      ],
    },
  ];
  for (const time of [100000, 200000]) {
    d.draft = createSession(d, d.templates[0], time);
    d.draft.items[0].sets[0].done = true;
    d = finishSession(d, time + 1000);
  }
  assert.ok(d.programs[0].rules[0].unlockedAt);
  assert.equal(d.sessions.length, 2);
  assert.equal(measure(d.sessions[0], "volume"), 50);
});
