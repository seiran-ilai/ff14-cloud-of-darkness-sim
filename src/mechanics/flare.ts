/*
 * 火光
 * 時間點（相對 t0）：0 開始詠唱、每隊伍隨機點名 1 人；+cast 判定（距離衰減的全場 AOE）。
 *   可能在齊射式途中點名（攻略）：要等最後一發打完才跑位。
 * 判定規則：被點的人要丟到指定角落（A 西、B 南、C 東，容許 spotTol）；
 *   沒被點的人到最上面（北邊王前）集合（容許 stackTol），且離最近的火光目標至少 safeDist。
 *   玩家陣亡後 AOE 仍在其位置判定（目前只畫特效）。
 * 估計值：詠唱 5.5 秒、容許距離 6 m、安全距離 8 m、集合容許 6 m（見 tuning.ts FLARE）。
 */
import { ALS, type Alliance } from '../core/constants';
import { dist } from '../core/geometry';
import { FLARE } from '../core/tuning';
import { FLARE_SPOT, FLARE_STACK, FLARE_DIR_NAME } from '../core/positions';
import { zyCrowd } from '../core/zyPositions';
import { ZY } from '../core/tuning';
import { at, setCast, alertMsg, seqAdd, type Entity, type Fix, type GameState } from '../game/state';
import { good, bad, botHit } from '../game/results';
import { claim, npcSettle, npcs, afterVolley, atOrNow, goAfterVolley } from '../game/bots';

export function flare(G: GameState, t0: number): number {
  const me = claim(G, t0);
  const tag = '火光';
  seqAdd(G, t0, '火光');
  // 子言+MMW：沒被點的人到王腳下集合（イディル改是北邊王前的最上面）
  const zy = G.strategy === 'zy';
  const STACK = zy ? ZY.crowd : FLARE_STACK, tol = zy ? ZY.crowdTol : FLARE.stackTol;
  const where = zy ? '王腳下' : '北邊';
  at(G, t0, () => {
    setCast(G, '火光', FLARE.cast, zy ? '沒被點的人到王腳下集合；被點的人去角落：A 西・B 南・C 東' : '大團到最上面（北邊）集合；被點的人去角落：A 西・B 南・C 東');
    const tg = {} as Record<Alliance, Entity>;
    ALS.forEach((al) => { tg[al] = G.rng.pickOne(G.ents.filter((e) => e.al === al && !e.dead)); });
    G.extra.flare = tg;
    const spots = {} as Record<Alliance, { x: number; y: number }>;
    ALS.forEach((al) => {
      const e = tg[al];
      e.flareUntil = t0 + (FLARE.cast + 0.3);
      e.buffs.sprint = G.t + 6;
      spots[al] = { x: FLARE_SPOT[al].x + G.rng.rnd(-1, 1), y: FLARE_SPOT[al].y + G.rng.rnd(-1, 1) };
    });
    const P = G.player, mine = tg[P.al] === P;
    const during = afterVolley(G) > G.t;
    if (mine) alertMsg(G, during ? '你被點了火光（先躲完波動砲）' : '你被點了火光', 2, true);
    // 齊射途中點名：等最後一發打完才跑（被點的人去角落，其他人到北邊集合）
    npcs(G).forEach((e) => goAfterVolley(G, e, tg[e.al] === e ? spots[e.al]
      : zy ? zyCrowd(e.al, e.role) : { x: FLARE_STACK.x + G.rng.rnd(-2, 2), y: FLARE_STACK.y + G.rng.rnd(-2, 2) }));
    atOrNow(G, afterVolley(G), () => {
      G.hints = [mine ? { ...FLARE_SPOT[P.al], r: 3, label: `${P.al} 丟${FLARE_DIR_NAME[P.al]}角` } : { ...(zy ? zyCrowd(P.al, P.role) : FLARE_STACK), r: 3, label: zy ? '沒被點：到王腳下集合' : '北邊集合' }];
    });
  });
  at(G, t0 + FLARE.cast, () => {
    const tg = G.extra.flare!, P = G.player;
    G.hints = [];
    G.extra.flareT = G.t;
    const targets = Object.values(tg);
    targets.forEach((e) => G.fx.push({ k: 'flare', x: e.x, y: e.y, until: G.t + 0.9 }));
    const nearest = (e: Entity): number => Math.min(...targets.filter((o) => o !== e).map((o) => dist(o, e)));
    G.ents.forEach((e) => {
      if (e.isPlayer || e.dead) return;
      if (tg[e.al] === e) { if (dist(e, FLARE_SPOT[e.al]) > FLARE.spotTol) botHit(G, e, tag, '火光沒丟到指定角落'); }
      else if (nearest(e) < FLARE.safeDist) botHit(G, e, tag, '離火光目標太近');
      else if (dist(e, STACK) > tol) botHit(G, e, tag, `沒到${where}集合`);
    });
    if (P.dead) return;
    if (tg[P.al] === P) {
      const fix: Fix = { ...FLARE_SPOT[P.al], r: FLARE.spotTol / 2, label: `${P.al} 丟${FLARE_DIR_NAME[P.al]}角` };
      const d = dist(P, FLARE_SPOT[P.al]);
      if (d <= FLARE.spotTol) good(G, tag, `把火光丟到${FLARE_DIR_NAME[P.al]}角`, fix);
      else bad(G, tag, `火光沒丟到${FLARE_DIR_NAME[P.al]}角（差 ${d.toFixed(1)} m）`, fix);
    } else {
      const fix: Fix = { ...STACK, r: tol / 2, label: zy ? '沒被點的人到王腳下集合' : '到最上面（北邊）集合' };
      const sd = dist(P, STACK);
      if (sd <= tol) good(G, tag, `在${where}集合`, fix);
      else bad(G, tag, `沒到${where}集合（差 ${sd.toFixed(1)} m）`, fix);
      const md = nearest(P);
      if (md >= FLARE.safeDist) good(G, tag, `離火光目標 ${md.toFixed(1)} m`, fix);
      else bad(G, tag, `離火光目標只有 ${md.toFixed(1)} m，傷害太高`, fix);
    }
  });
  npcSettle(G, t0 + (FLARE.cast + 0.3), me);
  return t0 + FLARE.cast;
}
