/*
 * 種子彈（子言+MMW）。點名、爆炸、荊棘判定和イディル改共用 mechanics/p2/seeds.ts，只換內場站位：
 * - 詠唱時 B 隊 D1／D2／H1／H2 先讓到橫向凸出格（直條空出來，被點的人才走得過去）。
 * - 內場放在面向平臺的直條中段、格子偏平臺側 1.4 m：荊棘偏一邊，另一邊留走道，
 *   補位到另一角的人放完沿走道快速穿過荊棘格走回自己的角落（game/p2state.ts thornLane）。同一角點 2 人時，照 H > D > T 排前面的人補到同側另一角的放置格，
 *   另一人放自己角落的放置格（等補位的人走出角落才出發）。補位的人放完被荊棘隔在另一角，荊棘消失後才回座位。
 * - 外場：MT > H2 > D1 > D2 > D3 > D4，順序在前的放 9 點、後者放 3 點（以內周為 12 點），和イディル改相同。
 * 單檔版的外場放置點在平臺外側角（相對 f 3.8），專案沿用平臺南北邊緣中間：荊棘叢生外場誘導的站位是照這個位置排的。
 */
import { cellAt, seatOf, type Cell } from '../../core/p2';
import { ZY_SEED_PRE, ZY_SEED_CELL } from '../../core/zyPositions';
import type { Entity, GameState } from '../../game/state';
import { seeds, type SeedOpts } from '../p2/seeds';

const pre = (e: Entity): Cell | undefined => { const s = seatOf(e), c = ZY_SEED_PRE[`${s.al}-${s.role}`]; return c ? cellAt(c[0], c[1]) : undefined; };
const seedCell = (k: number): Cell => cellAt(...ZY_SEED_CELL[k])!;

export const ZY_SEED: SeedOpts = {
  pre,
  dbl: (_two, corner, empty) => ({ goals: [seedCell(empty), seedCell(corner)], late: true }),
  innerDx: 1.4,

  tip: '詠唱時 B 隊 H1／H2／D1／D2 先讓到橫向凸出格。外場：MT>H2>D1>D2>D3>D4，前者 9 點、後者 3 點；內場：放面向平臺的直條中段，同角兩顆時 H>D>T 排前面的人補到另一角',
};

export const zySeeds = (G: GameState, t0: number): number => seeds(G, t0, ZY_SEED);
