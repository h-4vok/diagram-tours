export type KeyValueStorage = Pick<Storage, "getItem" | "setItem">;

/** Browsers can refuse localStorage (private mode, blocked site data, full quota): then nothing is remembered. */
export const safeStorage: KeyValueStorage = {
  getItem(key) {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  setItem(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      // Losing the reading position is better than a player that does not start.
    }
  }
};
