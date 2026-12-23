// 遊戲畫面覆蓋層：準備（錯誤即停／錯誤不停／教學示範）、倒數、暫停、錯誤即停的失誤分析、結算
import { fmtT } from '../core/format';
import { saveConfig, type Config } from '../core/config';
import { getDrill } from '../drills';
import { singles, singleForMech } from '../drills/singles';
import { mechName } from '../game/results';
import { mechInfo, mechDl } from '../drills/mechinfo';
import type { Check } from '../game/state';
import type { Session } from '../game/session';
import { $ } from './dom';
import { stratRowHtml, bindStratRow } from './strategy';
import { richBlock } from '../core/glossary';
import { renderCardLite } from './briefcard';
import { startReplay } from './replay';
import { isMobile } from './mobile';
import { reportBtn, threadsAlt, issueUrl, sessionInfo, FIELD_NAME } from './report';

/** 回報這局：按下時才產生網址（帶這局的失誤清單），並把帶入的內容與網址列在下面給玩家看 */
const REPORT_ROW = `<div class="orpt"><p>${reportBtn('回報這局')}${threadsAlt()}</p><div class="rpprev" hidden></div></div>`;
function bindRoundReport(session: Session): void {
  const a = document.querySelector<HTMLAnchorElement>('#ov a[data-report]'), box = document.querySelector<HTMLElement>('#ov .rpprev');
  if (!a || !box) return;
  a.dataset.fails = '1';
  a.onclick = () => {
    const info = sessionInfo(session, true), url = issueUrl(info);
    a.href = url;
    const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    box.innerHTML = `<p class="muted">已在新分頁開啟 GitHub，要你自己按送出。帶入的內容：</p><dl>${[...new URL(url).searchParams].filter(([k]) => FIELD_NAME[k]).map(([k, v]) => `<dt>${FIELD_NAME[k]}</dt><dd>${esc(v)}</dd>`).join('')}</dl><p class="rpgo"><a href="${esc(url)}" target="_blank" rel="noopener">到 GitHub 回報 ↗</a>（新分頁沒有跳出來時點這裡）</p>`;
    box.hidden = false;
  };
}

const MODE_NOTE: Record<Config['failMode'], string> = {
  stop: '犯錯就停下，看錯在哪、正確怎麼做',
  continue: '打完整段，最後一次看所有判定',
};

/** 失誤分析：這個機制的預兆與應對（沒有機制說明就用單練或目前練習的說明） */
function howTo(session: Session, c: Check): string {
  const m = mechInfo(mechName(c.tag));
  if (m) return mechDl(m, ['tell', 'how']);
  // 找不到機制說明：只放一句話＋先記住，不把整張說明卡塞進來
  const k = singleForMech(mechName(c.tag));
  const D = k ? singles[k] : getDrill(session.cfg.drill);
  return `<div class="btext">${D.card ? renderCardLite(D.card, session.G?.practice ? { al: session.G.player.al, role: session.G.player.role, practice: true } : session.cfg) : richBlock(D.brief)}</div>`;
}

/** 開局卡片：只選要怎麼開始（錯誤即停／錯誤不停）；練什麼在上方按鈕列選 */
function renderReady(session: Session): void {
  const ov = $('ov'), G = session.G!, cfg = session.cfg, D = getDrill(cfg.drill);
  ov.hidden = false;
  ov.style.background = '';
  // 手機版只能看示範
  if (isMobile()) {
    ov.innerHTML = `<div class="ocard"><h2>${D.name}</h2>
      <p class="muted">${D.sub}${G.startAt > 0 ? `・從 <b>${fmtT(G.startAt)}</b> 開始` : ''}</p>
      <div class="starts"><button class="startbtn" data-demo><b>看示範</b><span>角色自動照攻略正解跑一次，下方會顯示機制提示</span></button></div>
      ${stratRowHtml(cfg.strategy)}
      <p class="muted">手機版只能看示範；用電腦開可以自己練。</p></div>`;
    bindStratRow(ov, session);
    ov.querySelector<HTMLButtonElement>('[data-demo]')!.onclick = () => session.newGame(true, G.rng.seed);
    return;
  }
  ov.innerHTML = `<div class="ocard"><h2>${D.name}</h2>
    <p class="muted">${D.sub}${G.startAt > 0 ? `・從 <b>${fmtT(G.startAt)}</b> 開始（前面的部分自動照攻略跑）` : ''}</p>
    <div class="starts">
      <button class="startbtn" data-mode="stop"><b>失誤即停</b><span>${MODE_NOTE.stop}</span></button>
      <button class="startbtn" data-mode="continue"><b>失誤不停</b><span>${MODE_NOTE.continue}</span></button>
      <button class="startbtn" data-demo><b>看示範</b><span>角色自動照攻略正解跑一次（T）</span></button>
    </div>
    ${stratRowHtml(cfg.strategy)}
    <p class="muted">Enter／空白鍵＝用上次的方式（${cfg.failMode === 'stop' ? '失誤即停' : '失誤不停'}）開始</p></div>`;
  bindStratRow(ov, session);
  ov.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((b) => {
    b.onclick = () => { cfg.failMode = b.dataset.mode as Config['failMode']; saveConfig(cfg); session.start(); };
  });
  ov.querySelector<HTMLButtonElement>('[data-demo]')!.onclick = () => session.newGame(true, G.rng.seed);
  ov.querySelector<HTMLButtonElement>(`[data-mode="${cfg.failMode}"]`)!.focus();
}

