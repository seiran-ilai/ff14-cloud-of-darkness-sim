// @vitest-environment jsdom
// 版本標示：網站只有正式版，頁首／標題顯示「正式版 v版本號」，不再有「測試版」與抓 BUG 的說明
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { APP_VERSION, RELEASE_LABEL, applyVersion } from '../src/core/version';
import { footerHtml } from '../src/ui/sources';

const pkg = JSON.parse(readFileSync(resolve(__dirname, '../package.json'), 'utf8')) as { version: string };

describe('版本標示', () => {
  it('版本號從 package.json 注入', () => {
    expect(pkg.version).toBe('1.0.0');
    expect(APP_VERSION).toBe(pkg.version);
    expect(RELEASE_LABEL).toBe('正式版 1.0');
  });
  for (const page of ['index.html', 'guide.html']) {
    it(`${page}：標題是正式版、沒有測試版與抓 BUG 說明、頁首填入版本號`, () => {
      const html = readFileSync(resolve(__dirname, '..', page), 'utf8');
      expect(html).not.toContain('測試版');
      expect(html).not.toContain('betanote');
      // 靜態標題（JS 載入前、分享預覽）也寫版號，和 RELEASE_LABEL 一致；改版號時記得一起改
      expect(html).toMatch(new RegExp(`<title>[^<]*（${RELEASE_LABEL}）</title>`));
      // 回報入口在頁尾（回報錯誤按鈕＋ Threads 替代），頁首不放
      expect(html).not.toContain('reportnote');
      expect(footerHtml('idyll')).toContain('data-report');
      expect(footerHtml('idyll')).not.toContain('發現問題歡迎回報');
      document.body.innerHTML = html.slice(html.indexOf('<body>') + 6, html.indexOf('<script type="module"'));
      applyVersion();
      expect(document.getElementById('ver')!.textContent).toBe('正式版 1.0');
      expect(document.getElementById('ver')!.textContent).not.toMatch(/beta|v\d/);
    });
  }
});
