// 混沌迫近（P3 華容道）：每個座位換位前／換位後在哪一區、要記住什麼。說明卡（ui/briefcard.ts）和換位瞬間的提示（ui/swapnote.ts）共用。
// 只是說明文字，不影響判定與 Bot。內容依據：
//   イディル改＝mechanics/p2/swap.ts swapPairs、drills/variants.ts p3swap；
//   子言+MMW＝core/zyPositions.ts ZY_SWAP_PAIRS／zyOutRole、drills/zyinfo.ts 混沌迫近／潛地式波動砲。
// 實戰換到哪一端（北或南）看當下落點，所以內場 12 個角落座位都寫成「可能換到外場」。
import { roleType, type Alliance, type Role, type RoleType } from '../core/constants';
import { zoneOf } from '../core/p2';
import type { Strategy } from '../core/strategy';

/**
 * goIn：外場 MT／H2／D1，一定換進內場；maybeOut：內場角落，可能換到外場；
 * stayOut：一直在外場（子言的外場 D2～D4）；platform：不進內場，但東西平臺互換（イディル改的外場 D2～D4）
 */
export type SwapKind = 'goIn' | 'maybeOut' | 'stayOut' | 'platform';

export interface SwapPart { zone: string; todo: string[] }
export interface SwapBrief {
  kind: SwapKind;
  before: SwapPart;
  /** 換位後（換到另一區）；不換區的座位沒有 */
  after?: SwapPart;
  /** 不換區的座位：一句說明（開頭是「這個座位不會換位」） */
  note?: string;
  /** 收合的細節 */
  more: string[];
}

const FAR: Role[] = ['MT', 'H2', 'D1'];
/** 子言：小抄只畫北側兩角被換的情況，南側是照北側推定（西平臺↔西南角、東平臺↔東南角，職能對應相同） */
const SOUTH_GUESS = '南側兩角被換時的配對是依北側推定（小抄只畫北側）。';
const side = (al: Alliance): string => (al === 'A' ? '西' : '東');
const other = (al: Alliance): string => (al === 'A' ? '東' : '西');
/** 內場角落座位在哪一側（西北、西南角＝西；東北、東南角＝東） */
const CORNER_SIDE: Record<string, '西' | '東'> = {
  'A-ST': '西', 'A-H1': '西', 'B-D1': '西', 'B-MT': '西', 'B-H1': '西', 'B-D3': '西',
  'C-ST': '東', 'C-H1': '東', 'B-D2': '東', 'B-ST': '東', 'B-H2': '東', 'B-D4': '東',
};
const CORNER_NAME: Record<string, string> = {
  'A-ST': '西北角', 'A-H1': '西北角', 'B-D1': '西北角', 'C-ST': '東北角', 'C-H1': '東北角', 'B-D2': '東北角',
  'B-MT': '西南角', 'B-H1': '西南角', 'B-D3': '西南角', 'B-ST': '東南角', 'B-H2': '東南角', 'B-D4': '東南角',
};
const ROLE_POS: Record<RoleType, Role> = { tank: 'MT', heal: 'H2', dps: 'D1' };
const TYPE_NAME: Record<RoleType, string> = { tank: '坦克', heal: '補師', dps: 'DPS' };

export function swapKind(s: Strategy, al: Alliance, role: Role): SwapKind {
  if (zoneOf(al, role) === 'in') return 'maybeOut';
  if (FAR.includes(role)) return 'goIn';
  return s === 'zy' ? 'stayOut' : 'platform';
}

/** 會換到另一區的座位 */
export const swapsZone = (s: Strategy, al: Alliance, role: Role): boolean => {
  const k = swapKind(s, al, role);
  return k === 'goIn' || k === 'maybeOut';
};

/** 換位後的第一步（換位瞬間的提示也用這一條） */
function firstAfter(s: Strategy, k: SwapKind, t: RoleType): string {
  if (k === 'goIn') {
    if (t === 'tank') return s === 'zy' ? '坦克先<b>挑釁</b>王，站到路口旁那格（潛地式時換到角落格逆時針側那格）。' : '坦克先<b>挑釁</b>王，站到角落格往中間 2 格。';
    return s === 'zy'
      ? `${TYPE_NAME[t]}站對方的待機格：${t === 'heal' ? '<b>十字路口直向往中間那格</b>' : '<b>縱向凸出格</b>'}（潛地式時${t === 'heal' ? '補師換到橫向凸出格' : '留在縱向凸出格'}）。`
      : `接手那個角落${TYPE_NAME[t]}的座位，${t === 'heal' ? '站<b>角落格北邊</b>' : '站<b>角落格南邊</b>'}。`;
  }
  if (t === 'tank') return '坦克先<b>挑釁</b>小王，拉小王<b>面向場外</b>。';
  return s === 'zy'
    ? `照本人職能補進 <b>${ROLE_POS[t]}</b> 的位置（原內組）。`
    : `接手平臺上${TYPE_NAME[t]}的座位（${ROLE_POS[t]}），照那個座位站。`;
}

