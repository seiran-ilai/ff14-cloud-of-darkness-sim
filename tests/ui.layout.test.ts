// @vitest-environment jsdom
// 電腦版版面（2026-12-27 重整）：頁首的練習／座位下拉選單、左邊查資料面板（開合、分頁、記住上次的分頁）、
// 右欄的「接下來」與「這局出現過的提示」、關於視窗（原本的頁尾）、預設收起兩側
import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { GameState } from '../src/game/state';
import type { Config } from '../src/core/config';

let rafCb: FrameRequestCallback | null = null;
let now = 0;
const frames = (n: number): void => { for (let i = 0; i < n; i++) { now += 1000 / 60; const cb = rafCb; rafCb = null; cb?.(now); } };
const key = (code: string, target: EventTarget = window, k = ''): void => { target.dispatchEvent(new KeyboardEvent('keydown', { code, key: k, bubbles: true, cancelable: true })); };
const $ = (s: string): HTMLElement => document.querySelector<HTMLElement>(s)!;
const click = (s: string): void => { const el = document.querySelector<HTMLElement>(s); if (!el) throw new Error(`找不到 ${s}`); el.click(); };
type Sim = { G: GameState; session: { cfg: Config; input: { keys: Set<string> } } };
const sim = (): Sim => (window as unknown as { __sim: Sim }).__sim;
const stored = (k: string): unknown => JSON.parse(localStorage.getItem(`codsim:${k}`) ?? 'null');
const isOpen = (id: string): boolean => $(`#${id}`).classList.contains('popopen');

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
  for (let i = 0; i < 100 && !(window as unknown as { __sim?: unknown }).__sim; i++) await new Promise((r) => setTimeout(r, 20));
});

