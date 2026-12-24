/*
 * 第一次波動球（子言+MMW）：內場塔格分配。塔、判定和イディル改共用 mechanics/p2/waveball.ts。
 * 子言（單檔版 Dz）：B 隊 H1／H2／D1／D2 先選離自己最近的塔格，同角另外 2 人分剩下的格子（總路徑最短）。
 */
import { cellPath, cellUnder, homeE, seatOf, type Cell } from '../../core/p2';
import type { Entity, GameState } from '../../game/state';
import { waveball, type WaveballOpts } from '../p2/waveball';

const HIGH = ['B-H1', 'B-H2', 'B-D1', 'B-D2'];
const isHigh = (e: Entity): boolean => { const s = seatOf(e); return HIGH.includes(`${s.al}-${s.role}`); };
const len = (e: Entity, c: Cell): number => cellPath(cellUnder(homeE(e))!, c)?.length ?? 99;

export function zyTowerAssign(people: Entity[], cells: Cell[]): Map<Entity, Cell> {
  const out = new Map<Entity, Cell>();
  let left = cells.slice();
  people.filter(isHigh).forEach((e) => {
    const best = left.reduce((a, b) => (len(e, b) < len(e, a) ? b : a));
    out.set(e, best);
    left = left.filter((c) => c !== best);
  });
  const lo = people.filter((e) => !isHigh(e));
  const perms = (a: Cell[]): Cell[][] => (a.length <= 1 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map((p) => [x, ...p])));
  let best: Cell[] = left, cost = Infinity;
  for (const p of perms(left)) {
    const c = lo.reduce((s, e, i) => s + (p[i] ? len(e, p[i]) : 0), 0);
    if (c < cost) { cost = c; best = p; }
  }
  lo.forEach((e, i) => { if (best[i]) out.set(e, best[i]); });
  return out;
}

export const ZY_WAVE1: WaveballOpts = {
  assign: zyTowerAssign,
  tip: '出塔：內場 B 隊 H1／H2／D1／D2 先選最近的塔格，同角另外 2 人踩剩下的；外場 MT/D1/D3 踩 12／9 點、H2/D2/D4 踩 6／3 點',
};

export const zyWaveball1 = (G: GameState, t0: number, outerAfter: number, soak?: number): number => waveball(G, t0, outerAfter, undefined, { ...ZY_WAVE1, soak });
