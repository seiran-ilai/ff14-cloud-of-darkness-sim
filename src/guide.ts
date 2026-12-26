// 機制教學頁：一整頁往下捲，每個單元（各階段流程、每個機制）一段：動態圖＋效果／預兆／應對（全部展開）。
// 左側（手機是下拉選單）是索引，點了跳到那一段。動態圖直接跑模擬器的教學示範（同一套機制與照攻略站位的 Bot），
// 所以站位、走位和模擬器一致；黃色「你」是選的座位。同一時間只播放畫面中的那一段。
import './styles/tokens.css';
import './styles/layout.css';
import './styles/guide.css';
import { ALS, ROLES, type Alliance, type Role } from './core/constants';
import { defaultConfig, loadConfig, saveConfig } from './core/config';
import { fmtT } from './core/format';
import { getDrill } from './drills';
import { keyFor, strategyFromUrl, STRATEGIES, STRATEGY_NAME, type Strategy } from './core/strategy';
import { setStrategy } from './core/config';
import { footerHtml } from './ui/sources';
import { richText, richBlock } from './core/glossary';
import { singles } from './drills/singles';
import { p3singles } from './drills/p3singles';
import { mechInfoHtml, setInfoStrategy } from './drills/mechinfo';
import { VARIANTS, ZY_VARIANTS, type VariantGroup } from './drills/variants';
import { seatHtml, unrelated } from './drills/relevance';
import { Session } from './game/session';
import { newInput } from './game/simulation';
import { initCanvas, resize } from './render/canvas';
import { draw } from './render';
import { $, seg } from './ui/dom';
import { latestCast } from './game/state';
import { initGlossary, openGlossary } from './ui/glossary';
import { renderCard } from './ui/briefcard';
import { applyVersion, RELEASE_LABEL } from './core/version';
import { bindReport } from './ui/report';
import { practiceSeat } from './drills/swapseat';
import { mechDl, mechInfo } from './drills/mechinfo';
import { guideTimeline, type TlItem, type TlSeg } from './drills/guidetl';
import { mitHtml, mitLegend } from './drills/mitigation';
import { glossIn } from './core/glossary';
import { badgeHtml } from './ui/glossary';
import { store } from './core/storage';
import { GUIDE_WINDOW, SIM_WINDOW } from './ui/guidelink';
import { MECH_DRILL } from './drills/mechdrill';
import { mechStart } from './game/mechstart';
import { saveLastStart } from './game/startpoint';
import { compareHtml } from './drills/stratcompare';
import { DIFF_GUIDE_LINE } from './drills/stratdiff';

/** 排序：依機制（原本的段落）／依時間軸（照實戰先後，P3 分換位前後）；玩家的選擇記在 localStorage */
type View = 'mech' | 'tl';
const VIEWS: readonly View[] = ['mech', 'tl'];
const VIEW_NAME: Record<View, string> = { mech: '依機制', tl: '依時間軸' };
let view: View = store.get<string>('guideSort', 'mech') === 'tl' ? 'tl' : 'mech';

/** 教學的單元：直接用模擬器的練習項目 key */
const GROUPS: [string, string[]][] = [
  ['P1 開場', ['opener']],
  ['P2／P4 魔法陣', Object.keys(singles)],
  ['P3 華容道', ['p2open', 'p2grid', ...Object.keys(p3singles)]],
];
const KEYS = GROUPS.flatMap(([, ks]) => ks);
const SPEEDS = [0.5, 1, 2, 4];

// 教學頁用自己的設定（不存檔）：座位沿用模擬器上次選的，鏡頭固定、地面預兆全開；
// 文字說明（王手勢的處理方式等）不畫在場地上，改在動態圖上下的文字列
// 同名分頁：模擬器的「機制教學」一直重用這個分頁；這裡的「到模擬器練這個」回到模擬器那個分頁
window.name = GUIDE_WINDOW;
const saved = loadConfig();
// 打法：網址參數優先（?strategy=zy），否則沿用模擬器上次選的
const STRAT: Strategy = strategyFromUrl(location.search) ?? saved.strategy;
setInfoStrategy(STRAT);
/** 這個打法的練習項目（子言版 key 加 zy: 前綴；畫面上的 id 仍用イディル改的 key） */
const DK = (k: string): string => keyFor(STRAT, k);
const D_ = (k: string): ReturnType<typeof getDrill> => getDrill(DK(k));
const cfg = { ...defaultConfig(), al: saved.al, role: saved.role, cam: 'fixed' as const, hint: true, text: false, tele: true, strategy: STRAT };
const session = new Session(cfg, newInput(), false);
let active = '';
let seed = 1;
let playing = true, speed = 1, endWait = 0;

