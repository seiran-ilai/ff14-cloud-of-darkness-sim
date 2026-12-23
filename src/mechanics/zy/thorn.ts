/*
 * 荊棘叢生（子言+MMW）。荊棘的外場拉線、判定和イディル改共用 mechanics/p2/seeds.ts，只換內場連線：
 * 子言：內場兩組「補師＋坦克」連線，補師不動、坦克沿橫條往中間跑開（兩種組合隨機一種）。
 * 兩組一組在北半、一組在南半（上下分組）。坦克要去的格子上有別的 Bot 時叫他讓開；補師刷新格子換到離目標太近的格子時，
 * 改站自己角落裡夠遠的格子。以前這兩種情況會退回イディル改的左右分組（P3 全段約一半的局），使用者回報「變成左右半部」。
 * 還是選不出（例如種子彈後有人不在自己的角落、路被荊棘擋住、玩家站在目標格）才照イディル改（北半、南半各一對，沿橫條往東西兩端拉）。
 * TODO(確認)：子言打法未確認——子言單檔版只寫了兩種組合，沒寫選哪一種的規則，模擬器先選「兩組都走得到」的那種，都可以就隨機。
 */
import { ZY } from '../../core/tuning';
import { cellAt, cellUnder, cellPath, center, seatOf, homeE, cornerOfCell, type Cell } from '../../core/p2';
import { dist } from '../../core/geometry';
import { ZY_THORN_PAIRS } from '../../core/zyPositions';
import type { Entity, GameState } from '../../game/state';
import { cellGone, cellThorn, cellBlocked } from '../../game/p2state';
import { inners } from '../p2/common';
import { isBot } from '../../game/bots';
import { zoneCells } from '../../game/p3plan';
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
      if (cellThorn(s, to) || cellGone(s, to)) return false;
      // 目標格上有別的 Bot（例如隔壁角刷新格子站過去）：sendTo 會叫他讓開；只有玩家站著才換另一種組合
      const w = s.cells[to.idx].who;
      if (w >= 0 && G.ents[w] !== t && !isBot(G, G.ents[w])) return false;
      const path = cellPath(tc, to, (x) => cellBlocked(s, x));
      if (!path || path.includes(hc)) return false;
      // 補師原則上不動；刷新格子換到離目標太近的格子（拉不斷）時，改站自己角落裡夠遠、走得到、不擋坦克路的格子（離現在最近的）
      const far = (c: Cell): boolean => dist(center(c), center(to)) >= ZY.pairBreak + 0.5;
      const hg = far(hc) ? hc : zoneCells(G, cornerOfCell(hc))
        .filter((c) => far(c) && !path.includes(c) && cellPath(hc, c, (x) => cellBlocked(s, x)))
        .sort((a, b) => dist(center(a), center(hc)) - dist(center(b), center(hc)))[0];
      if (!hg) return false;
      pairs.push([h, t]); goals.set(t, to); goals.set(h, hg);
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
