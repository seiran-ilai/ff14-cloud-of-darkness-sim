// 查資料面板的「攻略」（說明卡）與「時間軸」（點機制可「從這裡開始練」）分頁；手機版是舞台下面的兩張卡片
import { fmtT } from '../core/format';
import { getDrill, WEAK_PREFIX } from '../drills';
import type { Session } from '../game/session';
import { $ } from './dom';
import { parseRand } from '../drills/random';
import { baseKey, STRATEGY_NAME } from '../core/strategy';
import { richBlock, glossIn } from '../core/glossary';
import { badgeHtml } from './glossary';
import { isMobile } from './mobile';
import { mechInfo, mechInfoHtml } from '../drills/mechinfo';
import { howSeatOf } from '../drills/seathow';
import { renderCard } from './briefcard';
import { mitHtml, mitLegend } from '../drills/mitigation';
import { startPhrase, clearLastStart } from '../game/startpoint';
import { demoAction } from './demotag';
import { applyRef } from './refpanel';

export function renderBrief(session: Session): void {
  const D = getDrill(session.cfg.drill), G = session.G;
  const rand = parseRand(baseKey(session.cfg.drill));
  let h = `<h2>${rand ? '隨機練習' : baseKey(session.cfg.drill).startsWith(WEAK_PREFIX) ? '只練最常錯的' : D.group === 'p2' ? 'P3 華容道' : D.tl ? '目前練習' : '單一機制'}<span class="bstrat">${STRATEGY_NAME[session.cfg.strategy]}</span></h2><h3>${D.name}</h3>`;
  // 說明卡：有 card 就照五層繪製（右欄有時間軸時不列流程）；沒有才用舊格式
  // 單練用換位後的身分開局：說明卡照換位後的座位寫，最上面說明為什麼站在別的地方
  const pr = G?.practice ? `<p class="bpractice">${G.practice.note}<small>${G.practice.example}</small></p>` : '';
  const seat = G?.practice ? { al: G.player.al, role: G.player.role, practice: true } : session.cfg;
  if (D.card) h += `<div class="btext" id="bText">${pr}${renderCard(D.card, seat, !!D.tl)}</div>`;
  else if (D.brief) h += `<div class="btext" id="bText">${richBlock(D.brief)}</div>`;
  // 隨機練習的勾選在頁首的練習選單裡（topbar.ts）
  if (rand) h += '<p class="muted">要出哪些機制、重複與時間，在上方的「練習」選單裡勾選。</p>';
  // 機制說明：效果 → 預兆 → 應對。單一機制直接展開；階段／時間軸收起來，點名稱展開。
  // 應對先列「你這個座位」那幾句，其他座位的寫法收起來（drills/seathow.ts）
  const info = (D.info ?? []).filter((n) => mechInfo(n));
  if (info.length) {
    const open = !D.tl && info.length <= 4;
    h += `<div class="mihead"><span>機制說明</span>${open ? '' : '<span class="muted">點名稱看效果／預兆／應對</span>'}</div>`
      + `<div class="milist${open ? '' : ' scroll'}">${info.map((n) => mechInfoHtml(n, open, G ? howSeatOf(G) : undefined)).join('')}</div>`;
  }
  // 示範中：手機版在說明卡放「停止示範」；電腦版只留舞台上的示範標籤（改成自己練）
  if (G && G.auto && isMobile()) h += '<div class="row"><span class="muted">示範中…</span><button class="btn ghost sm" id="bRe">停止示範</button></div>';
  $('brief').innerHTML = h;
  // 時間軸：獨立一個分頁（手機版一張卡片，固定高度、內部捲動），打到哪會自動捲過去（hud.ts）。沒有時間軸的練習連分頁按鈕一起藏起來
  const sc = $('seqCard');
  sc.hidden = !(D.tl && G);
  applyRef(session.cfg);
  if (D.tl && G) {
    const canStart = !baseKey(session.cfg.drill).startsWith('weak:');
    let t = `<h2>時間軸</h2>`;
    if (canStart) t += `<p class="muted">${isMobile() ? '點機制可以從那裡開始看示範。' : '點機制可以從那裡開始練（前面的部分自動照攻略跑）。'}${session.from && session.startAt > 0 ? `目前${startPhrase(session.from)}　<button class="btn ghost sm" id="bFrom0">從頭開始</button>` : ''}</p>`;
    t += mitLegend(isMobile());
    t += `<ul class="seq" id="seq">${G.seq.map((s, i) => {
      const cls = [s.emb ? 'emb' : '', Math.abs(s.t - session.startAt) < 0.01 && session.startAt > 0 ? 'start' : ''].join(' ');
      // 每列前面加分類色徽章（王招式金、小王招式紫、狀態用遊戲圖示）；招式名後面是減傷標記（drills/mitigation.ts）
      const g = glossIn(s.label);
      const inner = `<span>${fmtT(s.t)}</span><span class="seql">${g ? badgeHtml(g, 'sm') : '<span class="gbadge sm gb-none"></span>'}<span class="seqn">${s.label}${s.emb ? '' : mitHtml(s.label)}</span></span>`;
      return `<li class="${cls}">${canStart && !s.emb && !s.noStart && s.t > 0 ? `<button data-from="${i}" title="從這裡開始練">${inner}</button>` : inner}</li>`;
    }).join('')}</ul>`;
    sc.innerHTML = t;
  }
  const bRe = document.getElementById('bRe');
  if (bRe) bRe.onclick = (e) => { (e.target as HTMLElement).blur(); demoAction(session); };
  // 從頭開始、點時間軸：直接倒數（同一局），不回準備卡；舞台不在畫面裡會捲回去（overlay.ts 倒數時）
  const b0 = document.getElementById('bFrom0');
  if (b0) b0.onclick = () => { clearLastStart(session.cfg.drill); session.startAt = 0; session.restart(G!.rng.seed, 0); };
  $('seqCard').querySelectorAll<HTMLButtonElement>('[data-from]').forEach((b) => {
    b.onclick = () => { const t = G!.seq[+b.dataset.from!].t; session.startAt = t; session.restart(G!.rng.seed, t); };
  });
}
