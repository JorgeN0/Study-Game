/**
 * localStorage, wrapped so the app keeps working when storage is unavailable
 * (private mode, quota, disabled cookies). Every access is in try/catch.
 */
const PREFIX = 'study-arcade:';

export function load<T>(key: string, sanitize: (raw: unknown) => T): T {
  let raw: unknown = undefined;
  try {
    const s = globalThis.localStorage?.getItem(PREFIX + key);
    if (s != null) raw = JSON.parse(s);
  } catch {
    raw = undefined;
  }
  return sanitize(raw);
}

export function save(key: string, value: unknown): boolean {
  try {
    const ls = globalThis.localStorage;
    if (!ls) return false;
    ls.setItem(PREFIX + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function remove(key: string): void {
  try {
    globalThis.localStorage?.removeItem(PREFIX + key);
  } catch {
    /* ignore */
  }
}
