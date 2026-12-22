/*
 * 混沌迫近（換位，子言+MMW）。機制本身（眩暈、瞬間換位、格子計時不重置）和イディル改共用 mechanics/p2/swap.ts。
 * 子言：固定換北側兩角——西平臺（A）MT／H2／D1 和西北角（A-ST、A-H1、B-D1）互換，
 *   東平臺（C）MT／H2／D1 和東北角（C-ST、C-H1、B-D2）互換；南側兩角、外場 D2～D4 不動。
 * 詠唱時外場誘導站位：平臺外側 MT／H2／D1、內側 D2／D3／D4（cycleapple 小抄 platform-*-swap）。
 * 詠唱時內場換線站位：四角站在縱向凸出格的人（A/C H1、B D3/D4）進十字路口格，坦克與 B 隊 H/D 留在待機格（小抄 tiles-*-swap）。
 * 實戰被換到哪一角依當下落點，不一定是北側；模擬器固定換北側兩角。
 * 換位後進格子的人直接站對方的待機格（不像イディル改 MT 改站角落格往中間 2 格）。
 * 子言單檔版的潛地式預站位（T 角落格逆時針側的直條格、H 橫向凸出格、D 縱向凸出格）在潛地式詠唱時才站
 *   （mechanics/zy/dive.ts）：換位後緊接著的單手球會打到橫向凸出格（目前的半場範圍），所以換位到潛地式之前先站座位的待機格。
 * 換位後外場 D2～D4 不東西互換（cycleapple 小抄核對：A 隊 D2 換位後和原內場的補師一組，仍在西平臺）。
 */
import { ZY_SWAP_PAIRS, zySwapOutPre, zySwapInPre } from '../../core/zyPositions';
import { roleE, seatOf } from '../../core/p2';
import type { GameState } from '../../game/state';
import { swap, type SwapOpts } from '../p2/swap';

export const ZY_SWAP: SwapOpts = {
  pairs: ZY_SWAP_PAIRS,
  home: () => undefined,
  outerPre: (e, side) => zySwapOutPre(side, roleE(e)),
  innerPre: (e) => { const s = seatOf(e); return zySwapInPre(s.al, s.role); },
  tip: '換位（子言）：外場平臺外側 MT／H2／D1、內側 D2／D3／D4；內場四角站在縱向凸出格的人進十字路口格，其他人留在待機格；模擬器固定換北側兩角（實戰依落點）；換位後坦克記得挑釁',
};

export const zySwap = (G: GameState, t0: number): number => swap(G, t0, ZY_SWAP);
