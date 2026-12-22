// 技能按鈕與冷卻顯示：遊戲技能圖示（public/icons/，XIVAPI），冷卻是轉圈遮罩
import type { ActionConfig, Config } from '../core/config';
import { roleType } from '../core/constants';
import { iconSrc } from '../core/glossary';
import { hasBuff, type GameState } from '../game/state';
import { $ } from './dom';

/** 技能類型 → 遊戲圖示的 Icon ID（防擊退：補師用沉穩詠唱、其他用親疏自行；位移用前衝步／回避跳躍示意） */
export function actIcon(a: ActionConfig, cfg: Config): number {
  if (a.type === 'sprint') return 104;
  if (a.type === 'akb') return roleType(cfg.role) === 'heal' ? 869 : 822;
  if (a.type === 'interject') return 808;
  return a.dir === 'back' ? 2577 : 3467;
}

export function renderBar(cfg: Config): void {
  $('bar').innerHTML = cfg.acts.map((a, i) => `<button class="slot hasicon" data-i="${i}" title="${a.name}"><img src="${iconSrc(actIcon(a, cfg))}" alt=""><kbd>${a.label || ''}</kbd><b>${a.name}</b><span class="cd" hidden></span></button>`).join('');
  $('kbList').textContent = cfg.acts.map((a) => a.label).filter(Boolean).join(' ') || '—';
}

export function bindBar(onUse: (i: number) => void): void {
  $('bar').addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('.slot');
    if (b) { onUse(+b.dataset.i!); b.blur(); }
  });
}

export function updActionBar(G: GameState): void {
  const P = G.player;
  G.cfg.acts.forEach((a, i) => {
    const el = document.querySelector<HTMLElement>(`.slot[data-i="${i}"] .cd`);
    if (!el) return;
    const left = (G.cds[i] || 0) - G.t;
    if (left > 0 && G.state === 'run') {
      el.hidden = false;
      el.style.setProperty('--p', (left / (+a.cd || 1)) * 100 + '%');
      el.textContent = String(Math.ceil(left));
    } else el.hidden = true;
    el.parentElement!.classList.toggle('active', (a.type === 'sprint' && hasBuff(G, P, 'sprint')) || (a.type === 'akb' && hasBuff(G, P, 'akb')));
  });
}
