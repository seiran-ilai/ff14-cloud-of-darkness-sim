/*
 * 阿托莫斯（P3 華容道，小怪）
 * 時間點：進入華容道、第一次恐懼之雲之後、磔殺開始詠唱、換位後的三重暗之戰技結束，共 4 次（core/tuning.ts ATOMOS）；
 *   每次外場環狀地板的四個斜角各出 1 隻（一次 4 隻），不會移動也不會攻擊。
 * 處理（攻略：外場的遠程 DPS 一出現就打掉）：每個平臺的 D3 打北邊那隻、D4 打南邊那隻（照座位，換位後是換到那個平臺的 D3／D4）。
 *   射程 25 m 內就會攻擊，平臺上任何位置都打得到，所以隊友不用離開平臺（不會走進荊棘、出血地板或恐懼之雲）；累積攻擊 ATOMOS.kill 秒打掉。
 *   負責的人倒下時，改由同一個平臺最近的人接手。
 * 判定規則：出現後 15 秒還沒打掉 → 連線最近的人吸血，記負責的人一筆失誤（非致命）。
 *   打掉後原地留下傳送區（到下一次在同一個斜角出現、或華容道結束）：角色中心踩進去記一筆失誤。
 * 簡化：實戰踩進傳送區會得到 7 秒的強制傳送（前後左右隨機一種），結束時眩暈 3 秒並傳送；模擬器只記失誤，不傳送。
 *   自動攻擊沒有做，玩家負責的那隻只要站在射程內就算在打。
 */
import { ATOMOS } from '../../core/tuning';
import { roleE, zoneE, type Side } from '../../core/p2';
import { at, alertMsg, type Entity, type GameState, type Hint } from '../../game/state';
import { good, hurtPlayer, botHit } from '../../game/results';
import { isBot } from '../../game/bots';
import type { Atomos } from '../../game/p2state';

const TAG = '阿托莫斯';
/** 斜角的方位名稱：西北、東北、西南、東南 */
export const atomosDir = (a: Pick<Atomos, 'side' | 'north'>): string => `${a.side < 0 ? '西' : '東'}${a.north ? '北' : '南'}`;
/** 斜角的位置（環狀地板內緣） */
export const atomosPos = (side: Side, north: boolean): { x: number; y: number } => {
  const k = ATOMOS.r / Math.SQRT2;
  return { x: side * k, y: north ? -k : k };
};

const alive = (e: Entity | undefined): e is Entity => !!e && !e.dead;
const dist = (a: { x: number; y: number }, b: { x: number; y: number }): number => Math.hypot(a.x - b.x, a.y - b.y);

/** 負責打的人：這個平臺坐 D3（北）／D4（南）座位的人；沒有（倒下）就由同一個平臺離它最近的人接手 */
function pickKiller(G: GameState, a: Pick<Atomos, 'x' | 'y' | 'side' | 'north'>): number {
  const side = G.ents.filter((e) => alive(e) && zoneE(e) === a.side);
  const own = side.find((e) => roleE(e) === (a.north ? 'D3' : 'D4'));
  const who = own ?? side.sort((p, q) => dist(p, a) - dist(q, a))[0];
  return who ? G.ents.indexOf(who) : -1;
}

/** 某一波阿托莫斯：t 出現（4 隻），回傳出現時間 */
export function atomosWave(G: GameState, t: number): number {
  // 時間軸只顯示、不能點來當起點（小怪出現不是招式，從這裡快轉沒有意義）
  G.seq.push({ t, label: '阿托莫斯出現', noStart: true });
  at(G, t, () => {
    const s = G.p2;
    if (!s) return;
    const born: Atomos[] = [];
    ([-1, 1] as Side[]).forEach((side) => [true, false].forEach((north) => {
      const p = atomosPos(side, north);
      // 同一個斜角的舊傳送區被新出現的阿托莫斯取代
      s.pads = s.pads.filter((d) => dist(d, p) > 0.5);
      const a: Atomos = { ...p, side, north, born: G.t, killer: -1, left: ATOMOS.kill, hitAt: -Infinity, tether: -1, dead: false };
      a.killer = pickKiller(G, a);
      born.push(a);
    }));
    s.atomos = s.atomos.filter((a) => !a.dead).concat(born);
    const mine = born.find((a) => G.ents[a.killer] === G.player);
    if (mine && !G.auto) alertMsg(G, `去打${atomosDir(mine)}的阿托莫斯`, 3);
  });
  return t;
}

