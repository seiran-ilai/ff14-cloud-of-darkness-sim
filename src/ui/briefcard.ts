// 說明卡：L1 一句話 → L2 你的位置 → L3 先記住 → L4 流程 → L5 收合（分組與打法細節、模擬器說明）。
// 版面規則（避免再被擠成一字一行）：所有文字都包進 <p> 或 <li>，容器一律是 block（見 styles/layout.css 開頭）。
// 名詞標示：整張卡照畫面由上到下共用一個 seen（每個詞只標第一次）；流程清單每列都標（那是招式的入口）。
import type { BriefCard } from '../game/state';
import type { Alliance, Role } from '../core/constants';
import { zoneOf } from '../core/p2';
import { annotate } from '../core/names';
import { markTerms, tcomWrap } from '../core/glossary';

export interface Seat { al: Alliance; role: Role }

/** 階段練習（右欄有時間軸）時取代流程清單的一句話 */
export const TL_HINT = '完整順序看「時間軸」卡片，點機制可以從那裡開始。';

const ZONE_NAME = { in: '內場', '-1': '外場・西平臺', '1': '外場・東平臺' } as const;

/** 同一張卡共用的標示狀態（俗稱：官方名；名詞：詞條 id） */
interface Marks { common: Set<string>; terms: Set<string> }
const newMarks = (): Marks => ({ common: new Set(), terms: new Set() });
const rich = (s: string, m: Marks): string => markTerms(tcomWrap(annotate(s, m.common)), m.terms);

const hasZoneTodo = (c: BriefCard): boolean => !!(c.todo?.in?.length || c.todo?.out?.length) || !!c.parts?.some((p) => hasZoneTodo(p.card));

/** L3：全員共通＋你那一區，最多 3 條 */
export function todoOf(c: BriefCard, seat: Seat): string[] {
  const z = zoneOf(seat.al, seat.role);
  return [...(c.todo?.all ?? []), ...((z === 'in' ? c.todo?.in : c.todo?.out) ?? [])].slice(0, 3);
}

const seatHtml = (seat: Seat): string => `<p class="bseat">你是 ${seat.al} 隊 ${seat.role} → <b>${ZONE_NAME[String(zoneOf(seat.al, seat.role)) as keyof typeof ZONE_NAME]}</b></p>`;

function todoHtml(c: BriefCard, seat: Seat, m: Marks): string {
  const list = todoOf(c, seat);
  return list.length ? `<div><p class="blabel">先記住</p><ol class="bdo">${list.map((s) => `<li>${rich(s, m)}</li>`).join('')}</ol></div>` : '';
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
  if (hasZoneTodo(c)) h += seatHtml(seat);
  h += todoHtml(c, seat, m);
  (c.parts ?? []).forEach((p) => {
    h += `<div class="bpart"><p class="bhead">${p.head}</p><p class="blead">${rich(p.card.lead, m)}</p>${todoHtml(p.card, seat, m)}</div>`;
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
