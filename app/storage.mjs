// IndexedDB holds the complete device snapshot; localStorage is a synchronous mirror.
export async function openStorage() {
  if (!globalThis.indexedDB) return null;
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("tripsplit", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("state");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
export function readStorage(db) {
  if (!db) return Promise.resolve(null);
  return new Promise((resolve, reject) => {
    const request = db
      .transaction("state")
      .objectStore("state")
      .get("snapshot");
    request.onsuccess = () => resolve(request.result || null);
    request.onerror = () => reject(request.error);
  });
}
export function writeStorage(db, snapshot) {
  if (!db) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("state", "readwrite");
    tx.objectStore("state").put(snapshot, "snapshot");
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () =>
      reject(tx.error || Error("The device could not save this change."));
  });
}