const sec = (k: string): HTMLElement => $(`k-${k}`);
const q = <T extends HTMLElement = HTMLElement>(k: string, cls: string): T => sec(k).querySelector<T>(`.${cls}`)!;

/**
 * 一段裡有好幾個機制（例如 P1 的暗之刃 → 暗之大氾濫）：可以選「看哪個機制」，動態圖從那個機制開始播
 * （前面照攻略快轉）。值是時間軸項目要包含的文字。
 */
const STEPS: Record<string, [string, string][]> = {
  opener: [['暗之刃', '暗之刃'], ['暗之大氾濫', '暗之大氾濫']],
  blade: [['暗之刃', '暗之刃'], ['超賦', '超賦'], ['超賦後的暗之刃', '（超賦）']],
  flareholy: [['火光', '火光'], ['黑暗神聖', '黑暗神聖']],
  p2open: [['暗之大氾濫', '暗之大氾濫'], ['深暗領域', '深暗領域'], ['三重暗之戰技＋波動球', '三重暗之戰技']],
  p3seed: [['種子彈', '種子彈'], ['荊棘叢生', '荊棘叢生']],
};
const STEP_KEY = 'step';

/** 每段的選擇列：「看哪個機制」＋各組樣式 */
const groupsOf = (k: string): VariantGroup[] => [
  ...(STEPS[k] ? [{ key: STEP_KEY, label: '機制', opts: STEPS[k].map(([label, value]) => ({ value, label, tell: '', how: '' })) }] : []),
  ...((STRAT === 'zy' ? ZY_VARIANTS[k] : undefined) ?? VARIANTS[k] ?? []),
];

/** 每段選的項目（key → value）；預設每組第一個 */
const picks: Record<string, Record<string, string>> = {};
const pickOf = (k: string): Record<string, string> =>
  (picks[k] ??= Object.fromEntries(groupsOf(k).map((g) => [g.key, g.opts[0].value])));

/** 選擇列：每組一排按鈕；樣式的預兆與應對全部列出，選到的那個加框 */
function renderVariants(k: string): void {
  const box = sec(k).querySelector<HTMLElement>('[data-var]');
  if (!box) return;
  const cur = pickOf(k);
  box.innerHTML = groupsOf(k).map((g) => {
    const chips = g.opts.map((o) => `<button class="chip" data-vk="${g.key}" data-vv="${o.value}" aria-pressed="${cur[g.key] === o.value}">${o.label}</button>`).join('');
    const info = g.key === STEP_KEY ? '' : `<div class="gvinfo">${g.opts.map((o) => `<div class="gvopt${cur[g.key] === o.value ? ' sel' : ''}"><b>${o.label}</b>${richText(`<dl class="midl"><dt class="tell">預兆</dt><dd>${o.tell}</dd><dt class="how">應對</dt><dd>${o.how}</dd></dl>`)}</div>`).join('')}</div>`;
    return `<div class="gvrow"><span class="lbl">${g.label}</span><span class="grp">${chips}</span></div>${info}`;
  }).join('');
}

function restart(): void {
  if (!active) return;
  cfg.drill = DK(active);
  const { [STEP_KEY]: step, ...pick } = pickOf(active);
  session.pick = pick;
  session.startAt = 0;
  // 選了「看哪個機制」：先排一次找出那個機制在時間軸的時間，再從那裡開始（前面照攻略快轉）
  let G = session.newGame(true, seed, 0);
  const at = step ? G.seq.find((s) => s.label.includes(step))?.t ?? 0 : 0;
  if (at > 0) G = session.newGame(true, seed, at);
  G.countT = 0.8;
  updNote();
  endWait = 0;
}

/** 換播放的單元：動態圖畫到那一段的 canvas */
function activate(k: string): void {
  if (k === active) return;
  if (active) sec(active).classList.remove('playing');
  active = k;
  sec(k).classList.add('playing');
  initCanvas(q<HTMLCanvasElement>(k, 'gcv'));
  resize();
  restart();
  document.querySelectorAll('#gnav .gitem').forEach((b) => b.classList.toggle('on', (b as HTMLElement).dataset.k === k));
  ($('gsel') as HTMLSelectElement).value = k;
}

