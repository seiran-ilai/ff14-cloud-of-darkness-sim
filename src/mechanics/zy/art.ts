/*
 * 換位後的三重暗之戰技＋波動球（子言+MMW）。機制本身（球的順序、判定、塔）和イディル改共用
 * mechanics/p2/triple.ts、mechanics/p2/waveball.ts，這裡只換外場站位：
 *   外場 6 人分成「原內組」（換位前在格子裡的 T／H／D，現在坐 MT／H2／D1 的座位）和「原外組」（D2～D4）。
 *   雙手球分攤：原外 D3＋原內 T（場外側）、原外 D2＋原內 H（左）、原內 D＋原外 D4（右），原內組站圈內。
 *   黑霧：往場外半邊扇形散開；單手球：全員到沒球那半邊。
 *   外場塔：南北或東西，原內組踩北／西、原外組踩南／東（固定方位，不分平臺）。
 * 換位前（P3 開場）的三重暗之戰技照イディル改。
 * TODO(確認)：子言打法未確認——單檔版的雙手球／黑霧站位是示意，距離是估計值。
 */
import { WAVEBALL } from '../../core/tuning';
import type { Vec } from '../../core/constants';
import { roleE, sbPos, type Side } from '../../core/p2';
import { zyArtSpot, zyOutLabel } from '../../core/zyPositions';
import type { Entity, GameState } from '../../game/state';
import type { TripleKind } from '../../game/p2state';
import { triple, type TripleSpotFn } from '../p2/triple';
import { waveball, type WaveballOpts } from '../p2/waveball';

export const zyTripleSpot: TripleSpotFn = (e: Entity, side: Side, kind: TripleKind): Vec => zyArtSpot(side, zyOutLabel(roleE(e)), kind);

export const ZY_WAVE2: WaveballOpts = {
  outer: (G, side) => {
    const c = sbPos(side), D = WAVEBALL.outerD;
    return G.rng.chance(0.5)
      ? [{ x: c.x, y: c.y - D }, { x: c.x, y: c.y + D }]
      : [{ x: c.x - D, y: c.y }, { x: c.x + D, y: c.y }];
  },
  tip: '出塔：內場踩自己角落的塔格；外場塔在南北或東西，原內組（MT／H2／D1 座位）踩北／西、原外組（D2～D4）踩南／東',
  groupName: ['原內組（北／西）', '原外組（南／東）'],
};

/** 回傳塔判定的時間 */
export function zyArt(G: GameState, t0: number): number {
  const last = triple(G, t0, false, zyTripleSpot);
  return waveball(G, t0, last, ['MT', 'H2', 'D1'], ZY_WAVE2);
}
