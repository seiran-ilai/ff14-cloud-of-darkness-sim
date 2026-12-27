// 遊戲畫面覆蓋層：準備（失誤即停／看示範／失誤不停）、倒數、暫停、失誤即停的失誤分析、結算（含下一步建議）。
// 重來類的動作（R、從這裡開始練、時間軸、改成自己練、結算卡）一律直接倒數，不回準備卡；
// 準備卡只在第一次進站、換了練習項目（或座位、打法）時出現。
import { fmtT } from '../core/format';
import { saveConfig, type Config } from '../core/config';
import { ALS, ROLES, type Alliance, type Role } from '../core/constants';
import { baseKey, keyFor, STRATEGY_NAME } from '../core/strategy';
import { getDrill, WEAK_PREFIX } from '../drills';
import { singles, singleForMech } from '../drills/singles';
import { seatText } from '../drills/relevance';
import { nextSteps, type NextAct } from '../drills/next';
import { mechName, tagText } from '../game/results';
import { getDrillStat, type RecordResult } from '../game/stats';
import { startInfo, startName, startPhrase, getLastStart, seatConfirmed, confirmSeat, demoSeen, markDemoSeen } from '../game/startpoint';
import { mechInfo, mechDlSeat } from '../drills/mechinfo';
import { howSeatOf } from '../drills/seathow';
import type { Check, Fix } from '../game/state';
import { view } from '../render/canvas';
import type { Session } from '../game/session';
import { $ } from './dom';
import { stratRowHtml, bindStratRow } from './strategy';
import { richBlock } from '../core/glossary';
import { renderCardLite } from './briefcard';
import { startReplay } from './replay';
import { isMobile } from './mobile';
import { reportBtn, threadsAlt, issueUrl, sessionInfo, FIELD_NAME } from './report';
import { pickDrill, setSeat, weakPick } from './topbar';
import { controlsLine, MOBILE_CONTROLS } from './controls';
import { openPop, closePop, popOpen, popFirst } from './pop';
import { shareUrl } from '../game/share';

/** 分享這局：複製一個連結（練習項目、打法、座位、種子、起點），別人打開會停在同一局的準備卡 */
const SHARE_BTN = '<button class="btn ghost sm" data-share title="別人打開這個連結，會停在同一局（同樣的練習、座位和隨機結果）的準備卡">複製這局的連結</button>';
const SHARE_OUT = '<span class="oshareout" role="status"></span>';
/** 沒有「回報這局」那一列時（成功、示範）自己一列 */
const SHARE_ROW = `<p class="oshare">${SHARE_BTN}${SHARE_OUT}</p>`;

/** 這局的分享網址 */
export function roundUrl(session: Session): string {
  const cfg = session.cfg;
  return shareUrl(location.href, { strategy: cfg.strategy, drill: cfg.drill, al: cfg.al, role: cfg.role, seed: session.G?.rng.seed ?? 0, at: session.from?.t ?? 0 });
}

/** 複製到剪貼簿：先用 Clipboard API，不行就用舊的 execCommand；都不行回傳 false（改成把網址顯示出來讓玩家自己複製） */
async function copyText(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* 改用舊方法 */ }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch { return false; }
}

function bindShare(session: Session): void {
  const b = document.querySelector<HTMLButtonElement>('#ov [data-share]'), out = document.querySelector<HTMLElement>('#ov .oshareout');
  if (!b || !out) return;
  b.onclick = async () => {
    const url = roundUrl(session);
    if (await copyText(url)) {
      b.textContent = '已複製';
      out.textContent = '';
      setTimeout(() => { if (b.isConnected) b.textContent = '複製這局的連結'; }, 2000);
    } else {
      out.innerHTML = `沒辦法自動複製，請手動複製：<input class="oshareurl" readonly value="${url.replace(/"/g, '&quot;')}">`;
      out.querySelector<HTMLInputElement>('input')?.select();
    }
  };
}