/** 一個座位的換位說明。al／role＝換位前的座位（本人） */
export function swapBrief(s: Strategy, al: Alliance, role: Role): SwapBrief {
  const k = swapKind(s, al, role), t = roleType(role), key = `${al}-${role}`;
  const zy = s === 'zy';
  if (k === 'stayOut') {
    return {
      kind: k,
      before: { zone: `外場・${side(al)}平臺`, todo: ['混沌迫近詠唱時站<b>平臺內側</b>（外側留給 MT／H2／D1）。', '換位後踩 <b>6／3 點</b>的塔，雙手球站圈外。'] },
      note: `這個座位不會換位：一直在${side(al)}平臺。換位後身邊的 MT／H2／D1 換成從內場出來的人。`,
      more: ['換位後的分攤：原內組（從內場出來的 T／H／D）站圈內，你站圈外。', '第 2 次分散式波動砲：D2～D4 位置不變，原內 T／H／D 補進 MT／H2／D1 的位置。'],
    };
  }
  if (k === 'platform') {
    return {
      kind: k,
      before: { zone: `外場・${side(al)}平臺`, todo: ['混沌迫近詠唱時留在原地。', `換位後到<b>${other(al)}平臺</b>，站同樣的位置。`] },
      note: `這個座位不會換到內場：D2／D3／D4 只和另一側平臺的同職能互換（${side(al)}平臺 → ${other(al)}平臺）。`,
      more: ['換位後照新座位站（另一側平臺同職能的座位），之後的站位和原本一樣。'],
    };
  }
  if (k === 'goIn') {
    const corner = zy ? `${side(al)}北角或${side(al)}南角` : `${other(al)}北角或${other(al)}南角`;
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
        `換到哪一角看當下落點：${side(al)}平臺的 MT／H2／D1 和${side(al)}北角或${side(al)}南角互換（模擬器固定北角）。`,
        SOUTH_GUESS,
        '進格子後坐對方的座位：MT↔ST、H2↔B 隊 D、D1↔H1。',
        '潛地式詠唱時的預站位：T 站角落格逆時針側那格、H 站橫向凸出格、D 站縱向凸出格。被點的人跑完一圈停在原本 T 那格。',
        '之後在內場處理：三重暗之戰技、恐懼之雲、凝聚式／分散式波動砲（照內場的站法）。',
      ] : [
        `換到哪一角看當下落點：${side(al)}平臺的 MT／H2／D1 進${other(al)}北角或${other(al)}南角（模擬器隨機）。`,
        '進格子後接手那個角落同職能的座位，之後照那個座位站。',
        '之後在內場處理：三重暗之戰技、恐懼之雲、凝聚式／分散式波動砲（照內場的站法）。',
      ],
    };
  }
  // maybeOut：內場角落
  const cs = CORNER_SIDE[key], cn = CORNER_NAME[key];
  const plat = zy ? cs : cs === '西' ? '東' : '西';
  const preIn = zy && (role === 'H1' && al !== 'B' || al === 'B' && (role === 'D3' || role === 'D4'))
    ? '混沌迫近詠唱時，你站在縱向凸出格：<b>進十字路口格</b>。'
    : zy ? '混沌迫近詠唱時留在待機格。' : '混沌迫近詠唱時留在自己的格子。';
  return {
    kind: k,
    before: { zone: `內場・${cn}`, todo: [preIn] },
    after: { zone: `如果換到外場：${plat}平臺`, todo: [
      firstAfter(s, k, t),
      zy ? '下一次波動球踩 <b>12／9 點</b>的塔；雙手球站圈內。' : '波動的詛咒快結束時<b>面向場外</b>；跳躍波動砲照正擊／側擊的順序躲。',
      zy ? `沒換到（這次換的是${cn[1] === '北' ? '南' : '北'}側兩角）：留在原角落，照內場處理。` : `沒換到：換到同一排${cs === '西' ? '東' : '西'}側的角落，接手同職能的座位。`,
    ] },
    more: zy ? [
      `換到哪兩角看當下落點：${cn}被換時，這個角落的 3 人換到<b>${plat}平臺</b>（模擬器固定北側兩角）。`,
      SOUTH_GUESS,
      '到外場後照本人職能補位：坦克→MT、補師→H2、DPS→D1 的位置。',
      '換位後外場：跳躍波動砲、恐懼之雲的十字 MT／D1／D3 往北、H2／D2／D4 往南；第 2 次分散式波動砲補進 MT／H2／D1 的位置。',
    ] : [
      `北端或南端兩角換到平臺（看當下落點）：${cn}被換時到<b>${plat}平臺</b>；另一端兩角東西互換。`,
      '到外場後接手同職能的座位（MT／H2／D1），之後照那個座位站。',
    ],
  };
}
