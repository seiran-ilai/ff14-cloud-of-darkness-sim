/*
 * 凝聚式／分散式波動砲（子言+MMW）。機制本身（直線分攤、圓形散開、目標的選法與判定）和イディル改共用 mechanics/p2/charge.ts。
 * 凝聚式（子言）：內場四角坦克進十字路口格，同角另外 2 人留在自己的格子、站在斜對角線上（會進同一條光束）；
 *   外場整個聯盟沿東西直線排在 MT 後面。
 * 分散式（子言）：內場站自己的待機格中央；外場 MT／H2 平臺內側、D1／D2 平臺外側、D3／D4 平臺中線南北。
 *   單檔版間距約 4 m，放不下專案的外場圓形（5 m），D3／D4 依同樣的相對位置往外推到環狀地板（core/zyPositions.ts ZY_SPREAD_OUT）。
 */
import { roleType } from '../../core/constants';
import type { Vec } from '../../core/constants';
import { cellAt, cellUnder, cornerOfCell, homeE, roleE, CORNERS, type Cell } from '../../core/p2';
import { zyChargeOut, zySpreadOut } from '../../core/zyPositions';
import type { Entity, GameState } from '../../game/state';
import { chargeOrSpread, type ChargeKind, type ChargeOpts } from '../p2/charge';

/** 坦克進自己角落的十字路口格；其他人留在待機格 */
function zyChargeCell(e: Entity): Cell {
  const home = cellUnder(homeE(e))!;
  if (roleType(roleE(e)) !== 'tank') return home;
  const [i, j] = CORNERS[cornerOfCell(home)];
  return cellAt(i, j)!;
}

/** 站在格子裡最靠近角落斜對角線（王 → 十字路口格）的點（離格子邊 0.7 m，不碰到旁邊的格子） */
function diagPoint(_e: Entity, c: Cell): Vec {
  const [ci, cj] = CORNERS[cornerOfCell(c)];
  const sx = ci === 1 ? -1 : 1, sy = cj === 1 ? -1 : 1;
  const k = (c.cx * sx + c.cy * sy) / 2;
  const m = 0.7;
  return { x: Math.max(c.x0 + m, Math.min(c.x1 - m, k * sx)), y: Math.max(c.y0 + m, Math.min(c.y1 - m, k * sy)) };
}

export const ZY_CHARGE: ChargeOpts = {
  cell: zyChargeCell,
  point: diagPoint,
  outer: (e, side) => zyChargeOut(side, roleE(e)),
  tip: '橙黃色蓄能：直線分攤。內場四角坦克進十字路口格、同角 2 人站斜對角線；外場整個聯盟沿東西直線排在 MT 後面',
  label: ['坦克進十字路口格、同角站斜對角線', '沿東西直線排在 MT 後面'],
  spreadOuter: (e, side) => zySpreadOut(side, roleE(e)),
  spreadTip: '紫黑色懸浮球：先內場、再外場各一個圓形。內場站待機格中央；外場 MT／H2 平臺內側、D1／D2 外側、D3／D4 往南北出平臺',
};

export const zyCharge = (G: GameState, t0: number, kind: ChargeKind): number => chargeOrSpread(G, t0, kind, ZY_CHARGE);
