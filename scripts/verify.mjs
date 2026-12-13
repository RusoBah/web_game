import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { once } from "node:events";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
registerHooks({
  resolve(name, context, next) {
    return next(name === "./player" ? "./player.ts" : name, context);
  },
});
const { dungeon } = await import("../app/game/dungeon.ts");
const server = spawn(process.execPath, [".output/server/index.mjs"], {
  env: { ...process.env, PORT: "3189", HOST: "127.0.0.1" },
});
let browser;
try {
  await once(server.stdout, "data");
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
    args: ["--enable-unsafe-swiftshader"],
  });
  let errors = 0;
  const home = "http://127.0.0.1:3189/";
  const page = await browser.newPage({ viewport: { width: 920, height: 620 } });
  function check(p) {
    p.setDefaultTimeout(10500);
    p.on("pageerror", (e) => {
      if (errors++ < 4) console.error(e.message);
    });
    p.on("console", (m) => {
      if (m.type() === "error" && errors++ < 4)
        console.error(m.text().slice(-300));
    });
  }
  check(page);
  async function state(data, pageRef = page) {
    return pageRef.evaluate(async (data) => {
      const db = await new Promise((resolve) => {
        const a = indexedDB.open("nizhe");
        a.onsuccess = () => resolve(a.result);
      });
      return new Promise((resolve) => {
        const t = db.transaction("runs", "readwrite"),
          s = t.objectStore("runs");
        if (data) s.put(data, "current");
        const q = s.get("current");
        t.oncomplete = () => {
          db.close();
          resolve(q.result);
        };
      });
    }, data);
  }
  async function load(data) {
    await page.goto("about:blank");
    await page.goto(home);
    await page.getByText("Начать спуск").waitFor();
    await state(data);
    await page.reload();
    await page.getByText("Начать спуск").waitFor();
    await page.getByText("Продолжить").click();
    if (data.torch || data.floor !== 5 || !data.h.visible)
      await page.locator(".hud").waitFor();
  }
  async function pause() {
    await page.keyboard.press("Tab");
    await page.locator(".slots").waitFor();
    return state();
  }
  await page.goto(home);
  await page.getByText("Начать спуск").click();
  await page.locator(".hud").waitFor();
  await page.keyboard.down("w");
  await page.waitForTimeout(1400);
  await page.keyboard.up("w");
  let r = await pause();
  assert(r.p.z > 0);
  const initial = structuredClone(r);
  Object.assign(initial.p, { x: -2.2, z: 1.9, yaw: 0, pitch: 0.1 });
  await load(initial);
  await page.getByText("Снять факел", { exact: false }).waitFor();
  await page.keyboard.press("e");
  let carried = await pause();
  assert(carried.torch > 85);
  const pot = carried.bodies.find((b) => b.id === "pot1-0");
  assert(pot && pot.pos[1] > 0 && pot.pos[1] < 0.5);
  Object.assign(carried.p, {
    x: pot.pos[0],
    z: pot.pos[2] + 2,
    yaw: Math.PI,
    pitch: 0.61,
  });
  await load(carried);
  await page.locator(".hint").filter({ hasText: "Взять" }).waitFor();
  await page.keyboard.press("e");
  carried = await pause();
  assert(carried.bag[carried.slot]);
  Object.assign(carried.p, { x: 0, z: 0, pitch: -0.23, yaw: 0 });
  await load(carried);
  await page.mouse.click(460, 310);
  await page.waitForTimeout(500);
  carried = await pause();
  assert(!carried.bag[carried.slot]);
  assert(carried.drops.length === 1);
  console.log("Torch, physics and throwing OK");
  let first = structuredClone(r);
  for (let f = 1; f <= 5; f++) {
    assert.equal(r.floor, f);
    if (f === 5) first = structuredClone(r);
    const m = dungeon(r.seed, f),
      room = m.rooms[m.keyRoom];
    Object.assign(r.p, {
      x: room.x + (m.hidden ? 2 : -1.6),
      z: room.z + 0.45,
      yaw: 0,
      pitch: m.hidden ? 0.47 : 0.574,
    });
    r.h.wait = 45;
    await load(r);
    if (m.hidden) {
      await page.getByText("Открыть сундук", { exact: false }).waitFor();
      await page.keyboard.press("e");
    }
    await page.getByText("Взять · Ключ", { exact: false }).waitFor();
    await page.keyboard.press("e");
    r = await pause();
    assert.equal(r.bag[r.slot]?.kind, "Ключ");
    Object.assign(r.p, { x: m.exit.x, z: m.exit.z - 2.2, yaw: 0, pitch: 0 });
    await load(r);
    await page.getByText("Открыть железную дверь", { exact: false }).waitFor();
    await page.keyboard.press("e");

    if (f === 5) {
      await page.getByText("Пробуждение").waitFor();
      assert.equal(await state(), undefined);
    } else {
      await page.getByText("Снова темно.").waitFor();
      r = await pause();
    }
    console.log("Floor", f, m.hidden ? "chest" : "floor", "OK");
  }
  first.torch = 32;
  Object.assign(first.h, {
    visible: true,
    x: first.p.x,
    z: first.p.z + 0.35,
    life: 2,
  });
  await load(first);
  await page.waitForTimeout(1100);
  r = await pause();
  assert(r.torch < 32 && r.torch > 20 && r.h.visible && r.h.life > 2);
  assert.equal(r.bodies.length, first.bodies.length);
  assert.equal(r.p.x, first.p.x);
  assert.equal(r.p.z, first.p.z);
  assert.equal(r.bag.length, 8);
  r.torch = 0;
  await load(r);
  await page.getByText("Огонь погас").waitFor();
  assert.equal(await state(), undefined);
  console.log("Protection and death OK");
  await page.close();
  const mobile = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  check(mobile);
  await mobile.goto(home);
  await mobile.getByText("Начать спуск").tap();
  await mobile.locator(".pad").waitFor();
  const session = await mobile.context().newCDPSession(mobile);
  const send = (type, touchPoints) =>
    session.send("Input.dispatchTouchEvent", { type, touchPoints });
  await send("touchStart", [
    { x: 78, y: 714, id: 1 },
    { x: 254, y: 417, id: 2 },
  ]);
  await send("touchMove", [
    { x: 78, y: 650, id: 1 },
    { x: 324, y: 417, id: 2 },
  ]);
  await mobile.waitForTimeout(1700);
  await send("touchEnd", []);
  await mobile.locator(".bag").tap();
  await mobile.locator(".slots").waitFor();
  const saved = await state(null, mobile);
  assert(saved.p.z > 0 && saved.p.yaw > 0);
  assert.equal(errors, 0);
  console.log("Mobile OK");
} finally {
  await browser?.close();
  server.kill();
}
