// P1 開場與魔法陣階段的兩種時間軸（P2 第一次、P4 第二次魔法陣用另一套；docs 第 1、2、4 節）。
// 魔法陣的秒數照 cactbot 的判定時間（core/tuning.ts TL1／TL2，錨點＝第一次陰冷擁抱詠唱結束）。
// 每段都是 seg(G, t0) → 結束時間，可以單獨練，也可以串成連續模式（drills/run.ts）。
import type { BladeMode, BriefCard, Drill, Fix, GameState, StoredKind } from '../game/state';
import { hurtPlayer } from '../game/results';
import type { DutyKey } from './seatduty';
import { seqAdd, setCast, alertMsg } from '../game/state';
import { embraceCast } from '../mechanics/embrace';
import { volley } from '../mechanics/volley';
import { flare } from '../mechanics/flare';
import { holy } from '../mechanics/holy';
import { blade, bladeRelease } from '../mechanics/blade';
import { enhance } from '../mechanics/enhance';
import { petrify } from '../mechanics/petrify';
import { aero } from '../mechanics/aero';
import { death } from '../mechanics/death';
import { beam } from '../mechanics/beam';
import { deluge } from '../mechanics/deluge';
import { greatDeluge } from '../mechanics/greatDeluge';
import { at } from '../game/state';
import { OPENER, GREAT_DELUGE, REACT, EMBRACE, VOLLEY, FLARE, HOLY, BLADE, ENHANCE, PETRIFY, BEAM, DELUGE, TL1, TL2, TL1_EMB, TL2_EMB } from '../core/tuning';
import { inArena } from '../core/geometry';
import { homePos } from '../core/positions';
import { npcs } from '../game/bots';
import { flowHtml, PHASE_MECHS } from './mechinfo';

/**
 * P1 開場：2 次暗之刃（左手、右手、雙手三選二，兩次不同）→ 暗之大氾濫，圓形外圍消失、進入 P2 魔法陣。回傳場地變化的時間。
 * 沒出現的第三種留給之後第一個時間軸 1 不帶雲之魔刃的那次（灰機 wiki：不觸發雲之魔刃的全部三次暗之刃攻擊方式一定不重複）。
 */
export function p1Seg(G: GameState, t0: number): number {
  G.round = true;
  const modes = G.rng.shuffle<BladeMode>(['L', 'R', 'B']);
  OPENER.blades.forEach((t, i) => { blade(G, t0 + t, modes[i]); seqAdd(G, t0 + t, '暗之刃'); });
  G.extra.bladeLeft = modes[2];
  // 暗之大氾濫詠唱時全員回到 P2 的站位（不留在暗之刃的安全區附近；否則開場站的位置會讓之後被點火光的人離自己角落太遠）
  at(G, t0 + OPENER.deluge + REACT, () => npcs(G).forEach((e) => { if (!e.dead) e.mt = homePos(e.al, e.role); }));
  return toGem(G, t0 + OPENER.deluge, '進入 P2 第一次魔法陣');
}

/** 暗之大氾濫：圓形場地 → 魔法陣（鑽石形）。詠唱時先標出會消失的外圍；回傳場地變化的時間 */
export function toGem(G: GameState, t0: number, note: string): number {
  const P = G.player;
  // 玩家的站位：和隊友一樣回魔法陣的基本站位（兩套打法相同，見 core/positions.ts）
  const spot = (): Fix => ({ ...homePos(P.al, P.role), r: 2, label: GEM_SPOT });
  at(G, t0, () => {
    G.extra.gemWarn = t0 + GREAT_DELUGE.cast;
    // 詠唱時就畫出綠圈：照綠圈走的人不會停在會消失的外圍
    G.hints = [spot()];
  });
  // 預兆（橘色外圍）出現後，Bot 反應過來走進中間的鑽石形
  at(G, t0 + REACT, () => npcs(G).forEach((e) => { if (!e.dead && !inArena(e.x, e.y)) e.mt = homePos(e.al, e.role); }));
  return greatDeluge(G, t0, note, () => {
    G.round = false;
    G.hints = G.hints.filter((h) => h.label !== GEM_SPOT);
    // 場地變化時不在鑽石形地板上：記在暗之大氾濫，失誤卡寫出該站哪裡（模擬迴圈的「掉落」就不會再記一次）
    if (!P.dead && !inArena(P.x, P.y)) hurtPlayer(G, '暗之大氾濫', '場地變化時沒有站進中間的鑽石形地板，掉了下去', true, spot());
  }, '大傷害全場 AOE＋出血；橘色外圍會消失，站進中間的鑽石形地板');
}

