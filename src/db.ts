// One small key-value store in IndexedDB. Several keys written together are saved together or not at all.
let opening: Promise<IDBDatabase> | undefined;

function open(): Promise<IDBDatabase> {
  return (opening ??= new Promise((resolve, reject) => {
    const request = indexedDB.open('ebert', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('kv');
    request.onsuccess = () => {
      request.result.onclose = () => { opening = undefined; };
      resolve(request.result);
    };
    request.onerror = () => { opening = undefined; reject(request.error); };
  }));
}

export async function load(keys: string[]): Promise<Record<string, any>> {
  const store = (await open()).transaction('kv').objectStore('kv');
  const values = await Promise.all(keys.map((key) => new Promise((resolve, reject) => {
    const request = store.get(key);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  })));
  return Object.fromEntries(keys.map((key, i) => [key, values[i]]));
}

export async function save(values: Record<string, unknown>): Promise<void> {
  const db = await open();
  await new Promise<void>((resolve, reject) => {
    const change = db.transaction('kv', 'readwrite');
    for (const [key, value] of Object.entries(values)) change.objectStore('kv').put(value, key);
    change.oncomplete = () => resolve();
    change.onerror = change.onabort = () => reject(change.error);
  });
}

export async function remove(key: string): Promise<void> {
  (await open()).transaction('kv', 'readwrite').objectStore('kv').delete(key);
}
