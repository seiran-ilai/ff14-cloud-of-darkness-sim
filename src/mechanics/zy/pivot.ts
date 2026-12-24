/*
 * 迴旋式波動砲（子言+MMW）。直線、轉動、判定和イディル改共用 mechanics/p2/spin.ts，只換站位：
 * 順時針：西北、東南角是危險區；逆時針：東北、西南角。安全區坦克先到橫向凸出格；
 * 危險區 3 人照 T → H → D 沿橫條走到安全區排隊（確認前一人離開再進格，Bot 的格子導航本來就會等）；
 * 第一擊過後（光束轉開）安全區站在十字路口南北側直條格的人（西南／東南角是補師、西北／東北角是 DPS）領跑、其他人依序往前補 1 格。
 *   順時針：西南角 B-H1、東北角 B-D2 領跑；逆時針：西北角 B-D1、東南角 B-H2 領跑（逆時針的表是順時針左右鏡像，已核對）。結束後回座位。
 * 外場：躲完跳躍波動砲後，MT／D1／D3 在平臺中線北側、H2／D2／D4 在南側躲第一擊（和跳躍波動砲同一組）。
 * 單檔版是一條連續掃 95° 的寬光束（半寬 5 m），專案是 5 擊、每擊轉 22.5°、半寬 2 m：
 * 依同樣的格子排隊，檢查過每一格在專案的 5 擊裡只在「往前補」之後才會被打到。
 */
import { cellAt, cellUnder, homeE, seatOf, zoneE, type Cell } from '../../core/p2';
import { cornerMembers, rearrange } from '../../game/p3plan';
import { ZY_NORTH, zyOutRole, zyPivotPlan, zyPivotPt } from '../../core/zyPositions';
import { at, type Entity, type GameState } from '../../game/state';
import { isBot } from '../../game/bots';
import { p2Goto } from '../../game/p2nav';
import { inners } from '../p2/common';
import { spin, type SpinOpts } from '../p2/spin';

/** 危險區的人每隔幾秒出發一個（T → H → D） */
const PRE_GAP = 1.7;
/** 第一擊過後往前補：每隔幾秒一個 */
const POST_GAP = 0.45;

function zySpinInner(G: GameState, t0: number, dir: 1 | -1, hits: { t: number; a: number }[]): void {
  const plan = zyPivotPlan(dir);
  const row = (e: Entity) => { const s = seatOf(e); return plan.find((r) => r[0] === `${s.al}-${s.role}`); };
  const go = (e: Entity, c: [number, number, number?]): void => {
    if (!isBot(G, e) || e.dead || !G.p2) return;
    e.buffs.sprint = G.t + 3;
    p2Goto(G, e, zyPivotPt(c));
  };
  const P = G.player;
  const hint = (c: [number, number, number?], label: string): void => {
    if (G.cfg.hint && !G.auto && zoneE(P) === 'in') G.hints = [{ ...zyPivotPt(c), r: 1, label }];
  };
  // 危險區的人先回座位（上一個機制可能把順序打亂：D 站到前面就會擋住 T、H），安全區照常刷新格子（spin 處理），之後照順序就位
  at(G, t0 + 0.2, () => (dir > 0 ? [0, 3] : [1, 2]).forEach((k) => {
    const goals = new Map(cornerMembers(G, k).map((e) => [e, cellUnder(homeE(e))!] as [Entity, Cell]));
    rearrange(G, k, goals, G.t, t0 + 2);
  }));
  at(G, t0 + 2.1, () => {
    inners(G).forEach((e) => {
      const r = row(e);
      if (!r) return;
      if (r[3] < 0) go(e, r[1]);
      else at(G, G.t + r[3] * PRE_GAP, () => go(e, r[1]));
    });
    const r = row(P);
    if (r) hint(r[1], r[3] === 0 ? '坦克：先到橫向凸出格' : r[3] > 0 ? '危險區：照 T→H→D 走到安全區排隊' : '安全區：待命');
  });
  // 第一擊過後：領跑的人先動，其他人照順序往前補 1 格
  at(G, hits[0].t + 0.1, () => {
    inners(G).map((e) => [e, row(e)] as const).filter(([, r]) => r && (r[3] === -1 || r[3] > 0))
      .forEach(([e, r]) => at(G, G.t + (r![3] < 0 ? 0 : r![3] * POST_GAP), () => go(e, r![2])));
    const r = row(P);
    if (r && (r[3] === -1 || r[3] > 0)) hint(r[2], '光束轉開了：往前補 1 格');
  });
  at(G, hits[hits.length - 1].t + 0.1, () => { G.hints = G.hints.filter((h) => h.label !== '光束轉開了：往前補 1 格'); });
}

export const ZY_SPIN: SpinOpts = {
  inner: zySpinInner,
  // 刷新格子不要換進別人的排隊格（例如安全區坦克要去的橫向凸出格）：換進去的人要再出來時會和要進去的人卡在同一條路上
  refreshOk: (dir, e, c) => { const s = seatOf(e), me = `${s.al}-${s.role}`; return !zyPivotPlan(dir).some((r) => r[0] !== me && cellAt(r[1][0], r[1][1])?.idx === c.idx); },
  outSide: (e) => ((ZY_NORTH as readonly string[]).includes(zyOutRole(e)) ? -1 : 1),
  tip: (dir) => `${dir > 0 ? '西北、東南' : '東北、西南'}角是危險區：安全區坦克到橫向凸出格，危險區照 T→H→D 沿橫條排隊，光束轉開後補 1 格；外場 MT／D1／D3 北、H2／D2／D4 南`,
};

export const zySpin = (G: GameState, t0: number): number => spin(G, t0, ZY_SPIN);
