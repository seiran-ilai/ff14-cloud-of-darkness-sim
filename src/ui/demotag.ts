// 示範中的標籤：電腦版在舞台左上角「示範中・改成自己練（R）」，手機版在舞台正下方「示範中・停止示範」。可以點。
import type { GameState } from '../game/state';
import type { Session } from '../game/session';
import { isMobile } from './mobile';

/** 示範中改成自己練：同一局（同一個種子、同一個起點），直接倒數 */
export function selfFromDemo(session: Session): void {
  const G = session.G;
  if (!G) return;
  const st = session.from?.t ?? 0;
  session.startAt = st;
  session.restart(G.rng.seed, st);
}

/** 示範中的按鈕（舞台上的標籤、手機版說明卡）：電腦版改成自己練；手機版停止示範、回到準備卡 */
export function demoAction(session: Session): void {
  if (isMobile()) session.newGame();
  else selfFromDemo(session);
}

let lastKey = '';
export function updDemoTag(G: GameState | null): void {
  const el = document.getElementById('demoTag');
  if (!el) return;
  // 電腦版放在舞台裡（左上角）；手機版搬到舞台正下方（舞台小，不蓋住場地）
  const stage = document.getElementById('stage');
  if (stage) {
    if (isMobile()) { if (el.previousElementSibling !== stage) stage.after(el); } else if (el.parentElement !== stage) stage.appendChild(el);
  }
  const on = !!G && G.auto && (G.state === 'run' || G.state === 'count');
  // 手機版說明卡的「示範中…停止示範」也一起：示範結束就收起來（結算卡有自己練這一局）
  const row = document.getElementById('bRe')?.closest<HTMLElement>('.row');
  if (row && row.hidden === on) row.hidden = !on;
  const key = on ? (isMobile() ? 'm' : 'd') : '';
  if (key === lastKey) return;
  lastKey = key;
  el.hidden = !on;
  document.body.classList.toggle('demoing', on);
  if (on) el.innerHTML = isMobile() ? '<b>示範中</b>・停止示範' : '<b>示範中</b>・改成自己練（R）';
}

export function bindDemoTag(session: Session): void {
  const el = document.getElementById('demoTag');
  if (el) el.onclick = () => { el.blur(); demoAction(session); };
}
