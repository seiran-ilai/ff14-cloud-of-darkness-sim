// localStorage 包裝：codsim: 前綴；無法存取（私密視窗、Node 測試環境）時回傳預設值
const PREFIX = 'codsim:';
const OLD_PREFIX = 'codsim-formal:';

/**
 * 一次性搬移：以前 /formal/ 網址存在 codsim-formal: 底下。codsim: 沒有、舊的有，就複製過來；舊 key 留著不刪。
 * 模組載入時自動跑一次；回傳搬了幾個 key（測試用）。
 */
export function migrateFormalKeys(): number {
  let n = 0;
  try {
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k?.startsWith(OLD_PREFIX)) keys.push(k); }
    for (const k of keys) {
      const nk = PREFIX + k.slice(OLD_PREFIX.length), v = localStorage.getItem(k);
      if (v != null && localStorage.getItem(nk) == null) { localStorage.setItem(nk, v); n++; }
    }
  } catch {
    /* 沒有 localStorage 就略過 */
  }
  return n;
}
migrateFormalKeys();

export const store = {
  get<T>(k: string, d: T): T {
    try {
      const v = localStorage.getItem(PREFIX + k);
      return v == null ? d : (JSON.parse(v) as T);
    } catch {
      return d;
    }
  },
  set(k: string, v: unknown): void {
    try {
      localStorage.setItem(PREFIX + k, JSON.stringify(v));
    } catch {
      /* 存不了就算了 */
    }
  },
};
