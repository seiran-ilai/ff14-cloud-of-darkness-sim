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
  it('第一次進站：準備卡先選座位（隊伍、職能），打法按鈕不重複；頁首有副標', () => {
    expect($('.tagline')!.textContent).toContain('選座位');
    expect($('#ov .oseatpick')).not.toBeNull();
    expect(document.querySelectorAll('#ov [data-al]').length).toBe(3);
    expect(document.querySelectorAll('#ov [data-role]').length).toBe(8);
    expect(document.querySelectorAll('#ov [data-strat]').length).toBe(2);
    expect($('#oSeat')).toBeNull();
    // 操作速查：準備卡一行、機制提示卡開打前是按鍵表
    expect(ovText()).toContain('WASD／點地面移動・1～5 技能・Esc 暫停');
    frames(1);
    expect(document.getElementById('tipCard')!.textContent).toContain('操作速查');
    // 選了職能：頁首同步，座位選擇還在（按了開始才算確認）
    click('#ov [data-role="H1"]');
    expect($('#roleSeg [aria-pressed="true"]')!.textContent).toBe('H1');
    expect($('#ov [data-role="H1"]')!.getAttribute('aria-pressed')).toBe('true');
    expect($('#ov .oseatpick')).not.toBeNull();
    expect(localStorage.getItem('codsim:seatOk')).toBeNull();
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

  it('換練習項目才回準備卡；確認過座位後顯示座位那一行', () => {
    click('#drillsTl [data-k="run:one:p3"]');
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
  });

  it('看完示範：「自己練這一局」用同一個種子直接倒數', () => {
    click('[data-k="petrify"]');
    click('#ov [data-demo]');
    frames(60 * 12);
    expect($('#ov .ocard h2')!.textContent).toBe('示範結束');
    expect($('#ov [data-main]')!.textContent).toBe('自己練這一局');
    expect($('#ov details.ochecks')).not.toBeNull();
    const seed = sim().G.rng.seed;
    click('#oSelf');
    expect($('#ov .count')).not.toBeNull();
    expect(sim().G.auto).toBe(false);
    expect(sim().G.rng.seed).toBe(seed);
  });

  it('示範中標籤：點一下改成自己練（同一局）', () => {
    click('#drillsMode [data-mode="mech"]');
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
    click('[data-k="tl1"]');
    const row = [...document.querySelectorAll<HTMLButtonElement>('#seq [data-from]')].find((b) => b.textContent!.includes('超石化'))!;
    const at = row.querySelector('span')!.textContent!;
    row.click();
    expect($('#ov .count')).not.toBeNull();
    expect(ovText()).toContain(`從 ${at} 超石化開始（提前 2 秒進場）`);
    const saved = JSON.parse(localStorage.getItem('codsim:startAt')!).tl1;
    expect(saved.name).toBe('超石化');
    expect(saved.seed).toBe(sim().G.rng.seed);
    // 換別的項目再換回來（等於重新整理後）：準備卡顯示上次的起點
    click('[data-k="tl2"]');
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
    click('[data-k="tl1"]');
    click('#oLast');
    click('#bFrom0');
    expect(JSON.parse(localStorage.getItem('codsim:startAt')!).tl1).toBeUndefined();
    expect($('#ov .count')).not.toBeNull();
  });

  it('機制教學連結帶上目前的練習；機制清單上方有虛線說明', () => {
    click('[data-k="petrify"]');
    expect(document.getElementById('guideLink')!.getAttribute('href')).toBe('./guide.html?strategy=idyll#k-petrify');
    expect(document.getElementById('guideLink')!.getAttribute('target')).toBe('cod-guide');
    click('#drillsMode [data-mode="mech"]');
    // A 隊 H1 在內場：磔殺、波動的詛咒這類按鈕變淡，上方出現說明
    expect(document.getElementById('dimNote')!.hidden).toBe(false);
    expect(document.getElementById('dimNote')!.textContent).toContain('虛線＝跟你的座位無關');
  });
});
