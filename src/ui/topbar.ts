// 頁首：練習、座位（電腦版是下拉選單，見 pop.ts；手機版是收合按鈕）；右欄：本項目紀錄；查資料面板的「紀錄」分頁：最常錯的機制
import { renderBar } from './actionbar';
import { ALS, ROLES, type Alliance, type Role } from '../core/constants';
import { saveConfig } from '../core/config';
import { DRILLS, WEAK_PREFIX, getDrill } from '../drills';
import { baseKey, keyFor, STRATEGY_NAME } from '../core/strategy';
import { parseRun, runKey, type Phase } from '../drills/run';
import type { PickMode } from '../core/config';
import { parseRand, randKey } from '../drills/random';
import { CATALOG } from '../drills/catalog';
import { unrelated, seatHtml, seatText } from '../drills/relevance';
import { randPanelHtml, bindRandPanel } from './randpanel';
import { closePop, popFirst, popOpen } from './pop';

/** 魔法陣只練一套時間軸（時間軸 1／2）：放在階段列，算「單一階段」 */
const TL_KEYS = ['tl1', 'tl2'] as const;
const isTl = (k: string): boolean => (TL_KEYS as readonly string[]).includes(k);
import { singleForMech, singles } from '../drills/singles';
import type { Drill } from '../game/state';
import type { Session } from '../game/session';
import { getDrillStat, worstMechs, clearMechStats, mastery, MASTERY_NAME, type DrillStat, type Mastery } from '../game/stats';
import { $, seg } from './dom';
import { confirmSeat } from '../game/startpoint';
import { isMobile, collapseMobile, scrollToStage } from './mobile';
import { guideHref } from './guidelink';
import { guardSwitch } from './guard';
import type { MechStart } from '../game/mechstart';

export function renderStats(session: Session): void {
  const s = getDrillStat(session.cfg.drill);
  $('sOk').textContent = String(s.ok);
  $('sAll').textContent = String(s.all);
  $('sStreak').textContent = String(s.streak);
  $('sBest').textContent = String(s.best);
  $('sMastery').innerHTML = masteryHtml(s);
  // 打完一局：練習選單上這個項目的熟練度標記跟著更新（選單其他部分不重畫）。
  // key 不拼進選擇器（裡面可能有引號等字元），逐一比對 dataset
  const drill = session.cfg.drill;
  [...document.querySelectorAll<HTMLElement>('#drillRows .drill[data-k]')].filter((b) => b.dataset.k === drill).forEach((b) => {
    const { m } = mkAttr(session.cfg.drill);
    if (m !== 'none') b.dataset.mk = m; else delete b.dataset.mk;
  });
  renderWeak(session);
}

/** 紀錄卡的熟練度一行：標記＋最近 10 局（圓點，實心＝成功）；舊資料沒有最近紀錄就只寫標記 */
export function masteryHtml(s: DrillStat): string {
  const m = mastery(s), mk = `<span class="mk ${m}">${MASTERY_NAME[m]}</span>`;
  if (m === 'none') return `${mk}自己練（不是看示範）打完一局就開始記錄`;
  if (!s.recent.length) return `${mk}成功率 ${Math.round((s.ok / s.all) * 100)}%`;
  const n = s.recent.filter((v) => v).length;
  return `${mk}最近 ${s.recent.length} 局<span class="rdots" aria-hidden="true">${s.recent.map((v) => `<i${v ? ' class="y"' : ''}></i>`).join('')}</span>成功 ${n} 局`;
}

/** 練習選單按鈕的熟練度（熟練打勾、練習中加小點；滑鼠提示寫出來） */
const mkAttr = (key: string): { m: Mastery; attr: string; tip: string } => {
  const s = getDrillStat(key), m = mastery(s);
  return m === 'none' ? { m, attr: '', tip: '' } : { m, attr: ` data-mk="${m}"`, tip: `${MASTERY_NAME[m]}（最佳連續成功 ${s.best} 次）` };
};

/** 最常錯的前 3 個機制（名稱）與對到的單練 key（「只練最常錯的」用；頁首與準備卡共用） */
export function weakPick(): { names: string[]; keys: string[] } {
  const w = worstMechs(3);
  return { names: w.map((m) => m.mech), keys: [...new Set(w.map((m) => singleForMech(m.mech)).filter((k): k is string => !!k))] };
}

