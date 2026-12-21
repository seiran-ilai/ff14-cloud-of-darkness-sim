// 打法：イディル改（原本的攻略）／子言+MMW。兩套打法的階段命名相同（P1 開場、P2 第一次魔法陣、P3 華容道、P4 第二次魔法陣），
// 差別在華容道的處理方式與核爆時沒被點的人站哪裡（docs/zy-strategy.md）。
// 練習項目 key：子言版一律加前綴「zy:」（例如 zy:run:one:p3、zy:p3fear），紀錄與設定才不會和イディル改混在一起。
export type Strategy = 'idyll' | 'zy';
export const STRATEGIES: readonly Strategy[] = ['idyll', 'zy'];
export const STRATEGY_NAME: Record<Strategy, string> = { idyll: 'イディル改', zy: '子言+MMW' };
/** 打法的簡短說明（開始畫面、設定用） */
export const STRATEGY_NOTE: Record<Strategy, string> = {
  idyll: 'イディルシャイア居住區的攻略（cycleapple 繁中翻譯）',
  zy: '子言+MMW 的打法（bilibili 影片與 cycleapple 小抄的「子言+MMW」資料）',
};

export const ZY_PREFIX = 'zy:';

/** 練習項目 key 屬於哪一套打法 */
export const strategyOfKey = (key: string): Strategy => (key.startsWith(ZY_PREFIX) ? 'zy' : 'idyll');
/** 去掉打法前綴後的 key */
export const baseKey = (key: string): string => (key.startsWith(ZY_PREFIX) ? key.slice(ZY_PREFIX.length) : key);
/** 把 key 換成指定打法的版本 */
export const keyFor = (s: Strategy, key: string): string => (s === 'zy' ? ZY_PREFIX : '') + baseKey(key);

/** 網址參數 strategy=zy／strategy=idyll（沒有或不認得就回傳 null） */
export function strategyFromUrl(search: string): Strategy | null {
  try {
    const v = new URLSearchParams(search).get('strategy');
    if (v === 'zy') return 'zy';
    if (v === 'idyll') return 'idyll';
  } catch { /* 沒有 location（測試環境） */ }
  return null;
}
