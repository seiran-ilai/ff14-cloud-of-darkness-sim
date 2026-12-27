// 示範中的標籤：電腦版在舞台左上角「示範中・改成自己練（R）」，手機版在舞台正下方「示範中・停止示範」。可以點。
// 旁邊是速度按鈕（1x → 0.75x → 0.5x，和設定的遊戲速度同一個值）；手機版再加一行「點舞台可以暫停」。
import type { GameState } from '../game/state';
import type { Session } from '../game/session';
import { nextSpeed, saveConfig } from '../core/config';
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

/** 速度按鈕的文字 */
export const speedLabel = (v: number): string => `速度 ${v}x`;

/**
 * 電腦版：示範標籤和速度按鈕在舞台左上角；舞台窄的時候（例如 1366×768）會蓋到上方置中的詠唱條，
 * 這時 body 加 demopush，詠唱條整欄往下讓（hud.css）。手機版標籤在舞台外面，不用讓
 */
export function fitDemoBar(): void {
  const bar = document.getElementById('demoBar'), top = document.getElementById('hudTop');
  let push = false;
  if (bar && top && !bar.hidden && !isMobile()) {
    document.body.classList.remove('demopush');
    const b = bar.getBoundingClientRect(), t = top.getBoundingClientRect();
    push = b.width > 0 && t.width > 0 && b.right + 6 > t.left;
  }
  document.body.classList.toggle('demopush', push);
}

let lastKey = '';
export function updDemoTag(G: GameState | null): void {
  const el = document.getElementById('demoTag'), bar = document.getElementById('demoBar');
  if (!el || !bar) return;
  // 電腦版放在舞台裡（左上角）；手機版搬到舞台正下方（舞台小，不蓋住場地）
  const stage = document.getElementById('stage');
  if (stage) {
    if (isMobile()) { if (bar.previousElementSibling !== stage) stage.after(bar); } else if (bar.parentElement !== stage) stage.appendChild(bar);
  }
  const on = !!G && G.auto && (G.state === 'run' || G.state === 'count');
  // 手機版說明卡的「示範中…停止示範」也一起：示範結束就收起來（結算卡有自己練這一局）
  const row = document.getElementById('bRe')?.closest<HTMLElement>('.row');
  if (row && row.hidden === on) row.hidden = !on;
  const key = on ? `${isMobile() ? 'm' : 'd'}|${G!.cfg.speed}` : '';
  if (key === lastKey) return;
  lastKey = key;
  el.hidden = !on;
  bar.hidden = !on;
  document.body.classList.toggle('demoing', on);
  if (on) {
    el.innerHTML = isMobile() ? '<b>示範中</b>・停止示範' : '<b>示範中</b>・改成自己練（R）';
    const sp = document.getElementById('speedBtn');
    if (sp) {
      sp.textContent = speedLabel(G!.cfg.speed);
      sp.title = `遊戲速度 ${G!.cfg.speed}x，點一下切換（1x → 0.75x → 0.5x）`; sp.setAttribute('aria-label', sp.title);
    }
    let note = document.getElementById('tapNote');
    if (isMobile() && !note) bar.insertAdjacentHTML('beforeend', '<span class="tapnote" id="tapNote">點舞台可以暫停，再點一下繼續</span>');
    else if (!isMobile() && note) { note.remove(); note = null; }
  }
  fitDemoBar();
}

export function bindDemoTag(session: Session): void {
  const el = document.getElementById('demoTag');
  if (el) el.onclick = () => { el.blur(); demoAction(session); };
  const sp = document.getElementById('speedBtn');
  if (sp) sp.onclick = () => {
    sp.blur();
    session.cfg.speed = nextSpeed(session.cfg.speed);
    saveConfig(session.cfg);
    updDemoTag(session.G);
  };
}
