// 說明卡的「你這個座位」：P1 開場、魔法陣（P2／P4、單一機制）依座位寫出這段要做什麼。
// 每一句都對應模擬器實際的站位資料（不另外編）：
//   魔法陣站位 core/positions.ts homePos；火光 FLARE_SPOT／FLARE_DIR_NAME（子言：mechanics/flare.ts 王腳下集合）；
//   黑暗神聖 HOLY_SPOT＋mechanics/holy.ts 的 B 隊火光例外；陰冷擁抱外周 edgeSpot（A 西側、B 南側、C 東側）與時間軸的「← 你」；
//   連射式 mechanics/beam.ts（坦克站最前）；超勁風 mechanics/aero.ts（藍圈外正東／正西，看自己在哪一側）；極死 mechanics/death.ts（A 西、B 南、C 東端）。
import { partyOf, roleType, type Alliance, type Role } from '../core/constants';
import { FLARE_DIR_NAME, homePos } from '../core/positions';
import type { Strategy } from '../core/strategy';

/** 說明卡要列哪幾招的座位職責 */
export type DutyKey = 'blade1' | 'gem' | 'embrace' | 'flare' | 'holy' | 'beam' | 'aero' | 'death';

const SIDE: Record<Alliance, string> = { A: '西側', B: '中間', C: '東側' };
const EDGE: Record<Alliance, string> = { A: '西側', B: '南側', C: '東側' };
const END: Record<Alliance, string> = { A: '西', B: '南', C: '東' };
const ROW = (role: Role): string => (partyOf(role) === 'MT' ? '前排・MT 組' : '後排・ST 組');

/** 魔法陣的基本站位：「西側前排・MT 組」（不用括號，句子裡常常已經在括號內） */
export const gemSeat = (al: Alliance, role: Role): string => `${SIDE[al]}${ROW(role)}`;

/** 一招一句（純文字，名詞標示交給說明卡）。tl：這個練習有時間軸（陰冷擁抱才提「看時間軸標『← 你』的那一列」） */
export function dutyLine(k: DutyKey, al: Alliance, role: Role, strategy: Strategy = 'idyll', tl = true): string {
  switch (k) {
    case 'blade1': return '暗之刃：全員躲同一個安全區，和座位無關。';
    case 'gem': return `暗之大氾濫詠唱時：回到魔法陣站位（${gemSeat(al, role)}），舞台上有綠圈。`;
    case 'embrace': return `陰冷擁抱：拿到減益時，到 ${al} 隊負責的${EDGE[al]}外周處理${tl ? '；這局是哪一批，看時間軸標「← 你」的那一列' : ''}。`;
    case 'flare': return `火光：被點就去${FLARE_DIR_NAME[al]}邊角落；沒被點就${strategy === 'zy' ? '到王腳下集合' : '到北邊王前集合'}。`;
    case 'holy': return `黑暗神聖：進 ${al} 隊${ROW(role)}的分攤${al === 'B' && partyOf(role) === 'MT' ? '；如果你剛丟完 B 隊火光，改進 B 隊後排' : ''}。`;
    case 'beam': return `連射式波動砲：進 ${al} 隊的直線，${roleType(role) === 'tank' ? '坦克站最前面' : '排在坦克後面'}。`;
    case 'aero': return `超勁風：站藍圈外的正${homePos(al, role).x < 0 ? '西' : '東'}（離你的站位近的那一側）。`;
    case 'death': return `極死：先到${END[al]}端，被吸到中央附近先停住，中央圓炸完再進中央。`;
  }
}

/** 兩套時間軸都可能出的卡（同時列黑暗神聖和連射式）：這兩招前面標只在哪一套出現 */
const ONLY: Partial<Record<DutyKey, string>> = { holy: '時間軸 1・', beam: '時間軸 2・' };

export function dutyLines(keys: readonly DutyKey[], al: Alliance, role: Role, strategy?: Strategy, tl = true): string[] {
  const both = keys.includes('holy') && keys.includes('beam');
  return keys.map((k) => (both && ONLY[k] ? ONLY[k] : '') + dutyLine(k, al, role, strategy, tl));
}