/** 負責的人要站的位置：已經在射程內就是原地，否則是往阿托莫斯走、剛進射程的那一點（失誤時標在負責的人身上） */
const inRange = (e: { x: number; y: number }, a: { x: number; y: number }): { x: number; y: number } => {
  const d = dist(e, a), R = ATOMOS.range - 0.5;
  return d <= R ? { x: e.x, y: e.y } : { x: a.x + ((e.x - a.x) * R) / d, y: a.y + ((e.y - a.y) * R) / d };
};

/**
 * 玩家的提示圈不和傳送區重疊（含還沒打掉、之後會變成傳送區的阿托莫斯）：
 * 圈裡任何一點離傳送區中心都至少 padR。太近時先縮小圈（最小 0.5 m），還不夠就把圈往遠離傳送區的方向推。
 * 例：イディル改十字恐懼之雲 MT／H2 的斜角站位離傳送區中心 1.24 m（隊友站位不動，只改玩家看到的圈）。
 */
export function hintAvoidPads(G: GameState): void {
  const s = G.p2;
  if (!s) return;
  const spots = [...s.pads, ...s.atomos.filter((a) => !a.dead)];
  if (!spots.length) return;
  const gap = ATOMOS.padR + 0.05;
  G.hints.forEach((h: Hint) => spots.forEach((p) => {
    const r = h.r ?? 0, d = dist(h, p);
    if (d - r >= gap) return;
    if (r > 0) h.r = Math.max(0.5, Math.min(r, d - gap));
    const need = gap + (h.r ?? 0), d2 = dist(h, p);
    if (d2 < need) {
      const ux = d2 > 1e-6 ? (h.x - p.x) / d2 : 1, uy = d2 > 1e-6 ? (h.y - p.y) / d2 : 0;
      h.x = p.x + ux * need; h.y = p.y + uy * need;
    }
  }));
}

/** 每步更新：攻擊、打掉後留傳送區、15 秒沒打掉就連線；踩到傳送區記失誤 */
export function updateAtomos(G: GameState, dt: number): void {
  const s = G.p2;
  if (!s || (!s.atomos.length && !s.pads.length)) return;
  const P = G.player;
  hintAvoidPads(G);
  s.atomos.forEach((a) => {
    if (a.dead) return;
    let k = G.ents[a.killer];
    if (!alive(k)) {
      a.killer = pickKiller(G, a); k = G.ents[a.killer];
      // 中途改由玩家接手：一樣跳提示
      if (k === P && !G.auto) alertMsg(G, `去打${atomosDir(a)}的阿托莫斯`, 3);
    }
    // 隊友出現後一點時間才開始打；玩家自己操作時沒有反應時間
    const ready = alive(k) && G.t >= a.born + (isBot(G, k) ? ATOMOS.react : 0);
    if (ready && k.stun <= G.t && dist(k, a) <= ATOMOS.range) {
      a.left -= dt;
      a.hitAt = G.t;
      if (a.left <= 0) {
        a.dead = true;
        a.tether = -1;
        s.pads.push({ x: a.x, y: a.y, stepped: [] });
        G.fx.push({ k: 'hit', x: a.x, y: a.y, until: G.t + 0.8 });
        if (k === P && !P.dead && G.t <= a.born + ATOMOS.life) good(G, TAG, `${ATOMOS.life} 秒內打掉${atomosDir(a)}的阿托莫斯`);
        return;
      }
    }
    // 15 秒沒打掉：連線最近的人吸血（記負責的人一筆）
    if (a.tether < 0 && G.t >= a.born + ATOMOS.life) {
      const near = G.ents.filter(alive).sort((p, q) => dist(p, a) - dist(q, a))[0];
      if (!near) return;
      a.tether = G.ents.indexOf(near);
      const why = `${atomosDir(a)}的阿托莫斯沒打掉，連線吸血`;
      if (k === P) hurtPlayer(G, TAG, why, false, { ...inRange(P, a), r: 1.5, label: `站在離阿托莫斯 ${ATOMOS.range} m 內打掉它` });
      else if (alive(k)) botHit(G, k, TAG, why);
    }
  });
  // 傳送區：角色中心踩進去記一次（每人每個傳送區一次）
  s.pads.forEach((d) => G.ents.forEach((e, i) => {
    if (e.dead || d.stepped.includes(i) || dist(e, d) >= ATOMOS.padR) return;
    d.stepped.push(i);
    const why = '踩到阿托莫斯的傳送區（實戰會被強制傳送）';
    if (e === P) { const d0 = dist(e, d) || 1, k = (ATOMOS.padR + 1.2) / d0; hurtPlayer(G, TAG, why, false, { x: d.x + (e.x - d.x) * k, y: d.y + (e.y - d.y) * k, r: 1, label: '繞開地上的傳送區' }); }
    else botHit(G, e, TAG, why);
  }));
}
