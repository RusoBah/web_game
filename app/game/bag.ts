export type Item = "Ключ" | "Кувшин" | "Камень" | "Записка" | "Кубок" | "Часы";
export type Loot = { kind: Item; id: string; text?: string };
export const empty = () => Array<Loot | null>(8).fill(null);
export function take(bag: ReturnType<typeof empty>, item: Loot) {
  const i = bag.indexOf(null);
  if (i >= 0) bag[i] = item;
  return i;
}
export function unlock(bag: ReturnType<typeof empty>, slot: number) {
  if (bag[slot]?.kind !== "Ключ") return false;
  bag[slot] = null;
  return true;
}
