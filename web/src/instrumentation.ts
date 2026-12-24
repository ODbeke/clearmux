export async function register() {
  if (
    typeof globalThis !== "undefined" &&
    typeof (globalThis as Record<string, unknown>).window === "undefined" &&
    typeof globalThis.localStorage !== "undefined" &&
    typeof globalThis.localStorage?.getItem !== "function"
  ) {
    const store = new Map<string, string>();
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      writable: true,
      value: {
        getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
        setItem: (k: string, v: string) => {
          store.set(String(k), String(v));
        },
        removeItem: (k: string) => {
          store.delete(String(k));
        },
        clear: () => {
          store.clear();
        },
        key: (i: number) => Array.from(store.keys())[i] ?? null,
        get length() {
          return store.size;
        },
      },
    });
  }
}
