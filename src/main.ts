// 進入點：組裝各模組、啟動迴圈（模擬用固定步長，渲染用插值）
import './styles/tokens.css';
import './styles/layout.css';
import './styles/hud.css';
import './styles/settings.css';
import { loadConfig, saveConfig, setStrategy, syncStrategy } from './core/config';
import { strategyFromUrl } from './core/strategy';
import { renderStrategy } from './ui/strategy';
import { Session } from './game/session';
import { newInput } from './game/simulation';
import { initCanvas, resize, view } from './render/canvas';
import { draw } from './render';
import { $ } from './ui/dom';
import { updHUD } from './ui/hud';
import { renderBar, bindBar } from './ui/actionbar';
import { renderBrief } from './ui/brief';
import { renderOverlay } from './ui/overlay';
import { renderTop, renderStats, bindDrillPicker, updGuideLink, practiceAt } from './ui/topbar';
import { bindSettings, isSettingsOpen, isCapturingKey, applyBig, toggleSides } from './ui/settings';
import { bindPops } from './ui/pop';
import { bindRefPanel } from './ui/refpanel';
import { replayActive, replayFrame, stopReplay } from './ui/replay';
import { unlockAudio, play } from './ui/sound';
import { bindKeyboard } from './input/keyboard';
import { bindMouse } from './input/mouse';
import { bindMobile, updTipCard } from './ui/mobile';
import { closeGlossary, initGlossary, isGlossaryOpen, openGlossary, setGlossaryKeyGuard } from './ui/glossary';
import { mechStart } from './game/mechstart';
import { noHandling } from './drills/mechinfo';
import type { Gloss } from './core/glossary';
import { applyVersion } from './core/version';
import { bindReport, sessionInfo } from './ui/report';
import { updSwapNote } from './ui/swapnote';
import { bindDemoTag, updDemoTag } from './ui/demotag';
import { SIM_WINDOW } from './ui/guidelink';
import { isConfirmOpen, midRun } from './ui/guard';
import { parseShare, stripShare } from './game/share';
import { confirmSeat } from './game/startpoint';

// 同名分頁：教學頁的「到模擬器練這個」「回到模擬器」都回到這個分頁，不會多開
window.name = SIM_WINDOW;

const cfg = loadConfig();
// 分享這局的連結（game/share.ts）：練習項目、打法、座位照網址，開局停在同一局的準備卡
const share = parseShare(location.search);
// 打法：網址參數 strategy=zy／idyll 優先；練習項目的前綴跟著打法
const urlStrat = strategyFromUrl(location.search);
if (share) Object.assign(cfg, { strategy: share.strategy, drill: share.drill, al: share.al, role: share.role });
else if (urlStrat) setStrategy(cfg, urlStrat, () => true);
syncStrategy(cfg);
saveConfig(cfg);
const input = newInput();
const session = new Session(cfg, input, true);
session.rememberStart = true;

initCanvas($<HTMLCanvasElement>('cv'));
session.on('new', () => { stopReplay(); renderBrief(session); renderOverlay(session); updGuideLink(session); });
session.on('change', () => { if (!replayActive()) renderOverlay(session); });
session.on('stats', () => renderStats(session));
bindBar((i) => session.useAct(i));
bindDrillPicker(session);
bindSettings(session);
$('toggleSides').onclick = (e) => { toggleSides(cfg); (e.target as HTMLElement).blur(); };
bindPops();
bindRefPanel(cfg);
bindKeyboard(session);
bindDemoTag(session);
// 圖鑑：快捷鍵 /、上方「圖鑑」按鈕、說明文字裡的標示名詞；打開時遊戲暫停推進。
// 王招式、小王招式有「練這招」：切到對應的練習項目和起點，停在準備卡（找不到起點就不顯示按鈕）
const startOf = (g: Gloss) => mechStart(cfg, g.mech ?? g.name, [g.name, ...(g.alias ?? [])]);
initGlossary({ practice: {
  has: (g) => !noHandling(g.mech ?? g.name) && !!startOf(g),
  go: (g) => { const p = startOf(g); if (p) practiceAt(session, p, g.name, closeGlossary); },
} });
setGlossaryKeyGuard(() => isSettingsOpen() || isCapturingKey());
applyVersion();
// 回報錯誤（頁尾、設定視窗）：按下時帶入當下的打法、練習、座位、種子
bindReport(() => sessionInfo(session));
$('openGloss').onclick = (e) => { (e.target as HTMLElement).blur(); openGlossary(); };
bindMouse(view.cv, input, () => !session.demoOnly);
bindMobile(session, () => { renderTop(session); resize(); });
// 音效只能在使用者互動後啟用
['keydown', 'pointerdown'].forEach((ev) => window.addEventListener(ev, unlockAudio, { capture: true }));

let last = performance.now();
function frame(now: number): void {
  const real = Math.min(0.1, (now - last) / 1000);
  last = now;
  const rp = replayFrame(real);
  if (rp) {
    draw(rp.frame, cfg, { alpha: rp.alpha, fix: rp.check.fix, noHints: true });
  } else {
    const G = session.G;
    if (G && !G.paused && !session.frozen && !isSettingsOpen() && !isGlossaryOpen() && !isConfirmOpen()) session.advance(real * cfg.speed * (G.ff ? 2 : 1));
    // 失誤即停：舞台上也用綠圈標出正確位置（失誤卡的「正確處理」）
    draw(session.G, cfg, { alpha: session.alpha, moveTo: input.moveTo, fix: G?.state === 'end' ? G.stopCheck?.fix : undefined });
    updHUD(session.G, input);
    updDemoTag(session.G);
    updTipCard(session.G);
    updSwapNote(session.G, cfg.strategy);
    const sfx = session.drainSfx();
    if (cfg.sound && sfx.length) play(sfx);
  }
  requestAnimationFrame(frame);
}
window.addEventListener('resize', resize);
// 正在練（自己練、倒數或進行中）時關閉或重新載入：讓瀏覽器先問一次（從教學頁跳回模擬器也會重新載入這個分頁）。
// 看示範、暫停、結算、準備卡不問
window.addEventListener('beforeunload', (e) => {
  if (!midRun(session.G)) return;
  e.preventDefault();
  e.returnValue = '';
});
renderStrategy(session);
renderTop(session);
renderBar(cfg);
applyBig(cfg, true);
if (share) openShared();
else session.newGame();
requestAnimationFrame(frame);

/**
 * 打開分享連結：同一個種子開局；起點要在這局的時間軸範圍內才用（不然從頭）。座位是連結指定的，不再開第一次來的座位選單。
 * 之後第一次開新局（重來、換練習、看示範…）就把分享參數從網址拿掉，重新整理不會又跳回那一局
 */
function openShared(): void {
  const s = share!;
  confirmSeat();
  const G = session.newGame(false, s.seed, 0);
  const last = G.seq.reduce((m, x) => Math.max(m, x.t), 0);
  if (s.at > 0 && s.at <= last) { session.startAt = s.at; session.newGame(false, s.seed, s.at); }
  let first = true;
  session.on('new', () => {
    if (first) { first = false; history.replaceState(history.state, '', stripShare(location.href)); }
  });
}

if (import.meta.env.DEV) void import('./debug').then((m) => m.attachDebug(session));
