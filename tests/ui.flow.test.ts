// @vitest-environment jsdom
// 使用者流程：第一次進站的座位確認、重試直接倒數（不回準備卡）、看完示範練同一局、記住時間軸起點、起點秒數一致
import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { GameState } from '../src/game/state';

let rafCb: FrameRequestCallback | null = null;
let now = 0;
const frames = (n: number): void => { for (let i = 0; i < n; i++) { now += 1000 / 60; const cb = rafCb; rafCb = null; cb?.(now); } };
const key = (code: string): void => { window.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true })); };
const $ = (s: string): HTMLElement | null => document.querySelector<HTMLElement>(s);
const click = (s: string): void => { const el = $(s); if (!el) throw new Error(`找不到 ${s}`); el.click(); };
const sim = (): { G: GameState } => (window as unknown as { __sim: { G: GameState } }).__sim;
const ovText = (): string => document.getElementById('ov')!.textContent ?? '';
const tab = (shiftKey = false): void => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', code: 'Tab', shiftKey, bubbles: true, cancelable: true })); };
/** 關閉或重新載入頁面時，瀏覽器會不會先問（beforeunload 被 preventDefault） */
const askUnload = (): boolean => { const e = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; };

function stubCtx(): unknown {
  const fn: unknown = new Proxy(function () { /* noop */ }, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : fn), apply: () => fn, set: () => true });
  return fn;
}

beforeAll(async () => {
  localStorage.clear();
  const html = readFileSync(resolve(__dirname, '../index.html'), 'utf8');
  document.body.innerHTML = html.slice(html.indexOf('<body>') + 6, html.indexOf('<script type="module"'));
  HTMLCanvasElement.prototype.getContext = (() => stubCtx()) as never;
  window.requestAnimationFrame = (cb) => { rafCb = cb; return 1; };
  performance.now = () => now;
  await import('../src/main');
  // 開發模式的除錯介面（window.__sim）是動態載入的
  for (let i = 0; i < 100 && !(window as unknown as { __sim?: unknown }).__sim; i++) await new Promise((r) => setTimeout(r, 20));
});

