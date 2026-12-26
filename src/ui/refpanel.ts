// 左邊的「查資料」面板（電腦版）：收合時是 56px 的直書分頁條（攻略／時間軸／紀錄），展開時是 320px 的分頁面板，
// 內容在面板裡捲動。開著哪個分頁存在設定 refTab（closed＝收合），下次開站照舊。
// 時間軸分頁只在有時間軸的練習出現；目前練習沒有時間軸時改開攻略（設定值不改，換回時間軸練習又會開時間軸）。
// 手機版不用分頁：三張卡片照原本的順序攤開（layout.css）。
import { saveConfig, type Config, type RefTab } from '../core/config';
import { resize } from '../render/canvas';

type Tab = Exclude<RefTab, 'closed'>;

/** 實際顯示的分頁（closed＝收合） */
export function shownTab(cfg: Config): RefTab {
  const seq = document.getElementById('seqCard');
  return cfg.refTab === 'tl' && (!seq || seq.hidden) ? 'brief' : cfg.refTab;
}

/** 依設定開合面板、切換分頁；時間軸分頁按鈕跟著時間軸卡片顯示或隱藏 */
export function applyRef(cfg: Config): void {
  const ref = document.getElementById('ref');
  if (!ref) return;
  const seq = document.getElementById('seqCard'), hasTl = !!seq && !seq.hidden;
  const t = shownTab(cfg), open = t !== 'closed', show: Tab = open ? t : 'brief';
  const was = ref.classList.contains('open');
  ref.classList.toggle('open', open);
  ref.dataset.show = show;
  ref.querySelectorAll<HTMLButtonElement>('button[data-tab="tl"]').forEach((b) => { b.hidden = !hasTl; });
  ref.querySelectorAll<HTMLButtonElement>('.ptabs [role="tab"]').forEach((b) => {
    const on = b.dataset.tab === show;
    b.setAttribute('aria-selected', String(on));
    b.tabIndex = on ? 0 : -1;
  });
  // 1000～1279px 寬時面板疊在舞台上，其他寬度舞台高度受限、大小不變；保險起見開合後重算畫布
  if (was !== open) resize();
}

export function setRefTab(cfg: Config, t: RefTab): void {
  cfg.refTab = t;
  saveConfig(cfg);
  applyRef(cfg);
}

export function bindRefPanel(cfg: Config): void {
  const ref = document.getElementById('ref');
  if (!ref) return;
  // 分頁按鈕（直書條、面板上方）：按完放掉焦點，WASD 才不會打到按鈕
  ref.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-tab]');
    if (!b) return;
    setRefTab(cfg, b.dataset.tab as Tab);
    b.blur();
  });
  const close = document.getElementById('refClose');
  if (close) close.onclick = () => { setRefTab(cfg, 'closed'); close.blur(); };
  // 分頁列：左右鍵切換分頁（不讓方向鍵傳到遊戲的移動）
  ref.querySelector('.ptabs')?.addEventListener('keydown', (e) => {
    const k = (e as KeyboardEvent).key;
    if (k !== 'ArrowLeft' && k !== 'ArrowRight') return;
    const tabs = [...ref.querySelectorAll<HTMLButtonElement>('.ptabs [role="tab"]:not([hidden])')];
    const i = tabs.indexOf(document.activeElement as HTMLButtonElement);
    if (i < 0) return;
    e.preventDefault();
    e.stopPropagation();
    const n = tabs[(i + (k === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
    setRefTab(cfg, n.dataset.tab as Tab);
    n.focus();
  });
  applyRef(cfg);
}

