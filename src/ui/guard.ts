// 練習中（自己練、倒數或進行中）換練習項目、打法或座位：先確認，避免誤點整局重來。
// 暫停中、結算後、準備卡、示範都直接換（不用確認）。確認視窗開著時遊戲不推進（main.ts 的迴圈看 isConfirmOpen）。
import type { GameState } from '../game/state';
import type { Session } from '../game/session';

/** 這局會被中斷（要先確認）：自己練、倒數中或進行中且沒暫停 */
export const midRun = (G: GameState | null): boolean =>
  !!G && !G.auto && (G.state === 'count' || (G.state === 'run' && !G.paused));

let pending: { go: () => void; cancel?: () => void } | null = null;

function ensure(): HTMLElement {
  let el = document.getElementById('swConfirm');
  if (el) return el;
  el = document.createElement('div');
  el.id = 'swConfirm';
  el.className = 'modal swconfirm';
  el.hidden = true;
  el.setAttribute('role', 'alertdialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', 'swQ');
  el.innerHTML = `<div class="mcard narrow">
    <h2 id="swQ">目前這局會中斷，確定要換嗎？</h2>
    <p class="muted" id="swWhat"></p>
    <div class="row"><button class="btn" id="swStay">繼續這局</button><button class="btn ghost" id="swGo">換過去（這局不算）</button></div>
  </div>`;
  document.body.appendChild(el);
  el.querySelector<HTMLButtonElement>('#swGo')!.onclick = () => close(true);
  el.querySelector<HTMLButtonElement>('#swStay')!.onclick = () => close(false);
  el.addEventListener('click', (e) => { if (e.target === el) close(false); });
  // 視窗開著：Esc＝繼續這局；Tab／Shift+Tab 只在兩顆按鈕之間循環（不讓焦點跑到後面的頁面）；
  // 其他按鍵不傳給遊戲和圖鑑（Enter、空白鍵照常操作按鈕）
  window.addEventListener('keydown', (e) => {
    if (!isConfirmOpen()) return;
    const k = e.key || e.code;
    if (k === 'Tab') {
      e.preventDefault();
      e.stopImmediatePropagation();
      const btns = [...ensure().querySelectorAll<HTMLButtonElement>('#swStay, #swGo')];
      const i = btns.indexOf(document.activeElement as HTMLButtonElement);
      btns[i < 0 ? 0 : (i + (e.shiftKey ? btns.length - 1 : 1)) % btns.length].focus();
      return;
    }
    if (k === 'Enter' || k === ' ' || e.code === 'Space') { e.stopImmediatePropagation(); return; }
    e.preventDefault();
    e.stopImmediatePropagation();
    if (k === 'Escape' || e.code === 'Escape') close(false);
  }, true);
  return el;
}

function close(ok: boolean): void {
  const p = pending;
  pending = null;
  ensure().hidden = true;
  if (ok) p?.go();
  else p?.cancel?.();
}

export const isConfirmOpen = (): boolean => {
  const el = document.getElementById('swConfirm');
  return !!el && !el.hidden;
};

/**
 * 換練習項目、打法、座位都經過這裡：練習中先跳確認，按「換過去」才執行 go；按「繼續這局」執行 cancel（還原畫面用）。
 * what：要換成什麼，例如「換成：超石化」。不用確認時直接執行 go。
 */
export function guardSwitch(session: Session, what: string, go: () => void, cancel?: () => void): void {
  // 確認視窗已經開著：不理新的換法（不蓋掉原本要換的目標），只把這次的畫面還原
  if (isConfirmOpen()) { cancel?.(); return; }
  if (!midRun(session.G)) { go(); return; }
  const el = ensure();
  pending = { go, cancel };
  el.querySelector('#swWhat')!.textContent = what;
  el.hidden = false;
  el.querySelector<HTMLButtonElement>('#swStay')!.focus();
}
