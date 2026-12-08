import { test } from "node:test";
import assert from "node:assert/strict";
import {
  newStore,
  createSession,
  finishSession,
  measure,
  unlock,
  ruleValue,
  applyRule,
  undoRule,
  validStore,
} from "../src/core.ts";
import { migrate } from "../src/seed.ts";
const now = 1800000000000;
function fixture() {
  const d = newStore();
  d.exercises = [
    { id: "easy", name: "Easy", unit: "reps", instruction: "" },
    { id: "hard", name: "Hard", unit: "reps", instruction: "" },
    { id: "carry", name: "Carry", unit: "sec", instruction: "" },
  ];
  d.templates = [
    {
      id: "t",
      name: "My template",
      items: [{ id: "i", exerciseId: "easy", sets: 2, target: 8, weight: 10 }],
    },
  ];
  d.programs = [
    {
      id: "p",
      name: "My program",
      templateIds: ["t"],
      rules: [
        {
          id: "r",
          templateId: "t",
          itemId: "i",
          fromExerciseId: "easy",
          toExerciseId: "hard",
          metric: "sets",
          days: 14,
          threshold: 1,
          sets: 1,
          target: 6,
          weight: 4,
        },
      ],
    },
  ];
  return d;
}
function recorded() {
  let d = fixture();
  d.draft = createSession(d, d.templates[0], now - 10000);
  d.draft.items[0].sets[0].done = true;
  return finishSession(d, now);
}
test("workout works without a program and snapshots template", () => {
  const d = fixture();
  d.programs = [];
  d.draft = createSession(d, d.templates[0], now);
  d.templates[0].items[0].weight = 99;
  assert.equal(d.draft.items[0].sets[0].weight, 10);
  assert.equal(createSession(d).items.length, 0);
});
test("completion rejects empty workout and counts only completed sets", () => {
  const d = fixture();
  d.draft = createSession(d, d.templates[0], now);
  assert.throws(() => finishSession(d, now));
  const r = recorded();
  assert.equal(r.draft, null);
  assert.equal(measure(r.sessions[0], "volume"), 80);
});
test("seconds never enter repetition volume", () => {
  const d = fixture();
  const s = createSession(d);
  s.items = [
    {
      id: "i",
      exercise: d.exercises[2],
      sets: [{ weight: 10, value: 30, done: true }],
    },
  ];
  assert.equal(measure(s, "volume"), 0);
  assert.equal(measure(s, "reps"), 0);
  assert.equal(measure(s, "seconds"), 30);
});
test("threshold includes window boundary and excludes old or unrelated sessions", () => {
  const d = recorded();
  const r = d.programs[0].rules[0];
  d.sessions[0].endedAt = now - 14 * 86400000;
  assert.equal(ruleValue(d, r, now), 1);
  assert.equal(ruleValue(d, r, now + 1), 0);
  d.sessions[0].endedAt = now;
  d.sessions[0].templateId = "other";
  assert.equal(ruleValue(d, r, now), 0);
});
test("unlocked transition persists when window rolls forward", () => {
  const d = recorded();
  assert.ok(unlock(d, now + 30 * 86400000).programs[0].rules[0].unlockedAt);
});
test("apply modifies only future template, not history or draft; no double apply", () => {
  const d = recorded();
  d.draft = createSession(d, d.templates[0], now);
  const n = applyRule(d, "p", "r", now);
  assert.equal(n.templates[0].items[0].exerciseId, "hard");
  assert.equal(n.templates[0].items[0].weight, 4);
  assert.equal(n.sessions[0].items[0].exercise.id, "easy");
  assert.equal(n.draft?.items[0].exercise.id, "easy");
  assert.throws(() => applyRule(n, "p", "r", now));
  assert.equal(undoRule(n, "p", "r").templates[0].items[0].exerciseId, "easy");
});
test("undo refuses to overwrite manual edits", () => {
  const n = applyRule(recorded(), "p", "r", now);
  n.templates[0].items[0].weight = 7;
  assert.throws(() => undoRule(n, "p", "r"));
});
test("migration preserves history, draft and original store", () => {
  const s = {
    id: "old",
    kind: 0,
    phase: 0,
    start: now - 10000,
    duration: 5,
    note: "note",
    rpe: 6,
    pain: 0,
    morning: "good",
    exercises: [
      {
        id: "squat",
        name: "Goblet Squat",
        detail: "Kettlebell squat to chair",
        unit: "reps",
        logs: [{ weight: 8, reps: 10, done: true }],
      },
    ],
  };
  const old = { history: [s], active: { ...s, id: "draft" }, backup: 0 };
  const copy = JSON.stringify(old);
  const d = migrate(old);
  assert.equal(d.sessions[0].items[0].sets[0].value, 10);
  assert.equal(d.draft?.id, "draft");
  assert.equal(JSON.stringify(old), copy);
  assert.ok(validStore(d));
});
test("import validates references and rejects malformed data", () => {
  assert.ok(validStore(fixture()));
  assert.ok(validStore(recorded()));
  assert.equal(validStore({ version: 2 }), false);
  const d = fixture();
  d.templates[0].items[0].exerciseId = "missing";
  assert.equal(validStore(d), false);
});

