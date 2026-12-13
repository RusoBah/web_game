import { expect, test } from "vitest";
import { dungeon, path } from "../app/game/dungeon";
test("1000 этажей с путём до ключа и выхода", () => {
  for (let i = 0; i < 1000; i++) {
    const m = dungeon(i * 3719, 1 + (i % 5)),
      room = m.rooms[m.keyRoom];
    expect(m.rooms.length).toBeGreaterThanOrEqual(15);
    expect(m.rooms.length).toBeLessThanOrEqual(25);
    expect(path(m, m.rooms[0], room).length).toBeGreaterThan(0);
    expect(path(m, room, m.exit).length).toBeGreaterThan(0);
  }
}, 20000);
