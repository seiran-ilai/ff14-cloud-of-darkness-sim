/*
 * 凝聚式／分散式波動砲（子言+MMW）。機制本身（直線分攤、圓形散開、目標的選法與判定）和イディル改共用 mechanics/p2/charge.ts。
 * 凝聚式（子言）：內場每角坦克留在十字路口旁的待機格、站到最靠王的斜對角線上；十字路口直向往中間那格的人（B 隊 H／D，換位後照座位）
 *   進十字路口格；縱向凸出格的人留在原格。3 人沿斜對角線排成一列（坦克最靠王）。cycleapple 小抄 tiles-*-wc、postswap-tiles-*-wc。
 *   外場整個聯盟沿東西直線排在 MT 後面。
 * 分散式（子言）：內場站自己的待機格中央；外場 MT／H2 平臺內側、D1／D2 平臺外側、D3／D4 平臺中線南北。
 *   單檔版間距約 4 m，放不下專案的外場圓形（5 m），D3／D4 依同樣的相對位置往外推到環狀地板（core/zyPositions.ts ZY_SPREAD_OUT）。
 */
import type { Vec } from '../../core/constants';
import { cellAt, cellUnder, cornerOfCell, homeE, roleE, CORNERS, type Cell } from '../../core/p2';
import { zyChargeOut, zySpreadOut } from '../../core/zyPositions';
import type { Entity, GameState } from '../../game/state';
import { chargeOrSpread, type ChargeKind, type ChargeOpts } from '../p2/charge';

/** 待機格在十字路口直向往中間 1 格的人進十字路口格；其他人（含坦克）留在待機格 */
export function zyChargeCell(e: Entity): Cell {
  const home = cellUnder(homeE(e))!;
  const [i, j] = CORNERS[cornerOfCell(home)];
  return home.i === i && home.j === (j === 1 ? 2 : 5) ? cellAt(i, j)! : home;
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
  tip: '橙黃色蓄能：直線分攤。內場每角 3 人沿斜對角線排一列：坦克留在路口旁的格子（最靠王）、B 隊 H／D 進十字路口格；外場整個聯盟沿東西直線排在 MT 後面',
  label: ['沿斜對角線排一列（坦克最靠王）', '沿東西直線排在 MT 後面'],
  spreadOuter: (e, side) => zySpreadOut(side, roleE(e)),
  spreadTip: '紫黑色懸浮球：先內場、再外場各一個圓形。內場站待機格中央；外場 MT／H2 平臺內側、D1／D2 外側、D3／D4 往南北出平臺',
};

export const zyCharge = (G: GameState, t0: number, kind: ChargeKind): number => chargeOrSpread(G, t0, kind, ZY_CHARGE);