/** 「練這招」的練習項目（對照表在 drills/mechdrill.ts，和模擬器的圖鑑共用；P1 開場、P3 開場這兩段裡的機制就練那一段） */
const drillForMech = (n: string, sectionKey: string): string =>
  DK(sectionKey === 'opener' || sectionKey === 'p2open' ? sectionKey : MECH_DRILL[n] ?? sectionKey);

/** 機制說明卡（全部展開）＋灰字小連結「練這招 →」（大按鈕「到模擬器練這個」只在動態圖下方放一個） */
const mechCard = (n: string, sectionKey: string): string =>
  mechInfoHtml(n, true).replace('</details>', `<button class="gmigo" data-go="${drillForMech(n, sectionKey)}">練這招 →</button></details>`);

function sectionHtml(k: string): string {
  const D = D_(k), info = D.info ?? [];
  return `<section class="gsec card" id="k-${k}" data-k="${k}">
    <div class="ghead"><h2>${D.name}</h2><span class="gwhy"></span><p class="gsub">${D.sub}</p></div>
    <div class="gcols">
      <div class="gplayer">
        <div class="gstage" title="點畫面暫停／播放"><canvas class="gcv"></canvas>
          <div class="gtop"><div class="gcap"></div><span class="gtime"></span></div>
          <div class="gbot"><span class="galert"></span></div>
          <div class="gidle">捲到這一段就會播放</div></div>
        ${groupsOf(k).length ? `<div class="gvar" data-var></div>` : ''}
        <div class="gctrl">
          <button class="btn ghost sm" data-go="${DK(k)}">到模擬器練這個</button>
          <span class="muted">點畫面可以暫停或播放，播完會自動重播</span>
        </div>
      </div>
      <div class="gtext">
        ${D.card ? `<div class="btext gbtext">${renderCard(D.card, cfg, false)}</div>` : D.brief ? `<div class="btext">${richBlock(D.brief)}</div>` : ''}
        ${info.length ? `<div class="mihead"><span>機制說明（效果 → 預兆 → 應對）</span></div><div class="milist">${info.map((n) => mechCard(n, k)).join('')}</div>` : ''}
      </div>
    </div></section>`;
}

// ---------- 依時間軸排序（資料：drills/guidetl.ts，直接排一次練習項目的時間軸） ----------
const TL: TlSeg[] = guideTimeline(STRAT);
/** 這招在「依機制」排序時是哪一段（看動態圖用） */
const secOf = (n: string): string | undefined => KEYS.find((k) => (D_(k).info ?? []).includes(n));

function tlItemHtml(i: TlItem): string {
  const g = glossIn(i.label), see = i.info.map(secOf).find(Boolean);
  const more = i.info.filter((n) => mechInfo(n)).map((n) => `<p class="gtlmn">${n}</p>${mechDl(mechInfo(n)!)}`).join('');
  return `<li class="gtli${i.after ? ' after' : ''}"><div class="gtlrow"><span class="gtlt">${fmtT(i.t)}</span>`
    + `<span class="seql">${g ? badgeHtml(g, 'sm') : '<span class="gbadge sm gb-none"></span>'}<span class="seqn">${i.name}`
    + `${i.nth ? `<span class="gtlnth">第 ${i.nth} 次</span>` : ''}${mitHtml(i.label)}</span></span></div>`
    + `${i.note ? `<p class="gtlnote">${richText(i.note)}</p>` : ''}`
    + `${more ? `<details class="gtlmore"><summary>效果／預兆／應對</summary>${more}<p class="gtlgo">`
      + `${see ? `<button class="gmigo" data-see="${see}">看動態圖 →</button>` : ''}<button class="gmigo" data-go="${drillForMech(i.info[0], see ?? '')}">練這招 →</button></p></details>` : ''}</li>`;
}
const tlHtml = (): string => `<p class="gtlhint">時間是單獨練那一段時，練習畫面時間軸上的時間。展開一招看效果／預兆／應對；「看動態圖」會切回依機制排序、跳到那一段。</p>${mitLegend(false)}`
  + TL.map((s) => `<section class="card gtlseg" id="t-${s.id}"><h2 class="gphase">${s.title}</h2><p class="gtlsub">${richText(s.sub)}</p>`
    + `${s.items.length ? `<ol class="gtl">${s.items.map(tlItemHtml).join('')}</ol>` : ''}</section>`).join('');

