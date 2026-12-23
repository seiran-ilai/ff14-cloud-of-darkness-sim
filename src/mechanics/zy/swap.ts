/*
 * 混沌迫近（換位，子言+MMW）。機制本身（眩暈、瞬間換位、格子計時不重置）和イディル改共用 mechanics/p2/swap.ts。
 * 子言（cycleapple 資料每個座位的三種落點反推，見 core/zyPositions.ts zySwapPairs）：每個人都換到對面一側——
 *   西平臺（A）MT／H2／D1 換進東北或東南角，東平臺（C）的換進西北或西南角（兩側各自隨機）；
 *   被換出來的角落 3 人到對面平臺；外場 D2～D4 東西平臺互換；剩下的兩角彼此互換（同一排或對角）。
 *   內場 12 人一定會換位。
 * 詠唱時外場誘導站位：平臺外側 MT／H2／D1、內側 D2／D3／D4（cycleapple 小抄 platform-*-swap）。
 * 詠唱時內場換線站位：四角站在縱向凸出格的人（A/C H1、B D3/D4）進十字路口格，坦克與 B 隊 H/D 留在待機格（小抄 tiles-*-swap）。
 * 換位後進格子的人直接站對方的待機格（不像イディル改 MT 改站角落格往中間 2 格）。
 * 子言單檔版的潛地式預站位（T 角落格逆時針側的直條格、H 橫向凸出格、D 縱向凸出格）在潛地式詠唱時才站
 *   （mechanics/zy/dive.ts）：換位後緊接著的單手球會打到橫向凸出格（目前的半場範圍），所以換位到潛地式之前先站座位的待機格。
 */
import { zySwapPairs, zySwapOutPre, zySwapInPre, type ZyEnd } from '../../core/zyPositions';
import { roleE, seatOf } from '../../core/p2';
import { variant, type GameState } from '../../game/state';
import { swap, type SwapOpts } from '../p2/swap';

/**
 * 這一局兩側各換北角還是南角（換位那一刻抽亂數，同一個種子同一個結果）。
 * a＝西平臺（A）MT／H2／D1 進東北（north）或東南（south）角；c＝東平臺（C）進西北或西南角。
 * 教學頁指定 swap（north／south）時兩側都用指定的；swapA／swapC 可以分開指定。
 */
export function zySwapEnds(G: GameState): { a: ZyEnd; c: ZyEnd } {
  const ra: ZyEnd = G.rng.chance(0.5) ? 'north' : 'south';
  const rc: ZyEnd = G.rng.chance(0.5) ? 'north' : 'south';
  return { a: variant(G, 'swapA', variant(G, 'swap', ra)), c: variant(G, 'swapC', variant(G, 'swap', rc)) };
}

export const ZY_SWAP: SwapOpts = {
  pairs: (G) => { const { a, c } = zySwapEnds(G); return zySwapPairs(a, c); },
  home: () => undefined,
  outerPre: (e, side) => zySwapOutPre(side, roleE(e)),
  innerPre: (e) => { const s = seatOf(e); return zySwapInPre(s.al, s.role); },
  tip: '換位（子言）：外場平臺外側 MT／H2／D1、內側 D2／D3／D4；內場四角站在縱向凸出格的人進十字路口格，其他人留在待機格；每個人都換到對面一側（MT／H2／D1 進對面北角或南角，D2～D4 換到對面平臺）；換位後坦克記得挑釁',
};

export const zySwap = (G: GameState, t0: number): number => swap(G, t0, ZY_SWAP);
