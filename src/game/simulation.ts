// 模擬一步：時間推進、事件、玩家移動、Bot 移動、強制位移、掉落判定
import type { Vec } from '../core/constants';
import { angOf, onP1Floor, clampP1, aroundVoid, dist } from '../core/geometry';
import { RUN, SPRINT_MUL, HEAVY_MUL, P2 } from '../core/tuning';
import { hurtPlayer, botHit } from './results';
import { isBot } from './bots';
import { cellUnder, CELLS, center, homeE } from '../core/p2';
import { p2Walkable, updateGrid, cellBlocked } from './p2state';
import { navTarget, outerNav, p2Refresh } from './p2nav';
import { hasBuff, type Entity, type Fix, type GameState } from './state';
import { updateAtomos } from '../mechanics/p2/atomos';

export interface InputState {
  keys: Set<string>;
  /** 滑鼠右鍵按住 */
  rmb: boolean;
  /** 游標的世界座標 */
  mouse: Vec;
  /** 滑鼠左鍵點的目的地（走到就清掉；按 WASD 也會取消） */
  moveTo: Vec | null;
}

export const newInput = (): InputState => ({ keys: new Set(), rmb: false, mouse: { x: 0, y: 0 }, moveTo: null });

export function speedOf(G: GameState, e: Entity): number {
  let s = RUN;
  if (hasBuff(G, e, 'sprint')) s *= SPRINT_MUL;
  if (hasBuff(G, e, 'heavy')) s *= HEAVY_MUL;
  return s;
}

function moveForced(e: Entity, dt: number): void {
  const f = e.forced!, k = Math.min(dt, f.left);
  e.x += f.vx * k;
  e.y += f.vy * k;
  f.left -= dt;
  if (f.left <= 0) e.forced = null;
}

const axis = (keys: Set<string>, pos: string[], neg: string[]): number =>
  (pos.some((k) => keys.has(k)) ? 1 : 0) - (neg.some((k) => keys.has(k)) ? 1 : 0);

export function step(G: GameState, input: InputState, dt: number): void {
  if (G.state === 'count') {
    G.countT -= dt;
    if (G.countT <= 0) G.state = 'run';
    return;
  }
  if (G.state !== 'run') return;
  G.ents.forEach((e) => { e.px = e.x; e.py = e.y; e.pface = e.face; });
  G.t += dt;
  G.ev.runUntil(G.t);
  const P = G.player;
  if (!P.dead && !G.auto) {
    if (P.forced) moveForced(P, dt);
    else if (P.stun <= G.t) {
      let mx = axis(input.keys, ['KeyD', 'ArrowRight'], ['KeyA', 'ArrowLeft']);
      let my = axis(input.keys, ['KeyS', 'ArrowDown'], ['KeyW', 'ArrowUp']);
      let L = Math.hypot(mx, my);
      let step = speedOf(G, P) * dt;
      if (L > 0) input.moveTo = null;
      else if (input.moveTo) {
        // 滑鼠點地面：朝那個點走，到了就停
        mx = input.moveTo.x - P.x; my = input.moveTo.y - P.y; L = Math.hypot(mx, my);
        if (L <= step) { step = L; input.moveTo = null; }
      }
      if (L > 0) {
        mx /= L; my /= L;
        const ox = P.x, oy = P.y;
        P.x += mx * step;
        P.y += my * step;
        // 華容道：內場和平臺之間一般移動過不去（像牆，突進／位移可以過）；走不過去就沿邊滑，再不行就停住
        if (G.p2 && p2Walkable(G.p2, { x: ox, y: oy }) && !p2Walkable(G.p2, P)) {
          if (p2Walkable(G.p2, { x: P.x, y: oy })) P.y = oy;
          else if (p2Walkable(G.p2, { x: ox, y: P.y })) P.x = ox;
          else { P.x = ox; P.y = oy; }
        }
        if (G.cfg.auto && !input.rmb) P.face = angOf(mx, my);
      }
      if (input.rmb) {
        const dx = input.mouse.x - P.x, dy = input.mouse.y - P.y;
        if (Math.hypot(dx, dy) > 0.3) P.face = angOf(dx, dy);
      }
    }
    // 位移途中不算掉落（突進可以越過空隙），落地時才判定
    if (!P.forced && !onFloor(G, P)) fall(G);
  }
  if (G.auto && !P.dead && !onFloor(G, P)) fall(G);
  G.ents.forEach((e) => {
    if (!isBot(G, e) || e.dead) return;
    if (G.p2) p2Refresh(G, e);
    if (e.forced) moveForced(e, dt);
    else if (!(e.stun > G.t)) {
      let tg = e.ov || e.mt;
      if (tg && G.p2) tg = cellUnder(e) ? (e.p2direct ? tg : navTarget(G, e, tg)) : outerNav(G, e, tg);
      else if (tg && !G.round) tg = aroundVoid(e, tg);
      if (tg) {
        const dx = tg.x - e.x, dy = tg.y - e.y, d = Math.hypot(dx, dy), s = speedOf(G, e) * dt;
        if (d > 0.05) {
          if (d <= s) { e.x = tg.x; e.y = tg.y; } else { e.x += (dx / d) * s; e.y += (dy / d) * s; e.face = angOf(dx, dy); }
        }
      }
    }
    if (e.faceLock != null) e.face = e.faceLock;
    // P3：隊友掉下去就陣亡（屍體留在原地）
    if (G.p2 && !e.isPlayer && !p2Walkable(G.p2, e)) {
      botHit(G, e, '掉落', cellUnder(e) ? '格子消失掉下去' : '走出地板');
      e.dead = true;
      return;
    }
    // P1／P2：隊友被打出場地：記一次 Bot 失誤，夾回場內繼續（不讓畫面上少人）
    if (!G.p2 && !e.isPlayer && !onP1Floor(e, G.round)) {
      if (!((e.fellAt ?? -Infinity) > G.t - 1)) botHit(G, e, '掉落', '被打出場地');
      e.fellAt = G.t;
      const q = clampP1(e, G.round);
      e.x = q.x; e.y = q.y;
    }
  });
  G.ents.forEach((e) => { e.embs = e.embs.filter((b) => b.exp > G.t); });
  if (G.p2) { updateGrid(G, dt); updateAtomos(G, dt); }
  // 預兆到時間 = 判定瞬間：留下爆發特效
  G.tele.forEach((t) => {
    if (t.until <= G.t) { G.fx.push({ k: 'burst', tele: t, start: G.t, until: G.t + 0.4 }); G.sfx.push('hit'); }
  });
  G.tele = G.tele.filter((t) => t.until > G.t);
  G.fx = G.fx.filter((f) => f.until > G.t);
  G.toasts = G.toasts.filter((t) => t.until > G.t);
  if (G.t >= G.endT) finish(G);
}