/** 全部有失誤的機制（查資料面板的「紀錄」分頁）。「只練最常錯的」只放在準備卡（選練習的當下才用得到） */
function renderWeak(session: Session): void {
  // 全部有失誤的機制：錯最多的在上面；清單固定高度、內部捲動
  const w = worstMechs(99);
  $('weak').innerHTML = `<h2>常錯機制${w.length ? `（${w.length}）` : ''}</h2>${w.length
    ? `<div class="weakhead"><span>機制</span><span>失誤</span><span>成功率</span></div>
       <ul class="weaklist">${w.map((m) => `<li><span class="wn" title="${m.mech}">${m.mech}</span><b>${m.all - m.ok}</b>
         <span class="wr"><i style="width:${Math.round(m.rate * 100)}%"></i><em>${Math.round(m.rate * 100)}%</em></span></li>`).join('')}</ul>
       <div class="row"><button class="btn ghost sm" id="wClr">清除紀錄</button></div>`
    : '<p class="muted">還沒有失誤紀錄。自己練（不是看示範）結束後會統計每個機制的成功率。</p>'}`;
  const clr = document.getElementById('wClr');
  if (clr) clr.onclick = () => { clearMechStats(); renderWeak(session); };
}

/**
 * 換練習項目。練習中（倒數或進行中）先跳確認（guard.ts）：before 在確定換的時候才執行（例如記下練習方式），
 * cancel 在按「繼續這局」時執行（例如還原隨機練習的勾選）。
 */
export function pickDrill(session: Session, key: string, before?: () => void, cancel?: () => void): void {
  guardSwitch(session, `換成：${getDrill(key).name}`, () => { before?.(); pickDrillNow(session, key); }, cancel);
}

/**
 * 圖鑑「練這招」：換到那招的練習項目，起點設在那招（同一個種子，準備卡寫「從 0:07 黑暗神聖開始」）。
 * 停在準備卡，不直接倒數。練習中先確認；before 在確定換的時候執行（關圖鑑）。
 */
export function practiceAt(session: Session, p: MechStart, label: string, before?: () => void): void {
  guardSwitch(session, `換成：${label}`, () => {
    before?.();
    const cfg = session.cfg;
    cfg.drill = p.key;
    session.startAt = p.at;
    saveConfig(cfg);
    renderTop(session);
    session.newGame(false, p.seed, p.at);
    // 和選練習項目一樣：收起練習選單；手機版收起練習面板、把舞台捲進畫面
    if (isMobile()) { collapseMobile('mDrillBtn'); scrollToStage(); } else closePop();
  });
}

/** 換練習項目（不確認） */
export function pickDrillNow(session: Session, key: string): void {
  session.cfg.drill = key;
  session.startAt = 0;
  saveConfig(session.cfg);
  renderTop(session);
  session.newGame();
}

/**
 * 換座位（頁首、準備卡的座位確認共用）。頁首改的算「確認過座位」；
 * 準備卡第一次的座位選擇要等按了開始才算（不然選完隊伍，職能那列就不見了）。
 * 手機版在頁首選完職能：收起座位面板、捲回舞台；電腦版選完職能收起座位選單。
 * 第一次來自動打開的座位選單（金框）也一樣等按了開始才算確認（和原本準備卡上的座位選擇相同）。
 */
export function setSeat(session: Session, v: { al?: Alliance; role?: Role }, fromTop: boolean): void {
  const cfg = session.cfg;
  guardSwitch(session, `換成：${v.al ?? cfg.al} 隊 ${v.role ?? cfg.role}`, () => setSeatNow(session, v, fromTop));
}

function setSeatNow(session: Session, v: { al?: Alliance; role?: Role }, fromTop: boolean): void {
  const cfg = session.cfg;
  // 在座位選單裡選了隊伍（選單還開著，等選職能）：重畫後焦點留在選單裡剛選的那顆，不跳到準備卡
  const a = document.activeElement, inMenu = !!a && !!document.getElementById('ctrlL')?.contains(a);
  if (v.al) cfg.al = v.al;
  if (v.role) cfg.role = v.role;
  saveConfig(cfg);
  if (fromTop && !popFirst()) confirmSeat();
  if (fromTop && v.role && !isMobile()) closePop();
  renderTop(session);
  if (v.role) renderBar(cfg);
  session.newGame();
  if (inMenu && popOpen() === 'ctrlL') {
    const want = v.al ?? v.role;
    [...document.querySelectorAll<HTMLButtonElement>(v.al ? '#alSeg [data-v]' : '#roleSeg [data-v]')].find((b) => b.dataset.v === want)?.focus();
  }
  if (fromTop && v.role && isMobile()) { collapseMobile('mSeatBtn'); scrollToStage(); }
}

