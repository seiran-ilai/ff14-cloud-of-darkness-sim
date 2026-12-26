// 打法切換（イディル改／子言+MMW）：上方、設定、開始畫面三處都能換；頁尾資料來源跟著換。
import { saveConfig, setStrategy } from '../core/config';
import { RELEASE_LABEL } from '../core/version';
import { STRATEGIES, STRATEGY_NAME, type Strategy } from '../core/strategy';
import { setInfoStrategy } from '../drills/mechinfo';
import type { Session } from '../game/session';
import { $, seg } from './dom';
import { footerHtml } from './sources';
import { renderTop } from './topbar';
import { guardSwitch } from './guard';

const label = (v: Strategy): string => STRATEGY_NAME[v];

/** 換打法（練習中先確認，見 guard.ts） */
export function switchStrategy(session: Session, s: Strategy): void {
  if (session.cfg.strategy === s) return;
  guardSwitch(session, `換成：${STRATEGY_NAME[s]}`, () => switchNow(session, s));
}

function switchNow(session: Session, s: Strategy): void {
  const cfg = session.cfg;
  setStrategy(cfg, s, () => true);
  session.startAt = 0;
  saveConfig(cfg);
  syncUrl(s);
  renderStrategy(session);
  renderTop(session);
  session.newGame();
}

/** 網址參數跟著換（和教學頁一致：?strategy=zy／idyll），重新整理或分享連結時保持同一套打法 */
function syncUrl(s: Strategy): void {
  if (typeof history === 'undefined' || typeof location === 'undefined') return;
  const u = new URL(location.href);
  u.searchParams.set('strategy', s);
  history.replaceState(history.state, '', u.toString());
}

/** 上方切換、設定裡的切換、頁尾 */
export function renderStrategy(session: Session): void {
  const s = session.cfg.strategy;
  setInfoStrategy(s);
  const pick = (v: string): void => switchStrategy(session, v as Strategy);
  seg($('stratSeg'), STRATEGIES, s, pick, label);
  const set = document.getElementById('setStrat');
  if (set) seg(set, STRATEGIES, s, pick, label);
  $('foot').innerHTML = footerHtml(s);
  document.title = `暗黑之雲模擬器（${RELEASE_LABEL}）・${STRATEGY_NAME[s]}`;
}

/** 開始畫面的打法切換列 */
export function stratRowHtml(s: Strategy): string {
  return `<div class="ostrat"><span class="muted">打法</span>${STRATEGIES.map((v) =>
    `<button class="chip" data-strat="${v}" aria-pressed="${v === s}">${STRATEGY_NAME[v]}</button>`).join('')}</div>`;
}

export function bindStratRow(root: HTMLElement, session: Session): void {
  root.querySelectorAll<HTMLButtonElement>('[data-strat]').forEach((b) => {
    b.onclick = () => switchStrategy(session, b.dataset.strat as Strategy);
  });
}
