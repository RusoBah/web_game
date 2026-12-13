import type { Run } from "./state";
let db: Promise<IDBDatabase> | undefined;
function connect() {
  return (db ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("nizhe", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("runs");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  }));
}
export async function save(run: Run | null) {
  const data = run ? JSON.parse(JSON.stringify(run)) : null;
  const conn = await connect();
  return new Promise<void>((resolve, reject) => {
    const tx = conn.transaction("runs", "readwrite");
    const table = tx.objectStore("runs");
    if (data) table.put(data, "current");
    else table.delete("current");
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error);
  });
}
export async function read() {
  const conn = await connect();
  return new Promise<Run | null>((resolve, reject) => {
    const req = conn.transaction("runs").objectStore("runs").get("current");
    req.onsuccess = () => resolve(req.result ?? null);
    req.onerror = () => reject(req.error);
  });
}