/** 回報這局：放在按鈕列下面（新手的注意力先放在怎麼修正）；按下時才產生網址，並把帶入的內容列在下面給玩家看 */
// 有失誤時和「複製這局的連結」放同一列（失誤即停的卡片要矮，才不會蓋住舞台上的綠圈）
const REPORT_ROW = `<div class="orpt"><p>${SHARE_BTN}${SHARE_OUT}<span class="orptq">覺得判定怪怪的？</span>${reportBtn('回報這局')}${threadsAlt()}</p><div class="rpprev" hidden></div></div>`;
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
  continue: '打完整段，最後一次看所有判定（適合驗收）',
};

/** 座位說明（準備卡）：「A 隊 D3・P3 華容道：西平臺・イディル改」 */
const seatLine = (cfg: Config): string => `<b>${cfg.al} 隊 ${cfg.role}</b>・${seatText(cfg.al, cfg.role).replace(/^P3：/, 'P3 華容道：')}・${STRATEGY_NAME[cfg.strategy]}`;

/** 準備卡第一次的座位選擇（手機版）：隊伍、職能兩列（和頁首同步）。電腦版改成自動打開頁首的座位選單 */
const seatPickHtml = (cfg: Config): string => `<div class="oseatpick"><p class="ohead">先選你的座位（之後在上方隨時可以改）</p>
  <div class="ostrat"><span class="muted">隊伍</span>${ALS.map((v) => `<button class="chip" data-al="${v}" aria-pressed="${v === cfg.al}">${v}</button>`).join('')}</div>
  <div class="ostrat"><span class="muted">職能</span>${ROLES.map((v) => `<button class="chip" data-role="${v}" aria-pressed="${v === cfg.role}">${v}</button>`).join('')}</div>
  ${stratRowHtml(cfg.strategy)}</div>`;

/** 「換座位」：電腦版打開頁首的座位選單；手機版展開座位面板 */
function gotoSeat(): void {
  const box = $('ctrlL');
  if (isMobile()) {
    const b = $('mSeatBtn');
    if (!box.classList.contains('open')) b.click();
    box.scrollIntoView?.({ block: 'start', behavior: 'smooth' });
    return;
  }
  openPop('ctrlL');
  box.querySelector<HTMLButtonElement>('#alSeg [aria-pressed="true"]')?.focus();
}

/** 第一次來的座位選單只自動打開一次（之後重畫準備卡不再打開） */
let autoSeat = false;

/** 失誤分析：這個機制的預兆與應對（沒有機制說明就用單練或目前練習的說明） */
function howTo(session: Session, c: Check): string {
  const n = mechName(c.tag), m = mechInfo(n);
  // 應對先列你這個座位（失誤當下坐的位置）那幾句，其他座位的寫法收起來
  if (m) return mechDlSeat(n, m, ['tell', 'how'], session.G ? howSeatOf(session.G) : undefined);
  // 找不到機制說明：只放一句話＋先記住，不把整張說明卡塞進來
  const k = singleForMech(mechName(c.tag));
  const D = k ? singles[k] : getDrill(session.cfg.drill);
  return `<div class="btext">${D.card ? renderCardLite(D.card, session.G?.practice ? { al: session.G.player.al, role: session.G.player.role, practice: true } : session.cfg) : richBlock(D.brief)}</div>`;
}

/**
 * 開局卡片：座位確認、怎麼開始、操作速查、常錯機制、上次的起點。
 * 電腦版：打法只在頁首；第一次來自動打開頁首的座位選單（金框），卡片靠舞台下緣，不被選單蓋住。
 * 手機版：維持原本（第一次在卡片上選座位、打法列在卡片裡）
 */
