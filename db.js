const DB_NAME = "pocketwise-db";
const DB_VERSION = 1;
const STORE_NAMES = ["transactions", "budgets", "goals", "settings"];

export function openDatabase() {
  return new Promise((resolve, reject) => {
    if (!("indexedDB" in window)) return reject(new Error("IndexedDB is not available in this browser."));
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      for (const name of STORE_NAMES) {
        if (!db.objectStoreNames.contains(name)) db.createObjectStore(name, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Could not open local database."));
  });
}

export class Repository {
  constructor(db) { this.db = db; }
  all(store) {
    return new Promise((resolve, reject) => {
      const request = this.db.transaction(store, "readonly").objectStore(store).getAll();
      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => reject(request.error);
    });
  }
  get(store, id) {
    return new Promise((resolve, reject) => {
      const request = this.db.transaction(store, "readonly").objectStore(store).get(id);
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
    });
  }
  put(store, value) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(store, "readwrite");
      tx.objectStore(store).put(value);
      tx.oncomplete = () => resolve(value);
      tx.onerror = () => reject(tx.error);
    });
  }
  delete(store, id) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(store, "readwrite");
      tx.objectStore(store).delete(id);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
  }
  async replaceAll(store, values) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(store, "readwrite");
      const objectStore = tx.objectStore(store);
      objectStore.clear();
      values.forEach(value => objectStore.put(value));
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
  }
}
