// 手機版：版面窄到一欄時自動切換。只能看教學示範（選站位 → 選階段或單一機制 → 看示範），
// 不能自己打。「機制提示」卡（右欄最上面；手機版在舞台正下方）把詠唱、提示、王台詞放大成文字，
// 舞台小的時候（電腦小螢幕、手機）詠唱提示就只顯示在這張卡，不疊在舞台上擋住跑位。
import { fmtT } from '../core/format';
import { parseRand } from '../drills/random';
import { runKey } from '../drills/run';
import { baseKey, keyFor } from '../core/strategy';
import { mechInfo, mechDl } from '../drills/mechinfo';
import { latestCast, type GameState } from '../game/state';
import type { Session } from '../game/session';
import { $ } from './dom';
import { controlsTable } from './controls';

/** 跟 layout.css 的一欄斷點相同 */
const MQ = '(max-width: 720px)';
const mql = typeof matchMedia === 'function' ? matchMedia(MQ) : null;

export const isMobile = (): boolean => !!mql?.matches;

/** 手機版的收合面板（座位 mSeatBtn、練習 mDrillBtn）收起來 */
export function collapseMobile(btnId: string): void {
  const b = document.getElementById(btnId);
  const box = b && document.getElementById(b.getAttribute('aria-controls') ?? '');
  if (!b || !box) return;
  box.classList.remove('open');
  b.setAttribute('aria-expanded', 'false');
}

/** 舞台沒有整個在畫面裡就捲過去（手機選完練習、點時間軸之後用） */
export function scrollToStage(): void {
  const st = document.getElementById('stage');
  if (!st) return;
  const r = st.getBoundingClientRect();
  if (r.top < 0 || r.bottom > window.innerHeight) st.scrollIntoView?.({ block: 'start', behavior: 'smooth' });
}

/** 切換手機／電腦版：換 body class，手機版不能用隨機練習，換回單一階段；然後重開一局 */
export function bindMobile(session: Session, rerender: () => void): void {
  const sync = (): void => {
    document.body.classList.toggle('mobile', isMobile());
    session.demoOnly = isMobile();
    if (isMobile() && parseRand(baseKey(session.cfg.drill))) { session.cfg.drill = keyFor(session.cfg.strategy, runKey('one', 'p1')); session.cfg.pick = 'one'; }
  };
  sync();
  mql?.addEventListener('change', () => { sync(); session.startAt = 0; rerender(); session.newGame(); });
  // 舞台寬度小於 SMALL_STAGE：詠唱提示移到舞台下緣（技能列上方），不蓋到王的手勢；王台詞改看機制提示卡。
  // 上緣那一欄有 transform，裡面的元素沒辦法定位到舞台下緣，所以把詠唱提示整個搬到舞台底下
  const stage = $('stage'), tip = $('castTip');
  const fit = (): void => {
    const small = stage.clientWidth > 0 && stage.clientWidth < SMALL_STAGE;
    document.body.classList.toggle('smallstage', small);
    if (small && !isMobile()) { if (tip.parentElement !== stage) stage.appendChild(tip); }
    else if (tip.parentElement !== $('hudTop')) $('hudTop').insertBefore(tip, $('alert'));
  };
  if (typeof ResizeObserver === 'function') new ResizeObserver(fit).observe(stage);
  fit();
}

const SMALL_STAGE = 760;

/** 機制提示卡：目前詠唱（含處理方式）、畫面提示、王台詞，以及這局出現過的提示紀錄 */
let logG: GameState | null = null;
let log: { t: number; text: string }[] = [];
let lastHtml = '';

export function updTipCard(G: GameState | null): void {
  if (!G) return;
  if (G !== logG) { logG = G; log = []; }
  const push = (text: string): void => { if (!log.some((l) => l.text === text)) log.push({ t: G.t, text }); };
  const cur = latestCast(G), casting = !!cur;
  if (cur?.tip) push(`<b>${cur.name}</b>：${cur.tip}`);
  const alert = G.alert && G.t < G.alert.until ? G.alert : null;
  const line = G.line && G.t < G.line.until ? G.line.text : '';
  let h = '<h2>機制提示</h2>';
  // 電腦版開打前：放操作速查（第一次來的人最缺的資訊），下面一行說明開打後這裡會顯示什麼
  if (G.state !== 'run' && G.state !== 'end' && !isMobile()) h = `<h2>操作速查</h2>${controlsTable(G.cfg.acts)}<p class="muted">開始後這裡會顯示每個機制的處理方式。</p>`;
  else if (G.state !== 'run') h += `<p class="muted">${G.state === 'end' ? (G.auto ? '示範結束。' : '這局結束。') : G.state === 'count' ? '倒數結束就開始，這裡會顯示每個機制的處理方式。' : '按「看示範」開始，這裡會顯示每個機制的處理方式。'}</p>`;
  else {
    if (casting) {
      const c = cur!, m = mechInfo(c.name);
      h += `<div class="tipnow"><b>${c.name}</b><span>${Math.max(0, c.start + c.dur - G.t).toFixed(1)} 秒</span></div>`;
      if (c.tip) h += `<p class="tiptext">${c.tip}</p>`;
      if (m) h += mechDl(m, ['tell', 'how']); // 效果留在左欄的機制說明
    } else h += '<p class="muted">目前沒有詠唱</p>';
    if (alert) h += `<p class="tipalert${alert.danger ? ' danger' : ''}">${alert.text}</p>`;
    if (line) h += `<p class="tipline"><span>暗黑之雲</span>${line}</p>`;
  }
  if (log.length) h += `<ul class="tiplog">${log.slice().reverse().map((l) => `<li><span>${fmtT(l.t)}</span><span>${l.text}</span></li>`).join('')}</ul>`;
  if (h !== lastHtml) { lastHtml = h; $('tipCard').innerHTML = h; }
}
