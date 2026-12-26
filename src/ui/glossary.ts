// 圖鑑（快速查找）與說明文字名詞的小卡：模擬器與教學頁共用。
// - 搜尋：官方名、俗稱、英文名、關鍵字；分類篩選：王招式／小王招式／狀態／玩家技能／站位用語。
// - 說明文字裡標示的名詞（core/glossary.ts markTerms）：滑鼠移上去顯示一句話說明；點一下打開圖鑑並跳到那一筆。
//   觸控裝置（沒有滑鼠移上去）：點一下先顯示小卡，小卡上有「看圖鑑」按鈕。
// - 快捷鍵「/」打開（打字中不攔截），Esc 關閉。
import '../styles/glossary.css';
import { CAT_NAME, GLOSSARY, glossById, iconSrc, richText, searchGlossary, type Gloss, type TermCat } from '../core/glossary';
import { getInfoStrategy, hasZyOverride, mechInfo } from '../drills/mechinfo';
import { STRATEGY_NAME, type Strategy } from '../core/strategy';

/** 快捷鍵「/」暫停的條件（模擬器：設定視窗開著或正在改鍵）；教學頁沒有設定視窗，不設 */
let keyGuard: () => boolean = () => false;
export function setGlossaryKeyGuard(fn: () => boolean): void { keyGuard = fn; }

const FILTERS: (TermCat | 'all')[] = ['all', 'boss', 'add', 'status', 'skill', 'pos'];
let cat: TermCat | 'all' = 'all';
let onOpen: (() => void) | null = null;

/** 王招式、小王招式的「練這招」：has＝有沒有對應的練習項目和起點（沒有就不顯示按鈕），go＝切過去 */
export interface PracticeHook { has(g: Gloss): boolean; go(g: Gloss): void }
let practice: PracticeHook | null = null;
const canPractice = (g: Gloss): boolean => (g.cat === 'boss' || g.cat === 'add') && !!practice?.has(g);

/** 圖示或徽章（王／小王招式用顏色徽章；遊戲的王技能圖示都是同一個通用圖示） */
export function badgeHtml(g: Gloss, cls = ''): string {
  if (g.icon) return `<img class="gicon ${cls}" src="${iconSrc(g.icon)}" alt="">`;
  if (g.badge) return `<span class="gbadge gb-${g.cat} ${cls}" aria-hidden="true">${g.badge}</span>`;
  return `<span class="gbadge gb-${g.cat} ${cls}" aria-hidden="true">位</span>`;
}

const stripB = (h: string): string => h.replace(/<\/?b>/g, '');
/** 雙字組相似度（Dice 係數）：摘要和細節第一句太像就不重複列 */
export function dice(a: string, b: string): number {
  const bg = (t: string): string[] => { const x = t.replace(/<[^>]+>|[\s，。、；：（）「」＋→]/g, ''); return [...x].slice(1).map((c, i) => x[i] + c); };
  const A = bg(a), B = bg(b);
  if (!A.length || !B.length) return 0;
  const pool = [...B];
  let hit = 0;
  A.forEach((x) => { const k = pool.indexOf(x); if (k >= 0) { hit++; pool.splice(k, 1); } });
  return (2 * hit) / (A.length + B.length);
}
/** 細節的條列：效果拆句（和摘要重複的句子不列）＋預兆 */
function moreItems(g: Gloss, effect: string | undefined, tell: string | undefined): string[] {
  const out = (effect ?? '').split(/。|<br>/).map((x) => x.trim()).filter(Boolean).map((x) => x + '。').filter((x) => dice(g.short, x) < 0.5);
  if (tell) out.push(`預兆：${tell}`);
  return out.map(stripB);
}

/**
 * 圖鑑一筆：標題列（方塊＋名稱＋灰字俗稱＋英文名；第二行灰字分類・階段）→ 摘要 → 處理（先看＋情況表，或退回 how）→ 細節（收合）。
 * 打法只在視窗頂端標一次；子言+MMW 和イディル改不同的招式才在「處理」旁標「子言+MMW 專用」。
 */
