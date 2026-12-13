<script setup lang="ts">
import { uiState } from "./game/state";
import { read } from "./game/save";
import type { client } from "./game/client";
const u = reactive(uiState()),
  screen = ref<HTMLCanvasElement>(),
  ready = ref(false),
  settings = ref(false);
let game: Awaited<ReturnType<typeof client>>;
onMounted(async () => {
  try {
    const cfg = JSON.parse(localStorage.getItem("prefs") || "{}");
    u.volume = cfg.volume ?? 0.55;
    u.sens = cfg.sens ?? 1;
    u.bob = cfg.bob ?? true;
    u.quality = cfg.quality ?? (matchMedia("(pointer:coarse)").matches ? 0 : 1);
    u.saved = !!(await read().catch(() => null));
    game = await (await import("./game/client")).client(screen.value!, u);
    ready.value = true;
  } catch (e) {
    console.error(e);
    u.mode = "error";
  }
});
onBeforeUnmount(() => game?.dispose());
function act(key: string) {
  settings.value = false;
  void game.action(key);
}
function prefs() {
  settings.value = !settings.value;
  const { volume, sens, quality, bob } = u;
  localStorage.setItem("prefs", JSON.stringify({ volume, sens, quality, bob }));
}
</script>
<template>
  <canvas ref="screen" />
  <div v-if="u.mode === 'play'" class="vignette" />
  <div v-if="u.mode === 'play'" class="hud">
    <b class="dot">·</b>
    <div class="hint">
      {{ u.hint }}<small v-if="u.hint" class="pc"> [ E ]</small>
    </div>
    <p class="msg">{{ u.msg }}</p>
    <div class="touch">
      <div class="look" @pointerdown="game.drag($event, 'look')" />
      <button class="pad" @pointerdown="game.drag($event, 'move')">✥</button>
      <button class="run" @pointerdown="game.drag($event, 'run')">Бег</button>
      <button class="use" @click="act('use')">В руке</button>
      <button class="grab" @click="act('KeyE')">Действие</button>
      <button class="bag" @click="act('Tab')">Сумка</button>
      <button class="pause" @click="act('pause')">Ⅱ</button>
    </div>
  </div>
  <main v-else :class="{ home: u.mode === 'menu', ending: u.mode === 'end' }">
    <div v-if="u.mode === 'menu'" class="vista">
      <svg viewBox="0 0 900 900" preserveAspectRatio="xMidYMid slice">
        <defs>
          <radialGradient id="mist">
            <stop stop-color="#aa6040" />
            <stop offset="1" stop-color="#160f12" />
          </radialGradient>
          <linearGradient id="slab" x2="0" y2="1">
            <stop stop-color="#4c3630" />
            <stop offset="1" stop-color="#100e10" />
          </linearGradient>
          <radialGradient id="torch">
            <stop stop-color="#ffae4d" stop-opacity=".85" />
            <stop offset="1" stop-color="#f75013" stop-opacity="0" />
          </radialGradient>
        </defs>
        <rect width="900" height="900" fill="url(#mist)" />
        <g
          v-for="i in 5"
          :key="i"
          :transform="
            'translate(456 545) scale(' +
            (1.6 - i * 0.242) +
            ') translate(-456 -545)'
          "
        >
          <path
            d="M-250 -400H1180V1100H-250Z M256 800V370Q256 230 456 94Q656 230 656 370V800Z"
            fill-rule="evenodd"
            :fill="
              ['', '#0b0b0d', '#1b1618', '#291c1c', '#392422', '#532e24'][i]
            "
          />
          <path
            d="M245 800V370Q245 218 456 80Q667 218 667 370V800"
            stroke="url(#slab)"
            stroke-width="37"
            fill="none"
            stroke-dasharray="67 3"
          />
          <path
            d="M256 800V370Q256 230 456 94Q656 230 656 370V800"
            stroke="#996144"
            opacity=".43"
            stroke-width="4"
            fill="none"
          />
          <g
            v-for="a in [-1, 1]"
            :key="a"
            :transform="'translate(' + (456 + a * 229) + ' 0)'"
          >
            <path d="M-39 347H39V760H-39Z" fill="url(#slab)" />
            <rect
              v-for="j in 7"
              :key="j"
              x="-43"
              :y="348 + j * 56"
              width="86"
              height="6"
              fill="#140f12"
            />
            <path d="M-58 340H58L42 380H-42Z" fill="#43312c" />
          </g>
        </g>
        <path d="M421 600L430 503Q450 472 482 501L493 600Z" fill="#100e10" />
        <ellipse cx="456" cy="480" rx="17" ry="23" fill="#100e10" />
        <path d="M445 478h6m10 0h6" stroke="#ff2e11" stroke-width="2.8" />
        <path d="M0 900L385 552H525L900 900Z" fill="#120f12" />
        <rect
          v-for="j in 17"
          :key="j"
          :x="377 - j * j * 1.6"
          :y="550 + j * j * 1.4"
          :width="158 + j * j * 3.2"
          :height="3 + j * 2.9"
          fill="url(#slab)"
          stroke="#100d0e"
        />
        <g v-for="x in [130, 782]" :key="x">
          <circle :cx="x" cy="434" r="189" fill="url(#torch)" class="burn" />
          <path
            :transform="'translate(' + x + ' 440)'"
            d="M-7 0L-3 84H4L8 0Z"
            fill="#1a1011"
          />
          <path
            :transform="'translate(' + x + ' 440)'"
            d="M0 4Q-24 -6 0 -59Q1 -29 12 -23Q19 3 0 4"
            fill="#ffd47a"
            class="burn"
          />
        </g>
      </svg>
    </div>
    <section v-if="settings">
      <h2>Настройки</h2>
      <label
        >Громкость
        <input
          v-model.number="u.volume"
          type="range"
          min="0"
          max="1"
          step=".05"
      /></label>
      <label
        >Обзор
        <input
          v-model.number="u.sens"
          type="range"
          min=".25"
          max="3"
          step=".05"
      /></label>
      <label
        >Качество
        <select v-model.number="u.quality">
          <option value="0">Низкое</option>
          <option value="1">Среднее</option>
          <option value="2">Высокое</option>
        </select></label
      >
      <label>Покачивание <input v-model="u.bob" type="checkbox" /></label>
      <small>Качество изменится при загрузке этажа</small
      ><button @click="prefs">Назад</button>
    </section>
    <section v-else-if="u.mode === 'menu'">
      <div class="mark">───　◇　───</div>
      <h1>НИЖЕ</h1>
      <p class="tag">Выход где-то внизу</p>
      <button v-if="u.saved && ready" class="primary" @click="act('load')">
        Продолжить
      </button>
      <button
        :disabled="!ready"
        :class="{ primary: !u.saved }"
        @click="act('new')"
      >
        {{ ready ? "Начать спуск" : "Загрузка…" }}
      </button>
      <button @click="prefs">Настройки</button>
      <details>
        <summary>Управление</summary>
        <p>
          WASD — идти · Shift — бег · E — взаимодействие · 1–8 — выбор · ЛКМ —
          применить или бросить · G — положить · Tab — сумка · Esc — пауза
        </p>
        <p>
          На телефоне ведите пальцем слева для движения и справа для обзора.
        </p>
      </details>
    </section>
    <section v-else-if="u.mode === 'pause'">
      <h2>Пауза</h2>
      <button class="primary" @click="act('resume')">Продолжить</button
      ><button @click="prefs">Настройки</button
      ><button @click="act('menu')">В меню</button>
    </section>
    <section v-else-if="u.mode === 'bag'">
      <h2>Инвентарь</h2>
      <div class="slots">
        <button
          v-for="(o, i) in u.bag"
          :key="i"
          :class="{ primary: i === u.slot }"
          @click="game.select(i)"
        >
          {{ i + 1 }} · {{ o?.kind || "—" }}
        </button>
      </div>
      <button @click="act('use')">Применить / бросить</button
      ><button @click="act('KeyG')">Положить</button
      ><button @click="act('resume')">Закрыть</button>
    </section>
    <section v-else-if="u.mode === 'note'">
      <h2>Записка</h2>
      <p>{{ u.text }}</p>
      <button @click="act('resume')">Закрыть</button>
    </section>
    <section v-else-if="u.mode === 'error'">
      <h2>Не удалось загрузить игру</h2>
      <p>Проверьте доступность WebGL 2 и обновите страницу.</p>
    </section>
    <section v-else-if="u.mode === 'loading'">Спуск…</section>
    <section v-else>
      <h2>{{ u.mode === "dead" ? "Огонь погас" : "Пробуждение" }}</h2>
      <p>
        {{
          u.mode === "dead"
            ? "Тень настигла вас."
            : "На подушке — пепел. За окном уже светло."
        }}
      </p>
      <button @click="act('menu')">В меню</button>
    </section>
  </main>
