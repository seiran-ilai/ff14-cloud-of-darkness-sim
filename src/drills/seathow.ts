// 機制說明的「應對」依座位篩選：先列「你這個座位」相關的那幾句，其他座位的寫法（原本整段應對）收進「全部座位的寫法」。
// 不另外編說法，資料只從兩個地方來：
//   P1／魔法陣：drills/seatduty.ts 的 dutyLine（說明卡「你這個座位」用的同一句）；
//   P3 華容道：mechcases.ts／zyinfo.ts 的情況表（cases），只留「情況」那欄寫明的區域、平臺、隊伍、職能對得上這個座位的列。
// 跟座位無關的招式（例如暗之刃全員躲同一處）、情況表沒有分座位的招式：回傳 null，照原本整段顯示。
import { roleType, type Alliance, type Role } from '../core/constants';
import { zoneOf } from '../core/p2';
import type { Strategy } from '../core/strategy';
import type { Case } from './mechcases';
import type { MechInfo } from './mechinfo';
import type { GameState } from '../game/state';
import { dutyLine, type DutyKey } from './seatduty';
import { seatText } from './relevance';

export interface HowSeat {
  /** 原本的座位（P1／魔法陣的職責照這個） */
  al: Alliance;
  role: Role;
  /** P3 華容道現在坐的位置（混沌迫近換位後、單練用換位後的身分開局時不同）；省略＝原本的座位 */
  p3?: { al: Alliance; role: Role };
  strategy: Strategy;
  /** 練習有時間軸（陰冷擁抱才提「看時間軸標『← 你』的那一列」） */
  tl?: boolean;
}

/** P1／魔法陣：有座位職責的招式（seatduty.ts） */
const DUTY: Record<string, DutyKey> = { 陰冷擁抱: 'embrace', 火光: 'flare', 黑暗神聖: 'holy', 連射式波動砲: 'beam', 超勁風: 'aero', 極死: 'death' };

/** 去掉 dutyLine 開頭的「火光：」（已經在這招的說明裡） */
const body = (s: string): string => s.replace(/^[^：]+：/, '');

/** 情況表的一列跟這個 P3 座位有沒有關係：只看「情況」那欄寫明的條件（內場／外場、哪個平臺、B 隊、職能、坦克） */
export function caseFits(when: string, al: Alliance, role: Role): boolean {
  const w = when.replace(/<[^>]+>/g, ''), z = zoneOf(al, role);
  if (w.includes('內場') && z !== 'in') return false;
  if (w.includes('外場') && z === 'in') return false;
  if (w.includes('西平臺') && z !== -1) return false;
  if (w.includes('東平臺') && z !== 1) return false;
  if (w.includes('B 隊') && al !== 'B') return false;
  const roles = w.match(/\b(MT|ST|H[12]|D[1-4])\b/g);
  if (roles && !roles.includes(role)) return false;
  if (w.includes('坦克') && roleType(role) !== 'tank') return false;
  if (w.includes('H／D') && roleType(role) === 'tank') return false;
  return true;
}

/** P3 座位的位置說明：「內場・西北角」「西平臺」 */
const p3Place = (al: Alliance, role: Role): string => seatText(al, role).replace(/^P3：/, '');

/** 這個座位在這招要做什麼：who＝標題（你是誰），lines＝HTML 句子。跟座位無關或資料沒有分座位就回傳 null */
export function seatHow(name: string, m: MechInfo, s: HowSeat): { who: string; lines: string[] } | null {
  const me = `你（${s.al} 隊 ${s.role}）`;
  if (name === '暗之大氾濫') {
    return { who: me, lines: [`魔法陣上：${body(dutyLine('gem', s.al, s.role, s.strategy, s.tl))}`, `要進 P3 華容道：跑到你的華容道站位（${p3Place(s.al, s.role)}，綠圈）。`] };
  }
  const k = DUTY[name];
  if (k) return { who: me, lines: [body(dutyLine(k, s.al, s.role, s.strategy, s.tl))] };
  if (!m.cases?.length) return null;
  const p = s.p3 ?? { al: s.al, role: s.role };
  const mine = m.cases.filter((c: Case) => caseFits(c.when, p.al, p.role));
  if (!mine.length || mine.length === m.cases.length) return null;
  const moved = p.al !== s.al || p.role !== s.role;
  const who = moved ? `你現在坐 ${p.al} 隊 ${p.role} 的位置（${p3Place(p.al, p.role)}）` : `你（${s.al} 隊 ${s.role}・${p3Place(s.al, s.role)}）`;
  return { who, lines: mine.map((c) => `<b class="mywhen">${c.when}</b>：${c.do}`) };
}

/** 「應對」欄的內容：你這個座位（先顯示）＋全部座位的寫法（收合）。沒有分座位就回傳 null（照原本整段） */
export function seatHowHtml(name: string, m: MechInfo, s: HowSeat, allOpen = false): string | null {
  const h = seatHow(name, m, s);
  if (!h) return null;
  return `<div class="myhow"><p class="mylbl">${h.who}</p><ul>${h.lines.map((l) => `<li>${l}</li>`).join('')}</ul></div>`
    + `<details class="allhow"${allOpen ? ' open' : ''}><summary>全部座位的寫法</summary><div class="allhowt">${m.how}</div></details>`;
}

/** 這一局的玩家座位（P3 用現在坐的位置：換位後、單練用換位後的身分開局都照實際操作的角色） */
export function howSeatOf(G: GameState): HowSeat {
  const P = G.player;
  return { al: G.cfg.al, role: G.cfg.role, p3: P.seat ?? { al: P.al, role: P.role }, strategy: G.strategy, tl: !!G.tl };
}