export function entryHtml(g: Gloss, s: Strategy = getInfoStrategy(), open = false, withPractice = false): string {
  const m = mechInfo(g.mech ?? g.name, s);
  const nick = g.common ? `<span class="gcommon">（俗稱 ${g.common}）</span>` : g.cat === 'pos' && g.alias?.length ? `<span class="gcommon">（也叫 ${g.alias.join('、')}）</span>` : '';
  const names = `<b>${g.name}</b>${nick}${g.en ? `<span class="gen">${g.en}</span>` : ''}`;
  const meta = [g.catLabel ?? CAT_NAME[g.cat], ...(g.phases ?? [])].join('・');
  const mark = g.cat === 'pos' ? '' : badgeHtml(g);
  let how = '';
  if (m) {
    const zy = s === 'zy' && hasZyOverride(g.mech ?? g.name) ? '<span class="gzy">子言+MMW 專用</span>' : '';
    // 「處理」標籤和「先看」同一行（省一行高度）；沒有先看時標籤接在做法前面
    const label = `<span class="glbl">處理</span>${zy}`;
    const cases = m.cases?.length ? `<dl class="gcases">${m.cases.map((c) => `<dt>${c.when}</dt><dd>${c.do}</dd>`).join('')}</dl>` : '';
    const head = m.look ? `<p class="gtell">${label}先看：${m.look}</p>` : cases ? `<p class="gtell">${label}</p>` : '';
    const body = cases || `<p class="ghow">${m.look ? '' : label}${m.how}</p>`;
    how = `<section class="gsec">${head}${body}</section>`;
  }
  const more = moreItems(g, m?.effect ?? g.effect, m?.tell);
  // 標題列不加名詞標示（名稱就是這一筆）；內文整張一起標，同一個名詞只標第一次
  const body = richText(`<p class="gshort">${stripB(g.short)}</p>${how}`
    + (more.length ? `<details class="gmore"${open ? ' open' : ''}><summary>細節</summary><ul>${more.map((x) => `<li>${x}</li>`).join('')}</ul></details>` : ''));
  return `<article class="glitem" id="g-${g.id}" data-id="${g.id}">
    <div class="ghd${mark ? '' : ' nob'}">${mark}<div class="gnames">${names}</div><p class="gmeta gc-${g.cat}">${meta}</p></div>
    ${body}
    ${withPractice ? `<p class="gpract"><button class="btn ghost sm" data-practice="${g.id}">練這招 →</button></p>` : ''}
  </article>`;
}

function ensure(): HTMLElement {
  let el = document.getElementById('gloss');
  if (el) return el;
  el = document.createElement('div');
  el.id = 'gloss';
  el.className = 'gmodal';
  el.hidden = true;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', '圖鑑');
  el.innerHTML = `<div class="gcard">
    <div class="gltop"><h2>圖鑑</h2><span class="muted">招式、狀態、技能、站位用語（快捷鍵 /）</span><button class="btn sm" id="glossClose">關閉</button></div>
    <input type="search" id="glossQ" placeholder="搜尋：官方名、俗稱、英文名、關鍵字（例如 核爆、火光、石）" autocomplete="off">
    <p class="gstrat" id="glossStrat"></p>
    <div class="gfilters" id="glossF">${FILTERS.map((f) => `<button class="chip" data-f="${f}" aria-pressed="${f === cat}">${f === 'all' ? '全部' : CAT_NAME[f]}</button>`).join('')}</div>
    <div class="glist" id="glossList"></div>
  </div>`;
  document.body.appendChild(el);
  const q = el.querySelector<HTMLInputElement>('#glossQ')!;
  q.addEventListener('input', () => renderList());
  el.querySelector('#glossF')!.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-f]');
    if (!b) return;
    cat = b.dataset.f as TermCat | 'all';
    el!.querySelectorAll<HTMLElement>('#glossF [data-f]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.f === cat)));
    renderList();
  });
  el.querySelector('#glossClose')!.addEventListener('click', closeGlossary);
  el.addEventListener('click', (e) => { if (e.target === el) closeGlossary(); });
  el.querySelector('#glossList')!.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-practice]');
    const g = b && glossById(b.dataset.practice!);
    if (g && practice) practice.go(g);
  });
  return el;
}

function renderList(): void {
  const el = ensure();
  const q = el.querySelector<HTMLInputElement>('#glossQ')!.value;
  const list = searchGlossary(q, cat), s = getInfoStrategy();
  el.querySelector('#glossStrat')!.innerHTML = `處理方式依目前打法：<b>${STRATEGY_NAME[s]}</b>`;
  // 搜尋結果只有 1 筆：細節直接展開
  el.querySelector('#glossList')!.innerHTML = list.length ? list.map((g) => entryHtml(g, s, list.length === 1, canPractice(g))).join('') : '<p class="muted">找不到符合的項目。</p>';
}

export const isGlossaryOpen = (): boolean => !!document.getElementById('gloss') && !document.getElementById('gloss')!.hidden;

