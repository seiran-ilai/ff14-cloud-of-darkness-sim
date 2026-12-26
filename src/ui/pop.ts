// 頁首的下拉選單（電腦版）：練習（#drillRows，按鈕 #drillBtn）、座位（#ctrlL，按鈕 #seatBtn）。
// 手機版不用這裡：同一個容器由 mobile.ts 的收合按鈕（座位：… ▾／練習：… ▾）展開。
// 關閉：Esc（keyboard.ts）、點選單外面、選完自動收起（topbar.ts）。
// 第一次來的座位選單（first）加金框，點外面不關（選好職能或按開始才關，overlay.ts）。
import { isMobile } from './mobile';

export type PopId = 'drillRows' | 'ctrlL';
const BTN: Record<PopId, string> = { drillRows: 'drillBtn', ctrlL: 'seatBtn' };
let cur: { id: PopId; first: boolean } | null = null;

/** 目前開著的下拉選單（沒有＝null） */
export const popOpen = (): PopId | null => cur?.id ?? null;
/** 開著的是第一次來的座位選單（金框） */
export const popFirst = (): boolean => !!cur?.first;

/** 選單對齊按鈕的左緣，超出右邊就往左推 */
function place(box: HTMLElement, btn: HTMLElement): void {
  const host = (box.offsetParent as HTMLElement | null) ?? document.body;
  const h = host.getBoundingClientRect(), r = btn.getBoundingClientRect();
  const max = h.width - box.offsetWidth - 16;
  box.style.left = `${Math.max(16, Math.min(r.left - h.left, max))}px`;
}

export function openPop(id: PopId, opts: { first?: boolean } = {}): void {
  if (isMobile()) return;
  if (cur && cur.id !== id) closePop();
  const box = document.getElementById(id), btn = document.getElementById(BTN[id]);
  if (!box || !btn) return;
  cur = { id, first: !!opts.first };
  box.classList.add('popopen');
  box.classList.toggle('first', !!opts.first);
  btn.setAttribute('aria-expanded', 'true');
  place(box, btn);
}

/** 關閉下拉選單；focus＝焦點回到按鈕（Esc 關閉時），否則焦點在選單裡就放掉（WASD 才不會打到按鈕） */
export function closePop(focus = false): void {
  if (!cur) return;
  const id = cur.id;
  cur = null;
  const box = document.getElementById(id), btn = document.getElementById(BTN[id]);
  box?.classList.remove('popopen', 'first');
  btn?.setAttribute('aria-expanded', 'false');
  const a = document.activeElement as HTMLElement | null;
  if (focus) btn?.focus();
  else if (a && box?.contains(a)) a.blur();
}

export function togglePop(id: PopId): void {
  if (cur?.id === id) closePop();
  else openPop(id);
}

export function bindPops(): void {
  (Object.keys(BTN) as PopId[]).forEach((id) => {
    const btn = document.getElementById(BTN[id]);
    if (btn) btn.onclick = () => { togglePop(id); btn.blur(); };
  });
  // 點選單外面關閉（第一次來的座位選單除外；換練習的確認視窗也不算外面）
  document.addEventListener('pointerdown', (e) => {
    if (!cur || cur.first) return;
    const t = e.target as HTMLElement | null;
    const box = document.getElementById(cur.id), btn = document.getElementById(BTN[cur.id]);
    if (!t || box?.contains(t) || btn?.contains(t) || t.closest?.('#swConfirm')) return;
    closePop();
  }, true);
  window.addEventListener('resize', () => {
    if (!cur) return;
    const box = document.getElementById(cur.id), btn = document.getElementById(BTN[cur.id]);
    if (box && btn) place(box, btn);
  });
}
