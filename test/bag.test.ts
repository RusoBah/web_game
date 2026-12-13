import { test, expect } from "vitest";
import { empty, unlock, take } from "../app/game/bag";
test("ключ расходуется только из выбранного слота", () => {
  const b = empty();
  expect(take(b, { kind: "Ключ", id: "k" })).toBe(0);
  expect(unlock(b, 1)).toBe(false);
  expect(unlock(b, 0)).toBe(true);
  expect(b).toEqual(empty());
});