test("empty and duplicate names/IDs are rejected on import", () => {
  const d = fixture();
  d.exercises[0].name = " ";
  assert.equal(validStore(d), false);
  const n = recorded();
  n.sessions.push(structuredClone(n.sessions[0]));
  assert.equal(validStore(n), false);
});
test("draft cannot reuse a completed session ID", () => {
  const d = recorded();
  d.draft = { ...structuredClone(d.sessions[0]), endedAt: null };
  assert.equal(validStore(d), false);
});
test("duplicate exercise blocks in a session must have unique item IDs", () => {
  const d = recorded();
  d.sessions[0].items.push(structuredClone(d.sessions[0].items[0]));
  assert.equal(validStore(d), false);
});
test("repetition and volume thresholds ignore seconds and incomplete sets", () => {
  const d = recorded();
  const r = d.programs[0].rules[0];
  r.metric = "reps";
  assert.equal(ruleValue(d, r, now), 8);
  r.metric = "volume";
  assert.equal(ruleValue(d, r, now), 80);
  d.sessions[0].items[0].exercise.unit = "sec";
  assert.equal(ruleValue(d, r, now), 0);
});
test("unmet rule cannot be applied", () => {
  const d = fixture();
  assert.throws(() => applyRule(d, "p", "r", now));
  assert.equal(d.templates[0].items[0].exerciseId, "easy");
});
test("changed template position cannot be overwritten by a pending rule", () => {
  const d = recorded();
  d.templates[0].items[0].exerciseId = "carry";
  assert.throws(() => applyRule(d, "p", "r", now));
  assert.equal(d.templates[0].items[0].exerciseId, "carry");
});
test("future dated sessions do not count", () => {
  const d = recorded();
  d.sessions[0].endedAt = now + 1;
  assert.equal(ruleValue(d, d.programs[0].rules[0], now), 0);
});
test("system clock moving back does not create an unreadable history record", () => {
  const d = fixture();
  d.draft = createSession(d, d.templates[0], now);
  d.draft.items[0].sets[0].done = true;
  const next = finishSession(d, now - 1000);
  assert.ok(validStore(next));
  assert.equal(next.sessions[0].endedAt, now);
});
test("JSON roundtrip preserves all data and applied transition undo", () => {
  const d = applyRule(recorded(), "p", "r", now);
  const parsed = JSON.parse(JSON.stringify(d));
  assert.ok(validStore(parsed));
  assert.deepEqual(parsed, d);
  assert.equal(
    undoRule(parsed, "p", "r").templates[0].items[0].exerciseId,
    "easy",
  );
});
test("invalid metric for exercise unit is rejected", () => {
  const d = fixture();
  d.programs[0].rules[0].metric = "seconds";
  assert.equal(validStore(d), false);
});
test("negative, nonfinite and oversized values are rejected", () => {
  for (const v of [-1, Infinity, NaN, 10001]) {
    const d = fixture();
    d.templates[0].items[0].weight = v;
    assert.equal(validStore(d), false);
  }
});
