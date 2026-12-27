// 遊戲畫面上的 HUD：詠唱條（王、小王各一條）、王台詞對話框、提示、增減益圖示列（遊戲狀態圖示）、右上資訊、失誤 toast、時間軸目前位置，
// 以及右欄的「接下來」（時間軸的後 3 招和幾秒後）
import { DIRNAME, fmtT } from '../core/format';
import { roleType } from '../core/constants';
import { glossByName, iconSrc } from '../core/glossary';
import { hasBuff, castOn, latestCast, type Cast, type GameState, type SeqItem } from '../game/state';
import { iconHtml } from './glossary';
import type { InputState } from '../game/simulation';
import { $ } from './dom';
import { playerCellTime } from '../game/p2state';
import { updActionBar } from './actionbar';
import { isMobile } from './mobile';

/** 狀態圖示：icon＝遊戲的 Icon ID（public/icons/），見 core/glossary.ts */
interface Icon { icon: number; name: string; left: number; kind: 'debuff' | 'buff'; mine?: boolean }

function icons(G: GameState): Icon[] {
  const P = G.player, out: Icon[] = [];
  P.embs.slice().sort((a, c) => a.exp - c.exp).forEach((m) => out.push({ icon: 214242, name: '暗之擁抱', left: m.exp - G.t, kind: 'debuff', mine: true }));
  if (P.curse && P.curse > G.t) out.push({ icon: 215284, name: '波動的詛咒', left: P.curse - G.t, kind: 'debuff', mine: true });
  if (hasBuff(G, P, 'heavy')) out.push({ icon: 215002, name: '加重', left: P.buffs.heavy! - G.t, kind: 'debuff', mine: true });
  if (P.stun > G.t) out.push({ icon: P.stunKind === 'stone' ? 215001 : 215004, name: P.stunKind === 'stone' ? '石化' : '眩暈', left: P.stun - G.t, kind: 'debuff', mine: true });
  if (hasBuff(G, P, 'bleed')) out.push({ icon: 215530, name: '出血', left: P.buffs.bleed! - G.t, kind: 'debuff' });
  if (hasBuff(G, P, 'sprint')) out.push({ icon: 210101, name: '疾跑', left: P.buffs.sprint! - G.t, kind: 'buff' });
  // 防擊退：補師（沉穩詠唱）與其他職能（親疏自行）的狀態圖示不同
  if (hasBuff(G, P, 'akb')) out.push({ icon: roleType(P.role) === 'heal' ? 210452 : 213915, name: '防擊退', left: P.buffs.akb! - G.t, kind: 'buff' });
  return out;
}

const fmtLeft = (s: number): string => (s >= 10 ? String(Math.ceil(s)) : s.toFixed(1));

export function updHUD(G: GameState | null, input: InputState): void {
  if (!G) return;
  castBar(G, castOn(G, G.cast), '');
  castBar(G, castOn(G, G.cast2), '2');
  // 詠唱提示：最近開始的那個詠唱（王和小王同時詠唱時取小王的）
  const lc = latestCast(G), tip = $('castTip');
  tip.hidden = !lc?.tip;
  if (tip.textContent !== (lc?.tip ?? '')) tip.textContent = lc?.tip ?? '';

  const ln = $('line');
  if (G.line && G.t < G.line.until) { ln.hidden = false; $('lineT').textContent = G.line.text; } else ln.hidden = true;
  const al = $('alert');
  if (G.alert && G.t < G.alert.until) { al.hidden = false; al.textContent = G.alert.text; al.className = 'alert' + (G.alert.danger ? ' danger' : ''); } else al.hidden = true;

  const st = icons(G).map((i) =>
    `<div class="ico ${i.kind}${i.mine ? ' mine' : ''}${i.kind === 'debuff' && i.left <= 5 ? ' urgent' : ''}" title="${i.name}"><img src="${iconSrc(i.icon)}" alt="${i.name}"><span>${fmtLeft(i.left)}</span><em>${i.name}</em></div>`).join('');
  if (st !== lastStatus) { lastStatus = st; $('status').innerHTML = st; }

  const P = G.player;
  const ct = playerCellTime(G);
  const cell = ct === null ? '' : `<span>格子 <b style="color:${ct >= 40 ? 'var(--ng)' : ct >= 30 ? 'var(--gold-2)' : 'inherit'}">${ct.toFixed(1)}</b>／45</span>`;
  $('tr').innerHTML = `<span>時間 <b>${fmtT(G.t)}</b>${G.ff ? ' ・快轉 ×2' : ''}</span><span>面向 <b>${DIRNAME(P.face)}</b>${input.rmb ? '（右鍵）' : ''}</span>${cell}${G.tl ? `<span>失誤 <b>${G.fails.length}</b></span>` : ''}`;
  // 失誤即停：失誤卡已經寫了同一句，舞台下方的紅色失誤字條拿掉，不壓到舞台上的綠圈（1366 寬時綠圈常在下半部）
  $('toast').innerHTML = G.state === 'end' && G.stopCheck ? '' : G.toasts.slice(-3).map((t) => `<div>${t.text}</div>`).join('');
  updActionBar(G);

  const nx = document.getElementById('nextCard');
  if (nx && nx.hidden === !!(G.tl && G.seq.length)) { nx.hidden = !(G.tl && G.seq.length); lastNext = ''; }
  if (G.tl && G.seq.length) {
    const items = document.querySelectorAll('#seq li');
    let cur = -1;
    G.seq.forEach((s, i) => { if (s.t <= G.t + 0.01) cur = i; });
    if (nx) updNext(G, cur, nx);
    items.forEach((li, i) => { li.classList.toggle('now', i === cur); li.classList.toggle('done', i < cur); });
    // 目前的機制換了：把時間軸捲到它（只捲時間軸自己，不動整頁）
    if (cur !== lastCur) {
      lastCur = cur;
      const list = document.getElementById('seq'), li = items[Math.max(0, cur)] as HTMLElement | undefined;
      // 電腦版：時間軸在查資料面板裡，捲的是面板的內容區（分頁沒開時量不到位置，不捲）；手機版：時間軸卡片自己捲
      const box = isMobile() ? list : (list?.closest<HTMLElement>('.pbody') ?? null);
      if (box && li && box === list) box.scrollTop = Math.max(0, li.offsetTop - box.offsetTop - box.clientHeight / 3);
      else if (box && li && box.clientHeight > 0) box.scrollTop += li.getBoundingClientRect().top - box.getBoundingClientRect().top - box.clientHeight / 3;
    }
  }
}

