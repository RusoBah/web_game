import { line, path, type MapData } from "./dungeon";
import { dist, type Point, type Player } from "./player";
export function haunt() {
  return {
    x: 0,
    z: 0,
    visible: false,
    wait: 14,
    seen: 0,
    life: 0,
    lure: null as Point | null,
    listen: 0,
    route: [] as Point[],
    repath: 0,
    event: 21,
  };
}
export type Shadow = ReturnType<typeof haunt>;
export function noise(h: Shadow, p: Point, duration = 6) {
  h.lure = { x: p.x, z: p.z };
  h.listen = duration;
  h.repath = 0;
}
export function tick(
  h: Shadow,
  m: MapData,
  p: Player,
  fire: number,
  dt: number,
) {
  const f = m.floor;
  const dot = (a: Point) =>
    ((a.x - p.x) * Math.sin(p.yaw) + (a.z - p.z) * Math.cos(p.yaw)) /
    Math.max(0.001, dist(a, p));
  h.listen -= dt;
  if (h.listen <= 0) h.lure = null;
  if (!h.visible) {
    h.wait -= dt;
    if (h.wait > 0) return;
    const near = [...m.cells.values()].filter(
      (q) => dist(q, p) > 5 && dist(q, p) < 15,
    );
    const edge = near.filter(
      (q) => dot(q) > 0.38 && dot(q) < 0.79 && line(m, q, p),
    );
    const choices = edge.length
      ? edge
      : near.filter((q) => !line(m, q, p) || dot(q) < 0);
    const q = choices[Math.floor(Math.random() * choices.length)];
    if (!q) {
      h.wait = 1;
      return;
    }
    Object.assign(h, {
      x: q.x,
      z: q.z,
      visible: true,
      seen: 0,
      life: 0,
      repath: 0,
    });
    return "appear";
  }
  h.life += dt;
  const d = dist(h, p),
    clear = line(m, h, p);
  h.seen = clear && dot(h) > 0.92 ? h.seen + dt : 0;
  if (
    (f <= 3 && (h.seen > [0, 0.13, 1.3, 2.4][f] || h.life > 9 + f * 4)) ||
    d > 31 ||
    (f === 4 && h.life > 54)
  ) {
    h.visible = false;
    h.wait = (6 - f) * (3 + Math.random() * 5);
    return "smoke";
  }
  if (f < 3) return;
  if (f >= 4 && fire <= 0 && clear && d < 1.08) return "death";
  const goal = h.lure ?? p;
  if (!h.lure && clear && d < (f === 3 ? 4 : fire > 0 ? 3 : 1.04)) return;
  h.repath -= dt;
  if (h.repath <= 0) {
    h.route = path(m, h, goal);
    h.repath = 0.42;
  }
  if (h.route.length && dist(h, h.route[0]) < 0.17) h.route.shift();
  const next = line(m, h, goal) ? goal : h.route[0];
  if (!next) return;
  const k = Math.min(
    1,
    (dt * [0, 0, 0, 1.1, 2.1, 2.68][f]) / Math.max(0.01, dist(next, h)),
  );
  h.x += (next.x - h.x) * k;
  h.z += (next.z - h.z) * k;
}
