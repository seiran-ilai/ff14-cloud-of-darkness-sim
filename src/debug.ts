// 開發模式除錯介面：window.__sim（API 與 legacy 相同，方便在 console 操作）
import { BOSS, partyOf, roleType } from './core/constants';
import { openGlossary } from './ui/glossary';
import { toUV, laneOf } from './core/geometry';
import { FLARE_SPOT, HOLY_SPOT, POCKET, beamDir } from './core/positions';
import { DRILLS } from './drills';
import { keyFor, strategyFromUrl, strategyOfKey } from './core/strategy';
import { renderStrategy } from './ui/strategy';
import { renderTop } from './ui/topbar';
import { renderBar } from './ui/actionbar';
import { inLanes } from './mechanics/volley';
import type { Session } from './game/session';
import type { Vec } from './core/constants';
import { REF_TABS, type RefTab } from './core/config';
import { confirmSeat } from './game/startpoint';
import { closePop, openPop } from './ui/pop';
import { applyRef } from './ui/refpanel';
import { applyBig } from './ui/settings';
import { renderOverlay } from './ui/overlay';

export function attachDebug(session: Session): void {
  (window as unknown as { __sim: unknown }).__sim = {
    get G() { return session.G; },
    session,
    step: (dt: number) => session.step(dt),
    newGame: (auto?: boolean, seed?: number) => session.newGame(!!auto, seed),
    CFG: session.cfg,
    keys: session.input.keys,
    useAct: (i: number) => session.useAct(i),
    setRmb: (v: boolean) => { session.input.rmb = v; },
    setMouse: (p: Vec) => { session.input.mouse = p; },
    DRILLS, FLARE_SPOT, HOLY_SPOT, POCKET, beamDir, BOSS, partyOf, roleType, toUV, laneOf, inLanes,
  };
  layoutFromUrl(session);
  freezeFromUrl(session);
  if (new URLSearchParams(location.search).get('pop') === 'drill') openPop('drillRows');
}

/**
 * 截圖用（電腦版版面）：&seat=1 當作已經確認過座位（不開第一次來的座位選單）、
 * &ref=brief|tl|rec 打開查資料面板的那個分頁（closed＝收合）、&rail=0 收起右欄、&pop=drill 打開練習選單。不存設定
 */
function layoutFromUrl(session: Session): void {
  const q = new URLSearchParams(location.search), cfg = session.cfg;
  if (q.get('seat') === '1') { confirmSeat(); closePop(); if (session.G?.state === 'ready') renderOverlay(session); }
  const ref = q.get('ref') as RefTab | null;
  if (ref && REF_TABS.includes(ref)) { cfg.refTab = ref; applyRef(cfg); }
  if (q.get('rail') === '0') { cfg.hideSides = true; applyBig(cfg); }
}

/**
 * 截圖用：?drill=tl1&seed=7&t=41&auto=1&cam=follow&al=B&role=MT
 * &self=秒：示範跑到這個時間改成自己練（看玩家才有的提示，例如潛地式被點名的綠圈）。
 * 直接快轉到 t 秒並停住（session.frozen，不動設定；開新局就解除）。
 */
function freezeFromUrl(session: Session): void {
  const q = new URLSearchParams(location.search);
  if (!q.has('t')) return;
  const cfg = session.cfg;
  // 打法：&strategy=zy 或 drill 直接寫 zy: 前綴
  if (q.get('drill')) { const st = strategyFromUrl(location.search); cfg.drill = st ? keyFor(st, q.get('drill')!) : q.get('drill')!; cfg.strategy = strategyOfKey(cfg.drill); renderStrategy(session); }
  if (q.get('cam')) cfg.cam = q.get('cam') as typeof cfg.cam;
  if (q.get('al')) cfg.al = q.get('al') as typeof cfg.al;
  if (q.get('role')) cfg.role = q.get('role') as typeof cfg.role;
  // 隊伍、職能、練習方式按鈕跟著網址參數重畫（不然畫面上還是存檔的座位）
  if (q.get('drill') || q.get('al') || q.get('role')) { renderTop(session); renderBar(cfg); }
  const G = session.newGame(q.get('auto') === '1', q.has('seed') ? Number(q.get('seed')) : undefined);
  G.state = 'run';
  const t = Number(q.get('t'));
  const self = q.has('self') ? Number(q.get('self')) : Infinity;
  while (G.t < t && G.state === 'run') { if (G.auto && G.t >= self) { G.auto = false; G.player.nav = undefined; } session.step(1 / 120); }
  // 只凍結這個工作階段，不動設定（設定會被其他操作存起來）
  session.frozen = true;
  session.alpha = 1;
  document.getElementById('ov')!.hidden = (G.state as string) !== 'end';
  // &gloss=關鍵字：打開圖鑑並搜尋（截圖用）
  if (q.has('gloss')) {
    openGlossary();
    const inp = document.getElementById('glossQ') as HTMLInputElement;
    inp.value = q.get('gloss')!;
    inp.dispatchEvent(new Event('input'));
  }
}
