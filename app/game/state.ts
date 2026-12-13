import { empty, type Loot } from "./bag";
import { spawn, type Point } from "./player";
import { haunt } from "./shadow";
import type { BodyState } from "./physics";
export function fresh(
  seed = crypto.getRandomValues(new Uint32Array(1))[0],
  floor = 1,
) {
  return {
    seed,
    floor,
    p: spawn({ x: 0, z: 0 }),
    h: haunt(),
    bag: empty(),
    slot: 0,
    torch: 0,
    time: 0,
    used: [] as string[],
    opened: [] as string[],
    bodies: [] as BodyState[],
    drops: [] as (Loot & Point)[],
    serial: 0,
  };
}
export type Run = ReturnType<typeof fresh>;
export const uiState = () => ({
  mode: "menu",
  msg: "",
  hint: "",
  slot: 0,
  bag: empty(),
  text: "",
  saved: false,
  volume: 0.55,
  sens: 1,
  quality: 1,
  bob: true,
});
export type UI = ReturnType<typeof uiState>;
