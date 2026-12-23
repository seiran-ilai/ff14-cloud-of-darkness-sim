// 混沌迫近（P3 華容道）：每個座位換位前／換位後在哪一區、要記住什麼。說明卡（ui/briefcard.ts）和換位瞬間的提示（ui/swapnote.ts）共用。
// 只是說明文字，不影響判定與 Bot。內容依據：
//   イディル改＝mechanics/p2/swap.ts swapPairs、drills/variants.ts p3swap；
//   子言+MMW＝core/zyPositions.ts zySwapPairs／zyOutRole、drills/zyinfo.ts 混沌迫近／潛地式波動砲。
// 實戰換到哪一端（北或南）看當下落點，所以內場 12 個角落座位都寫成「可能換到外場」。
// 子言：每個人都換到對面一側，內場 12 人一定會換（對面平臺、對面北角或南角三種落點）。
import { roleType, type Alliance, type Role, type RoleType } from '../core/constants';
import { zoneOf } from '../core/p2';
import { mulberry32 } from '../core/rng';
import { ZY_CORNER_SEATS } from '../core/zyPositions';
import type { Strategy } from '../core/strategy';

/**
 * goIn：外場 MT／H2／D1，一定換進內場；maybeOut：內場角落，可能換到外場（子言：一定換到對面一側）；
 * platform：不進內場，但東西平臺互換（外場 D2～D4，兩套打法相同）
 */
export type SwapKind = 'goIn' | 'maybeOut' | 'platform';

export interface SwapPart { zone: string; todo: string[] }
export interface SwapBrief {
  kind: SwapKind;
  before: SwapPart;
  /** 換位後（換到另一區）；不換區的座位沒有 */
  after?: SwapPart;
  /** 換位瞬間的提示（換到內場／外場時的第一步）；沒有就用 after.todo[0] */
  next?: { in?: string; out?: string };
  /** 不換區的座位：一句說明（開頭是「這個座位不會換」） */
  note?: string;
  /** 收合的細節 */
  more: string[];
}

const FAR: Role[] = ['MT', 'H2', 'D1'];
const side = (al: Alliance): string => (al === 'A' ? '西' : '東');
const other = (al: Alliance): string => (al === 'A' ? '東' : '西');
/** 內場角落座位在哪一側（西北、西南角＝西；東北、東南角＝東） */
const CORNER_SIDE: Record<string, '西' | '東'> = {
  'A-ST': '西', 'A-H1': '西', 'B-D1': '西', 'B-MT': '西', 'B-H1': '西', 'B-D3': '西',
  'C-ST': '東', 'C-H1': '東', 'B-D2': '東', 'B-ST': '東', 'B-H2': '東', 'B-D4': '東',
};
export const CORNER_NAME: Record<string, string> = {
  'A-ST': '西北角', 'A-H1': '西北角', 'B-D1': '西北角', 'C-ST': '東北角', 'C-H1': '東北角', 'B-D2': '東北角',
  'B-MT': '西南角', 'B-H1': '西南角', 'B-D3': '西南角', 'B-ST': '東南角', 'B-H2': '東南角', 'B-D4': '東南角',
};
const ROLE_POS: Record<RoleType, Role> = { tank: 'MT', heal: 'H2', dps: 'D1' };
const TYPE_NAME: Record<RoleType, string> = { tank: '坦克', heal: '補師', dps: 'DPS' };

export function swapKind(_s: Strategy, al: Alliance, role: Role): SwapKind {
  if (zoneOf(al, role) === 'in') return 'maybeOut';
  return FAR.includes(role) ? 'goIn' : 'platform';
}

/** 會換到另一區的座位 */
export const swapsZone = (s: Strategy, al: Alliance, role: Role): boolean => {
  const k = swapKind(s, al, role);
  return k === 'goIn' || k === 'maybeOut';
};

/** 子言：換進角落後的第一步（從平臺進來或角落換角落都一樣） */
const zyCorner = (t: RoleType): string => (t === 'tank'
  ? '坦克先<b>挑釁</b>王，站路口旁那格（潛地式時換到角落格逆時針側那格）。'
  : `站對方的待機格，潛地式時到<b>${t === 'heal' ? '橫向' : '縱向'}凸出格</b>。`);