describe('電腦版版面', () => {
  it('頁首一列：練習、打法、座位按鈕寫著目前的值；教學、圖鑑、關於在查資料面板最下面', () => {
    expect($('#drillBtnV').textContent).toBe('單一階段・P1 開場');
    expect($('#seatBtnV').textContent).toBe('A 隊 D3');
    expect($('#seatBtnS').textContent).toBe('P3 西平臺');
    expect($('.top #stratGrp')).not.toBeNull();
    expect($('#ctrlL #stratGrp')).toBeNull();
    for (const id of ['openGloss', 'guideLink', 'openAbout']) expect($(`#refFoot #${id}`)).not.toBeNull();
    // 重複的入口拿掉：設定沒有打法、頁首沒有收起側欄（在右欄）、沒有頁尾（在關於視窗）
    expect(document.getElementById('setStrat')).toBeNull();
    expect($('.rail #toggleSides')).not.toBeNull();
    expect($('#about #foot')).not.toBeNull();
    expect($('#about .tagline').textContent).toContain('選座位 → 選練習 → 開始');
  });

  it('第一次來的座位選單：選好職能就關，「換座位」打開同一個選單；打開練習選單會關掉座位選單', () => {
    expect(isOpen('ctrlL')).toBe(true);
    click('#roleSeg [data-v="H2"]');
    expect(isOpen('ctrlL')).toBe(false);
    expect($('#seatBtnV').textContent).toBe('A 隊 H2');
    click('#seatBtn');
    expect(isOpen('ctrlL')).toBe(true);
    expect($('#seatBtn').getAttribute('aria-expanded')).toBe('true');
    click('#drillBtn');
    expect(isOpen('drillRows')).toBe(true);
    expect(isOpen('ctrlL')).toBe(false);
    click('#drillBtn');
    expect(isOpen('drillRows')).toBe(false);
  });

  it('鍵盤：焦點在練習／座位按鈕上按 Enter／空白鍵不會開打；打開選單後焦點在第一個選項；選單在 DOM 裡緊接在按鈕後面', () => {
    expect(sim().G.state).toBe('ready');
    expect($('#drillBtn').nextElementSibling).toBe($('#drillRows'));
    $('#drillBtn').focus();
    key('Enter', $('#drillBtn'));
    key('Space', $('#drillBtn'));
    expect(sim().G.state).toBe('ready');
    click('#drillBtn'); // 瀏覽器裡按鈕上的 Enter／空白鍵＝點一下
    expect(isOpen('drillRows')).toBe(true);
    expect(document.activeElement).toBe($('#drillsMode [data-mode]'));
    key('Enter', document.activeElement!);
    expect(sim().G.state).toBe('ready');
    key('Escape');
    expect(isOpen('drillRows')).toBe(false);
    expect(document.activeElement).toBe($('#drillBtn'));
    click('#seatBtn');
    expect(document.activeElement).toBe($('#alSeg .chip'));
    key('Escape');
    expect(document.activeElement).toBe($('#seatBtn'));
    $('#seatBtn').blur();
  });

  it('點選單外面關閉：那一下點擊不傳到底下的元素（座位選單開著時點「看示範」不會開始）', () => {
    click('#seatBtn');
    const demo = $('#ov [data-demo]');
    demo.dispatchEvent(new Event('pointerdown', { bubbles: true, cancelable: true }));
    expect(isOpen('ctrlL')).toBe(false);
    demo.click();
    expect(sim().G.state).toBe('ready');
    expect(sim().G.auto).toBeFalsy();
    // 下一次點擊照常
    $('#seatBtn').blur();
  });

  it('練習選單：點外面、Esc 關閉（焦點回到按鈕），選了階段自動收起；換練習方式不收起', () => {
    click('#drillBtn');
    document.getElementById('cv')!.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(isOpen('drillRows')).toBe(false);
    click('#drillBtn');
    key('Escape');
    expect(isOpen('drillRows')).toBe(false);
    expect(document.activeElement).toBe($('#drillBtn'));
    expect(sim().G.paused).toBeFalsy();
    click('#drillBtn');
    click('#drillsMode [data-mode="cont"]');
    expect(isOpen('drillRows')).toBe(true);
    expect($('#drillBtnV').textContent).toContain('連續');
    click('#drillsMode [data-mode="one"]');
    click('#drillsTl [data-k="run:one:p3"]');
    expect(isOpen('drillRows')).toBe(false);
    expect($('#drillBtnV').textContent).toBe('單一階段・P3 華容道');
  });

  it('隨機練習的勾選在練習選單裡，攻略分頁只寫一句說明', () => {
    click('#drillsMode [data-mode="rand"]');
    expect($('#drillsTl #rTree')).not.toBeNull();
    expect($('#brief #rTree')).toBeNull();
    expect($('#brief').textContent).toContain('「練習」選單裡勾選');
    click('#drillsMode [data-mode="one"]');
    click('#drillsTl [data-k="run:one:p3"]');
  });

  it('查資料面板：預設收合；點直書分頁打開那一頁，記住分頁；收起；左右鍵切換分頁', () => {
    const ref = $('#ref');
    expect(ref.classList.contains('open')).toBe(false);
    expect(sim().session.cfg.refTab).toBe('closed');
    click('.strip [data-tab="tl"]');
    expect(ref.classList.contains('open')).toBe(true);
    expect(ref.dataset.show).toBe('tl');
    expect(stored('refTab')).toBe('tl');
    expect($('#tabTl').getAttribute('aria-selected')).toBe('true');
    expect($('#tabBrief').getAttribute('aria-selected')).toBe('false');
    // 左右鍵：時間軸 → 紀錄 → 攻略（循環），方向鍵不傳給遊戲的移動
    $('#tabTl').focus();
    key('ArrowRight', $('#tabTl'), 'ArrowRight');
    expect(ref.dataset.show).toBe('rec');
    expect(document.activeElement).toBe($('#tabRec'));
    expect(sim().session.input.keys.has('ArrowRight')).toBe(false);
    key('ArrowRight', $('#tabRec'), 'ArrowRight');
    expect(ref.dataset.show).toBe('brief');
    expect(stored('refTab')).toBe('brief');
    click('#tabTl');
    click('#refClose');
    expect(ref.classList.contains('open')).toBe(false);
    expect(stored('refTab')).toBe('closed');
    click('.strip [data-tab="tl"]');
    expect(stored('refTab')).toBe('tl');
  });

  it('沒有時間軸的練習：時間軸分頁藏起來、改開攻略（設定值不改，換回時間軸練習又是時間軸）', () => {
    click('#drillsMode [data-mode="mech"]');
    click('[data-k="petrify"]');
    expect($('#seqCard').hidden).toBe(true);
    expect($('#tabTl').hidden).toBe(true);
    expect($('.strip [data-tab="tl"]').hidden).toBe(true);
    expect($('#ref').dataset.show).toBe('brief');
    expect(sim().session.cfg.refTab).toBe('tl');
    frames(1);
    expect($('#nextCard').hidden).toBe(true);
    click('#drillsMode [data-mode="one"]');
    click('#drillsTl [data-k="run:one:p3"]');
    expect($('#tabTl').hidden).toBe(false);
    expect($('#ref').dataset.show).toBe('tl');
  });

  it('右欄「接下來」：開打前是一開始的招式（沒有秒數），開打後是後 3 招和幾秒後；紀錄分頁沒有「只練最常錯的」', () => {
    frames(1);
    const nx = $('#nextCard');
    expect(nx.hidden).toBe(false);
    expect(nx.querySelector('h2')!.textContent).toBe('一開始的招式');
    expect(nx.querySelectorAll('.nextlist li').length).toBe(3);
    expect(nx.textContent).not.toContain('秒後');
    click('#ov [data-mode="stop"]');
    frames(60 * 5);
    expect(sim().G.state).toBe('run');
    expect(nx.querySelector('h2')!.textContent).toBe('接下來');
    const rows = [...nx.querySelectorAll('.nextlist li')];
    expect(rows.length).toBe(3);
    const secs = rows.map((li) => Number(li.querySelector('.ni')!.textContent!.replace(' 秒後', '')));
    expect(secs.every((s) => s >= 0)).toBe(true);
    expect([...secs].sort((a, b) => a - b)).toEqual(secs);
    expect(document.getElementById('wGo')).toBeNull();
    expect(document.getElementById('oHelp')).toBeNull();
  });

  it('這局出現過的提示：電腦版在右欄最下面的收合區，機制提示卡只放目前這招', () => {
    frames(60 * 25);
    expect($('#tipCard .tiplog')).toBeNull();
    expect($('#tipLogBox').hidden).toBe(false);
    expect($('#tipLogSum').textContent).toMatch(/^這局出現過的提示（\d+）$/);
    expect($('#tipLog li')).not.toBeNull();
  });

  it('關於視窗：版本標籤和查資料的「關於」都打得開，裡面是原本的頁尾', () => {
    click('#ver');
    expect($('#about').hidden).toBe(false);
    expect($('#about #foot .srcgrid')).not.toBeNull();
    expect($('#about #foot [data-report]')).not.toBeNull();
    click('#closeAbout');
    expect($('#about').hidden).toBe(true);
    click('#openAbout');
    expect($('#about').hidden).toBe(false);
    key('Escape');
    expect($('#about').hidden).toBe(true);
    expect($('#refLegal').textContent).toContain('SQUARE ENIX');
  });

  it('機制提示卡沒有詠唱時寫下一招（約幾秒後）和處理方式；接下來不列【P1 開場】這類階段標題', () => {
    click('#drillsMode [data-mode="one"]');
    click('#drillsTl [data-k="run:one:p1"]');
    frames(1);
    expect($('#nextCard').textContent).not.toContain('【');
    click('#ov [data-demo]');
    let seen = '';
    for (let i = 0; i < 60 * 40 && !seen; i++) {
      frames(1);
      const t = $('#tipCard').textContent ?? '';
      if (t.includes('下一招')) seen = t;
      expect($('#nextCard').textContent).not.toContain('【');
    }
    expect(seen).toMatch(/下一招.+約 \d+ 秒後/);
    expect(seen).not.toContain('目前沒有詠唱');
  });

  it('預設收起兩側（設定）：打開時查資料面板和右欄都收起來，右欄的按鈕照常開關', async () => {
    const { applyBig, toggleSides } = await import('../src/ui/settings');
    const cfg = sim().session.cfg;
    cfg.big = true;
    applyBig(cfg, true);
    expect(document.body.classList.contains('nosides')).toBe(true);
    expect($('#ref').classList.contains('open')).toBe(false);
    expect($('#toggleSides').textContent).toBe('顯示機制提示');
    toggleSides(cfg);
    expect(document.body.classList.contains('nosides')).toBe(false);
    expect(cfg.hideSides).toBe(false);
    cfg.big = false;
    applyBig(cfg);
  });
});