</template>
<style>
.vignette {
  position: fixed;
  inset: 0;
  pointer-events: none;
  background: radial-gradient(
    ellipse,
    transparent 46%,
    #0a040659 85%,
    #060205a8
  );
}
* {
  box-sizing: border-box;
  touch-action: none;
}
body {
  margin: 0;
  background: #09090b;
  color: #f5e3c9;
  font:
    17px/1.5 Georgia,
    serif;
  user-select: none;
}
canvas,
main,
.hud {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  outline: none;
}
main {
  display: grid;
  place-items: center;
  background: #09090bdd;
  overflow: auto;
}
main.home {
  justify-items: start;
  padding-left: 11vw;
  background: #09090b;
}
section {
  width: min(355px, 90vw);
  position: relative;
  text-align: center;
  padding: 20px 0;
  touch-action: pan-y;
}
section * {
  touch-action: pan-y;
}
.vista {
  position: absolute;
  inset: 0 0 0 27%;
  overflow: hidden;
}
.vista:after {
  content: "";
  position: absolute;
  inset: 0;
  background:
    linear-gradient(90deg, #09090b, transparent 52%),
    radial-gradient(ellipse, transparent 20%, #09090bbc 89%);
}
svg {
  width: 100%;
  height: 100%;
}
.burn {
  animation: pulse 0.21s infinite alternate;
}
@keyframes pulse {
  to {
    opacity: 0.68;
  }
}
.mark {
  color: #c77a46;
}
h1 {
  font-size: clamp(54px, 7vw, 100px);
  letter-spacing: 0.13em;
  margin: 8px 0;
  line-height: 1.2;
  font-weight: 400;
  text-indent: 0.13em;
}
h2 {
  font-weight: 400;
  letter-spacing: 4px;
}
.tag,
summary,
button {
  letter-spacing: 0.13em;
}
.tag {
  color: #c39872;
  margin: 0 0 3em;
  font-style: italic;
}
button,
summary,
select {
  cursor: pointer;
  background: #100e10aa;
  color: inherit;
  border: 1px solid #aa876255;
  font: inherit;
  padding: 12px;
  display: block;
  width: 100%;
  margin: 10px 0;
}
button:hover,
summary:hover {
  border-color: #e6b778;
}
.primary {
  background: #bd7035;
  color: #100d0b;
  border-color: #efbb78;
}
summary {
  border: none;
  color: #b29c88;
}
label {
  display: flex;
  justify-content: space-between;
  margin: 18px 0;
}
select {
  width: auto;
  margin: 0;
  padding: 3px;
}
input {
  accent-color: #c78245;
}
.slots {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
}
.slots button {
  margin: 0;
}
.hud {
  pointer-events: none;
  text-shadow: 0 1px 5px black;
}
.dot,
.hint,
.msg {
  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  white-space: nowrap;
}
.dot {
  font-size: 28px;
}
.hint {
  top: 60%;
}
.msg {
  top: 12%;
  text-align: center;
  white-space: normal;
  width: 80%;
}
.touch {
  display: none;
}
.ending {
  background: linear-gradient(115deg, #fff1ce, #877663);
  color: #281c17;
}
.ending button {
  color: white;
}
@media (pointer: coarse) {
  .pc {
    display: none;
  }
  .touch {
    display: block;
    pointer-events: auto;
  }
  .touch > * {
    position: absolute;
    width: auto;
    border-radius: 32px;
    font: 14px sans-serif;
  }
  .touch .look {
    inset: 0 0 0 32%;
    border-radius: 0;
  }
  .pad {
    left: 6%;
    bottom: 8%;
    width: 108px;
    height: 108px;
    border-radius: 55px;
    font-size: 32px;
    background: #ffffff14;
  }
  .run {
    bottom: 42%;
    left: 6%;
  }
  .grab {
    right: 4%;
    bottom: 22%;
  }
  .use {
    right: 22%;
    bottom: 4%;
  }
  .bag {
    left: 4%;
    top: 2%;
  }
  .pause {
    right: 4%;
    top: 2%;
  }
}
@media (max-width: 750px) {
  main.home {
    justify-items: center;
    padding: 0;
  }
  .vista {
    inset: 0;
    opacity: 0.62;
  }
  .home section {
    background: #09090b85;
  }
  .tag {
    margin-bottom: 28px;
  }
}
@media (max-height: 560px) {
  h1 {
    font-size: 44px;
  }
  .tag,
  h2 {
    margin: 5px;
  }
  .mark {
    display: none;
  }
  button,
  summary {
    padding: 7px;
    margin: 6px 0;
  }
  section {
    padding: 6px 0;
  }
}
</style>
