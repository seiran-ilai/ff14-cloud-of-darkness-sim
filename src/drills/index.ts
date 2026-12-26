import type { Drill } from '../game/state';
import { at, seqAdd } from '../game/state';
import { opener, tl1, tl2 } from './timelines';
import { singles } from './singles';
import { p2 } from './p2';
import { p3singles } from './p3singles';
import { parseRun, makeRunDrill } from './run';
import { parseRand, makeRandDrill, randKey } from './random';
import { flowHtml } from './mechinfo';
import { ZY_PREFIX, baseKey } from '../core/strategy';
import { zyDrill } from './zy';

/** 所有練習項目；順序即畫面上按鈕順序 */
export const DRILLS: Record<string, Drill> = { opener, tl1, tl2, ...singles, ...p2, ...p3singles };

/** 弱點練習的 key 前綴：weak:volley,embrace */
export const WEAK_PREFIX = 'weak:';

/** 把幾個單練串成一局 */
export function makeWeakDrill(keys: string[]): Drill {
  const list = keys.filter((k) => Object.hasOwn(singles, k));
  return {
    name: '弱點練習',
    sub: list.map((k) => singles[k].name).join('・'),
    brief: '把最常失誤的機制串在一起練。' + flowHtml(list.map((k) => singles[k].name)),
    card: { lead: '把最常失誤的機制串在一起練。', flow: list.map((k) => singles[k].name) },
    info: [...new Set(list.flatMap((k) => singles[k].info ?? []))],
    setup(G) {
      G.tl = list.length > 1;
      let t = 1;
      list.forEach((k) => { seqAdd(G, t, `【${singles[k].name}】`); t = singles[k].seg(G, t) + 1.5; });
      at(G, t, () => { G.endT = G.t; });
    },
  };
}

export const getDrill = (key: string): Drill => {
  if (key.startsWith(ZY_PREFIX)) return zyDrill(getDrill(baseKey(key)), baseKey(key));
  if (key.startsWith(WEAK_PREFIX)) return makeWeakDrill(key.slice(WEAK_PREFIX.length).split(','));
  const run = parseRun(key);
  if (run) return makeRunDrill(run.mode, run.start);
  const rand = parseRand(key);
  if (rand) return makeRandDrill(rand);
  return Object.hasOwn(DRILLS, key) ? DRILLS[key] : DRILLS.tl1;
};

/**
 * 不含打法前綴的練習項目 key 是不是真的存在、而且是程式自己會產生的寫法（getDrill 遇到不認得的 key 會默默換成時間軸 1）。
 * 分享連結、localStorage 讀進來的 key 都要先過這關：__proto__、constructor 這類原型上的名稱不算；
 * 隨機練習的 key 要每個機制 id 都存在，而且用 randKey 重組後和原字串完全相同（擋掉引號等怪字元）
 */
export function isDrillKey(k: string): boolean {
  if (typeof k !== 'string') return false;
  if (Object.hasOwn(DRILLS, k) || parseRun(k)) return true;
  const r = parseRand(k);
  if (r) return randKey(r) === k;
  if (k.startsWith(WEAK_PREFIX)) { const ks = k.slice(WEAK_PREFIX.length).split(','); return ks.length > 0 && ks.every((x) => Object.hasOwn(singles, x)); }
  return false;
}