/** 換到平臺後的第一步 */
const toPlatform = (s: Strategy, t: RoleType): string => {
  if (t === 'tank') return '坦克先<b>挑釁</b>小王，拉小王<b>面向場外</b>。';
  return s === 'zy' ? `照本人職能補進 <b>${ROLE_POS[t]}</b> 的位置（原內組）。` : `接手平臺上${TYPE_NAME[t]}的座位（${ROLE_POS[t]}），照那個座位站。`;
};

/** 換位後的第一步（換位瞬間的提示也用這一條） */
function firstAfter(s: Strategy, k: SwapKind, t: RoleType): string {
  if (k === 'goIn') {
    if (s === 'zy') {
      if (t === 'tank') return zyCorner(t);
      return `${TYPE_NAME[t]}站對方的待機格：${t === 'heal' ? '<b>十字路口直向往中間那格</b>' : '<b>縱向凸出格</b>'}（潛地式時${t === 'heal' ? '補師換到橫向凸出格' : '留在縱向凸出格'}）。`;
    }
    if (t === 'tank') return '坦克先<b>挑釁</b>王，站到角落格往中間 2 格。';
    return `接手那個角落${TYPE_NAME[t]}的座位，${t === 'heal' ? '站<b>角落格北邊</b>' : '站<b>角落格南邊</b>'}。`;
  }
  return toPlatform(s, t);
}

