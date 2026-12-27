/*
 * 暗之刃（＋超賦後的 bladeRelease）
 * 時間點（相對 t0）：0 開始詠唱、王舉刀；+cast 判定。bladeRelease 在判定後接無讀條的超勁風／極死。
 * 判定規則：L／R 單手 → 安全區是王放下的那隻手（沒舉刀那側）手掌正下方的圓，緊貼王身邊（判定圈要整個在 pocketR 內）；
 *   其他地方全中（cactbot：under front right／left；灰機 wiki：大範圍環形 AOE，安全區位於未舉刀的另一隻手；老闆實戰：放下的手掌心下就是安全區）。
 *   B 雙手 → 判定圈碰到大橢圓（BLADE.bothCY/RX/RY，幾乎蓋滿魔法陣）即中，要離開。被打中為非致命失誤（DoT）。
 *   P1 開場 2 次暗之刃從左手、右手、雙手三選二（不重複），沒出現的第三種是時間軸 1 不帶雲之魔刃的那次；超賦後一定是單手（由時間軸組裝時保證）。
 * 估計值：詠唱 4.5 秒、單手安全區 (±7, −13) 半徑 5 m（P1 開場和魔法陣相同，見 tuning.ts BLADE）。
 * P1 開場（圓形場地）：雙手是北半場的橢圓，退到地面中央正方形的北角即安全（見 tuning.ts OPENER）。
 */
import { R } from '../core/constants';
import { insideCircle } from '../core/hit';
import { BLADE, OPENER, FLOOR_SQ, HIT, GEM_CUT } from '../core/tuning';
import { POCKET } from '../core/positions';
import { at, setCast, seqAdd, type BladeMode, type Entity, type Fix, type GameState, type StoredKind } from '../game/state';
import { good, hurtPlayer, botHit } from '../game/results';
import { claim, npcSettle, npcs, afterVolley, atOrNow, goAfterVolley } from '../game/bots';
import { aero } from './aero';
import { death } from './death';

/**
 * 單手安全區的綠圈：從手掌下的中心往南移 HINT_IN，半徑 HINT_R。
 * 整個在安全區裡（HINT_IN＋HINT_R＋判定圈 ≤ pocketR），魔法陣上也整個在北邊切線南側的地板上。
 */
const HINT_IN = 1, HINT_R = 3;
/** 隊友（含示範時的玩家）站的範圍：綠圈中心 STAND_R 內；魔法陣上不站進切線外 1 m（王底下沒地板） */
const STAND_R = 2.5, VOID_MARGIN = 1;

/** L＝左手舉刀 → 安全區在東（side 1）；R → 西（side −1） */
export const bladeSide = (mode: BladeMode): number => (mode === 'L' ? 1 : -1);

