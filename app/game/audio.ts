import type { Point, Player } from "./player";
export function sound() {
  const ctx = new AudioContext(),
    master = ctx.createGain(),
    echo = ctx.createDelay(),
    fade = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  echo.delayTime.value = 0.21;
  fade.gain.value = 0.28;
  echo.connect(fade);
  fade.connect(echo);
  fade.connect(master);
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate),
    data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const hum = ctx.createOscillator(),
    low = ctx.createGain();
  low.gain.value = 0.042;
  hum.frequency.value = 47;
  hum.connect(low);
  low.connect(master);
  hum.start();
  function play(
    f: number,
    volume = 0.2,
    duration = 0.24,
    pos?: Point,
    noise = false,
    delay = 0,
  ) {
    const t = ctx.currentTime + delay,
      amp = ctx.createGain(),
      pan = ctx.createPanner();
    pan.panningModel = "equalpower";
    pan.refDistance = 2.8;
    if (pos) {
      pan.positionX.value = pos.x;
      pan.positionZ.value = pos.z;
      pan.connect(master);
      pan.connect(echo);
      amp.connect(pan);
    } else amp.connect(master);
    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.linearRampToValueAtTime(volume, t + duration * 0.12);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    if (noise) {
      const source = ctx.createBufferSource(),
        filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = f;
      source.buffer = buffer;
      source.connect(filter);
      filter.connect(amp);
      source.start(t);
      source.stop(t + duration);
    } else {
      const osc = ctx.createOscillator();
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 0.51, t + duration);
      osc.connect(amp);
      osc.start(t);
      osc.stop(t + duration);
    }
  }
  let breath = 0;
  function update(p: Player, dt: number, danger: boolean) {
    const l = ctx.listener;
    l.setPosition(p.x, 0, p.z);
    l.setOrientation(Math.sin(p.yaw), 0, Math.cos(p.yaw), 0, 1, 0);
    low.gain.setTargetAtTime(danger ? 0.13 : 0.028, ctx.currentTime, 0.25);
    breath -= dt;
    if (breath <= 0 && (p.energy < 0.63 || danger)) {
      breath = 0.67 + p.energy * 0.55;
      play(85, 0.24, 0.18);
      play(73, 0.14, 0.22, undefined, false, 0.19);
      play(620, 0.14, 0.83, undefined, true);
    }
  }
  return { ctx, master, update, play };
}