/** 打開圖鑑；id＝要跳到的那一筆（會清掉搜尋與篩選，確定看得到） */
export function openGlossary(id?: string): void {
  const el = ensure();
  hideTip();
  if (id) {
    el.querySelector<HTMLInputElement>('#glossQ')!.value = '';
    cat = 'all';
    el.querySelectorAll<HTMLElement>('#glossF [data-f]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.f === 'all')));
  }
  renderList();
  el.hidden = false;
  onOpen?.();
  if (id) {
    const it = document.getElementById(`g-${id}`);
    if (it) {
      it.classList.add('hl');
      it.querySelector('details.gmore')?.setAttribute('open', '');
      // 只捲清單：scrollIntoView 會連外框一起捲，標題會被切掉
      const list = el.querySelector<HTMLElement>('#glossList')!;
      list.scrollTop = it.offsetTop - 8;
    }
  } else el.querySelector<HTMLInputElement>('#glossQ')!.focus();
}

export function closeGlossary(): void {
  const el = document.getElementById('gloss');
  if (el) el.hidden = true;
}

// ---------- 名詞小卡 ----------

let tipFor: HTMLElement | null = null;
function tipEl(): HTMLElement {
  let t = document.getElementById('tmTip');
  if (!t) {
    t = document.createElement('div');
    t.id = 'tmTip';
    t.className = 'tmtip';
    t.hidden = true;
    t.setAttribute('role', 'tooltip');
    document.body.appendChild(t);
    t.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-open]');
      if (b) openGlossary(b.dataset.open);
    });
  }
  return t;
}
function showTip(target: HTMLElement, withButton: boolean): void {
  const g = glossById(target.dataset.t ?? '');
  if (!g) return;
  const t = tipEl();
  t.innerHTML = `<div class="tthd">${badgeHtml(g)}<b>${g.name}</b>${g.common ? `<span class="gcommon">俗稱 ${g.common}</span>` : ''}<span class="gcat gc-${g.cat}">${g.catLabel ?? CAT_NAME[g.cat]}</span></div><p>${g.short}</p>`
    + (withButton ? `<button class="btn sm" data-open="${g.id}">看圖鑑</button>` : '<span class="tthint">點一下打開圖鑑</span>');
  t.hidden = false;
  tipFor = target;
  const r = target.getBoundingClientRect(), w = Math.min(300, window.innerWidth - 16);
  t.style.width = w + 'px';
  const left = Math.max(8, Math.min(window.innerWidth - w - 8, r.left));
  const below = r.bottom + 8 + 140 < window.innerHeight;
  t.style.left = left + 'px';
  t.style.top = (below ? r.bottom + 6 : Math.max(8, r.top - 6 - t.offsetHeight)) + 'px';
}
function hideTip(): void {
  const t = document.getElementById('tmTip');
  if (t) t.hidden = true;
  tipFor = null;
}
const hoverable = (): boolean => typeof matchMedia === 'function' && matchMedia('(hover: hover)').matches;

let bound = false;
/** 綁定名詞小卡與快捷鍵（整頁一次）；opened：圖鑑打開時要做的事（例如暫停遊戲）；practice：「練這招」按鈕 */
export function initGlossary(opts: { opened?: () => void; practice?: PracticeHook } = {}): void {
  onOpen = opts.opened ?? null;
  practice = opts.practice ?? null;
  if (bound) return;
  bound = true;
  document.addEventListener('mouseover', (e) => {
    const tm = (e.target as HTMLElement).closest?.<HTMLElement>('.tm');
    if (tm && hoverable()) showTip(tm, false);
    else if (!tm && tipFor && hoverable() && !(e.target as HTMLElement).closest?.('#tmTip')) hideTip();
  });
  document.addEventListener('focusin', (e) => {
    const tm = (e.target as HTMLElement).closest?.<HTMLElement>('.tm');
    if (tm) showTip(tm, false);
  });
  document.addEventListener('click', (e) => {
    const tg = e.target as HTMLElement;
    const tm = tg.closest?.<HTMLElement>('.tm');
    if (tm) {
      e.preventDefault();
      // 觸控：第一次點顯示小卡（含按鈕）；滑鼠：直接打開圖鑑
      if (!hoverable() && tipFor !== tm) showTip(tm, true);
      else openGlossary(tm.dataset.t);
      return;
    }
    if (!tg.closest?.('#tmTip')) hideTip();
  });
  document.addEventListener('keydown', (e) => {
    const t = e.target as HTMLElement | null;
    const typing = !!t?.closest?.('input,textarea,select,[contenteditable="true"]');
    if (e.key === 'Escape' && isGlossaryOpen()) { e.preventDefault(); e.stopImmediatePropagation(); closeGlossary(); return; }
    if (e.key === 'Enter' && t?.classList?.contains('tm')) { openGlossary(t.dataset.t); return; }
    if (e.key === '/' && !typing && !keyGuard() && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); e.stopImmediatePropagation(); if (isGlossaryOpen()) closeGlossary(); else openGlossary(); }
  }, true);
}

/** 測試用：全部詞條數 */
export const glossaryCount = (): number => GLOSSARY.length;