/** 暗之大氾濫（圓形 → 魔法陣）時玩家的綠圈與失誤卡的正確處理 */
export const GEM_SPOT = '站進中間的鑽石形地板（你的魔法陣站位）';

/**
 * 魔法陣階段怎麼結束：game＝暗之氾濫後結束這局（單獨練）；next＝暗之氾濫後接下一階段；
 * enrage＝P4 第二次魔法陣，最後是暗之大氾濫（強制團滅），撐到這裡就算打完。
 */
export type TlEnd = 'game' | 'next' | 'enrage';

function tlEnd(G: GameState, t0: number, end: TlEnd): number {
  if (end !== 'enrage') return deluge(G, t0, end === 'game');
  seqAdd(G, t0, '暗之大氾濫（強制團滅）');
  at(G, t0, () => setCast(G, '暗之大氾濫', GREAT_DELUGE.cast, '強制團滅：撐到這裡就打完了'));
  at(G, t0 + GREAT_DELUGE.cast, () => { G.fx.push({ k: 'flash', until: G.t + 0.6 }); alertMsg(G, '暗之大氾濫（強制團滅）：戰鬥結束', 3); G.endT = G.t + 1; });
  return t0 + GREAT_DELUGE.cast + 1;
}

/** 時間軸 1（P2 或 P4）；回傳階段結束時間 */
export function tl1Seg(G: GameState, t0: number, end: TlEnd = 'game'): number {
  const { rng } = G;
  const k: StoredKind = rng.chance(0.5) ? 'aero' : 'death', k2: StoredKind = k === 'aero' ? 'death' : 'aero';
  // 不帶雲之魔刃的那次：前面有 P1 開場就用 P1 沒出現的第三種（只用一次）；單獨練這段時隨機
  const m1 = G.extra.bladeLeft ?? rng.pickOne<BladeMode>(['L', 'R', 'B']);
  G.extra.bladeLeft = undefined;
  // 帶雲之魔刃（超賦後）的那次一定單手，和這個時間軸前一次暗之刃不同手（沿用原本的處理，不受上面規則限制）
  const m2 = rng.pickOne((['L', 'R'] as BladeMode[]).filter((x) => x !== m1));
  // 減益秒數見 TL1_EMB（推算：第一次 56／110、第二次 44／102）；兩次各 12 人，每人只拿一次
  // A＝第一次陰冷擁抱詠唱結束；每一招從「判定時間 − 詠唱秒數」開始詠唱（X＝TL1）
  const A = t0 + EMBRACE.cast, X = TL1;
  const g1 = embraceCast(G, t0, TL1_EMB[0]);
  embraceCast(G, A + X.grim2 - EMBRACE.cast, TL1_EMB[1], { after: g1 });
  volley(G, A + X.volley1 - VOLLEY.fire[0]);
  // 齊射途中點名火光，火光後接黑暗神聖
  flare(G, A + X.flare - FLARE.cast);
  holy(G, A + X.holy - HOLY.cast);
  const tB = A + X.blade - BLADE.cast;
  blade(G, tB, m1);
  seqAdd(G, tB, '暗之刃');
  enhance(G, A + X.enhance - ENHANCE.cast, k);
  petrify(G, A + X.petrify - PETRIFY.cast);
  bladeRelease(G, A + X.blade2 - BLADE.cast, m2, k);
  volley(G, A + X.volley2 - VOLLEY.fire[0]);
  // TODO(確認): 最後的超勁風／極死固定用「沒被超賦儲存的那一個」，docs 沒寫是否一定如此
  (k2 === 'aero' ? aero : death)(G, A + X.final - 4.5, 4.5);
  return tlEnd(G, A + (end === 'enrage' ? X.enrage - GREAT_DELUGE.cast : X.flood - DELUGE.cast), end);
}

