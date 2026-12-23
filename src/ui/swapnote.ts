// 換位瞬間的提示（只在畫面上顯示，不影響判定）：混沌迫近讓玩家換到另一區時，舞台下方跳一行
// 「你現在在外場（西平臺）：接下來……」，約 8 秒（遊戲時間）後消失。內容和說明卡的「換位後」第一條相同（drills/swapseat.ts）。
import { zoneE } from '../core/p2';
import type { Alliance, Role } from '../core/constants';
import type { Strategy } from '../core/strategy';
import type { GameState } from '../game/state';
import { swapBrief, CORNER_NAME } from '../drills/swapseat';

const SHOW_SECS = 8;

export const zoneLabel = (z: string): string => (z === 'in' ? '內場' : `外場（${z === '-1' ? '西' : '東'}平臺）`);

/** 提示內容：al／role＝玩家本人（換位前的座位），z＝換位後所在的區（'in'／'-1'／'1'），corner＝換到的角落（子言角落換角落時寫出來） */
export function swapNoteHtml(s: Strategy, al: Alliance, role: Role, z: string, corner?: string): string {
  const b = swapBrief(s, al, role);
  const next = b.next?.[z === 'in' ? 'in' : 'out'] ?? b.after?.todo[0] ?? (b.kind === 'platform' ? '站和原本一樣的位置（另一側平臺同職能的座位）。' : '照原本的位置處理。');
  return `<b class="swh">你現在在${zoneLabel(z)}${corner ? `・${corner}` : ''}</b><span class="swn">接下來：${next}</span>`;
}

let lastG: GameState | null = null;
let lastZone: string | null = null;
let until = 0;
let practice = false;

/** 每幀呼叫：偵測玩家所在的區改變（只看座位，不改任何狀態） */
export function updSwapNote(G: GameState | null, s: Strategy): void {
  const el = document.getElementById('swapNote');
  if (!el) return;
  if (!G || !G.p2) { lastG = G; lastZone = null; el.hidden = true; return; }
  const z = String(zoneE(G.player));
  // 子言內場一定換位：角落換角落時區不變（都是內場），也要提示，所以子言內場看座位
  const ps = G.player.seat ?? G.player, corner = s === 'zy' && z === 'in' ? CORNER_NAME[`${ps.al}-${ps.role}`] : undefined;
  const zk = corner ? `in:${corner}` : z;
  if (G !== lastG || lastZone === null) {
    lastG = G; lastZone = zk;
    // 單練用換位後的身分開局：開局先說明為什麼站在別的地方（準備、倒數時也顯示）
    if (G.practice) { el.innerHTML = `<b class="swh">${G.practice.note}</b><span class="swn">${G.practice.example}</span>`; el.hidden = false; until = G.t + SHOW_SECS; practice = true; }
    else { el.hidden = true; practice = false; }
    return;
  }
  if (zk !== lastZone) {
    lastZone = zk;
    if (G.state === 'run') {
      el.innerHTML = swapNoteHtml(s, G.player.al, G.player.role, z, corner);
      el.hidden = false;
      until = G.t + SHOW_SECS;
      practice = false;
      // 說明卡「你的位置」改成換位後所在的區（原本標「換位前」那一行）
      const seat = document.querySelector<HTMLElement>('#bText .bseat');
      if (seat) seat.innerHTML = `你是 ${G.player.al} 隊 ${G.player.role} → 現在在<b>${zoneLabel(z)}${corner ? `・${corner}` : ''}</b>（換位後）`;
    }
  }
  if (!el.hidden && (G.t > until || G.state === 'end' || (!practice && G.state !== 'run'))) el.hidden = true;
}
