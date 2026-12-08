import { test } from "node:test";
import assert from "node:assert/strict";
import { decodeBackup, restoreBackup } from "../src/backup.ts";
import { newStore, validStore } from "../src/core.ts";
const legacy = {
  version: 1,
  phase: 0,
  equipment: "8",
  backup: 0,
  active: null,
  history: [
    {
      id: "v1",
      date: "2026-12-07T00:00:00Z",
      start: 1000,
      duration: 120,
      phase: 0,
      kind: 0,
      rpe: 6,
      pain: 0,
      morning: "good",
      note: "History",
      exercises: [
        {
          id: "squat",
          name: "Goblet Squat",
          detail: "Kettlebell squat to chair",
          unit: "reps",
          logs: [{ weight: 8, reps: 10, done: true }],
        },
      ],
    },
  ],
};
test("restore cancellation leaves persisted data unchanged", async () => {
  let writes = 0;
  const result = await restoreBackup(
    JSON.stringify(newStore()),
    () => false,
    async () => {
      writes++;
    },
  );
  assert.equal(result, null);
  assert.equal(writes, 0);
});
test("bad import is rejected before confirmation or writes", async () => {
  let asked = false,
    writes = 0;
  await assert.rejects(
    restoreBackup(
      "{bad",
      () => {
        asked = true;
        return true;
      },
      async () => {
        writes++;
      },
    ),
  );
  assert.equal(asked, false);
  assert.equal(writes, 0);
});
test("restore waits for storage and propagates failure", async () => {
  await assert.rejects(
    restoreBackup(
      JSON.stringify(newStore()),
      () => true,
      async () => {
        throw Error("quota");
      },
    ),
    /quota/,
  );
});
test("v1 converts to a validated v2 with history intact", () => {
  const d = decodeBackup(JSON.stringify(legacy));
  assert.ok(validStore(d));
  assert.equal(d.sessions[0].items[0].sets[0].weight, 8);
  assert.equal(d.sessions[0].items[0].sets[0].value, 10);
  assert.equal(d.sessions[0].endedAt, 121000);
});
test("legacy corrupt durations cannot create invalid migrated store", () => {
  const d = structuredClone(legacy);
  d.history[0].duration = -10;
  assert.throws(() => decodeBackup(JSON.stringify(d)));
});
test("newer unknown backup versions are rejected without overwriting", () =>
  assert.throws(() =>
    decodeBackup(JSON.stringify({ ...newStore(), version: 3 })),
  ));
test("empty stores export and import correctly", () =>
  assert.deepEqual(decodeBackup(JSON.stringify(newStore())), newStore()));
