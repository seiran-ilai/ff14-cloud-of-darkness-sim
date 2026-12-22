// 圖鑑（快速查找）與說明文字名詞的小卡：模擬器與教學頁共用。
// - 搜尋：官方名、俗稱、英文名、關鍵字；分類篩選：王招式／小王招式／狀態／玩家技能／站位用語。
// - 說明文字裡標示的名詞（core/glossary.ts markTerms）：滑鼠移上去顯示一句話說明；點一下打開圖鑑並跳到那一筆。
//   觸控裝置（沒有滑鼠移上去）：點一下先顯示小卡，小卡上有「看圖鑑」按鈕。
// - 快捷鍵「/」打開（打字中不攔截），Esc 關閉。
import '../styles/glossary.css';
import { CAT_NAME, GLOSSARY, glossById, iconSrc, richText, searchGlossary, type Gloss, type TermCat } from '../core/glossary';
import { getInfoStrategy, mechInfo } from '../drills/mechinfo';
import { STRATEGY_NAME } from '../core/strategy';

/** 快捷鍵「/」暫停的條件（模擬器：設定視窗開著或正在改鍵）；教學頁沒有設定視窗，不設 */
let keyGuard: () => boolean = () => false;
export function setGlossaryKeyGuard(fn: () => boolean): void { keyGuard = fn; }

const FILTERS: (TermCat | 'all')[] = ['all', 'boss', 'add', 'status', 'skill', 'pos'];
let cat: TermCat | 'all' = 'all';
let onOpen: (() => void) | null = null;

/** 圖示或徽章（王／小王招式用顏色徽章；遊戲的王技能圖示都是同一個通用圖示） */
export function badgeHtml(g: Gloss, cls = ''): string {
  if (g.icon) return `<img class="gicon ${cls}" src="${iconSrc(g.icon)}" alt="">`;
  if (g.badge) return `<span class="gbadge gb-${g.cat} ${cls}" aria-hidden="true">${g.badge}</span>`;
  return `<span class="gbadge gb-${g.cat} ${cls}" aria-hidden="true">位</span>`;
}

function entryHtml(g: Gloss): string {
  const s = getInfoStrategy();
  const m = mechInfo(g.mech ?? g.name, s);
  const effect = m?.effect ?? g.effect;
  const how = m?.how;
  const names = `<b>${g.name}</b>${g.common ? `<span class="gcommon">俗稱 ${g.common}</span>` : ''}${g.en ? `<span class="gen">${g.en}</span>` : ''}`;
  const phases = g.phases?.length ? `<span class="gphases">${g.phases.map((p) => `<i>${p}</i>`).join('')}</span>` : '';
  return `<article class="glitem" id="g-${g.id}" data-id="${g.id}">
    <div class="ghd">${badgeHtml(g)}<div class="gnames">${names}</div><span class="gcat gc-${g.cat}">${CAT_NAME[g.cat]}</span>${phases}</div>
    <p class="gshort">${g.short}</p>
    ${effect ? `<div class="glsec"><span>效果</span><div>${richText(effect)}</div></div>` : ''}
    ${how ? `<div class="glsec"><span>處理（${STRATEGY_NAME[s]}）</span><div>${richText(how)}</div></div>` : ''}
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
  return el;
}

function renderList(): void {
  const el = ensure();
  const q = el.querySelector<HTMLInputElement>('#glossQ')!.value;
  const list = searchGlossary(q, cat);
  el.querySelector('#glossList')!.innerHTML = list.length ? list.map(entryHtml).join('') : '<p class="muted">找不到符合的項目。</p>';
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
    if (it) { it.classList.add('hl'); it.scrollIntoView?.({ block: 'start' }); }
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
  t.innerHTML = `<div class="tthd">${badgeHtml(g)}<b>${g.name}</b>${g.common ? `<span class="gcommon">俗稱 ${g.common}</span>` : ''}<span class="gcat gc-${g.cat}">${CAT_NAME[g.cat]}</span></div><p>${g.short}</p>`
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
/** 綁定名詞小卡與快捷鍵（整頁一次）；opened：圖鑑打開時要做的事（例如暫停遊戲） */
export function initGlossary(opts: { opened?: () => void } = {}): void {
  onOpen = opts.opened ?? null;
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
