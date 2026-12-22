/*
 * 凝聚式／分散式波動砲（子言+MMW）。機制本身（直線分攤、圓形散開、目標的選法與判定）和イディル改共用 mechanics/p2/charge.ts。
 * 凝聚式（子言）：內場每角坦克留在十字路口旁的待機格、站到最靠王的斜對角線上；十字路口直向往中間那格的人（B 隊 H／D，換位後照座位）
 *   進十字路口格；縱向凸出格的人留在原格。3 人沿斜對角線排成一列（坦克最靠王）。cycleapple 小抄 tiles-*-wc、postswap-tiles-*-wc。
 *   外場整個聯盟沿東西直線排在 MT 後面。
 * 分散式（子言）：內場站自己的待機格中央；外場 MT／H2 平臺內側、D1／D2 平臺外側、D3／D4 平臺中線南北。
 *   單檔版間距約 4 m，放不下專案的外場圓形（5 m），D3／D4 依同樣的相對位置往外推到環狀地板（core/zyPositions.ts ZY_SPREAD_OUT）。
 */
import { roleType, type Vec } from '../../core/constants';
import { cellAt, cellUnder, cornerOfCell, homeE, CORNERS, type Cell } from '../../core/p2';
import { zyChargeOut, zyOutRole, zySpreadOut } from '../../core/zyPositions';
import type { Entity, GameState } from '../../game/state';
import { chargeOrSpread, type ChargeKind, type ChargeOpts } from '../p2/charge';

/** 待機格在十字路口直向往中間 1 格的人進十字路口格；其他人（含坦克）留在待機格 */
export function zyChargeCell(e: Entity): Cell {
  const home = cellUnder(homeE(e))!;
  const [i, j] = CORNERS[cornerOfCell(home)];
  return home.i === i && home.j === (j === 1 ? 2 : 5) ? cellAt(i, j)! : home;
}

/**
 * 整角一起分配：坦克留在待機格；另外 2 人一個進十字路口格、一個站縱向凸出格。
 * 照小抄是「十字路口直向往中間那格的人」進十字路口格；但前一個機制把兩人站反了（例如隨機練習潛地式剛結束）時，
 * 照目前位置走得比較近的分法（同樣排在斜對角線上，一樣分攤得到），不硬換位置。
 */
function zyChargeCorner(members: Entity[]): Map<Entity, Cell> {
  const out = new Map<Entity, Cell>();
  const tanks = members.filter((e) => roleType(e.role) === 'tank'), others = members.filter((e) => !tanks.includes(e));
  if (tanks.length !== 1 || others.length !== 2) { members.forEach((e) => out.set(e, zyChargeCell(e))); return out; }
  out.set(tanks[0], zyChargeCell(tanks[0]));
  const [i, j] = CORNERS[cornerOfCell(cellUnder(homeE(others[0]))!)];
  const cross = cellAt(i, j)!, prot = cellAt(i, j === 1 ? 0 : 7)!;
  const pref = others.map((e) => zyChargeCell(e));
  const [a, b] = pref[0] === cross ? [others[0], others[1]] : [others[1], others[0]];
  const d = (e: Entity, c: Cell): number => { const f = cellUnder(e) ?? cellUnder(homeE(e))!; return Math.abs(f.i - c.i) + Math.abs(f.j - c.j); };
  if (d(b, cross) + d(a, prot) < d(a, cross) + d(b, prot)) { out.set(b, cross); out.set(a, prot); } else { out.set(a, cross); out.set(b, prot); }
  return out;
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
  corner: zyChargeCorner,
  point: diagPoint,
  outer: (e, side) => zyChargeOut(side, zyOutRole(e)),
  tip: '橙黃色蓄能：直線分攤。內場每角 3 人沿斜對角線排一列：坦克留在路口旁的格子（最靠王）、B 隊 H／D 進十字路口格；外場整個聯盟沿東西直線排在 MT 後面',
  label: ['沿斜對角線排一列（坦克最靠王）', '沿東西直線排在 MT 後面'],
  spreadOuter: (e, side) => zySpreadOut(side, zyOutRole(e)),
  spreadTip: '紫黑色懸浮球：先內場、再外場各一個圓形。內場站待機格中央；外場 MT／H2 平臺內側、D1／D2 外側、D3／D4 往南北出平臺',
};

export const zyCharge = (G: GameState, t0: number, kind: ChargeKind): number => chargeOrSpread(G, t0, kind, ZY_CHARGE);
