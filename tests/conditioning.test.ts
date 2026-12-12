import { test } from "node:test";
import assert from "node:assert/strict";
import { levelSession, levelOf } from "../src/conditioning.ts";
test("squat load progresses from one set to all three without adding total sets", () => {
  for (const [level, loaded] of [
    [4, 0],
    [5, 1],
    [6, 2],
    [7, 3],
    [8, 3],
    [9, 3],
  ]) {
    const s = levelSession(level, 4);
    assert.equal(levelOf(s), level);
    const sets = s.items
      .filter((i) => /conditioning-(squat|goblet)$/.test(i.exercise.id))
      .flatMap((i) => i.sets);
    assert.equal(sets.length, 3);
    assert.equal(sets.filter((x) => x.weight === 4).length, loaded);
  }
});
test("advanced loads apply independently to every set of the selected strength movement", () => {
  const s = levelSession(9, 8, { push: 2, pull: 1, bridge: 4 });
  for (const [id, weight] of Object.entries({
    floorPush: 2,
    fullPull: 1,
    bridge: 4,
    floorPlank: 0,
    tilt: 0,
    slide: 0,
  })) {
    const item = s.items.find((i) => i.exercise.id === "conditioning-" + id);
    assert.ok(item);
    assert.ok(item.sets.every((set) => set.weight === weight));
  }
});