/** 時間軸 2（P2 或 P4）；回傳階段結束時間 */
export function tl2Seg(G: GameState, t0: number, end: TlEnd = 'game'): number {
  const { rng } = G;
  const k1: StoredKind = rng.chance(0.5) ? 'aero' : 'death', k2: StoredKind = rng.chance(0.5) ? 'aero' : 'death';
  const m = rng.pickOne<BladeMode>(['L', 'R']);
  // 減益秒數見 TL2_EMB（推算：第一次 48／106、第二次 55／57）；兩次各 12 人，每人只拿一次
  const A = t0 + EMBRACE.cast, X = TL2;
  const g1 = embraceCast(G, t0, TL2_EMB[0]);
  embraceCast(G, A + X.grim2 - EMBRACE.cast, TL2_EMB[1], { after: g1 });
  volley(G, A + X.volley1 - VOLLEY.fire[0]);
  (k1 === 'aero' ? aero : death)(G, A + X.first - 5, 5);
  enhance(G, A + X.enhance - ENHANCE.cast, k2);
  beam(G, A + X.beam - BEAM.cast);
  // 接暗之刃：最後全員擠到最靠中央的安全格排一直線（不要散到菱形尖端，暗之刃往哪邊都走得到）
  volley(G, A + X.volley2 - VOLLEY.fire[0], { stack: true });
  // 齊射式還在打的時候開始詠唱暗之刃
  bladeRelease(G, A + X.blade - BLADE.cast, m, k2);
  flare(G, A + X.flare - FLARE.cast);
  return tlEnd(G, A + (end === 'enrage' ? X.enrage - GREAT_DELUGE.cast : X.flood - DELUGE.cast), end);
}

export const OPENER_BRIEF = '場地是大圓形，地面中央有一個正方形（轉 45°）。'
  + flowHtml(['暗之刃 ×2（左手、右手、雙手三選二，兩次不同）', '暗之大氾濫 → 場地變成鑽石形魔法陣']);
export const TL1_BRIEF = flowHtml(['陰冷擁抱 ×2', '齊射式波動砲', '火光', '黑暗神聖', '暗之刃', '附魔超勁風／附魔極死', '超石化', '暗之刃＋存的超勁風／極死', '齊射式波動砲', '極死／超勁風'])
  + '<p class="bnote">陰冷擁抱的減益：第一次 56／110 秒、第二次 44／102 秒（推算），攥魂之手會在其他機制的空檔處理。</p>';
export const TL2_BRIEF = flowHtml(['陰冷擁抱 ×2', '齊射式波動砲', '超勁風／極死', '附魔超勁風／附魔極死', '連射式波動砲', '齊射式波動砲', '暗之刃＋存的超勁風／極死', '火光'])
  + '<p class="bnote">陰冷擁抱的減益：第一次 48／106 秒、第二次 55／57 秒（推算），攥魂之手會在其他機制的空檔處理。</p>';