/** 索引（左側／手機下拉）跟著排序換 */
function renderNav(): void {
  if (view === 'tl') {
    $('gnav').innerHTML = `<div class="ggroup"><p>時間軸</p>${TL.map((s) => `<a class="gitem" href="#t-${s.id}" data-t="${s.id}">${s.title}</a>`).join('')}</div>`;
    $('gsel').innerHTML = TL.map((s) => `<option value="t:${s.id}">${s.title}</option>`).join('');
    if (location.hash.startsWith('#t-')) ($('gsel') as HTMLSelectElement).value = `t:${location.hash.slice(3)}`;
    return;
  }
  $('gnav').innerHTML = GROUPS.map(([g, ks]) => `<div class="ggroup"><p>${g}</p>${ks.map((k) => `<a class="gitem${k === active ? ' on' : ''}" href="#k-${k}" data-k="${k}">${D_(k).name}</a>`).join('')}</div>`).join('');
  $('gsel').innerHTML = GROUPS.map(([g, ks]) => `<optgroup label="${g}">${ks.map((k) => `<option value="${k}">${D_(k).name}</option>`).join('')}</optgroup>`).join('');
  if (active) ($('gsel') as HTMLSelectElement).value = active;
}

/** 換排序：save＝記住玩家的選擇（從時間軸點「看動態圖」暫時切回時不記） */
function setView(v: View, save: boolean): void {
  view = v;
  if (save) store.set('guideSort', v);
  seg($('gSort'), VIEWS, view, (x) => setView(x as View, true), (x) => VIEW_NAME[x as View]);
  $('gmech').hidden = v !== 'mech';
  $('gtl').hidden = v !== 'tl';
  renderNav();
  // 動態圖的說明和速度只在依機制排序有用
  $('gnote').hidden = v === 'tl';
  $('gSpeed').parentElement!.hidden = v === 'tl';
  if (v === 'mech') resize();
}

function renderPage(): void {
  $('foot').innerHTML = footerHtml(STRAT, '動態圖是模擬器的示範（每個角色自動照攻略站位跑），捲到哪一段就播放哪一段；黃色「你」是上方選的座位。');
  // 回報錯誤：帶入打法、目前看的段落、座位
  bindReport(() => ({ strategy: STRAT, drill: active ? D_(active).name : undefined, drillKey: active ? DK(active) : undefined, al: cfg.al, role: cfg.role, seed, page: '機制教學' }));
  // 打法：切換時記住（和模擬器共用）並重新載入
  seg($('stratSeg'), STRATEGIES, STRAT, (v) => {
    const c = loadConfig();
    setStrategy(c, v as Strategy, () => true);
    saveConfig(c);
    const u = new URL(location.href);
    u.searchParams.set('strategy', v);
    location.href = u.toString();
  }, (v) => STRATEGY_NAME[v as Strategy]);
  // 打法說明與「兩套打法對照表」：和模擬器說明卡用同一份差異清單（drills/stratdiff.ts）
  $('gstrat').innerHTML = `<p>${STRAT === 'zy' ? `目前打法：<b>子言+MMW</b>。${DIFF_GUIDE_LINE}` : '目前打法：<b>イディル改</b>。'}</p>${compareHtml(STRAT, location.hash === '#compare')}`;
  $('gbody').innerHTML = `<div id="gmech">${GROUPS.map(([g, ks]) => `<h2 class="gphase">${g}</h2>${ks.map(sectionHtml).join('')}`).join('')}</div><div id="gtl" hidden>${tlHtml()}</div>`;
}

/** 上方「你」的說明：照動畫裡實際操作的角色（isPlayer）寫；以換位後的身分示範時註明原本的座位 */
function noteText(G: { player: { al: Alliance; role: Role }; practice?: unknown } | null, al: Alliance, role: Role): string {
  if (G?.practice) return `這段以換位後的身分示範：黃色「你」＝ ${G.player.al} 隊 ${G.player.role}（原本是 ${al} 隊 ${role}）`;
  return `動態圖中黃色「你」＝ ${al} 隊 ${role}`;
}
function updNote(): void { $('gnote').textContent = noteText(session.G, cfg.al, cfg.role); }

