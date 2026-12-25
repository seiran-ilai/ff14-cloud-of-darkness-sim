/*
 * 黑暗神聖
 * 時間點（相對 t0）：0 開始詠唱、點名 6 名補師；+cast 判定 6 處分攤。
 * 判定規則：判定圈要整個在自己隊伍、自己小隊（前排 MT 組／後排 ST 組）的分攤圈 stackR 內。
 *   例外：剛丟完 B 隊伍（南）火光的 MT 組玩家站進 B 後排 → 只給提醒（攻略允許靠減傷 3:5 吃）。
 * 估計值：詠唱 4 秒、分攤圈半徑 3.2 m（見 tuning.ts HOLY）。
 */
import { ALS, partyOf, type Party } from '../core/constants';
import { dist } from '../core/geometry';
import { HOLY, ZY } from '../core/tuning';
import { HOLY_SPOT } from '../core/positions';
import { at, setCast, seqAdd, type Entity, type GameState } from '../game/state';
import { good, bad, warn, botHit } from '../game/results';
import { claim, npcSettle, npcs } from '../game/bots';

const partyName = (p: Party): string => (p === 'MT' ? '前排（MT 組）' : '後排（ST 組）');

export function holy(G: GameState, t0: number): number {
  const me = claim(G, t0);
  const tag = '黑暗神聖';
  seqAdd(G, t0, '黑暗神聖');
  /** 剛丟完 B 火光的人改進 B 後排（判定時呼叫：黑暗神聖在火光判定後 6 秒內開始詠唱才算「剛丟完」） */
  const bFlare = (): Entity | undefined => (G.extra.flare && G.t - HOLY.cast - (G.extra.flareT ?? -99) < 6 ? G.extra.flare.B : undefined);
  at(G, t0, () => {
    setCast(G, '黑暗神聖', HOLY.cast, '6 處分攤：A／B／C 由西到東，前排 MT 組、後排 ST 組');
    G.extra.holy = true;
    const bF = G.extra.flare && G.extra.flare.B;
    // 子言+MMW：火光的集合點在王腳下，離分攤點較遠，等火光判定（約 0.5 秒後）才離開人群
    const flareTg = Object.values(G.extra.flare ?? {});
    const move = (only?: (e: Entity) => boolean): void => npcs(G).filter((e) => !only || only(e)).forEach((e) => {
      const s = HOLY_SPOT(e.al, e === bF ? 'ST' : partyOf(e.role));
      e.mt = { x: s.x + G.rng.rnd(-1.2, 1.2), y: s.y + G.rng.rnd(-1, 1) };
    });
    // flareT 是火光「判定」的時間。比 t0−6 還早（或沒有）＝這次火光還在詠唱、沒被點的人還在王腳下集合：
    // 子言版此時分兩批走，被點的人先去分攤點，其他人等 ZY.holyDelay 讓火光判定完再走。
    // 火光剛判定完 6 秒內才開始的黑暗神聖（大家已散開）照原本一起走。
    if (G.strategy === 'zy' && G.extra.flare && (G.extra.flareT ?? -99) < t0 - 6) {
      move((e) => flareTg.includes(e));
      at(G, G.t + ZY.holyDelay, () => move((e) => !flareTg.includes(e)));
    }
    else move();
    const P = G.player;
    G.hints = [{ ...HOLY_SPOT(P.al, partyOf(P.role)), r: 2.6, label: `${P.al} ${partyOf(P.role)}組` }];
  });
  at(G, t0 + HOLY.cast, () => {
    G.extra.holy = false;
    G.hints = [];
    const P = G.player;
    ALS.forEach((al) => (['MT', 'ST'] as const).forEach((p) => { const s = HOLY_SPOT(al, p); G.fx.push({ k: 'stack', x: s.x, y: s.y, until: G.t + 0.7 }); }));
    const bF = bFlare();
    G.ents.forEach((e) => {
      if (e.isPlayer || e.dead) return;
      const ok = [partyOf(e.role), ...(e === bF ? ['ST' as const] : [])].some((p) => dist(e, HOLY_SPOT(e.al, p)) <= HOLY.stackR);
      if (!ok) botHit(G, e, tag, '沒進分攤');
    });
    if (P.dead) return;
    const party = partyOf(P.role), s = HOLY_SPOT(P.al, party), d = dist(P, s);
    const fix = { ...s, r: HOLY.stackR, label: `${P.al} 隊伍${partyName(party)}` };
    // TODO(確認): legacy 只對 B 隊伍（6 秒內丟過火光）開例外；A／C 的火光玩家是否也允許換排，未定
    if (bF === P && party === 'MT' && dist(P, HOLY_SPOT('B', 'ST')) <= HOLY.stackR) {
      warn(G, tag, '剛丟完南邊火光來不及進前排，改進後排（攻略允許微調，靠減傷 3:5 吃）', fix);
      return;
    }
    if (d <= HOLY.stackR) good(G, tag, `進了 ${P.al} 隊伍${partyName(party)}的分攤`, fix);
    else bad(G, tag, `沒進 ${P.al} 隊伍${partyName(party)}的分攤`, fix);
  });
  npcSettle(G, t0 + 4.4, me);
  return t0 + 4.5;
}
