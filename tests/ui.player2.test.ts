// @vitest-environment jsdom
// 玩家角度改版第二輪（2026-12-27）的畫面：用分享連結開啟、第一次來 Enter＝看示範、設定 Esc 關閉、座位選單的焦點、
// 紀錄卡的熟練度、結算卡的肯定與「複製這局的連結」、失誤即停不顯示紅色失誤字條、說明卡應對依座位
import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { GameState } from '../src/game/state';
import type { Session } from '../src/game/session';

let rafCb: FrameRequestCallback | null = null;
let now = 0;
const frames = (n: number): void => { for (let i = 0; i < n; i++) { now += 1000 / 60; const cb = rafCb; rafCb = null; cb?.(now); } };
const $ = (s: string): HTMLElement | null => document.querySelector<HTMLElement>(s);
const click = (s: string): void => { const el = $(s); if (!el) throw new Error(`找不到 ${s}`); el.click(); };
const key = (code: string, target: EventTarget = window): void => { target.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true })); };
const sim = (): { G: GameState; session: Session } => (window as unknown as { __sim: { G: GameState; session: Session } }).__sim;
const copied: string[] = [];

function stubCtx(): unknown {
  const fn: unknown = new Proxy(function () { /* noop */ }, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : fn), apply: () => fn, set: () => true });
  return fn;
}

beforeAll(async () => {
  localStorage.clear();
  // 別人分享的連結：子言 P3 恐懼之雲單練、B 隊 H1、種子 4242
  history.replaceState(null, '', '/index.html?strategy=zy&drill=p3fear&al=B&role=H1&seed=4242');
  const html = readFileSync(resolve(__dirname, '../index.html'), 'utf8');
  document.body.innerHTML = html.slice(html.indexOf('<body>') + 6, html.indexOf('<script type="module"'));
  HTMLCanvasElement.prototype.getContext = (() => stubCtx()) as never;
  window.requestAnimationFrame = (cb) => { rafCb = cb; return 1; };
  performance.now = () => now;
  Object.defineProperty(navigator, 'clipboard', { value: { writeText: (t: string) => { copied.push(t); return Promise.resolve(); } }, configurable: true });
  await import('../src/main');
  for (let i = 0; i < 100 && !(window as unknown as { __sim?: unknown }).__sim; i++) await new Promise((r) => setTimeout(r, 20));
});

describe('用分享連結打開', () => {
  it('停在同一局的準備卡：練習項目、打法、座位、種子照連結，不開第一次來的座位選單', () => {
    const { G, session } = sim();
    expect(session.cfg.drill).toBe('zy:p3fear');
    expect(session.cfg.strategy).toBe('zy');
    expect([session.cfg.al, session.cfg.role]).toEqual(['B', 'H1']);
    expect(G.rng.seed).toBe(4242);
    expect(G.state).toBe('ready');
    expect($('#ctrlL')!.classList.contains('popopen')).toBe(false);
    expect(location.search).toContain('seed=4242');
  });

  it('說明卡的機制說明：應對先列你這個座位（內場），其他座位收起來', () => {
    const mi = $('#brief .milist')!;
    const my = mi.querySelector('.myhow')!;
    expect(my.textContent).toContain('你（B 隊 H1・內場・西南角）');
    expect(my.textContent).toContain('內場');
    expect(my.textContent).not.toContain('外場');
    expect(mi.querySelector('details.allhow summary')!.textContent).toBe('全部座位的寫法');
  });

  it('第一次來（還沒看過示範）在準備卡按 Enter＝看示範（同一局）；之後開新局就把分享參數拿掉', () => {
    (document.activeElement as HTMLElement | null)?.blur();
    key('Enter');
    expect(sim().G.auto).toBe(true);
    expect(sim().G.rng.seed).toBe(4242);
    expect(location.search).toBe('?strategy=zy');
  });
});

describe('設定、座位選單', () => {
  it('設定視窗按 Esc 關閉；改鍵中按 Esc 只取消改鍵', () => {
    click('#openSet');
    expect($('#modal')!.hidden).toBe(false);
    click('#acts [data-cap="0"]');
    key('Escape');
    expect($('#modal')!.hidden).toBe(false);
    expect($('#acts [data-cap="0"]')!.textContent).not.toBe('請按鍵…');
    key('Escape');
    expect($('#modal')!.hidden).toBe(true);
  });

  it('用鍵盤在座位選單選隊伍：選單還開著，焦點留在選單裡剛選的那顆', () => {
    sim().session.newGame();
    click('#seatBtn');
    expect($('#ctrlL')!.classList.contains('popopen')).toBe(true);
    const b = $('#alSeg [data-v="C"]')!;
    b.focus();
    b.click();
    expect(sim().session.cfg.al).toBe('C');
    expect($('#ctrlL')!.classList.contains('popopen')).toBe(true);
    expect(document.activeElement).toBe($('#alSeg [data-v="C"]'));
    key('Escape');
    expect($('#ctrlL')!.classList.contains('popopen')).toBe(false);
  });
});

describe('紀錄卡與結算卡', () => {
  it('失誤即停：失誤卡有「複製這局的連結」，舞台下方的紅色失誤字條拿掉；紀錄卡變成練習中', async () => {
    const { session } = sim();
    session.cfg.failMode = 'stop';
    session.restart(4242);
    const G = sim().G;
    for (let i = 0; i < 120 * 60 && G.state !== 'end'; i++) session.step(1 / 120);
    expect(G.stopCheck).toBeTruthy();
    frames(2);
    expect($('#toast')!.innerHTML).toBe('');
    expect($('#ov [data-share]')!.textContent).toBe('複製這局的連結');
    expect($('#sMastery .mk')!.textContent).toBe('練習中');
    expect($('#sBest')!.textContent).toBe('0');
    click('#ov [data-share]');
    await new Promise((r) => setTimeout(r, 0));
    expect($('#ov [data-share]')!.textContent).toBe('已複製');
    const u = new URL(copied.pop()!);
    expect(Object.fromEntries(u.searchParams)).toMatchObject({ strategy: 'zy', drill: 'p3fear', al: 'C', role: 'H1', seed: '4242' });
  });

  it('破了最佳連續成功：結算卡寫一句肯定；練習選單的按鈕標出熟練度', async () => {
    const { session } = sim();
    const { recordDrill } = await import('../src/game/stats');
    const { renderOverlay } = await import('../src/ui/overlay');
    recordDrill(session.cfg.drill, true);
    session.newGame(false, 4242);
    const G = sim().G;
    G.state = 'end';
    G.result = { ok: true } as GameState['result'];
    session.lastRecord = recordDrill(session.cfg.drill, true);
    renderOverlay(session);
    expect($('#ov .endpraise')!.textContent).toBe('連續成功 2 次，刷新你的最佳紀錄（之前最多 1 次）。');
    expect($('#ov [data-share]')).not.toBeNull();

    const { renderStats } = await import('../src/ui/topbar');
    renderStats(session);
    expect($('#sBest')!.textContent).toBe('2');
    expect($('#sMastery')!.textContent).toContain('最近 3 局');
    expect($('#sMastery .rdots')!.querySelectorAll('i.y').length).toBe(2);
    expect($(`#drillRows .drill[data-k="zy:p3fear"]`)!.dataset.mk).toBe('learning');
  });
});