describe('使用者流程', () => {
  it('第一次進站：自動打開頁首的座位選單（金框），準備卡不再放座位選擇和打法列；副標在「關於」', () => {
    expect($('.tagline')!.textContent).toContain('選座位');
    expect($('#about .tagline')).not.toBeNull();
    expect($('#ctrlL')!.classList.contains('popopen')).toBe(true);
    expect($('#ctrlL')!.classList.contains('first')).toBe(true);
    expect($('#seatBtn')!.getAttribute('aria-expanded')).toBe('true');
    expect($('#ov .oseatpick')).toBeNull();
    expect($('#ov .ofirst')!.textContent).toContain('先在上方選好座位（已經幫你打開）');
    expect($('#ov')!.classList.contains('first')).toBe(true);
    // 打法只在頁首
    expect(document.querySelectorAll('#ov [data-strat]').length).toBe(0);
    expect(document.querySelectorAll('#stratSeg [data-v]').length).toBe(2);
    expect($('#oSeat')).toBeNull();
    expect($('#oHelp')).toBeNull();
    // 操作速查：準備卡一行；機制提示卡開打前是說明卡的「先記住」
    expect(ovText()).toContain('WASD／點地面移動・1～5 技能・Esc 暫停');
    frames(1);
    expect(document.getElementById('tipCard')!.textContent).toContain('先記住');
    // 第一次的座位選單：點外面不關
    document.getElementById('cv')!.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect($('#ctrlL')!.classList.contains('popopen')).toBe(true);
    // 選隊伍：選單還開著；選職能：選單關閉。都要按了開始才算確認座位
    click('#alSeg [data-v="A"]');
    expect($('#ctrlL')!.classList.contains('popopen')).toBe(true);
    click('#roleSeg [data-v="H1"]');
    expect($('#roleSeg [aria-pressed="true"]')!.textContent).toBe('H1');
    expect($('#ctrlL')!.classList.contains('popopen')).toBe(false);
    expect($('#seatBtnV')!.textContent).toBe('A 隊 H1');
    expect(localStorage.getItem('codsim:seatOk')).toBeNull();
    // 選單關了：準備卡改成座位那一行，選單不會再自動打開；「換座位」打開頁首的座位選單（沒有金框），Esc 關閉
    expect($('#ov')!.classList.contains('first')).toBe(false);
    expect($('#ov .oseat')!.textContent).toContain('A 隊 H1');
    click('#oSeat');
    expect($('#ctrlL')!.classList.contains('popopen')).toBe(true);
    expect($('#ctrlL')!.classList.contains('first')).toBe(false);
    key('Escape');
    expect($('#ctrlL')!.classList.contains('popopen')).toBe(false);
    expect(sim().G.state).toBe('ready');
    click('#ov [data-mode="stop"]');
    expect(localStorage.getItem('codsim:seatOk')).toBe('true');
    expect($('#ov .count')).not.toBeNull();
  });

  it('重試直接倒數：暫停卡的重來、R 鍵都不回準備卡', () => {
    frames(200);
    expect(sim().G.state).toBe('run');
    key('Escape');
    expect($('#ov h2')!.textContent).toBe('暫停');
    click('#oRe');
    expect($('#ov .count')).not.toBeNull();
    expect($('#ov [data-mode]')).toBeNull();
    frames(200);
    const seed = sim().G.rng.seed;
    key('KeyR');
    expect($('#ov .count')).not.toBeNull();
    expect(sim().G.rng.seed).not.toBe(seed);
    // 倒數中再按 R：重新倒數，只有一層
    key('KeyR');
    expect(document.querySelectorAll('#ov .count').length).toBe(1);
  });

  it('練習中換練習項目、座位、打法先確認：繼續這局不換，Esc 也是繼續；暫停中直接換', () => {
    const conf = (): boolean => !$('#swConfirm')!.hidden;
    // 倒數中（上一段按了 R）：關閉或重新載入頁面會先問
    expect(sim().G.state).toBe('count');
    expect(askUnload()).toBe(true);
    const drill = localStorage.getItem('codsim:drill');
    click('#drillsTl [data-k="run:one:p3"]');
    expect(conf()).toBe(true);
    expect($('#swQ')!.textContent).toBe('目前這局會中斷，確定要換嗎？');
    expect($('#swWhat')!.textContent).toContain('P3 華容道');
    expect($('#swGo')!.textContent).toBe('換過去（這局不算）');
    expect(document.activeElement).toBe($('#swStay'));
    // Tab／Shift+Tab 只在兩顆按鈕之間循環
    tab();
    expect(document.activeElement).toBe($('#swGo'));
    tab();
    expect(document.activeElement).toBe($('#swStay'));
    tab(true);
    expect(document.activeElement).toBe($('#swGo'));
    // 視窗開著時點後面的按鈕：不蓋掉原本要換的目標
    click('#drillsTl [data-k="tl1"]');
    expect($('#swWhat')!.textContent).toContain('P3 華容道');
    expect(conf()).toBe(true);
    // 視窗開著：遊戲不推進，按鍵不傳給遊戲
    const cT = sim().G.countT, seed = sim().G.rng.seed;
    frames(60);
    key('KeyR');
    expect(sim().G.countT).toBe(cT);
    expect(sim().G.rng.seed).toBe(seed);
    click('#swStay');
    expect(conf()).toBe(false);
    expect(localStorage.getItem('codsim:drill')).toBe(drill);
    expect(sim().G.rng.seed).toBe(seed);
    // 座位、打法同樣先確認；Esc＝繼續這局
    click('#alSeg [data-v="B"]');
    expect($('#swWhat')!.textContent).toBe('換成：B 隊 H1');
    key('Escape');
    expect(conf()).toBe(false);
    expect($('#alSeg [aria-pressed="true"]')!.textContent).toBe('A');
    click('#stratSeg [data-v="zy"]');
    expect(conf()).toBe(true);
    click('#swStay');
    expect($('#stratSeg [aria-pressed="true"]')!.dataset.v).toBe('idyll');
    // 進行中也要確認
    frames(60 * 4);
    expect(sim().G.state).toBe('run');
    click('[data-k="tl1"]');
    expect(conf()).toBe(true);
    click('#swStay');
    // 暫停中：直接換，不確認
    key('Escape');
    expect(sim().G.paused).toBe(true);
    expect(askUnload()).toBe(false);
    click('#drillsTl [data-k="run:one:p2"]');
    expect(conf()).toBe(false);
    expect(localStorage.getItem('codsim:drill')).toBe('"run:one:p2"');
    // 準備卡也不問
    expect(askUnload()).toBe(false);
    // 開始倒數後換：確認「換過去」才換（看過示範了，Enter＝用上次的方式開始；沒看過時 Enter＝看示範，見 ui.player.test）
    localStorage.setItem('codsim:demoSeen', 'true');
    key('Enter');
    expect(sim().G.state).toBe('count');
    click('#drillsTl [data-k="run:one:p3"]');
    click('#drillsTl [data-k="run:one:p1"]'); // 視窗開著時點別的：不理
    click('#swGo');
    expect(conf()).toBe(false);
    expect(localStorage.getItem('codsim:drill')).toBe('"run:one:p3"');
  });

  it('換練習項目才回準備卡；確認過座位後顯示座位那一行', () => {
    expect($('#ov [data-mode]')).not.toBeNull();
    expect($('#ov .oseatpick')).toBeNull();
    expect($('#oSeat')).not.toBeNull();
    expect($('#ov .oseat')!.textContent).toContain('A 隊 H1');
    expect($('#ov .oseat')!.textContent).toContain('P3 華容道：');
  });

  it('準備卡按 T：和「看示範」按鈕一樣用同一局', () => {
    const seed = sim().G.rng.seed;
    expect(sim().G.state).toBe('ready');
    key('KeyT');
    expect(sim().G.auto).toBe(true);
    expect(sim().G.rng.seed).toBe(seed);
    // 看示範時關閉頁面不問
    expect(askUnload()).toBe(false);
  });

  it('看完示範：「自己練這一局」用同一個種子直接倒數', () => {
    click('[data-k="petrify"]');
    click('#ov [data-demo]');
    frames(60 * 12);
    expect($('#ov .ocard h2')!.textContent).toBe('示範結束');
    expect(askUnload()).toBe(false); // 結算時不問
    expect($('#ov [data-main]')!.textContent).toBe('自己練這一局');
    expect($('#ov details.ochecks')).not.toBeNull();
    const seed = sim().G.rng.seed;
    click('#oSelf');
    expect($('#ov .count')).not.toBeNull();
    expect(sim().G.auto).toBe(false);
    expect(sim().G.rng.seed).toBe(seed);
  });

  it('示範中標籤：點一下改成自己練（同一局）', () => {
    // 上一段「自己練這一局」正在倒數：換練習方式要先確認
    click('#drillsMode [data-mode="mech"]');
    click('#swGo');
    click('[data-k="petrify"]');
    key('KeyT');
    frames(60 * 4);
    const tag = document.getElementById('demoTag')!;
    expect(tag.hidden).toBe(false);
    expect(tag.textContent).toContain('改成自己練（R）');
    const seed = sim().G.rng.seed;
    tag.click();
    expect(sim().G.auto).toBe(false);
    expect(sim().G.rng.seed).toBe(seed);
    expect($('#ov .count')).not.toBeNull();
    frames(1);
    expect(tag.hidden).toBe(true);
  });

  it('時間軸：點一下直接倒數；起點秒數和時間軸一致，並記住（換項目再回來可以從這裡繼續）', () => {
    // 時間軸 1／2 在階段列（單一階段）
    click('#drillsMode [data-mode="one"]');
    click('#swGo'); // 上一段改成自己練，正在倒數
    click('#drillsTl [data-k="tl1"]');
    const row = [...document.querySelectorAll<HTMLButtonElement>('#seq [data-from]')].find((b) => b.textContent!.includes('超石化'))!;
    const at = row.querySelector('span')!.textContent!;
    row.click();
    expect($('#ov .count')).not.toBeNull();
    expect(ovText()).toContain(`從 ${at} 超石化開始（提前 2 秒進場）`);
    const saved = JSON.parse(localStorage.getItem('codsim:startAt')!).tl1;
    expect(saved.name).toBe('超石化');
    expect(saved.seed).toBe(sim().G.rng.seed);
    // 換別的項目再換回來（等於重新整理後）：準備卡顯示上次的起點（正在倒數，換之前先確認）
    click('[data-k="tl2"]');
    click('#swGo');
    click('[data-k="tl1"]');
    expect($('#ov [data-mode]')).not.toBeNull();
    expect($('#ov .ofrom')!.textContent).toContain(`上次練到 ${at} 超石化`);
    click('#oLast');
    expect($('#ov .count')).not.toBeNull();
    expect(sim().G.rng.seed).toBe(saved.seed);
    expect(ovText()).toContain(`從 ${at} 超石化開始`);
  });

  it('失誤卡：「從這裡開始練」寫法和時間軸一致，按下直接倒數（同一局）', async () => {
    const { renderOverlay } = await import('../src/ui/overlay');
    const s = (window as unknown as { __sim: { session: Parameters<typeof renderOverlay>[0] } }).__sim.session;
    const saved = JSON.parse(localStorage.getItem('codsim:startAt')!).tl1;
    const row = [...document.querySelectorAll<HTMLButtonElement>('#seq [data-from]')].find((b) => b.textContent!.includes('超石化'))!;
    const at = row.querySelector('span')!.textContent!;
    frames(60 * 4);
    const G = sim().G, seed = G.rng.seed;
    G.state = 'end';
    G.result = { ok: false };
    G.stopCheck = { t: G.t, tag: '超石化', ok: false, text: '測試', from: saved.t };
    renderOverlay(s);
    expect($('#oFrom')!.textContent).toBe(`從這裡開始練（${at} 超石化）`);
    // 回報這局在按鈕列下面
    const card = $('#ov .ocard')!;
    expect(card.querySelector('.obtns')!.compareDocumentPosition(card.querySelector('.orpt')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // 「看這段示範」也把起點設成這裡：示範中按 R 改成自己練、結算後再練一次都從這裡
    s.startAt = 0;
    click('#oDemo');
    expect(s.startAt).toBe(saved.t);
    expect(sim().G.auto).toBe(true);
    const G2 = sim().G;
    G2.state = 'end';
    G2.result = { ok: false };
    G2.stopCheck = { t: G2.t, tag: '超石化', ok: false, text: '測試', from: saved.t };
    G2.auto = false;
    renderOverlay(s);
    expect($('#oRe')!.textContent).toBe('再練一次（R）');
    click('#oFrom');
    expect($('#ov .count')).not.toBeNull();
    expect(sim().G.rng.seed).toBe(seed);
  });

  it('從頭開始：清掉記住的起點', () => {
    click('[data-k="tl2"]');
    click('#swGo');
    click('[data-k="tl1"]');
    click('#oLast');
    click('#bFrom0');
    expect(JSON.parse(localStorage.getItem('codsim:startAt')!).tl1).toBeUndefined();
    expect($('#ov .count')).not.toBeNull();
  });

  it('機制教學連結帶上目前的練習；機制清單上方有虛線說明', () => {
    click('[data-k="petrify"]');
    click('#swGo');
    expect(document.getElementById('guideLink')!.getAttribute('href')).toBe('./guide.html?strategy=idyll#k-petrify');
    expect(document.getElementById('guideLink')!.getAttribute('target')).toBe('cod-guide');
    click('#drillsMode [data-mode="mech"]');
    // A 隊 H1 在內場：磔殺、波動的詛咒這類按鈕變淡，上方出現說明
    expect(document.getElementById('dimNote')!.hidden).toBe(false);
    expect(document.getElementById('dimNote')!.textContent).toContain('虛線＝跟你的座位無關');
  });
  it('圖鑑「練這招」：王招式、小王招式才有；切到對應的練習項目和起點，停在準備卡；練習中先確認', () => {
    const search = (q: string): void => {
      // 快捷鍵 / 是開關：圖鑑關著才按
      if (document.getElementById('gloss')?.hidden !== false) document.body.dispatchEvent(new KeyboardEvent('keydown', { key: '/', code: 'Slash', bubbles: true }));
      const inp = $('#glossQ') as HTMLInputElement;
      inp.value = q;
      inp.dispatchEvent(new Event('input'));
    };
    /** 圖鑑裡名稱是 n 的那一筆 */
    const item = (n: string): HTMLElement => [...document.querySelectorAll<HTMLElement>('#glossList .glitem')].find((x) => x.querySelector('.gnames b')!.textContent === n)!;
    // 狀態、站位用語沒有；阿托莫斯找不到起點、雲散不用特別處理，也沒有
    search('');
    const items = [...document.querySelectorAll<HTMLElement>('#glossList .glitem')];
    const move = (x: HTMLElement): boolean => /^(王招式|小王招式|小怪)/.test(x.querySelector('.gmeta')!.textContent!);
    expect(items.filter((x) => !move(x)).some((x) => x.querySelector('[data-practice]'))).toBe(false);
    expect(items.filter((x) => move(x) && !x.querySelector('[data-practice]')).map((x) => x.querySelector('.gnames b')!.textContent)).toEqual(['雲散', '阿托莫斯']);
    // 只記得俗稱：搜「核爆」→ 火光 → 練這招（目前是準備卡，不用確認）
    search('核爆');
    expect(item('火光').querySelector('[data-practice]')!.textContent).toBe('練這招 →');
    item('火光').querySelector<HTMLElement>('[data-practice]')!.click();
    expect(document.getElementById('gloss')!.hidden).toBe(true);
    expect(localStorage.getItem('codsim:drill')).toBe('"flareholy"');
    expect(sim().G.state).toBe('ready');
    expect($('#ov [data-mode]')).not.toBeNull();
    expect($('#drillsOne [data-k="flareholy"]')!.getAttribute('aria-pressed')).toBe('true');
    // 開始練：倒數中點「黑暗神聖」的練這招 → 先確認；繼續這局就留在圖鑑
    key('Enter');
    expect(sim().G.state).toBe('count');
    search('黑暗神聖');
    item('黑暗神聖').querySelector<HTMLElement>('[data-practice]')!.click();
    expect($('#swConfirm')!.hidden).toBe(false);
    expect($('#swWhat')!.textContent).toBe('換成：黑暗神聖');
    click('#swStay');
    expect(document.getElementById('gloss')!.hidden).toBe(false);
    expect(sim().G.state).toBe('count');
    // 換過去：起點設在黑暗神聖，準備卡寫從那招開始
    item('黑暗神聖').querySelector<HTMLElement>('[data-practice]')!.click();
    click('#swGo');
    expect(document.getElementById('gloss')!.hidden).toBe(true);
    expect(sim().G.state).toBe('ready');
    expect(ovText()).toContain('黑暗神聖開始');
  });
});