function renderReady(session: Session): void {
  const ov = $('ov'), G = session.G!, cfg = session.cfg, D = getDrill(cfg.drill), mobile = isMobile();
  ov.hidden = false;
  ov.style.background = '';
  const first = !seatConfirmed();
  if (first && !mobile && !autoSeat) { autoSeat = true; openPop('ctrlL', { first: true }); }
  const firstPop = first && !mobile && popOpen() === 'ctrlL' && popFirst();
  ov.classList.toggle('first', firstPop);
  ov.classList.remove('fixtop', 'fixbot');
  // 副標只在跟標題不同時才顯示（連續練習的「P1 開場 → … → P4」保留；單一階段的「P1 開場」拿掉）
  const sub = D.sub && !D.name.includes(D.sub) ? `<p class="muted">${D.sub}</p>` : '';
  // 起點：這局從時間軸中途開始；沒有的話，有上次的起點就提供「從這裡繼續」
  const last = session.from || !D.tl ? null : getLastStart(cfg.drill);
  const from = session.from
    ? `<p class="ofrom">${startPhrase(session.from)}・前面的部分自動照攻略跑</p>`
    : last ? `<p class="ofrom">上次${mobile ? '看' : '練'}到 ${last.phase ? `${last.phase} ` : ''}${startName(last)}・<button class="btn ghost sm" id="oLast">從這裡繼續</button></p>` : '';
  const seat = mobile && first ? seatPickHtml(cfg)
    : firstPop ? '<p class="ofirst">先在上方選好座位（已經幫你打開），再選怎麼開始</p>'
    : `<p class="oseat">你是 ${seatLine(cfg)}　<button class="btn ghost sm" id="oSeat">換座位</button></p>`;
  // 第一次來（還沒看過示範）：建議先看示範，金色主按鈕和預設焦點改放在「看示範」；看過一次就回到原本的預設
  const suggest = !mobile && !demoSeen();
  const starts = mobile
    ? `<div class="starts one"><button class="startbtn" data-demo><b>看示範</b><span>${MOBILE_CONTROLS}</span></button></div>`
    : `${suggest ? '<p class="osuggest">第一次來？建議先看一次示範，再自己練</p>' : ''}<div class="starts${suggest ? ' demofirst' : ''}">
      <button class="startbtn" data-mode="stop"><b>失誤即停</b><span>${MODE_NOTE.stop}</span></button>
      <button class="startbtn" data-demo><b>看示範</b><span>角色自動照攻略正解跑一次，看完可以直接練同一局（T）</span></button>
      <button class="startbtn" data-mode="continue"><b>失誤不停</b><span>${MODE_NOTE.continue}</span></button>
    </div>`;
  // 操作速查：電腦版一行（完整的在頁首的「操作說明」）；手機版只能看示範，說明寫在「看示範」按鈕裡
  const keys = mobile ? '' : `<p class="okeys">${controlsLine(cfg.acts)}</p>`;
  const wk = weakPick(), weak = !first && wk.keys.length && !baseKey(cfg.drill).startsWith(WEAK_PREFIX)
    ? `<p class="okeys">常錯：${wk.names.join('、')}　<button class="btn ghost sm" id="oWeak">只練這幾個</button></p>` : '';
  ov.innerHTML = `<div class="ocard oready"><h2>${D.name}</h2>${sub}${from}${seat}${starts}
    ${mobile && !first ? stratRowHtml(cfg.strategy) : ''}${keys}${weak}
    ${mobile ? '' : suggest ? '<p class="muted">Enter＝看示範</p>' : `<p class="muted">Enter／空白鍵＝用上次的方式（${cfg.failMode === 'stop' ? '失誤即停' : '失誤不停'}）${last ? '從頭開始；要接著練請按「從這裡繼續」' : '開始'}</p>`}</div>`;
  bindStratRow(ov, session);
  ov.querySelectorAll<HTMLButtonElement>('[data-al]').forEach((b) => { b.onclick = () => setSeat(session, { al: b.dataset.al as Alliance }, false); });
  ov.querySelectorAll<HTMLButtonElement>('[data-role]').forEach((b) => { b.onclick = () => setSeat(session, { role: b.dataset.role as Role }, false); });
  ov.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((b) => {
    b.onclick = () => { cfg.failMode = b.dataset.mode as Config['failMode']; saveConfig(cfg); confirmSeat(); session.start(); };
  });
  ov.querySelector<HTMLButtonElement>('[data-demo]')!.onclick = () => { confirmSeat(); session.newGame(true, G.rng.seed); };
  const on = (id: string, fn: () => void): void => { const el = document.getElementById(id); if (el) el.onclick = fn; };
  on('oSeat', gotoSeat);
  on('oWeak', () => pickDrill(session, keyFor(cfg.strategy, WEAK_PREFIX + wk.keys.join(','))));
  on('oLast', () => { confirmSeat(); session.startAt = last!.t; session.restart(last!.seed, last!.t); });
  if (!mobile) (suggest ? ov.querySelector<HTMLButtonElement>('[data-demo]') : [...ov.querySelectorAll<HTMLButtonElement>('[data-mode]')].find((b) => b.dataset.mode === cfg.failMode))?.focus();
}

