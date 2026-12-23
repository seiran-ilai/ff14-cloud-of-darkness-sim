// 換位瞬間的提示（只在畫面上顯示，不影響判定）：混沌迫近讓玩家換到另一區時，舞台下方跳一行
// 「你現在在外場（西平臺）：接下來……」，約 8 秒（遊戲時間）後消失。內容和說明卡的「換位後」第一條相同（drills/swapseat.ts）。
import { zoneE } from '../core/p2';
import type { Alliance, Role } from '../core/constants';
import type { Strategy } from '../core/strategy';
import type { GameState } from '../game/state';
import { swapBrief } from '../drills/swapseat';

const SHOW_SECS = 8;

export const zoneLabel = (z: string): string => (z === 'in' ? '內場' : `外場（${z === '-1' ? '西' : '東'}平臺）`);

/** 提示內容：al／role＝玩家本人（換位前的座位），z＝換位後所在的區（'in'／'-1'／'1'） */
export function swapNoteHtml(s: Strategy, al: Alliance, role: Role, z: string): string {
  const b = swapBrief(s, al, role);
  const next = b.after?.todo[0] ?? (b.kind === 'platform' ? '站和原本一樣的位置（另一側平臺同職能的座位）。' : '照原本的位置處理。');
  return `<b class="swh">你現在在${zoneLabel(z)}</b><span class="swn">接下來：${next}</span>`;
}

let lastG: GameState | null = null;
let lastZone: string | null = null;
let until = 0;

/** 每幀呼叫：偵測玩家所在的區改變（只看座位，不改任何狀態） */
export function updSwapNote(G: GameState | null, s: Strategy): void {
  const el = document.getElementById('swapNote');
  if (!el) return;
  if (!G || !G.p2) { lastG = G; lastZone = null; el.hidden = true; return; }
  const z = String(zoneE(G.player));
  if (G !== lastG || lastZone === null) { lastG = G; lastZone = z; el.hidden = true; return; }
  if (z !== lastZone) {
    lastZone = z;
    if (G.state === 'run') {
      el.innerHTML = swapNoteHtml(s, G.player.al, G.player.role, z);
      el.hidden = false;
      until = G.t + SHOW_SECS;
      // 說明卡「你的位置」改成換位後所在的區（原本標「換位前」那一行）
      const seat = document.querySelector<HTMLElement>('#bText .bseat');
      if (seat) seat.innerHTML = `你是 ${G.player.al} 隊 ${G.player.role} → 現在在<b>${zoneLabel(z)}</b>（換位後）`;
    }
  }
  if (!el.hidden && (G.t > until || G.state !== 'run')) el.hidden = true;
}
