import { dist, type Point } from "./player";
export function rng(seed: number) {
  return () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
export const unit = 3;
export const dirs = [
  { x: 3, z: 0 },
  { x: -3, z: 0 },
  { x: 0, z: 3 },
  { x: 0, z: -3 },
];
export const cell = (x: number, z: number) =>
  Math.round(x / 3) * 3 + "," + Math.round(z / 3) * 3;
export function dungeon(seed: number, floor: number) {
  const random = rng(seed + floor * 17011),
    pick = (n: number) => Math.floor(random() * n);
  const cells = new Map<string, Point>(),
    rooms: Point[] = [],
    doors: Point[] = [];
  const add = (x: number, z: number) => cells.set(cell(x, z), { x, z });
  const count = 15 + pick(11);
  for (let i = 0; i < count; i++) {
    const x = (i % 5) * 21,
      z = Math.floor(i / 5) * 21;
    const w = 3 + 3 * pick(2),
      h = 3 + 3 * pick(2);
    rooms.push({ x, z });
    for (let a = -w; a <= w; a += 3)
      for (let b = -h; b <= h; b += 3) add(x + a, z + b);
    const left = i % 5 > 0,
      up = i >= 5,
      linkLeft = left && (!up || random() < 0.58);
    if (linkLeft || (left && random() < 0.32)) {
      for (let j = 3; j < 21; j += 3) add(x - j, z);
      doors.push({ x: x - 9, z });
    }
    if (up && (!linkLeft || random() < 0.35)) {
      for (let j = 3; j < 21; j += 3) add(x, z - j);
      doors.push({ x, z: z - 9 });
    }
  }
  const exit = rooms[count - 1],
    keyRoom = 1 + pick(count - 2),
    hidden = random() < 0.55;
  return { floor, seed, rooms, doors, cells, exit, keyRoom, hidden };
}
export type MapData = ReturnType<typeof dungeon>;
export function path(m: MapData, a: Point, b: Point) {
  const start = m.cells.get(cell(a.x, a.z)),
    target = m.cells.get(cell(b.x, b.z));
  const result: Point[] = [];
  if (!start || !target) return result;
  const queue = [start],
    prev = new Map<Point, Point>([[start, start]]);
  for (const p of queue) {
    if (p === target) {
      for (let t = p; t !== start; t = prev.get(t)!) result.unshift(t);
      break;
    }
    for (const d of dirs) {
      const n = m.cells.get(cell(p.x + d.x, p.z + d.z));
      if (n && !prev.has(n)) {
        prev.set(n, p);
        queue.push(n);
      }
    }
  }
  return result;
}
export function line(m: MapData, a: Point, b: Point) {
  const steps = Math.ceil(dist(a, b) * 3);
  for (let i = 1; i < steps; i++)
    if (
      !m.cells.has(
        cell(a.x + ((b.x - a.x) * i) / steps, a.z + ((b.z - a.z) * i) / steps),
      )
    )
      return false;
  return true;
}