/** 正確位置在舞台的上半還是下半（照目前鏡頭換算成畫面座標） */
function fixHalf(f: Fix): 'top' | 'bottom' {
  const sy = view.cv.height / 2 + (f.y - view.cy) * view.SCALE;
  return sy < view.cv.height / 2 ? 'top' : 'bottom';
}

/** 失誤即停：分析這個失誤 */
function renderStop(session: Session, c: Check): void {
  const ov = $('ov'), G = session.G!;
  const from = c.from ?? 0;
  ov.hidden = false;
  ov.style.background = '';
  // 舞台上的綠圈（正確位置）不要被卡片蓋住：卡片移到舞台另一半，預兆與應對收起來讓卡片變矮（電腦版）
  const spotSide = c.fix && !isMobile() ? fixHalf(c.fix) : null;
  if (spotSide) ov.classList.add(spotSide === 'top' ? 'fixbot' : 'fixtop');
  ov.innerHTML = `<div class="ocard ng"><h2>失誤：${tagText(c.tag)}</h2>
    <ul class="checks"><li class="ng"><span><span class="tg">${fmtT(c.t)}</span>　${c.text}</span></li></ul>
    ${c.fix ? `<p class="ofix"><span class="olabel">正確處理</span>${c.fix.label}（舞台和回放裡用綠圈標出）</p>` : ''}
    ${spotSide ? `<details class="howbox"><summary>預兆與應對</summary><div class="howto">${howTo(session, c)}</div></details>` : `<div class="howto">${howTo(session, c)}</div>`}
    <div class="row obtns">
      <button class="btn" id="oFrom">從這裡開始練（${startName(startInfo(G.seq, from))}）</button>
      <button class="btn ghost" id="oDemo">看這段示範</button>
      <button class="btn ghost" id="oRp">回放</button>
      <button class="btn ghost" id="oRe">再練一次（R）</button>
    </div>
    ${REPORT_ROW}</div>`;
  bindRoundReport(session);
  bindShare(session);
  $('oFrom').onclick = () => { session.startAt = from; session.restart(G.rng.seed, from); };
  $('oRe').onclick = () => session.restart();
  $('oDemo').onclick = () => { session.startAt = from; session.newGame(true, G.rng.seed, from); };
  $('oRp').onclick = () => { if (!startReplay(session.rec.frames, c, () => renderOverlay(session))) $('oRp').textContent = '（沒有錄到）'; };
  $('oFrom').focus();
}

/** 結算卡的下一步：執行一個建議 */
function runNext(session: Session, act: NextAct): void {
  const G = session.G!, cfg = session.cfg, st = session.from?.t ?? 0;
  switch (act.kind) {
    case 'self': session.startAt = st; session.restart(G.rng.seed, st); break;
    case 'demo': session.newGame(true, G.rng.seed, st); break;
    case 'retry': session.restart(); break;
    case 'from': session.startAt = act.t; session.restart(G.rng.seed, act.t); break;
    case 'drill': pickDrill(session, keyFor(cfg.strategy, act.key)); break;
    case 'weak': pickDrill(session, keyFor(cfg.strategy, WEAK_PREFIX + act.keys.join(','))); break;
    case 'verify': cfg.failMode = 'continue'; saveConfig(cfg); session.restart(); break;
  }
}

