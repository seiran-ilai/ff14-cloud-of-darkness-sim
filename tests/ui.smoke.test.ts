// @vitest-environment jsdom
// UI 冒煙測試：載入真正的 index.html 與 main.ts，手動推進 requestAnimationFrame，確認 DOM 接線無誤
import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

let rafCb: FrameRequestCallback | null = null;
let now = 0;
const frames = (n: number): void => { for (let i = 0; i < n; i++) { now += 1000 / 60; const cb = rafCb; rafCb = null; cb?.(now); } };
const key = (type: 'keydown' | 'keyup', code: string, k = ''): void => { window.dispatchEvent(new KeyboardEvent(type, { code, key: k, bubbles: true })); };

function stubCtx(): unknown {
  const fn: unknown = new Proxy(function () { /* noop */ }, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : fn), apply: () => fn, set: () => true });
  return fn;
}

beforeAll(async () => {
  const html = readFileSync(resolve(__dirname, '../index.html'), 'utf8');
  document.body.innerHTML = html.slice(html.indexOf('<body>') + 6, html.indexOf('<script type="module"'));
  HTMLCanvasElement.prototype.getContext = (() => stubCtx()) as never;
  window.requestAnimationFrame = (cb) => { rafCb = cb; return 1; };
  performance.now = () => now;
  await import('../src/main');
});

