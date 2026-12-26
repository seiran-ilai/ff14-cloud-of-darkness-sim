// 說明卡：L1 一句話 → L2 你的位置 → L3 先記住（P1／魔法陣接著列「你這個座位」）→ L4 流程 → L5 收合（分組與打法細節、模擬器說明）。
// 版面規則（避免再被擠成一字一行）：所有文字都包進 <p> 或 <li>，容器一律是 block（見 styles/layout.css 開頭）。
// 名詞標示：整張卡照畫面由上到下共用一個 seen（每個詞只標第一次）；流程清單每列都標（那是招式的入口）。
import type { BriefCard } from '../game/state';
import type { Alliance, Role } from '../core/constants';
import { zoneOf } from '../core/p2';
import { annotate } from '../core/names';
import { markTerms, tcomWrap } from '../core/glossary';
import { swapBrief, swapsZone } from '../drills/swapseat';
import { dutyLines, gemSeat } from '../drills/seatduty';
import type { Strategy } from '../core/strategy';

/** practice：單練以換位後的身分開局（al／role 是換位後操作的座位） */
export interface Seat { al: Alliance; role: Role; practice?: boolean; strategy?: Strategy }

/** 階段練習（右欄有時間軸）時取代流程清單的一句話 */
export const TL_HINT = '完整順序看「時間軸」，點機制可以從那裡開始。';

const ZONE_NAME = { in: '內場', '-1': '外場・西平臺', '1': '外場・東平臺' } as const;

/** 同一張卡共用的標示狀態（俗稱：官方名；名詞：詞條 id） */
interface Marks { common: Set<string>; terms: Set<string> }
const newMarks = (): Marks => ({ common: new Set(), terms: new Set() });
const rich = (s: string, m: Marks): string => markTerms(tcomWrap(annotate(s, m.common)), m.terms);

const hasZoneTodo = (c: BriefCard): boolean => !!(c.todo?.in?.length || c.todo?.out?.length || c.seatSwap) || !!c.parts?.some((p) => hasZoneTodo(p.card));

/** L3：全員共通＋你那一區，最多 3 條 */
export function todoOf(c: BriefCard, seat: Seat): string[] {
  const z = zoneOf(seat.al, seat.role);
  return [...(c.todo?.all ?? []), ...((z === 'in' ? c.todo?.in : c.todo?.out) ?? [])].slice(0, 3);
}

/** 你的位置。有混沌迫近的卡、會換區的座位：標「換位前」（換位後的位置看下面「換位後」那段，練習中換位時舞台會跳提示） */
const seatHtml = (seat: Seat, swap?: boolean): string => {
  const z = `<b>${ZONE_NAME[String(zoneOf(seat.al, seat.role)) as keyof typeof ZONE_NAME]}</b>`;
  // 換位後的身分：寫「操作哪個位置」，不寫「你是」，免得以為隊伍變了
  if (seat.practice) return `<p class="bseat">你這次操作 ${seat.al} 隊 ${seat.role} 的位置 → ${z}（換位後）</p>`;
  return `<p class="bseat">你是 ${seat.al} 隊 ${seat.role} → ${z}${swap ? '（換位前）' : ''}</p>`;
};

/** P1／魔法陣的「你這個座位」：單張卡直接列出；連續練習的子卡收合（卡片才不會太長）。tl：練習有時間軸 */
function dutyHtml(c: BriefCard, seat: Seat, m: Marks, fold: boolean, tl: boolean): string {
  if (!c.seatDuty?.length) return '';
  const list = `<ul class="bmine">${dutyLines(c.seatDuty, seat.al, seat.role, seat.strategy, tl).map((s) => `<li>${rich(s, m)}</li>`).join('')}</ul>`;
  return fold ? `<details class="bminebox"><summary>你這個座位（${seat.al} 隊 ${seat.role}）</summary>${list}</details>` : `<div class="bminebox"><p class="blabel">你這個座位</p>${list}</div>`;
}

const olHtml = (label: string, list: string[], m: Marks, cls = ''): string =>
  (list.length ? `<div${cls ? ` class="${cls}"` : ''}><p class="blabel">${label}</p><ol class="bdo">${list.map((s) => `<li>${rich(s, m)}</li>`).join('')}</ol></div>` : '');

/**
 * 先記住。有混沌迫近的卡（seatSwap）：會換區的座位分「換位前／換位後」兩段（各最多 3 條，細節收合）；
 * 不換區的座位照常列，下面加一句「這個座位不會換位」。
 */
