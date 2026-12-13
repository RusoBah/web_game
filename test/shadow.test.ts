import { test, expect } from "vitest";
import { haunt, tick, noise } from "../app/game/shadow";
import { spawn } from "../app/game/player";
import { dungeon } from "../app/game/dungeon";
test("огонь защищает со всех сторон, смерть только при охоте", () => {
  for (let f = 1; f <= 5; f++) {
    const m = dungeon(57, f),
      p = spawn({ x: 0, z: 0 });
    for (let i = 0; i < 16; i++) {
      const h = {
        ...haunt(),
        visible: true,
        x: Math.sin(i) * 0.6,
        z: Math.cos(i) * 0.6,
      };
      expect(tick(h, m, p, 1, 0.01)).not.toBe("death");
      expect(tick(h, m, p, 0, 0.01) === "death").toBe(f >= 4);
    }
  }
});
test("отвлечение", () => {
  const h = { ...haunt(), visible: true, x: 2 };
  noise(h, { x: 4, z: 0 });
  tick(h, dungeon(45, 5), spawn({ x: 0, z: 0 }), 0, 0.05);
  expect(h.x).toBeGreaterThan(2);
});
