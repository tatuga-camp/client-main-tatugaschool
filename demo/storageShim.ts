// A browser that blocks site data throws on any access to window.localStorage
// or window.sessionStorage. The demo's own modules cope with that, but the
// real screens the demo runs read storage directly and would crash.
//
// installDemoStorageShim swaps a storage that cannot be reached for one kept
// in memory, for this page load only. It is called from the demo entry page
// and nowhere else, so the app outside the demo is not changed. Nothing is
// swapped when storage works.

const MEMORY_MARK = "__tatugaDemoMemoryStorage";

type StorageName = "localStorage" | "sessionStorage";

function memoryStorage(): Storage {
  const map = new Map<string, string>();
  const storage = {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (key: string) => map.get(String(key)) ?? null,
    key: (index: number) => Array.from(map.keys())[index] ?? null,
    removeItem: (key: string) => void map.delete(String(key)),
    setItem: (key: string, value: string) =>
      void map.set(String(key), String(value)),
  };
  Object.defineProperty(storage, MEMORY_MARK, { value: true });
  return storage as Storage;
}

function reachable(name: StorageName): boolean {
  try {
    const storage = window[name];
    // Some browsers hand the object over and throw only on use.
    storage.getItem("tatuga-demo");
    return true;
  } catch {
    return false;
  }
}

/** True for a storage installed by installDemoStorageShim: nothing in it outlives the page. */
export function isMemoryStorage(storage: unknown): boolean {
  return (
    typeof storage === "object" &&
    storage !== null &&
    (storage as Record<string, unknown>)[MEMORY_MARK] === true
  );
}

/** Replaces unreachable storages with in-memory ones. Returns the names it replaced. */
export function installDemoStorageShim(): StorageName[] {
  if (typeof window === "undefined") return [];
  const replaced: StorageName[] = [];
  for (const name of ["localStorage", "sessionStorage"] as const) {
    if (reachable(name)) continue;
    try {
      Object.defineProperty(window, name, {
        configurable: true,
        value: memoryStorage(),
      });
      replaced.push(name);
    } catch {
      // cannot be replaced: the demo's own modules still run from memory
    }
  }
  return replaced;
}
