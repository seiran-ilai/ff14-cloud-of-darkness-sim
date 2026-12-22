/*
 * 恐懼之雲（子言+MMW）。機制本身（環形／十字的範圍、判定）和イディル改共用 mechanics/p2/fear.ts，這裡只換站位：
 *   甜甜圈（環形）：內場 A/C H1、B D3/D4 從凸出格退到十字路口格，其他人留在待機格；
 *     外場站平臺靠內場那一側（環形內緣以內），由北到南 MT、D1、D3、D2、H2、D4（core/zyPositions.ts zyFearRingSpot）。
 *   十字：內場 B H1/H2/D1/D2 去橫向凸出格、四角坦克進十字路口格（站在格子外半邊）；外場沿環狀地板躲到斜角，
 *     MT/D1/D3 往北、H2/D2/D4 往南。
 * 換位後（座位改變）沒有子言的表，內場改用自動找安全格。
 */
import type { Entity, GameState } from '../../game/state';
import { roleE } from '../../core/p2';
import { zyFearCell, zyFearCrossSpot, zyFearRingSpot } from '../../core/zyPositions';
import { fear, type FearKind, type FearOpts } from '../p2/fear';

export const ZY_FEAR: FearOpts = {
  inner: (e: Entity, kind: FearKind) => (e.seat || e.seatHome ? undefined : zyFearCell(kind, e.al, e.role)),
  outer: (e: Entity, side: -1 | 1, kind: FearKind) => (kind === 'cross' ? zyFearCrossSpot(side, roleE(e)) : zyFearRingSpot(side, roleE(e))),
  tip: (kind: FearKind) => (kind === 'ring'
    ? '王身邊環形暗雲 → 甜甜圈：內場站在凸出格的人退到十字路口格；外場站平臺靠內場那一側（北到南 MT/D1/D3/D2/H2/D4）'
    : '王身邊方形暗雲 → 十字：內場 B 隊 H1/H2/D1/D2 去橫向凸出格、四角坦克進十字路口格；外場沿環狀地板到斜角（MT/D1/D3 北、H2/D2/D4 南）'),
};

export const zyFear = (G: GameState, t0: number, forced?: FearKind): number => fear(G, t0, forced, ZY_FEAR);