/** 結算卡的一句肯定：破了最佳連續成功、剛升到熟練（沒有就空字串） */
export function praiseText(r: RecordResult | null): string {
  if (!r) return '';
  const s = r.stat, before = s.streak - 1;
  if (r.newBest && r.nowMastered) return `連續成功 ${s.streak} 次，刷新最佳紀錄！這個練習升到「熟練」了。`;
  if (r.newBest) return `連續成功 ${s.streak} 次，刷新你的最佳紀錄（之前最多 ${before} 次）。`;
  if (r.nowMastered) return `這個練習升到「熟練」了：最近 ${s.recent.length} 局成功 ${s.recent.filter((v) => v).length} 局。`;
  return '';
}

/** 結算：標題、這局的判定（收在 details）、下一步建議（主按鈕 1 顆＋次按鈕） */
function renderEnd(session: Session): void {
  const ov = $('ov'), G = session.G!, cfg = session.cfg, mobile = isMobile();
  const ok = !!G.result?.ok;
  ov.hidden = false;
  ov.style.background = '';
  const checks = G.checks.slice().sort((a, b) => a.t - b.t);
  // 做對的項目前面寫「正確：」（不然「離火光目標 21.2 m」這種句子讀起來像失誤）；
  // 有失誤時清單只列失誤和提醒，做對的收進「另有 N 項正確」
  const li = (c: Check, i: number): string => `<li class="${c.warn ? 'warn' : c.ok ? 'ok' : 'ng'}"><button data-ck="${i}" title="回放這個判定的前後幾秒"><span class="tg">${fmtT(c.t)} ${tagText(c.tag)}</span>　${c.ok ? '<b class="okw">正確：</b>' : c.warn ? '<b class="warnw">提醒：</b>' : ''}${c.text}<span class="rp">回放</span></button></li>`;
  const idx = checks.map((c, i) => ({ c, i }));
  const bad = idx.filter((x) => !x.c.ok), good = idx.filter((x) => x.c.ok);
  const nBad = bad.filter((x) => !x.c.warn).length;
  const ul = (xs: typeof idx): string => `<ul class="checks">${xs.map((x) => li(x.c, x.i)).join('') || '<li>沒有紀錄</li>'}</ul>`;
  const cks = !bad.length ? ul(good)
    : ul(bad) + (good.length ? `<details class="okchecks"><summary>另有 ${good.length} 項正確</summary>${ul(good)}</details>` : '');
  const count = checks.length ? `：${[nBad ? `失誤 ${nBad} 項` : '', bad.length > nBad ? `提醒 ${bad.length - nBad} 項` : '', good.length ? `正確 ${good.length} 項` : ''].filter(Boolean).join('、')}` : '';
  const title = G.auto ? '示範結束' : ok ? (G.tl ? '完美通過' : '處理成功') : G.tl ? `失誤 ${G.fails.length} 次` : '失敗';
  const streak = getDrillStat(cfg.drill).streak;
  const praise = G.auto ? '' : praiseText(session.lastRecord);
  const note = [session.from ? startPhrase(session.from) : '', !G.auto && ok && streak > 1 && !session.lastRecord?.newBest ? `連續成功 ${streak} 次` : ''].filter(Boolean).join('・');
  // 下一步：手機版只能看示範（換一局再看／同一局再看一次）；電腦版照這局的結果建議
  const fails = checks.filter((c) => !c.ok && !c.warn);
  const firstFail = G.tl && fails.length ? fails[0] : null;
  const steps = mobile ? [] : nextSteps({
    key: baseKey(cfg.drill), strategy: cfg.strategy, al: cfg.al, role: cfg.role, auto: G.auto, ok, failMode: cfg.failMode, streak,
    failKeys: [...new Set(Object.keys(G.mech).filter((m) => G.mech[m]).map(singleForMech).filter((k): k is string => !!k))],
    firstFail: firstFail ? { t: firstFail.from ?? 0, name: startName(startInfo(G.seq, firstFail.from ?? 0)) } : undefined,
  });
  const ID: Partial<Record<NextAct['kind'], string>> = { self: 'oSelf', demo: 'oDemo', retry: 'oRe' };
  const btns = mobile
    ? '<button class="btn" id="oRe" data-main>換一局再看</button><button class="btn ghost" id="oDemo">同一局再看一次</button>'
    : steps.map((s, i) => `<button class="btn${i ? ' ghost' : ''}"${ID[s.act.kind] ? ` id="${ID[s.act.kind]}"` : ''} data-next="${i}"${i ? '' : ' data-main'}>${s.label}</button>`).join('');
  ov.innerHTML = `<div class="ocard ${G.auto ? '' : ok ? 'ok' : 'ng'}"><h2>${title}</h2>
    ${note ? `<p class="endseed">${note}</p>` : ''}${praise ? `<p class="endpraise">${praise}</p>` : ''}
    <details class="ochecks"${!ok && !G.auto ? ' open' : ''}><summary>${G.auto ? '示範裡的判定' : '這局的判定'}${count}（點一項可以慢動作回放，並標出正確位置）</summary>
      ${cks}</details>
    <div class="row obtns">${btns}</div>
    ${ok || G.auto ? SHARE_ROW : REPORT_ROW}</div>`;
  bindRoundReport(session);
  bindShare(session);
  if (mobile) {
    $('oRe').onclick = () => session.newGame(true);
    $('oDemo').onclick = () => session.newGame(true, G.rng.seed, session.from?.t ?? 0);
  } else {
    ov.querySelectorAll<HTMLButtonElement>('[data-next]').forEach((b) => { b.onclick = () => runNext(session, steps[+b.dataset.next!].act); });
    ov.querySelector<HTMLButtonElement>('[data-main]')?.focus();
  }
  ov.querySelectorAll<HTMLButtonElement>('[data-ck]').forEach((b) => {
    b.onclick = () => {
      const c = checks[+b.dataset.ck!];
      if (!startReplay(session.rec.frames, c, () => renderOverlay(session))) b.querySelector('.rp')!.textContent = '（沒有錄到）';
    };
  });
}