/** 腳下有沒有地板：P1 圓形／P2 菱形場地；P3 格子／平臺／環狀地板 */
const onFloor = (G: GameState, p: Vec): boolean => (G.p2 ? p2Walkable(G.p2, p) : onP1Floor(p, G.round));

function fall(G: GameState): void {
  const P = G.player;
  // 同一步裡已經因為別的失誤停下來（例如暗之大氾濫的場地變化已經記過）就不再記一次
  if (G.state !== 'run') return;
  P.fellAt = G.t;
  const why = G.p2 && cellUnder(P) ? '格子消失（站太久或兩人同格），掉了下去' : '掉出場地';
  hurtPlayer(G, '掉落', why, true, fallFix(G));
}

/**
 * 掉落的正確處理（失誤卡、回放的綠圈）：
 * 有機制登記的（超勁風的擊退）用機制的；P3 格子消失 → 最近還在的格子；P3 走出地板 → 自己的華容道站位；P1／P2 → 離掉落點最近的場內位置
 */
export function fallFix(G: GameState): Fix {
  const P = G.player;
  if (G.fallFix && G.t <= G.fallFix.until) return G.fallFix.fix;
  if (G.p2) {
    const s = G.p2, gone = cellUnder(P);
    if (gone) {
      const ok = CELLS.filter((c) => c !== gone && !cellBlocked(s, c)).sort((a, b) => dist(center(a), P) - dist(center(b), P))[0];
      if (ok) return { ...center(ok), r: 1, label: '換到旁邊還在的格子（同一格別站太久，也不要兩人同格）' };
    }
    const h = homeE(P);
    return { ...(p2Walkable(s, h) ? h : { x: (P.x < 0 ? -1 : 1) * P2.sbX, y: 0 }), r: 1.2, label: '留在地板上（回到你的華容道站位）' };
  }
  return { ...clampP1(P, G.round), r: 1.5, label: G.round ? '留在大圓形場地內' : '留在鑽石形場地內' };
}

export function finish(G: GameState): void {
  G.state = 'end';
  G.result = { ok: G.fails.length === 0 && !G.player.dead };
}