/** 一個座位的換位說明。al／role＝換位前的座位（本人） */
export function swapBrief(s: Strategy, al: Alliance, role: Role): SwapBrief {
  const k = swapKind(s, al, role), t = roleType(role), key = `${al}-${role}`;
  const zy = s === 'zy';
  if (k === 'platform') {
    if (zy) {
      return {
        kind: k,
        before: { zone: `外場・${side(al)}平臺`, todo: ['混沌迫近詠唱時站<b>平臺內側</b>（外側留給 MT／H2／D1）。', `換位後到<b>${other(al)}平臺</b>，站同樣的位置；踩 6／3 點的塔，雙手球站圈外。`] },
        note: `這個座位不會換到內場：會換到對面平臺（${side(al)}平臺 → ${other(al)}平臺），和對面的 D2～D4 互換。`,
        more: ['換位後身邊的 MT／H2／D1 換成從內場出來的人（原內組）：分攤時原內組站圈內，你站圈外。', '第 2 次分散式波動砲：D2～D4 位置不變，原內 T／H／D 補進 MT／H2／D1 的位置。'],
      };
    }
    return {
      kind: k,
      before: { zone: `外場・${side(al)}平臺`, todo: ['混沌迫近詠唱時留在原地。', `換位後到<b>${other(al)}平臺</b>，站同樣的位置。`] },
      note: `這個座位不會換到內場：D2／D3／D4 只和另一側平臺的同職能互換（${side(al)}平臺 → ${other(al)}平臺）。`,
      more: ['換位後照新座位站（另一側平臺同職能的座位），之後的站位和原本一樣。'],
    };
  }
  if (k === 'goIn') {
    const corner = `${other(al)}北角或${other(al)}南角`;
    return {
      kind: k,
      before: { zone: `外場・${side(al)}平臺`, todo: zy
        ? ['混沌迫近詠唱時站<b>平臺外側</b>（MT／H2／D1 外側、D2～D4 內側）。']
        : ['混沌迫近詠唱時留在原地。'] },
      after: { zone: `內場・${corner}`, todo: [
        firstAfter(s, k, t),
        '潛地式波動砲：被點的人沿井字外圈<b>順時針跑一圈</b>；沒被點的人讓路。',
        '每格只能站 1 人，站滿 <b>45 秒</b>會消失。',
      ] },
      more: zy ? [
        `換到哪一角看當下落點：${side(al)}平臺的 MT／H2／D1 進${corner}（模擬器每局隨機，東西兩側各自決定）。`,
        '進格子後坐對方的座位：MT→坦克、H2→十字路口直向往中間那格、D1→縱向凸出格（不是同職能互換）。',
        '潛地式詠唱時的預站位：T 站角落格逆時針側那格、H 站橫向凸出格、D 站縱向凸出格。被點的人跑完一圈停在原本 T 那格。',
        '之後在內場處理：三重暗之戰技、恐懼之雲、凝聚式／分散式波動砲（照內場的站法）。',
      ] : [
        `換到哪一角看當下落點：${side(al)}平臺的 MT／H2／D1 進${corner}（模擬器隨機）。`,
        '進格子後接手那個角落同職能的座位，之後照那個座位站。',
        '之後在內場處理：三重暗之戰技、恐懼之雲、凝聚式／分散式波動砲（照內場的站法）。',
      ],
    };
  }
  // maybeOut：內場角落
  const cs = CORNER_SIDE[key], cn = CORNER_NAME[key];
  const plat = cs === '西' ? '東' : '西';
  const preIn = zy && (role === 'H1' && al !== 'B' || al === 'B' && (role === 'D3' || role === 'D4'))
    ? '混沌迫近詠唱時，你站在縱向凸出格：<b>進十字路口格</b>。'
    : zy ? '混沌迫近詠唱時留在待機格。' : '混沌迫近詠唱時留在自己的格子。';
  if (zy) {
    return {
      kind: k,
      before: { zone: `內場・${cn}`, todo: [preIn] },
      after: { zone: `${plat}平臺、${plat}北角或${plat}南角`, todo: [
        `到<b>${plat}平臺</b>：${toPlatform(s, t).replace(/<\/?b>/g, '')}`,
        `到<b>${plat}北角</b>：${zyCorner(t).replace(/<\/?b>/g, '')}`,
        `到<b>${plat}南角</b>：站法和${plat}北角一樣。`,
      ] },
      next: { out: toPlatform(s, t), in: zyCorner(t) },
      more: [
        `內場 12 人一定會換到對面一側。換到哪裡看當下落點：對面平臺的 MT／H2／D1 換進${cn}時，你到${plat}平臺；對面平臺換的是別的角落時，${cn}和${plat}側剩下的一角互換（可能是對角）。`,
        '到外場後照本人職能補位：坦克→MT、補師→H2、DPS→D1；下一次波動球踩 12／9 點的塔，雙手球站圈內。',
        '換位後外場：跳躍波動砲、恐懼之雲的十字 MT／D1／D3 往北、H2／D2／D4 往南；第 2 次分散式波動砲補進 MT／H2／D1 的位置。',
        '換到另一個角落：坐那個角落同職能類型的座位。潛地式預站位：T 角落格逆時針側那格、H 橫向凸出格、D 縱向凸出格。',
        '模擬器每局東西兩側各自隨機決定換北角或南角。',
      ],
    };
  }
  return {
    kind: k,
    before: { zone: `內場・${cn}`, todo: [preIn] },
    after: { zone: `如果換到外場：${plat}平臺`, todo: [
      firstAfter(s, k, t),
      '波動的詛咒快結束時<b>面向場外</b>；跳躍波動砲照正擊／側擊的順序躲。',
      // 條件句（不是預告這局換哪一端）：「如果這次換的是 X：……」
      `如果這次換的是另一端（${cn[1] === '北' ? '南' : '北'}端兩角）：你換到同一排${cs === '西' ? '東' : '西'}側的角落，接手同職能的座位。`,
    ] },
    more: [
      `北端或南端兩角換到平臺（看當下落點）：${cn}被換時到<b>${plat}平臺</b>；另一端兩角東西互換。`,
      '到外場後接手同職能的座位（MT／H2／D1），之後照那個座位站。',
    ],
  };
}

// ---------- 單練用換位後的身分練習 ----------
// P3 單一機制只發生在某一區（例如波動的詛咒只在外場），但這個座位換位後會到那一區時，
// 單練直接讓玩家操作「換位後坐的那個座位」開局（只換玩家操作哪一個角色，不動機制、Bot）。

