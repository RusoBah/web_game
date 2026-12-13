export type Point = { x: number; z: number };
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
export function spawn(p: Point) {
  return { ...p, yaw: 0, pitch: 0, energy: 1, tired: false, stride: 0 };
}
export type Player = ReturnType<typeof spawn>;
export function look(p: Player, x: number, y: number) {
  p.yaw += x;
  p.pitch = Math.max(-1.35, Math.min(1.35, p.pitch + y));
}
export function move(
  p: Player,
  x: number,
  z: number,
  sprint: boolean,
  dt: number,
  free: (x: number, z: number) => boolean,
) {
  const run = sprint && !p.tired && Math.hypot(x, z) > 0.1;
  p.energy = Math.min(1, Math.max(0, p.energy + dt * (run ? -0.14 : 0.09)));
  if (!p.energy) p.tired = true;
  if (p.energy > 0.32) p.tired = false;
  const k = (dt * (run ? 4.7 : 2.45)) / Math.max(1, Math.hypot(x, z)),
    a = Math.cos(p.yaw),
    b = Math.sin(p.yaw);
  const nx = p.x + k * (x * a + z * b),
    nz = p.z + k * (z * a - x * b),
    before = { ...p };
  if (free(nx, p.z)) p.x = nx;
  if (free(p.x, nz)) p.z = nz;
  const step = Math.floor(p.stride);
  p.stride += dist(before, p) / 1.45;
  return Math.floor(p.stride) > step ? (run ? 2 : 1) : 0;
}