function todoHtml(c: BriefCard, seat: Seat, m: Marks): string {
  return todoSplit(c, seat, m).join('');
}

/** [這一段的先記住（換位前）, 換位後＋換位細節]：連續練習的子卡把後半段放在 .bpart 外面（每個區塊的重點最多 3 處） */
function todoSplit(c: BriefCard, seat: Seat, m: Marks): [string, string] {
  const list = todoOf(c, seat);
  if (!c.seatSwap) return [olHtml('先記住', list, m), ''];
  const b = swapBrief(c.seatSwap, seat.al, seat.role);
  const more = detailsHtml('bmore bswapmore', '換位細節', b.more, m);
  // 這張卡原本的先記住保留前面幾條，換位前要做的事一定列進去（合計最多 3 條）
  const pre = b.before.todo.filter((s) => !list.includes(s));
  const before = [...list.slice(0, Math.max(0, 3 - pre.length)), ...pre].slice(0, 3);
  if (!b.after) return [olHtml('先記住', before, m), `<p class="bswapnote">${rich(b.note ?? '', m)}</p>${more}`];
  return [olHtml(`先記住・換位前（${b.before.zone}）`, before, m, 'bswp'), `${olHtml(`先記住・換位後（${b.after.zone}）`, b.after.todo.slice(0, 3), m, 'bswp after')}${more}`];
}

const detailsHtml = (cls: string, title: string, items: string[], m: Marks): string =>
  (items.length ? `<details class="${cls}"><summary>${title}</summary><ul>${items.map((s) => `<li>${rich(s, m)}</li>`).join('')}</ul></details>` : '');

/** 流程清單：每列一招、每列都標名詞（俗稱只在整張卡第一次出現時標） */
export const flowListHtml = (steps: string[], m: Marks = newMarks()): string =>
  `<ol class="flow">${steps.map((s) => `<li>${markTerms(tcomWrap(annotate(s, m.common)))}</li>`).join('')}</ol>`;

/**
 * 整張說明卡（.btext 的內容）。isTl：右欄有時間軸（階段練習），不列流程、改提示看時間軸。
 * hint：要不要顯示「看右邊時間軸」那一句（教學頁沒有時間軸就不顯示）。
 */
export function renderCard(c: BriefCard, seat: Seat, isTl: boolean, hint = true): string {
  const m = newMarks();
  let h = `<p class="blead">${rich(c.lead, m)}</p>`;
  const sw = [c, ...(c.parts ?? []).map((p) => p.card)].find((x) => x.seatSwap)?.seatSwap;
  if (hasZoneTodo(c)) h += seatHtml(seat, !!sw && swapsZone(sw, seat.al, seat.role));
  else if ([c, ...(c.parts ?? []).map((p) => p.card)].some((x) => x.seatDuty?.length)) h += `<p class="bseat">你是 ${seat.al} 隊 ${seat.role} → 魔法陣站位：<b>${gemSeat(seat.al, seat.role)}</b></p>`;
  // 先記住（全員共通的重點）在前，這個座位的逐招職責接在後面
  h += todoHtml(c, seat, m);
  h += dutyHtml(c, seat, m, false, isTl);
  (c.parts ?? []).forEach((p) => {
    const [pre, post] = todoSplit(p.card, seat, m);
    h += `<div class="bpart"><p class="bhead">${p.head}</p><p class="blead">${rich(p.card.lead, m)}</p>${pre}${dutyHtml(p.card, seat, m, true, isTl)}</div>${post}`;
  });
  if (c.flow?.length && !isTl) h += `<div><p class="blabel">流程</p>${flowListHtml(c.flow, m)}</div>`;
  if (isTl && hint) h += `<p class="bhint">${TL_HINT}</p>`;
  const all = [c, ...(c.parts ?? []).map((p) => p.card)];
  h += detailsHtml('bmore', '分組與打法細節', [...new Set(all.flatMap((x) => x.more ?? []))], m);
  h += detailsHtml('bsim', '模擬器說明', [...new Set(all.flatMap((x) => x.sim ?? []))], m);
  return h;
}

/** 失誤分析用：只要一句話＋先記住（連續練習用第一段的先記住） */
export function renderCardLite(c: BriefCard, seat: Seat): string {
  const m = newMarks();
  const src = c.todo || !c.parts?.length ? c : c.parts[0].card;
  return `<p class="blead">${rich(c.lead, m)}</p>${todoHtml(src, seat, m)}`;
}