/** 錯誤即停：分析這個失誤 */
function renderStop(session: Session, c: Check): void {
  const ov = $('ov'), G = session.G!;
  const from = c.from ?? 0;
  ov.hidden = false;
  ov.style.background = '';
  ov.innerHTML = `<div class="ocard ng"><h2>失誤：${c.tag}</h2>
    <ul class="checks"><li class="ng"><span><span class="tg">${fmtT(c.t)}</span>　${c.text}</span></li></ul>
    ${c.fix ? `<p class="ofix"><span class="olabel">正確處理</span>${c.fix.label}（回放裡用綠圈標出）</p>` : ''}
    <div class="howto">${howTo(session, c)}</div>
    ${REPORT_ROW}
    <div class="row">
      <button class="btn" id="oFrom">從這裡開始練（${fmtT(from)}）</button>
      <button class="btn ghost" id="oDemo">看這段示範</button>
      <button class="btn ghost" id="oRp">回放</button>
      <button class="btn ghost" id="oRe">重來（R）</button>
    </div></div>`;
  bindRoundReport(session);
  $('oFrom').onclick = () => { session.startAt = from; session.newGame(false, G.rng.seed); };
  $('oRe').onclick = () => { session.startAt = 0; session.newGame(); };
  $('oDemo').onclick = () => session.newGame(true, G.rng.seed, from);
  $('oRp').onclick = () => { if (!startReplay(session.rec.frames, c, () => renderOverlay(session))) $('oRp').textContent = '（沒有錄到）'; };
  $('oFrom').focus();
}

let scrolledG: unknown = null;
export function renderOverlay(session: Session): void {
  const ov = $('ov'), G = session.G;
  if (!G) { ov.hidden = true; return; }
  if (G.state === 'ready') { renderReady(session); return; }
  if (G.state === 'count') {
    // 按下開始時舞台沒有整個在畫面裡（1366×768 這類矮螢幕）：捲到舞台頂端，每局只捲一次
    if (scrolledG !== G) {
      scrolledG = G;
      const st = $('stage'), r = st.getBoundingClientRect();
      if (r.top < 0 || r.bottom > window.innerHeight) st.scrollIntoView?.({ block: 'start', behavior: 'smooth' });
    }
    ov.hidden = false;
    ov.style.background = 'rgba(6,5,11,.35)';
    const from = G.startAt > 0 ? `<p class="muted" style="text-align:center">從 ${fmtT(G.startAt)} 開始</p>` : '';
    ov.innerHTML = `<div><div class="count">${Math.max(1, Math.ceil(G.countT))}</div>${from}</div>`;
    return;
  }
  if (G.paused) {
    ov.hidden = false;
    ov.style.background = '';
    ov.innerHTML = `<div class="ocard"><h2>暫停</h2><div class="row"><button class="btn" id="oRes">繼續（Esc）</button><button class="btn ghost" id="oRe">重來（R）</button></div></div>`;
    $('oRes').onclick = () => session.togglePause();
    $('oRe').onclick = () => session.newGame();
    return;
  }
  if (G.state === 'end' && G.stopCheck) { renderStop(session, G.stopCheck); return; }
  if (G.state === 'end') {
    const ok = !!G.result?.ok;
    ov.hidden = false;
    ov.style.background = '';
    const checks = G.checks.slice().sort((a, b) => a.t - b.t);
    const cks = checks.map((c, i) => `<li class="${c.warn ? 'warn' : c.ok ? '' : 'ng'}"><button data-ck="${i}" title="回放這個判定的前後幾秒"><span class="tg">${fmtT(c.t)} ${c.tag}</span>　${c.text}<span class="rp">回放</span></button></li>`).join('');
    const title = (G.auto ? '示範結束：' : '') + (ok ? (G.tl ? '完美通過' : '處理成功') : G.tl ? `失誤 ${G.fails.length} 次` : '失敗');
    ov.innerHTML = `<div class="ocard ${ok ? 'ok' : 'ng'}"><h2>${title}</h2>
      <p class="endseed">${G.startAt > 0 ? `從 ${fmtT(G.startAt)} 開始・` : ''}點任一判定可慢動作回放並標出正確位置</p>
      <ul class="checks">${cks || '<li>沒有紀錄</li>'}</ul>
      ${ok || G.auto ? '' : REPORT_ROW}
      <div class="row">${isMobile() ? '<button class="btn" id="oRe">換一局再看</button>' : '<button class="btn" id="oRe">重來（R）</button>'}<button class="btn ghost" id="oDemo">${isMobile() ? '同一局再看一次' : '看示範'}</button></div></div>`;
    bindRoundReport(session);
    $('oRe').onclick = () => session.newGame(isMobile());
    $('oDemo').onclick = () => session.newGame(true, G.rng.seed);
    ov.querySelectorAll<HTMLButtonElement>('[data-ck]').forEach((b) => {
      b.onclick = () => {
        const c = checks[+b.dataset.ck!];
        if (!startReplay(session.rec.frames, c, () => renderOverlay(session))) b.querySelector('.rp')!.textContent = '（沒有錄到）';
      };
    });
    return;
  }
  ov.hidden = true;
}
