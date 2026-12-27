// 手機版：版面窄到一欄時自動切換。只能看教學示範（選站位 → 選階段或單一機制 → 看示範），
// 不能自己打。「機制提示」卡（右欄最上面；手機版在舞台正下方）把詠唱、提示、王台詞放大成文字，
// 舞台小的時候（電腦小螢幕、手機）詠唱提示就只顯示在這張卡，不疊在舞台上擋住跑位。
import { fmtT } from '../core/format';
import { parseRand } from '../drills/random';
import { runKey } from '../drills/run';
import { baseKey, keyFor } from '../core/strategy';
import { mechInfo, mechDlSeat } from '../drills/mechinfo';
import { howSeatOf } from '../drills/seathow';
import { latestCast, type GameState } from '../game/state';
import type { Session } from '../game/session';
import { $ } from './dom';
import { getDrill } from '../drills';
import { richBlock } from '../core/glossary';
import { renderCardLite } from './briefcard';
import { closePop } from './pop';
import { resize } from '../render/canvas';
import { upcoming } from './hud';
import { fitDemoBar } from './demotag';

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

/**
 * 電腦版和手機版放在不同位置的元素（同一個元素搬過去，id 只有一份）：
 * - 打法：電腦版在頁首；手機版收在座位面板裡（「座位：A 隊 D3・イディル改 ▾」）
 * - 練習選單：電腦版緊接在頁首的練習按鈕後面（Tab 順序）；手機版在頁首下面（「練習：… ▾」）
 * - 機制教學、圖鑑：電腦版在左邊查資料面板的最下面；手機版在頁首的工具按鈕
 * - 副標、頁尾：電腦版收在「關於」視窗；手機版在標題下面、整頁最下面
 */
function place(mobile: boolean): void {
  const el = (id: string): HTMLElement | null => document.getElementById(id);
  const strat = el('stratGrp'), drills = el('drillRows'), guide = el('guideLink'), gloss = el('openGloss'), foot = el('foot');
  const tag = document.querySelector<HTMLElement>('.tagline'), about = document.querySelector<HTMLElement>('#about .mcard');
  const ctrlR = document.querySelector<HTMLElement>('.sim .ctrlR'), brand = document.querySelector<HTMLElement>('.sim .brand');
  if (mobile) {
    if (strat) el('ctrlL')?.prepend(strat);
    if (drills) document.querySelector('.sim > .top')?.after(drills);
    if (ctrlR && guide && gloss) ctrlR.prepend(guide, gloss);
    if (tag) brand?.append(tag);
    if (foot) document.querySelector('.sim')?.append(foot);
  } else {
    if (strat) el('seatBtn')?.before(strat);
    if (drills) el('drillBtn')?.after(drills);
    if (guide && gloss) el('openAbout')?.before(gloss, guide);
    if (tag) about?.querySelector('.mhead')?.after(tag);
    if (foot) about?.append(foot);
  }
}

/** 切換手機／電腦版：換 body class、搬動兩邊位置不同的元素，手機版不能用隨機練習，換回單一階段；然後重開一局 */
export function bindMobile(session: Session, rerender: () => void): void {
  const sync = (): void => {
    document.body.classList.toggle('mobile', isMobile());
    place(isMobile());
    closePop();
    session.demoOnly = isMobile();
    if (isMobile() && parseRand(baseKey(session.cfg.drill))) { session.cfg.drill = keyFor(session.cfg.strategy, runKey('one', 'p1')); session.cfg.pick = 'one'; }
  };
  sync();
  mql?.addEventListener('change', () => { sync(); session.startAt = 0; rerender(); session.newGame(); });
  // 舞台寬度小於 SMALL_STAGE：詠唱提示移到舞台下緣（技能列上方），不蓋到王的手勢；王台詞改看機制提示卡。
  // 上緣那一欄有 transform，裡面的元素沒辦法定位到舞台下緣，所以把詠唱提示整個搬到舞台底下
  const stage = $('stage'), tip = $('castTip');
  const fit = (): void => {
    resize();
    const small = stage.clientWidth > 0 && stage.clientWidth < SMALL_STAGE;
    document.body.classList.toggle('smallstage', small);
    if (small && !isMobile()) { if (tip.parentElement !== stage) stage.appendChild(tip); }
    else if (tip.parentElement !== $('hudTop')) $('hudTop').insertBefore(tip, $('alert'));
    fitDemoBar();
  };
  if (typeof ResizeObserver === 'function') new ResizeObserver(fit).observe(stage);
  fit();
  bindStageTap(session);
}

/**
 * 手機：點舞台暫停，暫停時（舞台蓋著「暫停・點一下繼續」）再點一下繼續。示範中也可以。
 * 只在手機版面（窄螢幕，只能看示範、沒有點地移動）有效；電腦版點舞台還是點地移動
 */
function bindStageTap(session: Session): void {
  const stage = $('stage'), ov = $('ov');
  stage.addEventListener('click', (e) => {
    const G = session.G;
    if (!isMobile() || !G || G.state !== 'run') return;
    const t = e.target as HTMLElement;
    if (t.id === 'cv' || (G.paused && ov.contains(t))) session.togglePause();
  });
}

