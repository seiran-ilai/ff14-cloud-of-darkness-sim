// 上方：隊伍、職能、練習項目選擇；右側：本項目紀錄、最常錯的機制
import { renderBar } from './actionbar';
import { ALS, ROLES, type Alliance, type Role } from '../core/constants';
import { saveConfig } from '../core/config';
import { DRILLS, WEAK_PREFIX, getDrill } from '../drills';
import { baseKey, keyFor, STRATEGY_NAME } from '../core/strategy';
import { parseRun, runKey, type Phase } from '../drills/run';
import type { PickMode } from '../core/config';
import { parseRand, randKey } from '../drills/random';
import { CATALOG } from '../drills/catalog';
import { unrelated, seatHtml } from '../drills/relevance';

const tl1Key = 'tl1', tl2Key = 'tl2';
import { singleForMech, singles } from '../drills/singles';
import type { Drill } from '../game/state';
import type { Session } from '../game/session';
import { getDrillStat, worstMechs, clearMechStats } from '../game/stats';
import { $, seg } from './dom';
import { confirmSeat } from '../game/startpoint';
import { isMobile, collapseMobile, scrollToStage } from './mobile';
import { guideHref } from './guidelink';

export function renderStats(session: Session): void {
  const s = getDrillStat(session.cfg.drill);
  $('sOk').textContent = String(s.ok);
  $('sAll').textContent = String(s.all);
  $('sStreak').textContent = String(s.streak);
  renderWeak(session);
}

/** 最常錯的前 3 個機制（名稱）與對到的單練 key（「只練最常錯的」用；頁首與準備卡共用） */
export function weakPick(): { names: string[]; keys: string[] } {
  const w = worstMechs(3);
  return { names: w.map((m) => m.mech), keys: [...new Set(w.map((m) => singleForMech(m.mech)).filter((k): k is string => !!k))] };
}

/** 最常錯的 3 個機制，一鍵只練那幾個 */
function renderWeak(session: Session): void {
  // 全部有失誤的機制：錯最多的在上面；清單固定高度、內部捲動
  const w = worstMechs(99);
  const keys = weakPick().keys;
  $('weak').innerHTML = `<h2>常錯機制${w.length ? `（${w.length}）` : ''}</h2>${w.length
    ? `<div class="weakhead"><span>機制</span><span>失誤</span><span>成功率</span></div>
       <ul class="weaklist">${w.map((m) => `<li><span class="wn" title="${m.mech}">${m.mech}</span><b>${m.all - m.ok}</b>
         <span class="wr"><i style="width:${Math.round(m.rate * 100)}%"></i><em>${Math.round(m.rate * 100)}%</em></span></li>`).join('')}</ul>
       <div class="row">${keys.length ? '<button class="btn sm" id="wGo">只練最常錯的</button>' : ''}<button class="btn ghost sm" id="wClr">清除紀錄</button></div>`
    : '<p class="muted">還沒有失誤紀錄。自己練（不是看示範）結束後會統計每個機制的成功率。</p>'}`;
  const go = document.getElementById('wGo');
  if (go) go.onclick = () => pickDrill(session, keyFor(session.cfg.strategy, WEAK_PREFIX + keys.join(',')));
  const clr = document.getElementById('wClr');
  if (clr) clr.onclick = () => { clearMechStats(); renderWeak(session); };
}

export function pickDrill(session: Session, key: string): void {
  session.cfg.drill = key;
  session.startAt = 0;
  saveConfig(session.cfg);
  renderTop(session);
  session.newGame();
}

/**
 * 換座位（頁首、準備卡的座位確認共用）。頁首改的算「確認過座位」；
 * 準備卡第一次的座位選擇要等按了開始才算（不然選完隊伍，職能那列就不見了）。
 * 手機版在頁首選完職能：收起座位面板、捲回舞台。
 */
