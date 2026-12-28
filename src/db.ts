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

/** What is kept under these names. Nothing is checked here: only the app writes to it. */
export async function load<T extends object>(keys: (keyof T & string)[]): Promise<Partial<T>> {
  const store = (await open()).transaction('kv').objectStore('kv');
  const values = await Promise.all(keys.map((key) => new Promise((resolve, reject) => {
    const request = store.get(key);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  })));
  return Object.fromEntries(keys.map((key, i) => [key, values[i]])) as Partial<T>;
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

/** Where one of many is kept: each film and each person by itself, so that saving one costs the same however many there are. */
export const one = (kind: string, id: string | number) => `${kind}/${id}`;

/** Everything kept of each kind, by id. Older versions kept all of a kind together, and that is taken apart the first time. */
export async function loadEach<T extends Record<string, object>>(kinds: (keyof T & string)[]): Promise<T> {
  const store = (await open()).transaction('kv').objectStore('kv');
  const got = await Promise.all(kinds.map((kind) => new Promise<Record<string, unknown>>((resolve, reject) => {
    const those = IDBKeyRange.bound(`${kind}/`, `${kind}0`, false, true), keys = store.getAllKeys(those), values = store.getAll(those); // "0" comes right after "/"
    values.onsuccess = () => resolve(Object.fromEntries(keys.result.map((key, i) => [String(key).slice(kind.length + 1), values.result[i]])));
    values.onerror = () => reject(values.error);
  })));
  const together = await load<Record<string, Record<string, unknown>>>(kinds), old = kinds.filter((kind) => together[kind]);
  kinds.forEach((kind, i) => { got[i] = { ...together[kind], ...got[i] }; });
  // If there is no room for it now, nothing has changed, and it is tried again the next time.
  if (old.length) await change((all) => { for (const kind of old) { for (const [id, value] of Object.entries(together[kind]!)) all.put(got[kinds.indexOf(kind)][id] ?? value, one(kind, id)); all.delete(kind); } }).catch(() => {});
  return Object.fromEntries(kinds.map((kind, i) => [kind, got[i]])) as T;
}

export const remove = (keys: string[]): Promise<void> => change((store) => { for (const key of keys) store.delete(key); });