export function renderTop(session: Session): void {
  const cfg = session.cfg;
  seg($('alSeg'), ALS, cfg.al, (v) => setSeat(session, { al: v as Alliance }, true));
  seg($('roleSeg'), ROLES, cfg.role, (v) => setSeat(session, { role: v as Role }, true));
  $('seatInfo').innerHTML = seatHtml(cfg.al, cfg.role);
  // 打法：按鈕的 key 換成目前打法的版本（子言版加 zy: 前綴），比對時用去掉前綴的 key
  const S = cfg.strategy, base = baseKey(cfg.drill), K = (k: string): string => keyFor(S, k);
  // 跟座位無關的機制變淡（還是可以點）；按鈕只顯示名稱，說明放在滑鼠提示
  const btn = ([k]: [string, Drill]): string => {
    const why = unrelated(k, cfg.al, cfg.role, S), d = getDrill(K(k)), mk = mkAttr(K(k));
    const tip = [why ? `跟你的座位無關：${why}` : d.sub, mk.tip].filter(Boolean).join('・');
    return `<button class="drill${why ? ' dim' : ''}" data-k="${K(k)}" aria-pressed="${k === base}"${mk.attr} title="${tip}">${d.name}</button>`;
  };
  const row = (label: string, items: string): string => `<span class="lbl">${label}</span><div class="items">${items}</div>`;
  // 練習方式四選一：單一階段／從指定階段連續打到最後／單一機制／隨機練習。
  // 方式由目前的練習判斷（不是階段也不是隨機＝單一機制），舊設定沒有 'mech' 也能對上。
  // 「只練最常錯的」（弱點練習，weak:）不屬於四種方式：四顆都不選，下面一列寫它練哪些機制
  const run = parseRun(base), rand = parseRand(base), weak = base.startsWith(WEAK_PREFIX);
  const mode: PickMode | 'weak' = weak ? 'weak' : rand ? 'rand' : run ? (run.mode === 'cont' ? 'cont' : 'one') : isTl(base) ? 'one' : 'mech';
  const D = getDrill(cfg.drill);
  const MODES: [PickMode, string, string][] = [
    ['one', '單一階段', '只打選的那一個階段'],
    ['cont', '連續打到最後', '從選的階段一路打到 P4'],
    ['mech', '單一機制', '單獨練一個機制'],
    ['rand', '隨機練習', '從勾選的機制隨機出題'],
  ];
  $('drillsMode').innerHTML = row('練習方式', `<div class="modeseg" role="radiogroup">${MODES.map(([m, name, tip]) =>
    `<button class="modebtn" role="radio" data-mode="${m}" aria-checked="${m === mode}" title="${tip}">${name}</button>`).join('')}</div>`);
  // 階段列：依練習方式換內容（P2 和 P4 機制相同，合併成一顆）。單一階段在魔法陣後面多兩顆「時間軸 1／2」（只練其中一套）
  const PH: [Phase, string, string][] = [['p1', 'P1 開場', '從 P1 開場'], ['p2', 'P2／P4 魔法陣', '從 P2 第一次魔法陣'], ['p3', 'P3 華容道', '從 P3 華容道']];
  if (mode === 'weak') {
    $('drillsTl').innerHTML = row('練習', `<span class="rowhint"><b>弱點練習</b>（只練最常錯的）：${D.sub}<span class="muted">。換別的練習請點上面的練習方式</span></span>`);
  } else if (mode === 'rand') {
    // 隨機練習：勾選要出的機制、重複與時間（在練習選單裡，選完不收起）
    const ro = parseRand(base)!;
    $('drillsTl').innerHTML = row('出題', `<div class="randbox">${randPanelHtml(ro, cfg)}</div>`);
    bindRandPanel(session, ro);
  } else {
    const tlBtns = mode === 'one' ? TL_KEYS.map((k, i) =>
      `<button class="drill tl" data-k="${K(k)}" aria-pressed="${k === base}"${mkAttr(K(k)).attr} title="P2／P4 魔法陣只練時間軸 ${i + 1}：${getDrill(K(k)).sub}">時間軸 ${i + 1}</button>`).join('') : '';
    $('drillsTl').innerHTML = row('階段', PH.map(([p, one, cont]) => {
      const pressed = !!run && run.mode === (mode === 'cont' ? 'cont' : 'one') && (run.start === p || (p === 'p2' && run.start === 'p4' && mode === 'one'));
      const rk = K(runKey(mode === 'cont' ? 'cont' : 'one', p)), mk = mkAttr(rk);
      const tip = [p === 'p2' && mode === 'one' ? '兩套時間軸隨機一套' : '', mk.tip].filter(Boolean).join('・');
      return `<button class="drill tl" data-k="${rk}" aria-pressed="${pressed}"${mk.attr}${tip ? ` title="${tip}"` : ''}>${mode === 'cont' ? cont : one}</button>${p === 'p2' ? tlBtns : ''}`;
    }).join(''));
  }
  $('drillsOne').innerHTML = row('P2／P4 魔法陣', Object.keys(singles).map((k) => btn([k, DRILLS[k]])).join(''));
  $('drillsP2').innerHTML = row(S === 'zy' ? `P3 華容道<small>${STRATEGY_NAME[S]}</small>` : 'P3 華容道', Object.entries(DRILLS).filter(([, d]) => d.group === 'p2').map(btn).join(''));
  // 機制清單上方的小字：虛線框的按鈕是什麼意思（這個座位有變淡的按鈕才顯示）
  $('dimNote').hidden = mode !== 'mech' || !document.querySelector('#drillsOne .drill.dim, #drillsP2 .drill.dim');
  // 手機版：座位和練習項目收成一顆按鈕，點開才展開。電腦版：頁首的練習、座位按鈕（小標另外放，這裡只填值）
  const drillName = mode === 'weak' ? `弱點練習・${D.sub}` : mode === 'rand' ? '隨機練習' : mode === 'mech' ? `單一機制・${D.name}` : D.name;
  $('mSeatBtn').textContent = `座位：${cfg.al} 隊 ${cfg.role}・${STRATEGY_NAME[S]}`;
  $('mDrillBtn').textContent = `練習：${drillName}`;
  $('drillBtnV').textContent = drillName;
  $('seatBtnV').textContent = `${cfg.al} 隊 ${cfg.role}`;
  $('seatBtnS').textContent = seatText(cfg.al, cfg.role).replace(/^P3：/, 'P3 ');
  // 方式下面只留一種內容：階段按鈕（或隨機練習的提示），或兩列機制按鈕
  $('drillsTl').hidden = mode === 'mech';
  $('drillsOne').hidden = $('drillsP2').hidden = mode !== 'mech';
  updGuideLink(session);
  renderStats(session);
}