describe('UI 冒煙測試', () => {
  it('初始畫面：練習項目、技能列、說明、準備畫面', () => {
    expect(document.querySelectorAll('#drillsMode [data-mode]').length).toBe(4); // 單一階段／連續／單一機制／隨機
    expect(document.getElementById('drillsOne')!.hidden).toBe(true); // 方式下面只留一列：階段
    // 階段列：P1、P2／P4、時間軸 1、時間軸 2、P3（時間軸 1／2 在魔法陣後面，不在機制列）
    expect([...document.querySelectorAll('#drillsTl .drill')].map((b) => b.textContent)).toEqual(['P1 開場', 'P2／P4 魔法陣', '時間軸 1', '時間軸 2', 'P3 華容道']);
    expect(document.querySelector('#drillsOne [data-k="tl1"]')).toBeNull();
    expect(document.querySelectorAll('#drillsOne .drill').length).toBeGreaterThan(5);
    expect(document.querySelectorAll('#bar .slot').length).toBe(5);
    expect(document.getElementById('brief')!.textContent).toContain('單一階段・P1 開場');
    expect(document.querySelectorAll('#ov [data-mode]').length).toBe(2);
    frames(120);
    expect(document.querySelector('#ov [data-mode]')).not.toBeNull(); // 沒按開始就不會倒數
  });

  it('隨機練習：勾選樹、取消一個階段', () => {
    (document.querySelector('#drillsMode [data-mode="rand"]') as HTMLButtonElement).click();
    expect(document.getElementById('rTree')).not.toBeNull();
    expect(document.querySelectorAll('#rMins .chip').length).toBe(5);
    const p3 = document.querySelector('#rTree [data-ph="p3"]') as HTMLInputElement;
    expect(p3.checked).toBe(true);
    p3.checked = false;
    p3.dispatchEvent(new Event('change', { bubbles: true }));
    expect((document.querySelector('#rTree [data-ph="p3"]') as HTMLInputElement).checked).toBe(false);
    expect(document.getElementById('brief')!.textContent).toContain('隨機練習');
    // 單一機制：階段列收起，換成兩列機制按鈕，並選好一個機制
    (document.querySelector('#drillsMode [data-mode="mech"]') as HTMLButtonElement).click();
    expect(document.getElementById('drillsTl')!.hidden).toBe(true);
    expect(document.getElementById('drillsOne')!.hidden).toBe(false);
    expect(document.querySelector('#drillsMode [data-mode="mech"]')!.getAttribute('aria-checked')).toBe('true');
    expect(document.querySelectorAll('#drillsOne .drill[aria-pressed="true"], #drillsP2 .drill[aria-pressed="true"]').length).toBe(1);
    // 回到連續模式（後面的測試用）
    (document.querySelector('#drillsMode [data-mode="cont"]') as HTMLButtonElement).click();
    expect(document.getElementById('brief')!.textContent).toContain('連續・從 P1 開場 開始');
    (document.querySelector('#drillsMode [data-mode="one"]') as HTMLButtonElement).click();
  });

  it('按開始後倒數、開打，移動與技能有效、HUD 更新', () => {
    (document.querySelector('#ov [data-mode="stop"]') as HTMLButtonElement).click();
    expect(document.querySelector('#ov .count')).not.toBeNull();
    frames(200);
    expect(document.getElementById('ov')!.hidden).toBe(true);
    expect(document.getElementById('tr')!.textContent).toContain('時間');
    key('keydown', 'Digit1', '1');
    key('keydown', 'KeyD', 'd');
    frames(30);
    key('keyup', 'KeyD', 'd');
    expect(document.getElementById('status')!.textContent).toContain('疾跑');
    expect(document.querySelector('.slot[data-i="0"] .cd')!.hasAttribute('hidden')).toBe(false);
  });

  it('Esc 暫停／繼續、設定視窗開關', () => {
    key('keydown', 'Escape');
    expect(document.querySelector('#ov h2')!.textContent).toBe('暫停');
    key('keydown', 'Escape');
    expect(document.getElementById('ov')!.hidden).toBe(true);
    (document.getElementById('openSet') as HTMLButtonElement).click();
    expect(document.getElementById('modal')!.hidden).toBe(false);
    expect(document.querySelectorAll('#acts .act').length).toBe(5);
    (document.getElementById('closeSet') as HTMLButtonElement).click();
    expect(document.getElementById('modal')!.hidden).toBe(true);
  });

  it('切換單一機制並以示範模式跑完到結算', () => {
    (document.querySelector('[data-k="petrify"]') as HTMLButtonElement).click();
    expect(document.getElementById('brief')!.textContent).toContain('超石化');
    (document.querySelector('#ov [data-demo]') as HTMLButtonElement).click();
    frames(60 * 12);
    expect(document.querySelector('#ov .ocard h2')!.textContent).toContain('示範結束');
    expect(document.querySelectorAll('#ov .checks li').length).toBeGreaterThan(0);
  });

  it('收起／顯示右欄（右欄的按鈕）', () => {
    const b = document.getElementById('toggleSides') as HTMLButtonElement;
    b.click();
    expect(document.body.classList.contains('nosides')).toBe(true);
    expect(b.textContent).toBe('顯示機制提示');
    b.click();
    expect(document.body.classList.contains('nosides')).toBe(false);
    expect(b.textContent).toBe('收起');
  });

  it('點判定可回放，Esc 回到結算', () => {
    (document.querySelector('#ov [data-ck="0"]') as HTMLButtonElement).click();
    expect(document.getElementById('rp')!.hidden).toBe(false);
    frames(120);
    expect(document.getElementById('rpTime')!.textContent).toContain('秒');
    key('keydown', 'Escape');
    expect(document.getElementById('rp')!.hidden).toBe(true);
    expect(document.querySelector('#ov .ocard')).not.toBeNull();
  });

  it('鏡頭切換、時間軸從中途開始', () => {
    (document.getElementById('openSet') as HTMLButtonElement).click();
    (document.querySelector('#setCam [data-v="follow"]') as HTMLButtonElement).click();
    (document.getElementById('closeSet') as HTMLButtonElement).click();
    frames(240);
    // 時間軸 1／2 在階段列（單一階段）
    (document.querySelector('#drillsMode [data-mode="one"]') as HTMLButtonElement).click();
    (document.querySelector('#drillsTl [data-k="tl1"]') as HTMLButtonElement).click();
    const from = [...document.querySelectorAll<HTMLButtonElement>('#seq [data-from]')].find((b) => b.textContent!.includes('超石化'))!;
    from.click();
    // 點時間軸直接倒數（不回準備卡）；起點寫招式時間，和時間軸那一列一樣
    expect(document.querySelector('#ov .count')).not.toBeNull();
    const at = from.querySelector('span')!.textContent!;
    expect(document.getElementById('ov')!.textContent).toContain(`從 ${at} 超石化開始（提前 2 秒進場）`);
    expect(document.getElementById('seqCard')!.textContent).toContain(`目前從 ${at} 超石化開始`);
    frames(60 * 6);
    expect(document.getElementById('castN')!.textContent).toBe('超石化');
  });
  it('圖示：狀態列、技能列用遊戲圖示；時間軸、詠唱條沒有圖示的招式不放文字方塊', () => {
    expect(document.querySelectorAll('#bar .slot img').length).toBe(5);
    expect(document.querySelector<HTMLImageElement>('#bar .slot[data-i="0"] img')!.getAttribute('src')).toBe('icons/104.png');
    // 時間軸每列：招式名（.seqn）前面只可能是遊戲圖示（img）
    const extra = [...document.querySelectorAll('#seq .seql > :not(.seqn)')];
    expect(document.querySelectorAll('#seq .seql').length).toBe(document.querySelectorAll('#seq li').length);
    expect(extra.filter((e) => !e.matches('img.gicon'))).toEqual([]);
    // 詠唱條（超石化）：王招式沒有遊戲圖示，名稱前面不留空位
    expect(document.getElementById('castB')!.innerHTML).toBe('');
    expect(document.getElementById('castB')!.hidden).toBe(true);
    // 大字提示和詠唱條在同一欄（詠唱條下方），不疊在畫面中間
    expect(document.getElementById('alert')!.parentElement!.id).toBe('hudTop');
  });

  it('名詞標示：說明卡有標示，點一下打開圖鑑並跳到那一筆', () => {
    const tm = document.querySelector<HTMLElement>('#brief .tm-boss')!;
    expect(tm).not.toBeNull();
    // jsdom 沒有 matchMedia（當成觸控）：第一次點顯示小卡，第二次點打開圖鑑
    tm.click();
    expect(document.getElementById('tmTip')!.hidden).toBe(false);
    expect(document.getElementById('tmTip')!.textContent).toContain(tm.textContent!.trim());
    tm.click();
    const gl = document.getElementById('gloss')!;
    expect(gl.hidden).toBe(false);
    expect(document.querySelector('#glossList .glitem.hl')!.getAttribute('data-id')).toBe(tm.dataset.t);
    (document.getElementById('glossClose') as HTMLButtonElement).click();
    expect(gl.hidden).toBe(true);
  });

  it('圖鑑：快捷鍵 /、搜尋、分類篩選、Esc 關閉', () => {
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: '/', code: 'Slash', bubbles: true }));
    const gl = document.getElementById('gloss')!;
    expect(gl.hidden).toBe(false);
    const q = document.getElementById('glossQ') as HTMLInputElement;
    q.value = '核爆';
    q.dispatchEvent(new Event('input'));
    expect(document.querySelector('#glossList .glitem b')!.textContent).toBe('火光');
    q.value = '';
    q.dispatchEvent(new Event('input'));
    (document.querySelector('#glossF [data-f="status"]') as HTMLButtonElement).click();
    const items = [...document.querySelectorAll('#glossList .glitem')];
    expect(items.length).toBeGreaterThan(5);
    expect(items.every((x) => x.querySelector('.gmeta')!.textContent!.startsWith('狀態'))).toBe(true);
    expect(items.every((x) => x.querySelector('img.gicon'))).toBe(true);
    (document.querySelector('#glossF [data-f="all"]') as HTMLButtonElement).click();
    q.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true }));
    expect(gl.hidden).toBe(true);
    expect(document.getElementById('ov')!.querySelector('h2')?.textContent).not.toBe('暫停');
  });

  it('圖鑑：設定視窗開著或正在改鍵時，/ 不開圖鑑', () => {
    const modal = document.getElementById('modal')!, gl = (): HTMLElement | null => document.getElementById('gloss');
    modal.hidden = false;
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: '/', code: 'Slash', bubbles: true }));
    expect(gl()?.hidden ?? true).toBe(true);
    modal.hidden = true;
  });
});
