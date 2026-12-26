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

/** Runs `work` in one change of the store. iPhones sometimes drop the connection, so a change that fails is tried once more on a new one. */
async function change(work: (store: IDBObjectStore) => void): Promise<void> {
  const once = async () => {
    const db = await open();
    await new Promise<void>((resolve, reject) => {
      const all = db.transaction('kv', 'readwrite');
      all.oncomplete = () => resolve();
      all.onerror = all.onabort = () => reject(all.error);
      try { work(all.objectStore('kv')); } catch (error) { try { all.abort(); } catch { /* it is over already */ } reject(error); }
    });
  };
  await once().catch(() => { opening = undefined; return once(); });
}

export const save = (values: Record<string, unknown>): Promise<void> =>
  change((store) => { for (const [key, value] of Object.entries(values)) store.put(value, key); });

/**
 * Saves the library over the version `seen`. When another tab has saved since, `rebase` gets what that tab saved first. `now` gives the library to
 * save at the last moment. Returns the new version.
 */
export async function saveLibrary<T>(seen: string | undefined, rebase: (saved: T) => void, now: () => T): Promise<string> {
  const version = crypto.randomUUID();
  await change((store) => {
    const put = () => { store.put(now(), 'library'); store.put(version, 'version'); };
    const asked = store.get('version');
    asked.onsuccess = () => {
      if (asked.result === seen) { put(); return; }
      const other = store.get('library');
      other.onsuccess = () => { if (other.result) rebase(other.result); put(); };
    };
  });
  return version;
}

export async function remove(key: string): Promise<void> {
  (await open()).transaction('kv', 'readwrite').objectStore('kv').delete(key);
}
