import { test, expect } from "vitest";
import { move, spawn } from "../app/game/player";
test("усталость и стены", () => {
  const p = spawn({ x: 0, z: 0 });
  for (let i = 0; i < 80; i++) move(p, 0, 1, true, 0.1, () => false);
  expect(p.z).toBe(0);
  expect(p.tired).toBe(true);
});