export function setSeat(session: Session, v: { al?: Alliance; role?: Role }, fromTop: boolean): void {
  const cfg = session.cfg;
  if (v.al) cfg.al = v.al;
  if (v.role) cfg.role = v.role;
  saveConfig(cfg);
  if (fromTop) confirmSeat();
  renderTop(session);
  if (v.role) renderBar(cfg);
  session.newGame();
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
    const why = unrelated(k, cfg.al, cfg.role, S), d = getDrill(K(k));
    return `<button class="drill${why ? ' dim' : ''}" data-k="${K(k)}" aria-pressed="${k === base}" title="${why ? `跟你的座位無關：${why}` : d.sub}">${d.name}</button>`;
  };
  const row = (label: string, items: string): string => `<span class="lbl">${label}</span><div class="items">${items}</div>`;
  // 練習方式四選一：單一階段／從指定階段連續打到最後／單一機制／隨機練習。
  // 方式由目前的練習判斷（不是階段也不是隨機＝單一機制），舊設定沒有 'mech' 也能對上。
  // 「只練最常錯的」（弱點練習，weak:）不屬於四種方式：四顆都不選，下面一列寫它練哪些機制
  const run = parseRun(base), rand = parseRand(base), weak = base.startsWith(WEAK_PREFIX);
  const mode: PickMode | 'weak' = weak ? 'weak' : rand ? 'rand' : run ? (run.mode === 'cont' ? 'cont' : 'one') : 'mech';
  const D = getDrill(cfg.drill);
  const MODES: [PickMode, string, string][] = [
    ['one', '單一階段', '只打選的那一個階段'],
    ['cont', '連續打到最後', '從選的階段一路打到 P4'],
    ['mech', '單一機制', '單獨練一個機制'],
    ['rand', '隨機練習', '從勾選的機制隨機出題'],
  ];
  $('drillsMode').innerHTML = row('練習方式', `<div class="modeseg" role="radiogroup">${MODES.map(([m, name, tip]) =>
    `<button class="modebtn" role="radio" data-mode="${m}" aria-checked="${m === mode}" title="${tip}">${name}</button>`).join('')}</div>`);
  // 階段列：依練習方式換內容（P2 和 P4 機制相同，合併成一顆）
  const PH: [Phase, string, string][] = [['p1', 'P1 開場', '從 P1 開場'], ['p2', 'P2／P4 魔法陣', '從 P2 第一次魔法陣'], ['p3', 'P3 華容道', '從 P3 華容道']];
  if (mode === 'weak') {
    $('drillsTl').innerHTML = row('練習', `<span class="rowhint"><b>弱點練習</b>（只練最常錯的）：${D.sub}<span class="muted">。換別的練習請點上面的練習方式</span></span>`);
  } else if (mode === 'rand') {
    $('drillsTl').innerHTML = row('階段', `<span class="muted rowhint">隨機練習：在左邊的說明卡勾選要出的機制、重複與時間（目前 ${cfg.rand.mins} 分鐘・${cfg.rand.repeat ? '可重複' : '不重複'}）</span>`);
  } else {
    $('drillsTl').innerHTML = row('階段', PH.map(([p, one, cont]) => {
      const pressed = !!run && run.mode === (mode === 'cont' ? 'cont' : 'one') && (run.start === p || (p === 'p2' && run.start === 'p4' && mode === 'one'));
      return `<button class="drill tl" data-k="${K(runKey(mode === 'cont' ? 'cont' : 'one', p))}" aria-pressed="${pressed}">${mode === 'cont' ? cont : one}</button>`;
    }).join(''));
  }
  $('drillsOne').innerHTML = row('P2／P4 魔法陣', [tl1Key, tl2Key, ...Object.keys(singles)].map((k) => btn([k, DRILLS[k]])).join(''));
  $('drillsP2').innerHTML = row(S === 'zy' ? `P3 華容道<small>${STRATEGY_NAME[S]}</small>` : 'P3 華容道', Object.entries(DRILLS).filter(([, d]) => d.group === 'p2').map(btn).join(''));
  // 機制清單上方的小字：虛線框的按鈕是什麼意思（這個座位有變淡的按鈕才顯示）
  $('dimNote').hidden = mode !== 'mech' || !document.querySelector('#drillsOne .drill.dim, #drillsP2 .drill.dim');
  // 手機版：座位和練習項目收成一顆按鈕，點開才展開
  $('mSeatBtn').textContent = `座位：${cfg.al} 隊 ${cfg.role}・${STRATEGY_NAME[S]}`;
  $('mDrillBtn').textContent = `練習：${mode === 'weak' ? `弱點練習・${D.sub}` : mode === 'rand' ? '隨機練習' : mode === 'mech' ? `單一機制・${D.name}` : D.name}`;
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
  // 手機版收合按鈕：展開／收起目標區塊（桌面版按鈕隱藏、區塊一直展開）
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
    cfg.pick = m;
    const run = parseRun(baseKey(cfg.drill));
    const start: Phase = run ? (run.start === 'p4' ? 'p2' : run.start) : 'p1';
    // 單一機制：本來就是單一機制就不換；從階段切過來選該階段的第一個機制（P3 選華容道開場，其他選陰冷擁抱）
    const cur = baseKey(cfg.drill), keep = !run && !parseRand(cur) && !cur.startsWith(WEAK_PREFIX);
    if (m === 'mech') pickDrill(session, keyFor(cfg.strategy, keep ? cur : run?.start === 'p3' ? Object.keys(DRILLS).find((k) => DRILLS[k].group === 'p2')! : Object.keys(singles)[0]));
    else if (m === 'rand') pickDrill(session, keyFor(cfg.strategy, randKey({ repeat: cfg.rand.repeat, mins: cfg.rand.mins, ids: cfg.rand.ids.length ? cfg.rand.ids : CATALOG.map((x) => x.id) })));
    else pickDrill(session, keyFor(cfg.strategy, runKey(m, start)));
    b.blur();
  };
  ['drillsTl', 'drillsOne', 'drillsP2'].forEach((id) => {
    $(id).onclick = (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('.drill');
      if (!b) return;
      pickDrill(session, b.dataset.k!);
      b.blur();
      // 手機版：選完練習項目就收起練習面板，把舞台捲進畫面
      if (isMobile()) { collapseMobile('mDrillBtn'); scrollToStage(); }
    };
  });
}
