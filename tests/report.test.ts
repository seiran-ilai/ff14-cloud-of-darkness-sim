// @vitest-environment jsdom
// 錯誤回報網址：必要欄位、長度上限、特殊字元編碼；欄位 id 要和 .github/ISSUE_TEMPLATE/bug.yml 一致
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { issueUrl, issueFields, cutUrl, ISSUE_NEW, MAX_URL, FIELD_NAME, type ReportInfo } from '../src/ui/report';
import { footerHtml } from '../src/ui/sources';

const env = { ua: 'Mozilla/5.0 (Test) Chrome/130', screen: '視窗 1920×1080・螢幕 1920×1080・縮放 1' };
const base: ReportInfo = { strategy: 'zy', drill: '整段練習・P3 華容道', drillKey: 'zy:run:one:p3', al: 'A', role: 'MT', seed: 12345, page: '模擬器' };
const params = (url: string): URLSearchParams => new URL(url).searchParams;

describe('錯誤回報網址', () => {
  it('開到 GitHub 新 issue 頁，帶入版本、打法、練習、座位、種子、瀏覽器與畫面', () => {
    const url = issueUrl(base, env);
    expect(url.startsWith(`${ISSUE_NEW}?template=bug.yml&`)).toBe(true);
    const p = params(url);
    expect(p.get('title')).toBe('[錯誤回報] 整段練習・P3 華容道');
    expect(p.get('version')).toMatch(/^正式版 \d+\.\d+（\d+\.\d+\.\d+.*）$/);
    expect(p.get('strategy')).toBe('子言+MMW');
    expect(p.get('drill')).toBe('整段練習・P3 華容道（zy:run:one:p3）');
    expect(p.get('seat')).toBe('A 隊 MT');
    expect(p.get('seed')).toBe('12345');
    expect(p.get('env')).toContain('Chrome/130');
    expect(p.get('env')).toContain('1920×1080');
    expect(p.has('fails')).toBe(false);
  });

  it('欄位 id 都在 bug.yml 裡，且表單有空白的「發生什麼事／預期應該怎樣」', () => {
    const yml = readFileSync(resolve(__dirname, '../.github/ISSUE_TEMPLATE/bug.yml'), 'utf8');
    const ids = [...yml.matchAll(/^\s+id: (\w+)$/gm)].map((m) => m[1]);
    for (const k of Object.keys(FIELD_NAME)) expect(ids).toContain(k);
    expect(ids).toContain('what');
    expect(ids).toContain('expected');
    expect(yml).toContain('label: 發生什麼事');
    expect(yml).toContain('label: 預期應該怎樣');
    // 預填網址不帶這兩格（留給玩家寫）
    const p = params(issueUrl(base, env));
    expect(p.has('what')).toBe(false);
    expect(p.has('expected')).toBe(false);
  });

  it('特殊字元都有編碼（&、#、?、換行、空白、中文不會破壞網址）', () => {
    const info = { ...base, drill: 'A&B #1 ?x=1 100%', fails: ['01:23 波動球：站錯 & 太慢 #2'] };
    const url = issueUrl(info, env);
    expect(url).not.toMatch(/[\s#]/);
    expect(url.slice(ISSUE_NEW.length + 1).split('&').every((kv) => /^[\w]+=[A-Za-z0-9%\-_.!~*'()]*$/.test(kv))).toBe(true);
    const p = params(url);
    expect(p.get('drill')).toBe('A&B #1 ?x=1 100%（zy:run:one:p3）');
    expect(p.get('fails')).toBe('- 01:23 波動球：站錯 & 太慢 #2');
  });

  it('失誤太多時網址不超過上限，清單從後面截斷並註明', () => {
    const fails = Array.from({ length: 400 }, (_, i) => `0${i % 9}:00 第 ${i + 1} 個失誤：站在恐懼之雲的十字範圍裡（應該去橫向突出格）`);
    const url = issueUrl({ ...base, fails }, env);
    expect(url.length).toBeLessThanOrEqual(MAX_URL);
    const f = params(url).get('fails')!;
    expect(f.startsWith('- 00:00 第 1 個失誤')).toBe(true);
    expect(f).toContain('共 400 筆');
    // 必要欄位仍在
    for (const k of ['version', 'strategy', 'drill', 'seat', 'seed', 'env']) expect(params(url).get(k)).toBeTruthy();
  });

  it('不得不截斷網址時，不切斷 %XX 編碼（每個參數都能完整解碼）', () => {
    // 練習名稱長到失誤清單刪光、UA 截短之後還是超過上限
    const url = issueUrl({ ...base, drill: '暗之刃'.repeat(1200) }, env);
    expect(url.length).toBeLessThanOrEqual(MAX_URL);
    expect(url).not.toMatch(/%[0-9A-F]?$/);
    expect(() => url.split('&').forEach((kv) => decodeURIComponent(kv))).not.toThrow();
    // 任何截斷位置都一樣
    const full = `${ISSUE_NEW}?title=${encodeURIComponent('中文 A&B 100%')}`;
    for (let n = ISSUE_NEW.length + 8; n <= full.length; n++) {
      const u = cutUrl(full, n);
      expect(u.length).toBeLessThanOrEqual(n);
      expect(() => decodeURIComponent(u)).not.toThrow();
    }
  });

  it('沒有座位、種子時寫「—」；不帶 HTML 標籤', () => {
    const p = params(issueUrl({ strategy: 'idyll', fails: ['<b>01:00</b> 核爆'] }, env));
    expect(p.get('seat')).toBe('—');
    expect(p.get('seed')).toBe('—');
    expect(p.get('fails')).toBe('- 01:00 核爆');
    expect(issueFields({ strategy: 'idyll' }, env).map(([k]) => k)).toEqual(['version', 'strategy', 'drill', 'seat', 'seed', 'env']);
  });

  it('頁尾：回報按鈕、Threads 替代、製作者在同一塊；版權那行只有版權；打法寫成文字', () => {
    document.body.innerHTML = `<footer id="foot">${footerHtml('zy')}</footer>`;
    const rep = document.querySelector('#foot .frep')!;
    expect(rep.querySelector('a[data-report]')!.textContent).toBe('回報錯誤');
    expect(rep.textContent).toContain('沒有 GitHub 帳號？到 Threads 留言');
    expect(rep.textContent).toContain('製作 @ilainosu.ffxiv');
    expect(document.querySelector('#foot .fstrat')!.textContent).toBe('目前打法：子言+MMW');
    const legal = document.querySelector('#foot .flegal')!.textContent!;
    expect(legal).toContain('© SQUARE ENIX');
    expect(legal).not.toContain('ilainosu');
    expect(document.querySelector('#foot')!.textContent).not.toContain('發現問題歡迎回報');
    expect(document.querySelectorAll('#foot a[data-report]').length).toBe(1);
  });
});
