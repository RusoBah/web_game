import { engine } from "./engine";
import { sound } from "./audio";
import { world } from "./world";
import { loadPhysics } from "./physics";
import { look } from "./player";
import { save, read } from "./save";
import { fresh, type UI, type Run } from "./state";
export async function client(canvas: HTMLCanvasElement, u: UI) {
  const e = engine(canvas),
    audio = sound(),
    api = await loadPhysics();
  let r: Run,
    level: ReturnType<typeof world> | undefined,
    view: ReturnType<typeof e.level> | undefined;
  let lockLost = 0,
    timer = 0,
    checkpoint = 0;
  const keys = new Set<string>(),
    stick = { x: 0, z: 0 },
    touch = matchMedia("(pointer:coarse)").matches;
  function say(msg: string) {
    u.msg = msg;
    timer = 3;
  }
  function persist() {
    if (level && r && !["dead", "end", "menu", "loading"].includes(u.mode)) {
      level.snapshot();
      void save(r)
        .then(() => (u.saved = true))
        .catch(() => say("Сохранение недоступно"));
    }
  }
  function mode(name: string) {
    keys.clear();
    stick.x = stick.z = 0;
    u.mode = name;
    if (name === "play") {
      void audio.ctx.resume();
      if (!touch && document.pointerLockElement !== canvas)
        canvas.requestPointerLock()?.catch(() => {});
    } else {
      document.exitPointerLock?.();
      void audio.ctx.suspend();
      persist();
    }
  }
  function finish(name: string) {
    if (name === "next") {
      const next = fresh(r.seed, r.floor + 1);
      next.bag = r.bag;
      next.torch = r.torch;
      next.slot = r.slot;
      start(next);
      return;
    }
    mode(name);
    u.saved = false;
    void save(null).catch(() => say("Ошибка сброса"));
  }
  function start(data: Run) {
    keys.clear();
    stick.x = stick.z = 0;
    u.mode = "loading";
    u.msg = "";
    u.hint = "";
    requestAnimationFrame(() => {
      try {
        view?.scene.dispose();
        level = undefined;
        r = data;
        e.gpu.setHardwareScalingLevel([1.7, 1.15, 1][u.quality]);
        view = e.level(r.floor);
        level = world(view.scene, view.camera, api, r, u, audio, say, finish);
        u.bag = r.bag;
        u.slot = r.slot;
        mode("play");
        persist();
        say(r.floor === 1 ? "Выход внизу. Найдите ключ." : "Снова темно.");
      } catch (err) {
        console.error(err);
        mode("error");
      }
    });
  }
  function select(i: number) {
    r.slot = u.slot = i;
    say(r.bag[i]?.kind ?? "Пусто");
  }
  async function action(key: string) {
    if (key === "new" || key === "load") {
      void audio.ctx.resume();
      const data = key === "new" ? fresh() : await read();
      if (data) start(data);
      return;
    }
    if (key === "menu") {
      persist();
      mode("menu");
      return;
    }
    if (key === "resume") {
      mode("play");
      return;
    }
    if (!level) return;
    if (
      key === "Escape" &&
      u.mode === "pause" &&
      performance.now() - lockLost < 320
    )
      return;
    if (key === "Escape" || key === "pause") {
      mode(u.mode === "play" ? "pause" : "play");
      return;
    }
    if (key === "Tab" || key === "KeyI") {
      mode(u.mode === "bag" ? "play" : "bag");
      return;
    }
    if (!["bag", "play"].includes(u.mode)) return;
    if (key.startsWith("Digit")) select(+key.slice(-1) - 1);
    if (key === "KeyE" && u.mode === "play") level.interact();
    if (key === "KeyG") level.drop(false);
    if (key === "use") {
      const held = r.bag[r.slot];
      if (held?.kind === "Записка") {
        u.text = held.text ?? "";
        mode("note");
      } else if (!held || held.kind === "Ключ") {
        if (u.mode === "bag") mode("play");
        level.interact();
      } else level.drop(true);
    }
    u.slot = r.slot;
    u.bag = r.bag.slice();
    persist();
  }
  const controller = new AbortController(),
    opts = { signal: controller.signal };
  window.addEventListener(
    "keydown",
    (ev) => {
      if (!["play", "bag", "pause", "note"].includes(u.mode)) return;
      if (ev.code === "Tab") ev.preventDefault();
      if (ev.repeat) return;
      keys.add(ev.code);
      if (/^(Digit[1-8]|Escape|Tab|KeyI|KeyE|KeyG)$/.test(ev.code))
        void action(ev.code);
    },
    opts,
  );
  window.addEventListener("keyup", (ev) => keys.delete(ev.code), opts);
  window.addEventListener(
    "blur",
    () => {
      if (u.mode === "play") mode("pause");
    },
    opts,
  );
  window.addEventListener("pagehide", persist, opts);
  document.addEventListener(
    "visibilitychange",
    () => {
      if (document.hidden && u.mode === "play") mode("pause");
    },
    opts,
  );
  document.addEventListener(
    "pointerlockchange",
    () => {
      if (!document.pointerLockElement && u.mode === "play" && !touch) {
        lockLost = performance.now();
        mode("pause");
      }
    },
    opts,
  );
  window.addEventListener(
    "mousemove",
    (ev) => {
      if (document.pointerLockElement === canvas && u.mode === "play")
        look(r.p, ev.movementX * 0.002 * u.sens, ev.movementY * 0.002 * u.sens);
    },
    opts,
  );
  canvas.addEventListener(
    "mousedown",
    () => {
      if (u.mode !== "play" || touch) return;
      if (!document.pointerLockElement) mode("play");
      else void action("use");
    },
    opts,
  );
  function drag(ev: PointerEvent, kind: string) {
    const el = ev.currentTarget as HTMLElement;
    el.setPointerCapture(ev.pointerId);
    let x = ev.clientX,
      y = ev.clientY;
    if (kind === "run") keys.add("ShiftLeft");
    el.onpointermove = (a) => {
      const dx = a.clientX - x,
        dy = a.clientY - y;
      if (kind === "look") {
        look(r.p, dx * 0.005 * u.sens, dy * 0.005 * u.sens);
        x = a.clientX;
        y = a.clientY;
      }
      if (kind === "move") {
        stick.x = dx / 42;
        stick.z = -dy / 42;
      }
    };
    el.onlostpointercapture = () => {
      el.onpointermove = null;
      if (kind === "move") stick.x = stick.z = 0;
      if (kind === "run") keys.delete("ShiftLeft");
    };
  }
  e.loop((dt) => {
    if (u.mode !== "play" || !level) return;
    audio.master.gain.value = u.volume;
    if ((timer -= dt) < 0) u.msg = "";
    level.update(
      dt,
      stick.x + Number(keys.has("KeyD")) - Number(keys.has("KeyA")),
      stick.z + Number(keys.has("KeyW")) - Number(keys.has("KeyS")),
      keys.has("ShiftLeft"),
    );
    if ((checkpoint -= dt) < 0) {
      persist();
      checkpoint = 2;
    }
  });
  return {
    action,
    select,
    drag,
    dispose() {
      controller.abort();
      e.dispose();
      void audio.ctx.close();
    },
  };
}