let lastCur = -2;

/** 時間軸上目前這招（cur，省略就照 G.t 算）之後的 n 招：不含暗之擁抱的到期列、【P1 開場】這類階段標題列。右欄「接下來」與機制提示卡的「下一招」共用 */
export function upcoming(G: GameState, n: number, cur?: number): SeqItem[] {
  let c = cur ?? -1;
  if (cur === undefined) G.seq.forEach((s, i) => { if (s.t <= G.t + 0.01) c = i; });
  return G.seq.slice(c + 1).filter((s) => !s.emb && !s.label.startsWith('【')).slice(0, n);
}
let lastNext = '';

/**
 * 右欄「接下來」：目前這招之後的 3 招（不含暗之擁抱的到期列）。只讀，不能點（從那裡開始練用查資料的時間軸）。
 * 開打前標題是「一開始的招式」；秒數只在進行中寫。內容沒變（目前這招、剩餘秒數）就不重畫
 */
function updNext(G: GameState, cur: number, el: HTMLElement): void {
  const run = G.state === 'run', before = G.state === 'ready' || G.state === 'count';
  const next = upcoming(G, 3, cur);
  const rows = next.map((s) => ({ t: fmtT(s.t), name: s.label, sec: run ? Math.max(0, Math.ceil(s.t - G.t)) : -1 }));
  const key = (before ? 'p' : 'r') + JSON.stringify(rows);
  if (key === lastNext) return;
  lastNext = key;
  el.innerHTML = `<h2>${before ? '一開始的招式' : '接下來'}</h2>${rows.length
    ? `<ol class="nextlist">${rows.map((r) => `<li><span class="nt">${r.t}</span><span class="nn">${r.name}</span>${r.sec >= 0 ? `<span class="ni">${r.sec} 秒後</span>` : '<span></span>'}</li>`).join('')}</ol>`
    : '<p class="muted">時間軸已經到最後。</p>'}`;
}
let lastStatus = '';
const lastIcon: Record<string, string> = {};

/** 一條詠唱條：招式有遊戲圖示（例如波動的詛咒）才放在名稱前面；王／小王的技能在遊戲裡都是同一個通用圖示，不放 */
function castBar(G: GameState, c: Cast | null, n: '' | '2'): void {
  const w = $('castW' + n);
  if (!c) { w.hidden = true; return; }
  w.hidden = false;
  if ($('castN' + n).textContent !== c.name) {
    $('castN' + n).textContent = c.name;
    // 小王的詠唱條是紫色；招式名沒寫「小王」時後面補灰字（小王）
    if (n === '2') $('castS2').textContent = c.name.includes('小王') ? '' : '（小王）';
    const b = iconHtml(glossByName(c.name), 'casticon');
    if (lastIcon[n] !== b) { lastIcon[n] = b; $('castB' + n).innerHTML = b; $('castB' + n).hidden = !b; }
  }
  $('castF' + n).style.width = ((G.t - c.start) / c.dur) * 100 + '%';
  $('castT' + n).textContent = Math.max(0, c.start + c.dur - G.t).toFixed(1);
}
