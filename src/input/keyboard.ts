// 鍵盤：WASD／方向鍵移動、技能鍵、R 重來（直接倒數；示範中＝同一局改成自己練）、T 示範、F 快轉、Esc 暫停、Enter 結算卡的主按鈕
import type { Session } from '../game/session';
import { isSettingsOpen, handleCaptureKey } from '../ui/settings';
import { isGlossaryOpen } from '../ui/glossary';
import { replayActive, stopReplay } from '../ui/replay';
import { renderOverlay } from '../ui/overlay';
import { confirmSeat, demoSeen } from '../game/startpoint';
import { selfFromDemo } from '../ui/demotag';
import { popOpen, popFirst, closePop } from '../ui/pop';

const MOVE = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];

export function bindKeyboard(session: Session): void {
  const { input, cfg } = session;
  window.addEventListener('keydown', (e) => {
    if (handleCaptureKey(cfg, e)) return;
    if (isSettingsOpen() || isGlossaryOpen()) return;
    const t = e.target as HTMLElement | null;
    if (t && t.closest && t.closest('input,select')) return;
    // 頁首的下拉選單（練習、座位）開著：Esc 先關選單（焦點回到按鈕），不暫停；關掉的是第一次來的座位選單就重畫準備卡
    if (e.code === 'Escape' && popOpen()) {
      const first = popFirst();
      closePop(true);
      if (first && session.G?.state === 'ready') renderOverlay(session);
      return;
    }
    if (MOVE.includes(e.code)) { input.keys.add(e.code); input.moveTo = null; e.preventDefault(); return; }
    const i = cfg.acts.findIndex((a) => a.code && a.code === e.code);
    if (i >= 0) { e.preventDefault(); if (!e.repeat) session.useAct(i); return; }
    const G = session.G;
    if (e.code === 'Escape' && replayActive()) { stopReplay(); renderOverlay(session); return; }
    if (e.code === 'Escape') { session.togglePause(); return; }
    if (e.code === 'KeyR') { confirmSeat(); if (G && G.auto && (G.state === 'run' || G.state === 'count')) selfFromDemo(session); else session.restart(); return; }
    // 準備卡按 T＝看示範按鈕（同一局）；其他時候換一局看示範
    if (e.code === 'KeyT') { confirmSeat(); session.newGame(true, G && G.state === 'ready' ? G.rng.seed : undefined); return; }
    if (e.code === 'KeyF' && G) { G.ff = !G.ff; return; }
    // 準備卡：Enter／空白鍵＝用上次的方式開始；第一次來（還沒看過示範）＝看示範（和準備卡寫的「Enter＝看示範」一致）。
    // 焦點在按鈕、連結、選單或表單元件上時交給瀏覽器（按那顆按鈕，例如打開頁首的練習選單）
    const onCtl = !!(t && t.closest && t.closest('button,a,input,select,textarea,summary,[role="tab"],.pop'));
    if ((e.code === 'Enter' || e.code === 'Space') && G && G.state === 'ready' && !onCtl) {
      e.preventDefault();
      confirmSeat();
      if (!demoSeen()) session.newGame(true, G.rng.seed); else session.start();
      return;
    }
    // 結算卡：Enter＝主按鈕（焦點已經在卡片的某顆按鈕上時交給瀏覽器，不要按兩次）
    if (e.code === 'Enter' && G && G.state === 'end' && !G.stopCheck) {
      const main = document.querySelector<HTMLButtonElement>('#ov [data-main]');
      const a = document.activeElement;
      if (main && !(a instanceof HTMLButtonElement && a.closest('#ov'))) { e.preventDefault(); main.click(); }
      return;
    }
  });
  window.addEventListener('keyup', (e) => input.keys.delete(e.code));
  window.addEventListener('blur', () => { input.keys.clear(); input.rmb = false; session.pause(); });
}
