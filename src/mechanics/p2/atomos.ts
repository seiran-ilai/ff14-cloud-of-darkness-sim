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
import { at, alertMsg, seqAdd, type Entity, type GameState } from '../../game/state';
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
  seqAdd(G, t, '阿托莫斯出現');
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

/** 每步更新：攻擊、打掉後留傳送區、15 秒沒打掉就連線；踩到傳送區記失誤 */
export function updateAtomos(G: GameState, dt: number): void {
  const s = G.p2;
  if (!s || (!s.atomos.length && !s.pads.length)) return;
  const P = G.player;
  s.atomos.forEach((a) => {
    if (a.dead) return;
    let k = G.ents[a.killer];
    if (!alive(k)) { a.killer = pickKiller(G, a); k = G.ents[a.killer]; }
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
      if (k === P) hurtPlayer(G, TAG, why, false, { x: a.x, y: a.y, r: 1.5, label: `站在 ${ATOMOS.range} m 內打掉阿托莫斯` });
      else if (alive(k)) botHit(G, k, TAG, why);
    }
  });
  // 傳送區：角色中心踩進去記一次（每人每個傳送區一次）
  s.pads.forEach((d) => G.ents.forEach((e, i) => {
    if (e.dead || d.stepped.includes(i) || dist(e, d) >= ATOMOS.padR) return;
    d.stepped.push(i);
    const why = '踩到阿托莫斯的傳送區（實戰會被強制傳送）';
    if (e === P) hurtPlayer(G, TAG, why, false);
    else botHit(G, e, TAG, why);
  }));
}
