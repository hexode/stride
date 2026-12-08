import { test } from "node:test";
import assert from "node:assert/strict";
import { SaveQueue } from "../src/persistence.ts";
import { newStore, type Store } from "../src/core.ts";
test("writes are ordered and only newest completion reports saved", async () => {
  const calls: number[] = [];
  let firstRelease!: () => void;
  const first = new Promise<void>((r) => (firstRelease = r));
  const q = new SaveQueue(async (d) => {
    if (d.backupAt === 1) await first;
    calls.push(d.backupAt);
  });
  const a = q.save({ ...newStore(), backupAt: 1 });
  const b = q.save({ ...newStore(), backupAt: 2 });
  firstRelease();
  assert.equal(await a, false);
  assert.equal(await b, true);
  assert.deepEqual(calls, [1, 2]);
});
test("failed writes can be retried and do not erase the last persisted snapshot", async () => {
  let disk: Store = newStore(),
    fail = true;
  const q = new SaveQueue(async (d) => {
    if (fail) throw Error("quota");
    disk = d;
  });
  await assert.rejects(q.save({ ...newStore(), backupAt: 1 }));
  assert.equal(disk.backupAt, 0);
  fail = false;
  await q.save({ ...newStore(), backupAt: 2 });
  assert.equal(disk.backupAt, 2);
});
test("save captures an immutable snapshot before awaiting storage", async () => {
  let disk: Store | undefined;
  const q = new SaveQueue(async (d) => {
    disk = d;
  });
  const value = newStore();
  const promise = q.save(value);
  value.backupAt = 999;
  await promise;
  assert.equal(disk?.backupAt, 0);
});
test("invalid data never reaches storage", async () => {
  let called = false;
  const q = new SaveQueue(async () => {
    called = true;
  });
  await assert.rejects(q.save({ version: 7 } as any));
  assert.equal(called, false);
});
test("flush exposes storage failure for PWA update guard", async () => {
  const q = new SaveQueue(async () => {
    throw Error("storage unavailable");
  });
  await assert.rejects(q.save(newStore()));
  await assert.rejects(q.flush());
});
