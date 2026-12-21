/*
 * 荊棘叢生（子言+MMW）。荊棘的外場拉線、判定和イディル改共用 mechanics/p2/seeds.ts，只換內場連線：
 * 子言：內場兩組「補師＋坦克」連線，補師不動、坦克沿橫條往中間跑開（兩種組合隨機一種）。
 * 選不出（例如種子彈後有人不在自己的角落、路被荊棘擋住、距離不夠）就照イディル改（同一側上下兩角各 1 人）。
 * TODO(確認)：子言打法未確認——子言單檔版只寫了兩種組合，沒寫選哪一種的規則，模擬器先選「兩組都走得到」的那種，都可以就隨機。
 */
import { ZY } from '../../core/tuning';
import { cellAt, cellUnder, cellPath, center, seatOf, homeE, cornerOfCell, type Cell } from '../../core/p2';
import { dist } from '../../core/geometry';
import { ZY_THORN_PAIRS } from '../../core/zyPositions';
import type { Entity, GameState } from '../../game/state';
import { cellGone, cellThorn } from '../../game/p2state';
import { inners } from '../p2/common';
import { thornTether, type InnerPairPlan, type ThornOpts } from '../p2/seeds';

const bySeat = (G: GameState, k: string): Entity | undefined => inners(G).find((e) => { const s = seatOf(e); return `${s.al}-${s.role}` === k; });

function zyInnerPairs(G: GameState): InnerPairPlan | null {
  const s = G.p2!;
  const ok: InnerPairPlan[] = [];
  ZY_THORN_PAIRS.forEach((opt) => {
    const pairs: [Entity, Entity][] = [];
    const goals = new Map<Entity, Cell>();
    const good = opt.every(([hk, tk, [i, j]]) => {
      const h = bySeat(G, hk), t = bySeat(G, tk), to = cellAt(i, j);
      if (!h || !t || !to) return false;
      const hc = cellUnder(h), tc = cellUnder(t);
      if (!hc || !tc) return false;
      const home = (e: Entity): number => cornerOfCell(cellUnder(homeE(e))!);
      if (cornerOfCell(hc) !== home(h) || cornerOfCell(tc) !== home(t)) return false;
      if (cellThorn(s, to) || cellGone(s, to) || (s.cells[to.idx].who >= 0 && G.ents[s.cells[to.idx].who] !== t)) return false;
      const path = cellPath(tc, to, (x) => cellGone(s, x) || cellThorn(s, x));
      if (!path || path.includes(hc)) return false;
      if (dist(center(hc), center(to)) < ZY.pairBreak + 0.5) return false;
      pairs.push([h, t]); goals.set(t, to); goals.set(h, hc);
      return true;
    });
    if (good) ok.push({ pairs, goals, dist: ZY.pairBreak, fix: (e) => center(goals.get(e)!), label: '補師不動、坦克沿橫條往中間拉開' });
  });
  return ok.length ? G.rng.pickOne(ok) : null;
}

export const ZY_THORN: ThornOpts = {
  innerPairs: zyInnerPairs,
  tip: '荊棘連線最近的人：外場先站到自己要誘導的荊棘旁，連線後沿環狀地板拉遠；內場兩組「補師＋坦克」連線，補師不動、坦克沿橫條往中間跑開',
};

export const zyThorn = (G: GameState, t0: number): number => thornTether(G, t0, ZY_THORN);