let scrolledG: unknown = null;
export function renderOverlay(session: Session): void {
  const ov = $('ov'), G = session.G;
  if (!G) { ov.hidden = true; return; }
  if (G.state === 'ready') { renderReady(session); return; }
  // 開始了（按鈕、Enter、T、R）：第一次來的座位選單一起關掉
  ov.classList.remove('first', 'fixtop', 'fixbot', 'mpause');
  if (popFirst()) closePop();
  // 示範開始了（準備卡、T、失誤卡、結算卡的看示範都算）：之後的準備卡回到原本的預設
  if (G.auto) markDemoSeen();
  if (G.state === 'count') {
    // 按下開始時舞台沒有整個在畫面裡（1366×768 這類矮螢幕、手機點時間軸）：捲到舞台頂端，每局只捲一次
    if (scrolledG !== G) {
      scrolledG = G;
      const st = $('stage'), r = st.getBoundingClientRect();
      if (r.top < 0 || r.bottom > window.innerHeight) st.scrollIntoView?.({ block: 'start', behavior: 'smooth' });
    }
    ov.hidden = false;
    ov.style.background = 'rgba(6,5,11,.35)';
    const from = session.from ? `<p class="muted" style="text-align:center">${startPhrase(session.from)}</p>` : '';
    ov.innerHTML = `<div><div class="count">${Math.max(1, Math.ceil(G.countT))}</div>${from}</div>`;
    return;
  }
  if (G.paused) {
    ov.hidden = false;
    ov.style.background = '';
    // 手機：點舞台暫停（mobile.ts bindStageTap），整個舞台再點一下就繼續
    if (isMobile()) {
      ov.classList.add('mpause');
      ov.innerHTML = '<div class="opause" role="status"><span class="pico" aria-hidden="true"><i></i><i></i></span><b>暫停</b><span>點一下繼續</span></div>';
      return;
    }
    ov.innerHTML = `<div class="ocard"><h2>暫停</h2><div class="row"><button class="btn" id="oRes">繼續（Esc）</button><button class="btn ghost" id="oRe">再練一次（R）</button></div></div>`;
    $('oRes').onclick = () => session.togglePause();
    $('oRe').onclick = () => session.restart();
    return;
  }
  if (G.state === 'end' && G.stopCheck) { renderStop(session, G.stopCheck); return; }
  if (G.state === 'end') { renderEnd(session); return; }
  ov.hidden = true;
}