/** 頁首「機制教學」連結：帶上目前在練的機制（教學頁依 #k-／#t- 跳過去） */
export function updGuideLink(session: Session): void {
  const a = document.getElementById('guideLink') as HTMLAnchorElement | null;
  if (a) a.href = guideHref(session.cfg.drill, session.cfg.strategy, session.G?.seq);
}

export function bindDrillPicker(session: Session): void {
  // 手機版收合按鈕：展開／收起目標區塊（電腦版按鈕隱藏，改用頁首的下拉選單，見 pop.ts）
  ['mSeatBtn', 'mDrillBtn'].forEach((id) => {
    const b = $(id);
    b.onclick = () => {
      const box = $(b.getAttribute('aria-controls')!), open = !box.classList.contains('open');
      box.classList.toggle('open', open);
      b.setAttribute('aria-expanded', String(open));
    };
  });
  // 練習方式：換方式時直接選該方式的練習（階段沿用目前的，沒有就 P1）
  $('drillsMode').onclick = (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-mode]');
    if (!b) return;
    const cfg = session.cfg, m = b.dataset.mode as PickMode;
    const setPick = (): void => { cfg.pick = m; };
    const cur = baseKey(cfg.drill), run = parseRun(cur), tl = isTl(cur);
    // 只練一套時間軸也算單一階段：再點一次「單一階段」不換
    if (m === 'one' && tl) { b.blur(); return; }
    const start: Phase = run ? (run.start === 'p4' ? 'p2' : run.start) : tl ? 'p2' : 'p1';
    // 單一機制：本來就是單一機制就不換；從階段切過來選該階段的第一個機制（P3 選華容道開場，其他選陰冷擁抱）
    const keep = !run && !tl && !parseRand(cur) && !cur.startsWith(WEAK_PREFIX);
    if (m === 'mech') pickDrill(session, keyFor(cfg.strategy, keep ? cur : run?.start === 'p3' ? Object.keys(DRILLS).find((k) => DRILLS[k].group === 'p2')! : Object.keys(singles)[0]), setPick);
    else if (m === 'rand') pickDrill(session, keyFor(cfg.strategy, randKey({ repeat: cfg.rand.repeat, mins: cfg.rand.mins, ids: cfg.rand.ids.length ? cfg.rand.ids : CATALOG.map((x) => x.id) })), setPick);
    else pickDrill(session, keyFor(cfg.strategy, runKey(m, start)), setPick);
    b.blur();
  };
  ['drillsTl', 'drillsOne', 'drillsP2'].forEach((id) => {
    $(id).onclick = (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('.drill');
      if (!b) return;
      pickDrill(session, b.dataset.k!);
      b.blur();
      // 選完練習項目就收起練習選單；手機版收起練習面板，把舞台捲進畫面
      if (isMobile()) { collapseMobile('mDrillBtn'); scrollToStage(); } else closePop();
    };
  });
}