/** 說明卡（ui/briefcard.ts）：P1 開場、時間軸 1、時間軸 2、P2／P4 魔法陣階段 */
const EMBRACE_TODO = '陰冷擁抱的減益會在其他機制的空檔結束，先記住自己那批的手勢。';
const TL1_MORE = '時間軸 1 的陰冷擁抱減益：第一次 56／110 秒、第二次 44／102 秒（推算值）。';
const TL2_MORE = '時間軸 2 的陰冷擁抱減益：第一次 48／106 秒、第二次 55／57 秒（推算值）。';
/** 魔法陣階段（兩套時間軸都可能出）的「你這個座位」：黑暗神聖只在時間軸 1、連射式只在時間軸 2 */
const GEM_DUTY: DutyKey[] = ['embrace', 'flare', 'holy', 'beam', 'aero', 'death'];
export const OPENER_CARD: BriefCard = {
  lead: '場地是大圓形。王連放 2 次暗之刃，接著暗之大氾濫把場地變成鑽石形魔法陣。',
  todo: { all: ['單手舉刀：站到王<b>放下的那隻手底下</b>（沒舉刀那側）。', '雙手舉刀：退到地面中央正方形的<b>北角</b>。', '暗之大氾濫詠唱時，站到不會消失的地板上。'] },
  more: ['2 次暗之刃的攻擊方式不同（左手、右手、雙手三選二）；沒出現的那種會留到魔法陣時間軸 1 的第一次暗之刃。'],
  flow: ['暗之刃', '暗之刃', '暗之大氾濫'],
  seatDuty: ['blade1', 'gem'],
};
export const TL1_CARD: BriefCard = {
  lead: '鑽石形魔法陣的時間軸 1：火光和黑暗神聖在前段，超石化在後段。',
  todo: { all: [EMBRACE_TODO, '暗之刃之後聽台詞，記住存的是超勁風還是極死。', '超石化判定時，面向<b>沒有邪眼</b>的那一側。'] },
  more: [TL1_MORE],
  seatDuty: ['embrace', 'flare', 'holy', 'aero', 'death'],
  flow: ['陰冷擁抱', '齊射式波動砲', '火光', '黑暗神聖', '暗之刃', '附魔超勁風／附魔極死', '超石化', '暗之刃', '超勁風／極死', '齊射式波動砲', '極死／超勁風'],
};
export const TL2_CARD: BriefCard = {
  lead: '鑽石形魔法陣的時間軸 2：連射式波動砲在中段，最後是火光。',
  todo: { all: [EMBRACE_TODO, '連射式波動砲：<b>坦克站最前</b>，其他人排在後面。', '接暗之刃的齊射式波動砲：最後全員擠到<b>最靠場中央的安全格</b>。'] },
  more: [TL2_MORE],
  seatDuty: ['embrace', 'aero', 'death', 'beam', 'flare'],
  flow: ['陰冷擁抱', '齊射式波動砲', '超勁風／極死', '附魔超勁風／附魔極死', '連射式波動砲', '齊射式波動砲', '暗之刃', '超勁風／極死', '火光'],
};
/** 階段練習的 P2（兩套時間軸隨機一套）與 P4（另一套） */
export const P2_PHASE_CARD: BriefCard = {
  lead: '鑽石形魔法陣。兩套時間軸隨機出一套，P4 用另一套。',
  todo: { all: [EMBRACE_TODO, '暗之刃之後聽台詞，記住存的是超勁風還是極死。', '接暗之刃的齊射式波動砲：最後全員擠到<b>最靠場中央的安全格</b>。'] },
  more: [TL1_MORE, TL2_MORE],
  seatDuty: GEM_DUTY,
};
export const P4_PHASE_CARD: BriefCard = {
  lead: '回到鑽石形魔法陣，用 P2 沒用到的另一套時間軸。單獨練時隨機一套。',
  todo: { all: [EMBRACE_TODO, '暗之刃之後聽台詞，記住存的是超勁風還是極死。', '最後的<b>暗之大氾濫</b>是強制團滅。'] },
  more: [TL1_MORE, TL2_MORE],
  seatDuty: GEM_DUTY,
};

export const opener: Drill = {
  tl: true,
  name: 'P1 開場',
  sub: '暗之刃×2 → 暗之大氾濫',
  brief: OPENER_BRIEF,
  card: OPENER_CARD,
  info: PHASE_MECHS.p1,
  setup(G) {
    const end = p1Seg(G, 0);
    at(G, end + 2, () => { G.endT = G.t; });
  },
};

export const tl1: Drill = {
  tl: true,
  name: 'P2 時間軸 1',
  sub: '火光 → 神聖 → 刃 → 超賦 → 石化',
  brief: TL1_BRIEF,
  card: TL1_CARD,
  info: PHASE_MECHS.tl1,
  setup(G) { tl1Seg(G, 0); },
};

export const tl2: Drill = {
  tl: true,
  name: 'P2 時間軸 2',
  sub: '超勁風／極死 → 超賦 → 連射 → 火光',
  brief: TL2_BRIEF,
  card: TL2_CARD,
  info: PHASE_MECHS.tl2,
  setup(G) { tl2Seg(G, 0); },
};