/** 座位相關：上方座位說明、每段「跟你的座位無關」的提示、索引變淡 */
function renderSeat(): void {
  seg($('alSeg'), ALS, cfg.al, (v) => { cfg.al = v as Alliance; renderSeat(); restart(); });
  seg($('roleSeg'), ROLES, cfg.role, (v) => { cfg.role = v as Role; renderSeat(); restart(); });
  $('seatInfo').innerHTML = seatHtml(cfg.al, cfg.role);
  updNote();
  KEYS.forEach((k) => {
    const why = unrelated(k, cfg.al, cfg.role, STRAT);
    q(k, 'gwhy').textContent = why ? `跟你的座位無關：${why}` : '';
    // 說明卡的「你的位置」「先記住」跟著座位換
    // 這段的示範以換位後的身分開局時（drills/swapseat.ts practiceSeat），說明卡照換位後的座位寫，最上面說明原因（和模擬器說明卡一致）
    const card = D_(k).card, bt = sec(k).querySelector('.gbtext'), ps = practiceSeat(STRAT, k, cfg.al, cfg.role, seed);
    const pr = ps ? `<p class="bpractice">${ps.note}<small>${ps.example}</small></p>` : '';
    if (card && bt) bt.innerHTML = pr + renderCard(card, ps ? { al: ps.al, role: ps.role, practice: true } : cfg, false);
    [...document.querySelectorAll<HTMLElement>('#gnav [data-k]')].find((a) => a.dataset.k === k)?.classList.toggle('dim', !!why);
  });
}

function jump(k: string): void {
  sec(k).scrollIntoView({ behavior: 'smooth', block: 'start' });
  history.replaceState(null, '', `#k-${k}`);
  activate(k);
}

/**
 * 動態圖裡的文字（畫面比場地高，場地上下各留一段空白，文字放在空白處，不蓋到場地）：
 * 上方＝詠唱名稱／讀條／處理方式與時間，下方＝王台詞與提示。
 * 只有內容變了才改 DOM。
 */
const lastHtml = new Map<HTMLElement, string>();
const put = (el: HTMLElement, h: string): void => { if (lastHtml.get(el) !== h) { lastHtml.set(el, h); el.innerHTML = h; } };

function updCaption(): void {
  const G = session.G;
  if (!G || !active) return;
  const c = latestCast(G);
  put(q(active, 'gcap'), c
    ? `<div class="gcast"><b>${c.name}</b><span>${Math.max(0, c.start + c.dur - G.t).toFixed(1)}</span></div><i class="gprog"><i style="width:${((G.t - c.start) / c.dur) * 100}%"></i></i>${c.tip ? `<em>${c.tip}</em>` : ''}`
    : '');
  const line = G.line && G.t < G.line.until ? G.line.text : '';
  const al = G.alert && G.t < G.alert.until ? G.alert.text : '';
  put(q(active, 'galert'), [line && `<span class="gline"><small>暗黑之雲</small>${line}</span>`, al && `<b>${al}</b>`].filter(Boolean).join(''));
  q(active, 'gtime').textContent = !playing ? '已暫停，點畫面繼續' : G.state === 'end' ? '結束，馬上重播' : fmtT(G.t);
}

function togglePlay(): void {
  playing = !playing;
}

let last = performance.now();
function frame(now: number): void {
  const real = Math.min(0.1, (now - last) / 1000);
  last = now;
  const G = session.G;
  if (G && playing) {
    if (view === 'tl') { /* 時間軸排序看不到動態圖，不推進 */ } else if (G.state === 'end') { endWait += real; if (endWait > 2) restart(); }
    else session.advance(real * speed);
  }
  draw(session.G, cfg, { alpha: session.alpha });
  updCaption();
  requestAnimationFrame(frame);
}

/** 到模擬器練這個：帶著座位與練習項目回到同名的模擬器分頁（帶著新設定重新載入）；開不了（被擋）才在這個分頁換頁 */
function goSim(drill: string): void {
  const c = loadConfig();
  Object.assign(c, { drill, al: cfg.al, role: cfg.role, strategy: STRAT });
  saveConfig(c);
  if (!window.open('./index.html', SIM_WINDOW)) location.href = './index.html';
}

