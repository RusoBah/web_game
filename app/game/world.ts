import "@babylonjs/core/Culling/ray";
import type { Scene } from "@babylonjs/core/scene";
import type { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import { art, V } from "./art";
import { physics, type loadPhysics } from "./physics";
import { dist, move, type Point } from "./player";
import { cell, dungeon, line, rng } from "./dungeon";
import { noise, tick } from "./shadow";
import { take, unlock, type Loot, type Item } from "./bag";
import type { Run, UI } from "./state";
import type { sound } from "./audio";
import { notes } from "./story";

export function world(
  s: Scene,
  cam: FreeCamera,
  api: Awaited<ReturnType<typeof loadPhysics>>,
  r: Run,
  ui: UI,
  audio: ReturnType<typeof sound>,
  say: (msg: string) => void,
  finish: (mode: string) => void,
) {
  const { p, h, floor: f } = r,
    m = dungeon(r.seed, f),
    A = art(s, m),
    { box, fire } = A,
    random = rng(r.seed ^ f);
  const targets = new Map<Mesh, { label: () => string; act: () => void }>();
  function target(mesh: Mesh, label: string | (() => string), act: () => void) {
    targets.set(mesh, {
      label: typeof label === "string" ? () => label : label,
      act,
    });
  }
  const used = (id: string) => r.used.includes(id);
  const wood = "#704028",
    iron = "#36353a",
    gold = "#ecb34b",
    bone = "#d2c3a0";
  const { play } = audio;
  const phys = physics(s, api, A, r.bodies, (mesh, breaks) => {
    const data = phys.active.get(mesh);
    if (!data) return;
    const pos = mesh.position.clone();
    if (dist(p, pos) < 23) play(breaks ? 3100 : 160, 0.42, 0.46, pos, breaks);
    if (h.visible && dist(h, pos) < 24) noise(h, pos);
    if (breaks) {
      r.used.push(data.id);
      targets.delete(mesh);
      phys.remove(mesh);
      for (let i = 0; i < 7; i++) {
        const bit = box(
          pos.x + Math.random() - 0.5,
          0.03,
          pos.z + Math.random() - 0.5,
          0.12,
          0.04,
          0.16,
          "#92c6b8",
        );
        bit.rotation.y = i;
      }
    }
  });
  function child(
    root: Mesh,
    x: number,
    y: number,
    z: number,
    w: number,
    H: number,
    d: number,
    c: string,
    round = false,
  ) {
    const a = box(x, y, z, w, H, d, c, round);
    a.parent = root;
    return a;
  }
  const lamps: { mesh: Mesh; id: string; flame: Mesh; camp: boolean }[] = [];
  function lamp(x: number, z: number, id: string, camp = false) {
    if (used(id)) return;
    const mesh = box(
      x,
      camp ? 0.19 : 1.39,
      z,
      camp ? 1 : 0.11,
      camp ? 0.24 : 0.8,
      camp ? 0.21 : 0.11,
      wood,
    );
    const flame = fire(x, camp ? 0.68 : 1.98, z, camp ? 1.58 : 1);
    flame.isPickable = false;
    child(
      mesh,
      0,
      camp ? 0.08 : 0.32,
      0,
      camp ? 0.21 : 0.18,
      0.19,
      camp ? 1 : 0.18,
      iron,
    );
    const l = { mesh, id, flame, camp };
    lamps.push(l);
    if (camp) {
      for (let i = 0; i < 9; i++) {
        const a = i * 0.698;
        child(
          mesh,
          0.61 * Math.cos(a),
          -0.04,
          0.61 * Math.sin(a),
          0.34,
          0.3,
          0.34,
          "#544e4b",
          true,
        );
      }
      for (const j of [-1, 1])
        child(mesh, 0, 0.145, 0, 0.97, 0.16, 0.18, "#3d211b").rotation.y =
          j * 0.74;
    } else child(mesh, 0, 0.25, 0, 0.21, 0.08, 0.21, "#ad7541");
    if (!camp)
      target(mesh, "Снять факел", () => {
        r.torch = 90;
        r.used.push(id);
        mesh.setEnabled(false);
        flame.setEnabled(false);
        say("Огонь сдерживает тень");
        play(410, 0.35, 0.64, mesh.position, true);
      });
  }
  const key: Loot = { kind: "Ключ", id: "key" + f };
  function acquire(o: Loot) {
    const i = take(r.bag, o);
    if (i < 0) {
      say("Все восемь слотов заняты");
      return false;
    }
    r.slot = i;
    play(820);
    say(o.kind);
    return true;
  }
  function pickup(o: Loot, x: number, z: number, y = 0.39, toss = false) {
    if (used(o.id)) return;
    const k = o.kind,
      isKey = k === "Ключ",
      small = isKey || k === "Записка";
    const obj = box(
      x,
      y,
      z,
      small ? 0.38 : 0.31,
      small ? 0.055 : 0.4,
      small ? 0.21 : 0.31,
      isKey
        ? "!#ffbb36"
        : k === "Записка"
          ? bone
          : k === "Кувшин"
            ? "#86b6a4"
            : k === "Камень"
              ? "#79767a"
              : gold,
      !small,
    );
    if (isKey) {
      child(obj, -0.16, 0.01, 0, 0.19, 0.085, 0.23, gold, true);
      child(obj, 0.14, 0, 0.09, 0.07, 0.07, 0.13, gold);
    }
    if (k === "Кувшин")
      child(obj, 0, 0.21, 0, 0.15, 0.13, 0.15, "#709a89", true);
    if (k === "Часы") child(obj, 0, 0.03, -0.139, 0.22, 0.23, 0.04, bone, true);
    if (!small) {
      const agg = phys.body(obj, o.id, 0.65, k === "Кувшин");
      if (toss)
        agg.body.setLinearVelocity(
          cam
            .getForwardRay()
            .direction.scale(8)
            .add(new V(0, 1.4, 0)),
        );
    }
    target(obj, "Взять · " + k, () => {
      if (acquire(o)) {
        r.used.push(o.id);
        targets.delete(obj);
        phys.remove(obj);
      }
    });
  }
  const gates: { mesh: Mesh; id: string; toggle: () => void }[] = [];
  function toggle(id: string) {
    if (r.opened.includes(id)) r.opened.splice(r.opened.indexOf(id), 1);
    else r.opened.push(id);
  }
  for (const [i, { x, z }] of m.doors.entries()) {
    const id = "door" + i,
      side = x % 21 !== 0;
    const gate = box(
      x,
      1.67,
      z,
      side ? 0.22 : 2.99,
      3.34,
      side ? 2.99 : 0.22,
      wood,
    );
    for (const j of [-1, 1])
      child(gate, 0, j, 0, side ? 0.29 : 3, 0.17, side ? 3 : 0.29, iron);
    function sync() {
      gate.position.y = r.opened.includes(id) ? 4.85 : 1.67;
    }
    const action = () => {
      toggle(id);
      sync();
      play(112, 0.48, 0.84, gate.position);
    };
    sync();
    gates.push({ mesh: gate, id, toggle: action });
    target(gate, "Открыть дверь", action);
  }
  for (const [i, { x, z }] of m.rooms.entries()) {
    const id = "box" + i;
    if (i === 0) lamp(-2.2, 3.8, "welcome");
    if (i % 4 === 1) {
      const altar = box(x + 2, 0.65, z - 2.8, 1.3, 1.3, 1.1, "#4e4044");
      for (const a of [-0.42, 0, 0.42]) {
        child(altar, a, 0.86, 0, 0.09, 0.43, 0.09, bone);
        fire(x + 2 + a, 1.86, z - 2.8, 0.22);
      }
      phys.body(altar, "altar" + i, 0);
    }
    if (i % 4 === 2) {
      for (let j = 0; j < 4; j++) {
        const barrel = box(
          x + 3.4 - (j % 2) * 0.76,
          0.46,
          z - 1.6 - Math.floor(j / 2) * 0.86,
          0.68,
          0.9,
          0.68,
          wood,
        );
        for (const v of [-0.26, 0.26])
          child(barrel, 0, v, 0, 0.71, 0.07, 0.71, iron);
        phys.body(barrel, "crate" + i + "-" + j, 4);
      }
    }
    const rim = m.cells.has(cell(x - 6, z + 3)) ? 7.04 : 4.04;
    lamp(x - rim, z + 3, "torch" + i);
    if (i % 3 === 0) lamp(x + 2.6, z - 2.6, "camp" + i, true);
    const chest = box(x + 2, 0.45, z + 2.7, 1.43, 0.88, 0.86, wood);
    phys.body(chest, id, 0);
    const lid = child(chest, 0, 0.51, 0, 1.52, 0.17, 0.94, "#945733");
    for (const a of [-0.49, 0.49])
      child(chest, a, 0.05, 0, 0.105, 1, 0.91, iron);
    child(chest, 0, 0.26, -0.46, 0.21, 0.23, 0.07, gold);
    for (let a = -2; a <= 2; a++)
      child(chest, a * 0.31, -0.02, -0.44, 0.024, 0.84, 0.025, "#452617");
    const open = () => r.opened.includes(id);
    const sync = () => {
      lid.rotation.x = open() ? 1.35 : 0;
      lid.position.set(0, open() ? 0.88 : 0.51, open() ? 0.38 : 0);
    };
    sync();
    const inside =
      m.keyRoom === i && m.hidden
        ? key
        : { kind: "Кубок" as const, id: "cup" + f + "-" + i };
    target(
      chest,
      () =>
        !open()
          ? "Открыть сундук"
          : used(inside.id)
            ? "Закрыть сундук"
            : "Взять · " + inside.kind,
      () => {
        if (open() && !used(inside.id)) {
          if (acquire(inside)) r.used.push(inside.id);
        } else {
          toggle(id);
          sync();
          play(198, 0.27, 0.54, chest.position);
        }
      },
    );
    if (i === m.keyRoom && !m.hidden) pickup(key, x - 1.6, z + 2.3);
    if (i === 0 || i === Math.floor(m.rooms.length / 2))
      pickup(
        { kind: "Записка", id: "page" + f + i, text: notes[f] },
        x - 0.62,
        z + 1.85,
        0.56,
      );
    const kind: Item =
      random() < 0.6 ? "Кувшин" : random() < 0.5 ? "Часы" : "Камень";
    pickup({ kind, id: "pot" + f + "-" + i }, x + 1.18, z - 2.3);
    const furniture = box(x - 2.5, 0.51, z - 2, 1.55, 1, 1.1, wood);
    child(furniture, 0, 0.52, 0, 1.65, 0.12, 1.18, "#8e5938");
    for (const y of [-0.21, 0.2])
      child(furniture, 0, y, 0.56, 1.39, 0.33, 0.06, "#482a1d");
    phys.body(furniture, "desk" + i, 20);
    const chair = box(x - 2.2, 0.5, z - 0.8, 0.57, 0.97, 0.55, wood);
    child(chair, 0, 0.54, -0.22, 0.55, 0.42, 0.12, wood);
    phys.body(chair, "chair" + i, 4);
    for (const [obj, mass] of [
      [chair, 4],
      [furniture, 20],
    ] as const)
      target(obj, "Толкнуть", () =>
        phys.active
          .get(obj)
          ?.agg.body.applyImpulse(
            cam.getForwardRay().direction.scale(mass * 3),
            obj.position.add(new V(0, 0.35, 0)),
          ),
      );
    if (i % 3 === 1) {
      const skull = box(x - 2, 0.22, z + 2.5, 0.39, 0.42, 0.42, bone, true);
      for (const a of [-0.09, 0.09])
        child(skull, a, 0, -0.17, 0.12, 0.14, 0.08, iron, true);
      for (let j = 0; j < 7; j++)
        box(x - 2, 0.11, z + 2.83 + j * 0.11, 0.65 - j * 0.05, 0.1, 0.07, bone);
      box(x - 2, 0.017, z + 3, 1.72, 0.026, 1.3, "#491416", true);
    } else if (i % 3 === 2) {
      for (let j = 0; j < 7; j++) {
        const a = (j * Math.PI * 4) / 7;
        box(
          x - 2 + Math.cos(a),
          0.019,
          z + 2.5 + Math.sin(a),
          0.06,
          0.028,
          2.52,
          "#962d1e",
        ).rotation.y = -a + 0.67;
      }
      box(x - 2, 0.57, z + 2.5, 0.78, 1.14, 0.78, iron);
      fire(x - 2, 1.38, z + 2.5, 0.47);
    }
  }
  for (const o of r.drops) pickup(o, o.x, o.z);
  const exit = box(m.exit.x, 1.8, m.exit.z, 3.3, 3.6, 0.47, iron);
  phys.body(exit, "exit", 0);
  for (let i = -2; i <= 2; i++)
    child(exit, i * 0.66, 0, 0, 0.075, 3.6, 0.57, "#65646a");
  for (const i of [-1, 1]) child(exit, 0, i, 0, 3.4, 0.15, 0.61, "#181720");
  child(exit, 0, -0.26, 0, 0.42, 0.55, 0.69, gold);
  target(exit, "Открыть железную дверь", () => {
    if (unlock(r.bag, r.slot)) finish(f === 5 ? "end" : "next");
    else say("Выберите ключ в инвентаре");
  });

  const hand = box(-0.39, -0.39, 0.68, 0.054, 0.56, 0.054, wood);
  hand.parent = cam;
  hand.rotation.z = 0.17;
  child(hand, 0, -0.07, 0, 0.115, 0.14, 0.12, "#a06b50");
  const glow = fire(0, 0.37, 0, 0.43);
  glow.parent = hand;
  const arm = box(0.34, -0.38, 0.54, 0.11, 0.14, 0.52, "#604335");
  arm.parent = cam;
  arm.rotation.x = -0.48;
  child(arm, 0, 0, 0.28, 0.13, 0.14, 0.17, "#b17f62", true);
  const held = child(arm, 0, 0.07, 0.35, 0.08, 0.2, 0.08, gold);
  const lights = [A.light(), A.light(), A.light()];
  const torch = A.light();
  if (ui.quality === 2) {
    const shadows = new ShadowGenerator(512, torch);
    for (const mesh of phys.active.keys()) shadows.addShadowCaster(mesh);
  }
  const black = "!#010102";
  const shade = box(0, 1.35, 0, 0.59, 1.13, 0.37, black, true);
  child(shade, 0, 0.72, 0, 0.38, 0.53, 0.42, black, true);
  for (const j of [-1, 1]) {
    child(shade, j * 0.088, 0.75, -0.19, 0.079, 0.044, 0.057, "!#ff0011", true);
    child(shade, j * 0.139, -0.78, 0, 0.19, 1.24, 0.21, black, true);
    child(
      shade,
      j * 0.36,
      -0.18,
      0,
      0.155,
      1.38,
      0.17,
      black,
      true,
    ).rotation.z = j * 0.115;
  }
  const smoke = Array.from({ length: 11 }, () =>
    box(0, 0, 0, 0.56, 0.53, 0.5, "#14121a", true),
  );
  let cloud = 0;
  const ghost = box(0, 1.5, 0, 2.4, 3, 0.1, black);
  for (let i = 0; i < 5; i++) {
    const a = 1 - i * 0.17;
    for (const j of [-1, 1])
      child(ghost, a * j, 0, -0.07, 0.06, 2.7 * a, 0.03, "!#55454a");
    child(ghost, 0, a * 1.35, -0.07, a * 2, 0.05, 0.03, "!#55454a");
  }
  ghost.setEnabled(false);
  let illusion = 0;
  function event() {
    const rear = { x: p.x - 3 * Math.sin(p.yaw), z: p.z - 3 * Math.cos(p.yaw) };
    play(1350, 0.38, 1.6, rear, true);
    if (f < 3) return;
    const door = gates.find(
      (g) =>
        r.opened.includes(g.id) &&
        dist(g.mesh.position, p) > 2 &&
        dist(g.mesh.position, p) < 21,
    );
    const lamp = lamps.find(
      (l) => !l.camp && !used(l.id) && dist(p, l.mesh.position) < 11,
    );
    const obj = [...phys.active].find(([mesh]) => dist(p, mesh.position) < 9);
    switch (Math.floor(Math.random() * 4)) {
      case 0:
        if (door) {
          door.toggle();
          return;
        }
        break;
      case 1:
        if (lamp) {
          r.used.push(lamp.id);
          lamp.mesh.setEnabled(false);
          lamp.flame.setEnabled(false);
          return;
        }
        break;
      case 2:
        if (obj) {
          obj[1].agg.body.setLinearVelocity(new V(3, 1, 1));
          return;
        }
        break;
    }
    play(99, 0.5, 0.31, rear);
    play(94, 0.45, 0.32, rear, false, 0.35);
    const hit = s.pickWithRay(cam.getForwardRay(14), (a) => a.name === "stone");
    if (
      hit?.pickedPoint &&
      hit.pickedPoint.y > 0.3 &&
      hit.pickedPoint.y < 3.6
    ) {
      const v = hit.pickedPoint;
      ghost.position
        .set(v.x, 1.5, v.z)
        .subtractInPlace(cam.getForwardRay().direction.scale(0.22));
      ghost.rotation.y = (Math.round(p.yaw / (Math.PI / 2)) * Math.PI) / 2;
      illusion = 8;
      ghost.setEnabled(true);
    }
  }
  function free(x: number, z: number) {
    for (const a of [-0.3, 0.3])
      for (const b of [-0.3, 0.3])
        if (!m.cells.has(cell(x + a, z + b))) return false;
    const q = { x, z };
    for (const g of gates)
      if (
        !r.opened.includes(g.id) &&
        dist(q, g.mesh.position) < 2 &&
        (g.mesh.intersectsPoint(new V(x, 1, z)) ||
          g.mesh.intersectsPoint(new V(x + 0.09, 1, z + 0.09)) ||
          g.mesh.intersectsPoint(new V(x - 0.09, 1, z - 0.09)))
      )
        return false;
    for (const [mesh] of targets) {
      if (!mesh.isEnabled() || dist(mesh.position, q) > 2.35) continue;
      if (
        mesh.intersectsPoint(new V(x, 0.7, z)) ||
        mesh.intersectsPoint(new V(x, 1.38, z))
      )
        return false;
    }
    for (const room of m.rooms)
      if (
        Math.abs(Math.abs(room.x - x) - 3.65) < 0.55 &&
        Math.abs(Math.abs(room.z - z) - 3.65) < 0.55
      )
        return false;
    return true;
  }
  let focus: ReturnType<typeof targets.get>,
    clock = 0;
  function update(dt: number, x: number, z: number, sprint: boolean) {
    r.time += dt;
    r.torch = Math.max(0, r.torch - dt);
    const step = move(p, x, z, sprint, dt, free);
    if (step) {
      play(147, 0.12 * step, 0.22);
      play(440, 0.13, 0.18, undefined, true);
      if (step === 2 && h.listen < 1) noise(h, p, 1);
      if (f >= 2 && Math.random() < 0.14)
        play(132, 0.35, 0.29, { x: p.x - 2, z: p.z - 2 }, false, 0.37);
    }
    cam.position.set(
      p.x,
      1.58 + (ui.bob ? 0.036 * Math.sin(p.stride * Math.PI * 2) : 0),
      p.z,
    );
    cam.rotation.set(p.pitch, p.yaw, 0);
    cam.getViewMatrix(true);
    hand.setEnabled(r.torch > 0);
    hand.position.y = -0.39 + 0.015 * Math.sin(r.time * 3);
    held.setEnabled(!!r.bag[r.slot]);
    torch.position.copyFrom(cam.position);
    torch.position.y += 0.21;
    const flicker =
      1 + 0.07 * Math.sin(r.time * 23) + 0.09 * Math.sin(r.time * 13);
    torch.intensity =
      r.torch > 0
        ? flicker * (r.torch < 10 ? 0.7 + 0.5 * Math.sin(r.time * 9) : 1.55)
        : 0.21;
    A.flame.setFloat("time", r.time);
    const near = lamps
      .filter((l) => !used(l.id))
      .sort((a, b) => dist(p, a.mesh.position) - dist(p, b.mesh.position));
    lights.forEach((v, i) => {
      const l = near[i];
      v.intensity = l ? flicker * (l.camp ? 2.45 : 1.55) : 0;
      if (l) v.position.copyFrom(l.flame.position);
    });
    if (near[0] && Math.random() < dt * 4)
      play(1600, 0.14, 0.12, near[0].mesh.position, true);
    const action = tick(h, m, p, r.torch, dt);
    if (action === "death") {
      finish("dead");
      return;
    }
    if (action === "smoke") {
      cloud = 1.3;
      play(607, 0.6, 1, h, true);
    }
    if (action === "appear") play(72, 0.4, 1.7, h);
    shade.setEnabled(h.visible);
    shade.position.set(h.x, 1.35, h.z);
    shade.rotation.y = Math.atan2(h.x - p.x, h.z - p.z);
    cloud -= dt;
    smoke.forEach((v, i) => {
      v.setEnabled(cloud > 0);
      if (cloud > 0) {
        v.position.set(
          h.x + 0.32 * Math.sin(i * 3 + cloud),
          i * 0.17 + 1.6 - cloud,
          h.z + 0.37 * Math.cos(i),
        );
        v.scaling.setAll(cloud);
      }
    });
    if ((h.event -= dt) < 0) {
      event();
      h.event = 12 + Math.random() * 27;
    }
    if ((illusion -= dt) < 0 || dist(ghost.position, p) < 2.1)
      ghost.setEnabled(false);
    audio.update(p, dt, h.visible && dist(h, p) < 7);
    if ((clock -= dt) <= 0) {
      clock = 0.095;
      const hit = s.pickWithRay(
        cam.getForwardRay(3.35),
        (a) =>
          a.name === "stone" ||
          targets.has(a as Mesh) ||
          (!!a.parent && targets.has(a.parent as Mesh)),
      );
      const mesh = hit?.pickedMesh as Mesh | null;
      focus = mesh
        ? (targets.get(mesh) ?? targets.get(mesh.parent as Mesh))
        : undefined;
      ui.hint = focus?.label() ?? "";
    }
    s.render();
  }
  function drop(toss: boolean) {
    const o = r.bag[r.slot];
    if (!o) return;
    const dir = cam.getForwardRay().direction;
    const q = { x: p.x + dir.x * 0.84, z: p.z + dir.z * 0.84 };
    if (!free(q.x, q.z) || !line(m, p, q)) {
      say("Недостаточно места");
      return;
    }
    const item = { ...o, ...q, id: "drop" + f + "-" + r.serial++ };
    r.drops.push(item);
    r.bag[r.slot] = null;
    pickup(
      item,
      q.x,
      q.z,
      o.kind === "Ключ" || o.kind === "Записка" ? 0.31 : 1.29,
      toss,
    );
  }
  return {
    update,
    drop,
    interact() {
      focus?.act();
      focus = undefined;
      clock = 0;
    },
    snapshot() {
      r.bodies = phys.snapshot();
    },
  };
}
