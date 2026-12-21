/*
 * 混沌迫近（換位，子言+MMW）。機制本身（眩暈、瞬間換位、格子計時不重置）和イディル改共用 mechanics/p2/swap.ts。
 * 子言：固定換北側兩角——西平臺（A）MT／H2／D1 和西北角（A-ST、A-H1、B-D1）互換，
 *   東平臺（C）MT／H2／D1 和東北角（C-ST、C-H1、B-D2）互換；南側兩角、外場 D2～D4 不動。
 * 換位後進格子的人直接站對方的待機格（不像イディル改 MT 改站角落格往中間 2 格）。
 * TODO(確認)：子言打法未確認——子言單檔版的潛地式預站位是「T 站角落格逆時針側的路口格、H 縱向凸出格、D 橫向凸出格」，
 *   但換位後緊接著的單手球會打到橫向凸出格（目前的半場範圍），先照座位的待機格站（zyPositions.ts 的 zySwapInHome 保留備查）。
 * TODO(確認)：子言打法未確認——單檔版沒有寫「換位後 D2～D4 是否東西互換」，先照不換。
 */
import { ZY_SWAP_PAIRS } from '../../core/zyPositions';
import type { GameState } from '../../game/state';
import { swap, type SwapOpts } from '../p2/swap';

export const ZY_SWAP: SwapOpts = {
  pairs: ZY_SWAP_PAIRS,
  home: () => undefined,
  tip: '換位（子言）：西平臺 MT／H2／D1 ↔ 西北角，東平臺 MT／H2／D1 ↔ 東北角；南側兩角、外場 D2～D4 不動；換位後坦克記得挑釁',
};

export const zySwap = (G: GameState, t0: number): number => swap(G, t0, ZY_SWAP);