renderPage();
// 圖鑑的「練這招」：和模擬器圖鑑同一套對照；起點不是從頭開始時記成「上次練到」，模擬器準備卡可以直接從那招繼續
initGlossary({ practice: {
  has: (g) => !!mechStart(cfg, g.mech ?? g.name, [g.name, ...(g.alias ?? [])]),
  go: (g) => {
    const p = mechStart(cfg, g.mech ?? g.name, [g.name, ...(g.alias ?? [])]);
    if (!p) return;
    if (p.from) saveLastStart(p.key, { ...p.from, seed: p.seed });
    goSim(p.key);
  },
} });
applyVersion();
document.title = `暗黑之雲機制教學（${RELEASE_LABEL}）`;
$('openGloss').onclick = () => openGlossary();
KEYS.forEach(renderVariants);
renderSeat();
const renderSpeed = (): void => seg($('gSpeed'), SPEEDS, speed, (v) => { speed = +v; renderSpeed(); }, (v) => `${v}x`);
renderSpeed();

const jumpTl = (id: string): void => { $(`t-${id}`).scrollIntoView({ behavior: 'smooth', block: 'start' }); history.replaceState(null, '', `#t-${id}`); ($('gsel') as HTMLSelectElement).value = `t:${id}`; };
$('gnav').onclick = (e) => {
  const t = (e.target as HTMLElement).closest<HTMLElement>('[data-t]');
  if (t) { e.preventDefault(); jumpTl(t.dataset.t!); return; }
  const a = (e.target as HTMLElement).closest<HTMLElement>('[data-k]');
  if (!a) return;
  e.preventDefault();
  jump(a.dataset.k!);
};
($('gsel') as HTMLSelectElement).onchange = (e) => { const v = (e.target as HTMLSelectElement).value; if (v.startsWith('t:')) jumpTl(v.slice(2)); else jump(v); };
$('gbody').onclick = (e) => {
  const t = e.target as HTMLElement;
  // 點動態圖：暫停／播放（還沒在播的那段就開始播）
  const st = t.closest<HTMLElement>('.gstage');
  if (st) {
    const k = st.closest<HTMLElement>('.gsec')!.dataset.k!;
    if (k !== active) { activate(k); if (!playing) togglePlay(); } else togglePlay();
    return;
  }
  // 依時間軸排序的「看動態圖」：暫時切回依機制排序，跳到那一段
  const see = t.closest<HTMLElement>('[data-see]');
  if (see) { setView('mech', false); jump(see.dataset.see!); if (!playing) togglePlay(); return; }
  // 到模擬器練這個：帶著座位與練習項目回到模擬器
  const go = t.closest<HTMLElement>('[data-go]');
  if (go) { goSim(go.dataset.go!); return; }
  // 選機制／樣式：這段改播指定的
  const v = t.closest<HTMLElement>('[data-vk]');
  if (v) {
    const k = v.closest<HTMLElement>('.gsec')!.dataset.k!;
    pickOf(k)[v.dataset.vk!] = v.dataset.vv!;
    renderVariants(k);
    if (k === active) restart(); else activate(k);
    if (!playing) togglePlay();
  }
};

// 捲動時：畫面中最靠近上方 40% 位置的那一段開始播放
if (typeof IntersectionObserver === 'function') {
  const vis = new Map<string, number>();
  const io = new IntersectionObserver((es) => {
    es.forEach((en) => vis.set((en.target as HTMLElement).dataset.k!, en.isIntersecting ? en.intersectionRatio : 0));
    let best = '', bestR = 0;
    vis.forEach((r, k) => { if (r > bestR) { best = k; bestR = r; } });
    if (best && bestR > 0.25) activate(best);
  }, { threshold: [0, 0.25, 0.5, 0.75, 1] });
  document.querySelectorAll<HTMLElement>('.gsec').forEach((s) => io.observe(s));
}
window.addEventListener('resize', resize);

const start = location.hash.startsWith('#k-') ? location.hash.slice(3) : '';
activate(KEYS.includes(start) ? start : KEYS[0]);
// 網址指定了某一段（#k-）就用依機制排序看那一段（不改記住的排序）
// 網址指定時間軸段落（#t-，模擬器練時間軸時帶過來）就切到依時間軸排序（同樣不改記住的排序）
setView(KEYS.includes(start) ? 'mech' : location.hash.startsWith('#t-') ? 'tl' : view, false);
if (KEYS.includes(start)) sec(start).scrollIntoView();
else if (location.hash.startsWith('#t-')) document.getElementById(location.hash.slice(1))?.scrollIntoView();
// #compare：兩套打法對照表（renderPage 已經展開）
else if (location.hash === '#compare') document.getElementById('compare')?.scrollIntoView();
requestAnimationFrame(frame);
