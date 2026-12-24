/*
 * 子言+MMW 的外場站位：換位後的波動球＋跳躍波動砲（zyWave2），以及換位後三重暗之戰技的站位（zyTripleSpot，drills/strat.ts tripleS 用）。
 * 王的時間軸和イディル改完全相同（cactbot：換位後是波動球＋跳躍波動砲，三重暗之戰技在潛地式之後），只換站位。
 * 機制本身（球的順序、判定、塔）共用 mechanics/p2/triple.ts、mechanics/p2/waveball.ts：
 *   外場 6 人分成「原內組」（換位前在格子裡的 T／H／D，現在坐 MT／H2／D1 的座位）和「原外組」（D2～D4）。
 *   雙手球分攤：原外 D3＋原內 T（場外側）、原外 D2＋原內 H（左）、原內 D＋原外 D4（右），原內組站圈內。
 *   黑霧：往場外半邊扇形散開；單手球：全員到沒球那半邊。
 *   外場塔：前後或左右一對，以場外為 12 點：原內組踩 12／9 點、原外組踩 6／3 點（和第一次踩塔同一套方位）。
 *   cycleapple 小抄 postswap-platform-towers 的「北/西」是相對方位（圖以場外朝上，換到東平臺轉 90°、西平臺轉 270° 才是真北）：
 *   西平臺＝西／南、東平臺＝東／北，不是固定的北／西。
 * 換位前（P3 開場）的三重暗之戰技照イディル改。
 * TODO(確認)：子言打法未確認——單檔版的雙手球／黑霧站位是示意，距離是估計值。
 */
import { WAVEBALL } from '../../core/tuning';
import type { Vec } from '../../core/constants';
import { rel, type Side } from '../../core/p2';
import { zyArtSpot, zyOutLabel, zyOutRole } from '../../core/zyPositions';
import type { Entity, GameState } from '../../game/state';
import type { TripleKind } from '../../game/p2state';
import type { TripleSpotFn } from '../p2/triple';
import { waveball, type WaveballOpts } from '../p2/waveball';
import { zyJump } from './jump';

export const zyTripleSpot: TripleSpotFn = (e: Entity, side: Side, kind: TripleKind): Vec => zyArtSpot(side, zyOutLabel(zyOutRole(e)), kind);

export const ZY_WAVE2: WaveballOpts = {
  // [原內組, 原外組]：前後一對＝12／6 點，左右一對＝9／3 點（rel 的 r 負方向＝面向場外的左手邊＝9 點）
  outer: (G, side) => {
    const D = WAVEBALL.outerD;
    return G.rng.chance(0.5) ? [rel(side, D, 0), rel(side, -D, 0)] : [rel(side, 0, -D), rel(side, 0, D)];
  },
  tip: '出塔：內場踩自己角落的塔格；外場以場外為 12 點，原內組（MT／H2／D1 座位）踩 12／9 點、原外組（D2～D4）踩 6／3 點',
  groupName: ['原內組（12／9 點）', '原外組（6／3 點）'],
};

/** 換位後的波動球＋跳躍波動砲（和イディル改同一時間軸：t0 波動球、jumpAt 跳躍波動砲，外場躲完才去踩塔）；回傳塔判定的時間 */
export function zyWave2(G: GameState, t0: number, jumpAt: number, soak?: number): number {
  const jEnd = zyJump(G, jumpAt);
  return waveball(G, t0, jEnd + 0.5, ['MT', 'H2', 'D1'], { ...ZY_WAVE2, soak });
}
