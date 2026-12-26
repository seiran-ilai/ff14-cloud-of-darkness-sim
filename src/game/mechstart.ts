// 圖鑑「練這招」：招式 → 練習項目＋起點（秒）＋種子。
// 在那個練習項目的時間軸找這招（亂數會換樣式的招式，例如附魔超勁風／附魔極死、正側／側正跳躍，換種子找到有這招的一局）；
// 起點就是時間軸那一列的時間，開局後幾秒內就出現的從頭開始。找不到就回傳 null（圖鑑不顯示按鈕）。
import type { Config } from '../core/config';
import { createRng } from '../core/rng';
import { keyFor } from '../core/strategy';
import { DRILLS, getDrill } from '../drills';
import { MECH_DRILL } from '../drills/mechdrill';
import { parseRun } from '../drills/run';
import { createState, type SeqItem } from './state';
import { shortLabel, startInfo, type StartInfo } from './startpoint';

export interface MechStart {
  /** 練習項目（含打法前綴） */
  key: string;
  /** 起點（秒）；0＝從頭開始 */
  at: number;
  seed: number;
  /** 起點資訊（準備卡寫「從 0:07 黑暗神聖開始」）；從頭開始是 null */
  from: StartInfo | null;
}

/** 換幾個種子找（樣式二選一的招式，24 局找不到的機率可以忽略） */
const SEEDS = 24;
/** 開局後這幾秒內就出現的招式：從頭開始，不快轉 */
const NEAR_START = 3;

const seqCache = new Map<string, SeqItem[]>();
function seqOf(cfg: Config, key: string, seed: number): SeqItem[] {
  const id = `${key}|${seed}`;
  let seq = seqCache.get(id);
  if (!seq) {
    const drill = getDrill(key);
    const G = createState({ ...cfg, drill: key }, false, createRng(seed), drill);
    drill.setup(G);
    seq = G.seq.sort((a, b) => a.t - b.t);
    seqCache.set(id, seq);
  }
  return seq;
}

const resCache = new Map<string, MechStart | null>();

/**
 * mech：機制名（對 MECH_DRILL，圖鑑詞條的 mech ?? name）；names：先找的名稱（圖鑑詞條的官方名與別名）。
 * 比對順序：時間軸那一列的名稱完全相同或開頭相同 → 結尾相同（例：跳躍波動砲 對到 側正跳躍波動砲）。
 */
export function mechStart(cfg: Config, mech: string, names: string[] = [mech]): MechStart | null {
  const id = `${cfg.strategy}|${mech}|${names.join(',')}`;
  if (resCache.has(id)) return resCache.get(id)!;
  const base = MECH_DRILL[mech];
  let res: MechStart | null = null;
  if (base && (DRILLS[base] || parseRun(base))) {
    const key = keyFor(cfg.strategy, base);
    const tests: ((label: string, n: string) => boolean)[] = [
      (l, n) => shortLabel(l) === n || l.startsWith(n),
      (l, n) => shortLabel(l).endsWith(n),
    ];
    const cands = [...new Set([...names, mech])];
    search: for (const test of tests) for (const n of cands) for (let seed = 1; seed <= SEEDS; seed++) {
      const seq = seqOf(cfg, key, seed);
      // 階段標題、不能當起點的列（阿托莫斯出現）、攥魂之手類（起點是結束前 10 秒）不算
      const items = seq.filter((s) => !s.label.startsWith('【') && !s.noStart && !s.emb);
      const hit = items.find((s) => test(s.label, n));
      if (!hit) continue;
      const at = hit.t - items[0].t <= NEAR_START ? 0 : hit.t;
      res = { key, at, seed, from: at > 0 ? startInfo(seq, at) : null };
      break search;
    }
  }
  resCache.set(id, res);
  return res;
}