/** 只在某一區發生的 P3 單練：out＝外場、outMT＝外場 MT、in＝內場格子 */
export const PRACTICE_ZONE: Record<string, 'out' | 'outMT' | 'in'> = {
  // 都要在換位之後還會發生（第二次詛咒、第二次小王暗之氾濫、潛地式、格子）；磔殺只在換位前一次，不列
  p3curse: 'out', p3interrupt: 'outMT', p2grid: 'in', p3dive: 'in',
};

/** イディル改換北端時，外場 MT／H2／D1 進的角落（照 mechanics/p2/swap.ts swapPairs：A 隊進東北角、C 隊進西北角，同職能類型） */
const IDYLL_IN_NORTH: Record<string, string> = {
  'A-MT': 'C-ST', 'A-H2': 'C-H1', 'A-D1': 'B-D2',
  'C-MT': 'A-ST', 'C-H2': 'A-H1', 'C-D1': 'B-D1',
};

export interface PracticeSeat {
  al: Alliance; role: Role;
  /** 說明卡與舞台提示：「你這次以換位後的身分練習：外場・西平臺（原本是內場・東南角）」 */
  note: string;
  /** 換位有不只一種可能時，以哪一種為例 */
  example: string;
}

const seatOfKey = (k: string): { al: Alliance; role: Role } => { const [al, role] = k.split('-'); return { al: al as Alliance, role: role as Role }; };
const zoneText = (al: Alliance, role: Role): string => {
  const z = zoneOf(al, role);
  return z === 'in' ? `內場・${CORNER_NAME[`${al}-${role}`]}` : `外場・${z < 0 ? '西' : '東'}平臺`;
};
const seatTypeOf = (k: string): RoleType => roleType(seatOfKey(k).role);

/**
 * 單練 base（去掉 zy: 前綴的 key）要不要用換位後的身分：要的話回傳換位後操作的座位。
 * イディル改：外場只換到內場一種（北端角落為例）；內場角落換到另一側平臺，坐 MT／H2／D1（依本人職能類型）。
 * 子言：外場 MT／H2／D1 換進對面的北角或南角（seed 決定這局以哪一角為例，操作那一角同職能類型的人）；
 *   內場角落換到對面平臺，坐 MT／H2／D1（依本人職能類型）。
 */
export function practiceSeat(s: Strategy, base: string, al: Alliance, role: Role, seed = 0): PracticeSeat | null {
  const need = PRACTICE_ZONE[base];
  if (!need) return null;
  const k = swapKind(s, al, role), key = `${al}-${role}`;
  const from = zoneText(al, role);
  let to: { al: Alliance; role: Role } | null = null, example = '';
  if (need === 'in' && k === 'goIn') {
    if (s === 'zy') {
      // 種子決定以北角或南角為例（和這局換位實際抽到的不一定相同：單練從換位之後開局）
      const north = mulberry32(seed ^ 0x2f6b)() < 0.5;
      const c = ZY_CORNER_SEATS[(al === 'A' ? 1 : 0) + (north ? 0 : 2)];
      to = seatOfKey([c.T, c.V, c.M].find((x) => seatTypeOf(x) === roleType(role))!);
      example = `這次以換到${CORNER_NAME[`${to.al}-${to.role}`]}為例（也可能換到${other(al)}${north ? '南' : '北'}角，看當下落點）`;
    } else {
      to = seatOfKey(IDYLL_IN_NORTH[key]);
      example = `以換位到${CORNER_NAME[`${to.al}-${to.role}`]}為例（實戰北側或南側看當下落點）`;
    }
  } else if (need !== 'in' && k === 'maybeOut') {
    const t = roleType(role);
    if (need === 'outMT' && t !== 'tank') return null;
    const cs = CORNER_SIDE[key];
    const plat: Alliance = cs === '西' ? 'C' : 'A';
    to = { al: plat, role: ROLE_POS[t] };
    example = s === 'zy'
      ? `這次以換到${cs === '西' ? '東' : '西'}平臺為例（也可能換到${cs === '西' ? '東北角或東南角' : '西北角或西南角'}，看當下落點）`
      : `以你的角落（${CORNER_NAME[key]}）被換到外場為例`;
  }
  if (!to) return null;
  return { ...to, example, note: `你這次以換位後的身分練習：${zoneText(to.al, to.role)}（原本是${from}）` };
}
