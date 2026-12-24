// 依目前打法（G.strategy）選機制的處理方式：イディル改用 mechanics/p2，子言+MMW 用 mechanics/zy。
// 機制本身（範圍、判定）兩套共用，只有站位不同。
import type { GameState } from '../game/state';
import { fear, type FearKind } from '../mechanics/p2/fear';
import { thornTether } from '../mechanics/p2/seeds';
import { chargeOrSpread, type ChargeKind } from '../mechanics/p2/charge';
import { swap } from '../mechanics/p2/swap';
import { triple, tripleRole, tripleSpot, type TripleSpotFn } from '../mechanics/p2/triple';
import { zyFear } from '../mechanics/zy/fear';
import { zyThorn } from '../mechanics/zy/thorn';
import { zyCharge } from '../mechanics/zy/charge';
import { zySwap } from '../mechanics/zy/swap';
import { zyTripleSpot } from '../mechanics/zy/art';
import { seeds } from '../mechanics/p2/seeds';
import { spin, jump, type JumpOrder } from '../mechanics/p2/spin';
import { dive } from '../mechanics/p2/swap';
import { waveball } from '../mechanics/p2/waveball';
import { zySeeds } from '../mechanics/zy/seed';
import { zySpin } from '../mechanics/zy/pivot';
import { zyJump } from '../mechanics/zy/jump';
import { zyDive } from '../mechanics/zy/dive';
import { zyWaveball1 } from '../mechanics/zy/tower';

const zy = (G: GameState): boolean => G.strategy === 'zy';

export const fearS = (G: GameState, t0: number, forced?: FearKind): number => (zy(G) ? zyFear(G, t0, forced) : fear(G, t0, forced));
export const thornS = (G: GameState, t0: number): number => (zy(G) ? zyThorn(G, t0) : thornTether(G, t0));
export const chargeS = (G: GameState, t0: number, kind: ChargeKind): number => (zy(G) ? zyCharge(G, t0, kind) : chargeOrSpread(G, t0, kind));
export const swapS = (G: GameState, t0: number): number => (zy(G) ? zySwap(G, t0) : swap(G, t0));
export const seedsS = (G: GameState, t0: number): number => (zy(G) ? zySeeds(G, t0) : seeds(G, t0));
export const spinS = (G: GameState, t0: number): number => (zy(G) ? zySpin(G, t0) : spin(G, t0));
export const jumpS = (G: GameState, t0: number, order?: JumpOrder): number => (zy(G) ? zyJump(G, t0, order) : jump(G, t0, order));
export const diveS = (G: GameState, t0: number): number => (zy(G) ? zyDive(G, t0) : dive(G, t0));
/** 第一次波動球（換位前） */
export const waveball1S = (G: GameState, t0: number, outerAfter: number, soak?: number): number => (zy(G) ? zyWaveball1(G, t0, outerAfter, soak) : waveball(G, t0, outerAfter, undefined, { soak }));
/** 三重暗之戰技：子言在換位後外場照子言站位（換位前和イディル改相同） */
export const tripleS = (G: GameState, t0: number, noSniper = false): number => {
  if (!zy(G)) return triple(G, t0, noSniper);
  // 時間軸一開始就排好，換位與否要到出招時才知道
  const spot: TripleSpotFn = (e, side, kind) => (G.ents.some((o) => o.seat) ? zyTripleSpot(e, side, kind) : tripleSpot(side, tripleRole(e), kind));
  return triple(G, t0, noSniper, spot);
};