const SMALL_STAGE = 760;

/** 機制提示卡：目前詠唱（含處理方式）、畫面提示、王台詞，以及這局出現過的提示紀錄（電腦版放在右欄最下面的收合區） */
let logG: GameState | null = null;
let log: { t: number; text: string }[] = [];
let lastHtml = '';
let lastLog = '';
/** 機制提示卡的「全部座位的寫法」：卡片每幀重畫，展開狀態記在這裡（點了就一直展開，再點收起） */
let allHowOpen = false;
let tipBound = false;
function bindTipCard(): void {
  if (tipBound) return;
  tipBound = true;
  $('tipCard').addEventListener('click', (e) => {
    const sum = (e.target as HTMLElement).closest('.allhow > summary');
    if (!sum) return;
    e.preventDefault();
    allHowOpen = !allHowOpen;
    (sum.parentElement as HTMLDetailsElement).open = allHowOpen;
    lastHtml = '';
  });
}
let preG: GameState | null = null;
let preHtml = '';

/**
 * 沒有詠唱的空檔：時間軸類練習寫下一招（約幾秒後）和它的處理方式（資料和右欄「接下來」相同），
 * 不留一大塊空白；沒有時間軸的練習只寫一行
 */
function idleHtml(G: GameState): string {
  const n = G.tl ? upcoming(G, 1)[0] : undefined;
  if (!n) return '<p class="muted">目前沒有詠唱</p>';
  const nm = mechInfo(n.label) ? n.label : n.label.replace(/（[^）]*）$/, ''), m = mechInfo(nm);
  return `<div class="tipnext"><span>下一招</span><b>${n.label}</b><span>約 ${Math.max(0, Math.ceil(n.t - G.t))} 秒後</span></div>${m ? mechDlSeat(nm, m, ['how'], howSeatOf(G), allHowOpen) : ''}`;
}

/** 電腦版開打前：說明卡的「先記住」（每局算一次） */
function beforeHtml(G: GameState): string {
  if (preG === G) return preHtml;
  preG = G;
  const D = getDrill(G.cfg.drill), seat = G.practice ? { al: G.player.al, role: G.player.role, practice: true } : G.cfg;
  const body = D.card ? renderCardLite(D.card, seat) : D.brief ? richBlock(D.brief) : '';
  preHtml = `<h2>開打前先記住</h2>${body ? `<div class="btext">${body}</div>` : ''}<p class="muted">開始後這裡換成每個機制的處理方式。</p>`;
  return preHtml;
}

export function updTipCard(G: GameState | null): void {
  if (!G) return;
  bindTipCard();
  if (G !== logG) { logG = G; log = []; }
  const push = (text: string): void => { if (!log.some((l) => l.text === text)) log.push({ t: G.t, text }); };
  const cur = latestCast(G), casting = !!cur;
  if (cur?.tip) push(`<b>${cur.name}</b>：${cur.tip}`);
  const alert = G.alert && G.t < G.alert.until ? G.alert : null;
  const line = G.line && G.t < G.line.until ? G.line.text : '';
  let h = '<h2>機制提示</h2>';
  // 電腦版開打前：放說明卡的「先記住」（操作速查在準備卡和「操作說明」），下面一行說明開打後這裡會顯示什麼
  if (G.state !== 'run' && G.state !== 'end' && !isMobile()) h = beforeHtml(G);
  else if (G.state !== 'run') h += `<p class="muted">${G.state === 'end' ? (G.auto ? '示範結束。' : '這局結束。') : G.state === 'count' ? '倒數結束就開始，這裡會顯示每個機制的處理方式。' : '按「看示範」開始，這裡會顯示每個機制的處理方式。'}</p>`;
  else {
    if (casting) {
      const c = cur!, m = mechInfo(c.name);
      h += `<div class="tipnow"><b>${c.name}</b><span>${Math.max(0, c.start + c.dur - G.t).toFixed(1)} 秒</span></div>`;
      if (c.tip) h += `<p class="tiptext">${c.tip}</p>`;
      if (m) h += mechDlSeat(c.name, m, ['tell', 'how'], howSeatOf(G), allHowOpen); // 效果留在攻略（說明卡）的機制說明；應對先列你這個座位
    } else h += idleHtml(G);
    if (alert) h += `<p class="tipalert${alert.danger ? ' danger' : ''}">${alert.text}</p>`;
    if (line) h += `<p class="tipline"><span>暗黑之雲</span>${line}</p>`;
  }
  const items = log.slice().reverse().map((l) => `<li><span>${fmtT(l.t)}</span><span>${l.text}</span></li>`).join('');
  if (isMobile()) { if (log.length) h += `<ul class="tiplog">${items}</ul>`; } else if (items !== lastLog) {
    // 電腦版：右欄最下面「這局出現過的提示」（收合）
    lastLog = items;
    const box = document.getElementById('tipLogBox');
    if (box) {
      box.hidden = !log.length;
      $('tipLogSum').textContent = `這局出現過的提示（${log.length}）`;
      $('tipLog').innerHTML = items;
    }
  }
  if (h !== lastHtml) { lastHtml = h; $('tipCard').innerHTML = h; }
}