export function blade(G: GameState, t0: number, mode: BladeMode, tagExtra = '', goHome = true): number {
  const tag = '暗之刃' + tagExtra;
  const me = claim(G, t0);
  if (goHome) npcSettle(G, t0 + BLADE.cast + 0.3, me);
  const side = bladeSide(mode);
  // 單手：安全區在王放下的那隻手掌下（P1 開場和魔法陣相同）。雙手：P1 打北半場的橢圓，站到地面中央正方形的北角就安全；魔法陣上幾乎打滿全場。
  // 連續模式裡同一局會從 P1 進到 P2，所以場地形狀要在開始詠唱時才決定
  const dir = side > 0 ? '東' : '西';
  const pocket = { c: POCKET(side), r: BLADE.pocketR };
  const shape = (round: boolean) => {
    const inBoth = (e: Entity): boolean => (round
      ? ((e.x / (OPENER.bothRX + HIT)) ** 2 + ((e.y - OPENER.bothCY) / (OPENER.bothRY + HIT)) ** 2 <= 1)
      : ((e.x / (BLADE.bothRX + HIT)) ** 2 + ((e.y - BLADE.bothCY) / (BLADE.bothRY + HIT)) ** 2 <= 1));
    const bothLabel = round ? '到地面中央正方形的北角（直角）' : '退到南側（或東西角尖）';
    const safe = (e: Entity): boolean => (mode === 'B' ? !inBoth(e) : insideCircle(e, pocket.c, pocket.r));
    // 綠圈（提示、正確處理）：手掌下稍微往南（魔法陣上王底下沒有地板），和隊友站的位置相同
    const oneLabel = `${dir}側放下的那隻手底下（沒舉刀那側）`;
    const fix: Fix = mode === 'B' ? (round ? { x: 0, y: -FLOOR_SQ + 0.8, r: 1.6, label: bothLabel } : { x: 0, y: BLADE.bothCY + BLADE.bothRY + 2.5, r: 1.8, label: bothLabel })
      : { x: pocket.c.x, y: pocket.c.y + HINT_IN, r: HINT_R, label: oneLabel };
    return { round, bothLabel, safe, fix };
  };
  let S = shape(false);
  at(G, t0, () => {
    S = shape(!!G.round);
    const { round, bothLabel, fix } = S;
    setCast(G, '暗之刃', BLADE.cast, round ? '看王舉刀：單手→站到王放下的那隻手底下（緊貼王身邊）；雙手→退到地面中央正方形的北角（直角），不用退太後面' : '看王舉刀：單手→站到王放下的那隻手底下（緊貼王身邊）；雙手→幾乎打滿全場，退到南側（或東西角尖）');
    G.extra.arms = { mode, until: t0 + BLADE.cast + 0.1 };
    const spots = new Map(npcs(G).map((e) => {
      if (mode === 'B' && round) return [e, { x: G.rng.rnd(-3, 3), y: -FLOOR_SQ + G.rng.rnd(0.3, 1.6) }];
      // P2 雙手：南側安全區（橢圓下緣外、菱形內）
      if (mode === 'B') { const y = BLADE.bothCY + BLADE.bothRY + G.rng.rnd(1.6, 4.5), w = Math.max(0.5, R - y - 1.5); return [e, { x: G.rng.rnd(-w, w), y }]; }
      // 單手：站在綠圈裡（手掌下）；魔法陣上不站進王底下沒地板的地方
      const a = G.rng.rnd(0, 6.28), r = G.rng.rnd(0, STAND_R);
      const y = fix.y + Math.cos(a) * r;
      return [e, { x: fix.x + Math.sin(a) * r, y: round ? y : Math.max(y, GEM_CUT + VOID_MARGIN) }];
    }));
    // 齊射途中開始詠唱（攻略：約第 3 發）：躲完第 4 發才過去
    spots.forEach((p, e) => { e.buffs.sprint = G.t + 5; goAfterVolley(G, e, p); });
    atOrNow(G, afterVolley(G), () => { G.hints = [{ ...fix, label: mode === 'B' ? bothLabel : '放下的那隻手底下' }]; });
  });
  at(G, t0 + BLADE.cast, () => {
    G.hints = [];
    const P = G.player, { round, safe, fix } = S;
    G.fx.push(mode === 'B'
      ? (round ? { k: 'bladeB', ell: { cx: 0, cy: OPENER.bothCY, rx: OPENER.bothRX, ry: OPENER.bothRY }, until: G.t + 0.6 } : { k: 'bladeB', ell: { cx: 0, cy: BLADE.bothCY, rx: BLADE.bothRX, ry: BLADE.bothRY }, until: G.t + 0.6 })
      : { k: 'bladeS', side, round, until: G.t + 0.6 });
    G.ents.forEach((e) => { if (!e.isPlayer && !e.dead && !safe(e)) botHit(G, e, tag, '被暗之刃打中'); });
    if (P.dead) return;
    if (safe(P)) good(G, tag, mode === 'B' ? '躲開雙手暗之刃' : `站在${dir}側放下的那隻手底下（沒舉刀那側）`, fix);
    else hurtPlayer(G, tag, mode === 'B' ? (round ? '沒退到地面中央正方形的北角，被雙手暗之刃打中' : '站在王身邊，被雙手暗之刃打中') : `不在放下的那隻手底下（這次王的刀舉在${side > 0 ? '西' : '東'}側 → 安全在${dir}側放下的那隻手底下，緊貼王身邊）`, false, fix);
  });
  return t0 + BLADE.cast;
}

/** 超賦後的暗之刃（一定單手），判定後無讀條釋放儲存的超勁風／極死 */
export function bladeRelease(G: GameState, t0: number, mode: BladeMode, kind: StoredKind): number {
  seqAdd(G, t0, `暗之刃＋${kind === 'aero' ? '超勁風' : '極死'}（超賦）`);
  const end = blade(G, t0, mode, '（超賦）', false);
  return kind === 'aero' ? aero(G, end, 0) : death(G, end, 0);
}
