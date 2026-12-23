// 畫面用詞（規格 4.1、4.3）：會出現在畫面上的字串不能有開發者用語或舊的叫法。
// 掃描 src 裡所有字串常數（去掉註解）和兩個 HTML 檔（去掉 HTML 註解）。
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { resolve, join, relative } from 'node:path';

const ROOT = resolve(__dirname, '..');
const BANNED: [string, RegExp][] = [
  ['Bot', /Bot/],
  ['錯誤即停／錯誤不停', /錯誤(即停|不停)/],
  ['教學示範', /教學示範/],
  ['右側（說明卡在左邊）', /(?<![最／])右側/],
  ['秒數寫成 40s', /\d+s[・）)]/],
  ['沒舉手／沒握刀（統一成沒舉刀那側）', /沒舉手|沒握刀/],
];

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : /\.ts$/.test(f) && f !== 'debug.ts' ? [p] : [];
  });
}

/** 去掉註解後的字串常數（'…'、"…"、`…`） */
function strings(src: string): string[] {
  const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');
  return [...code.matchAll(/'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`/g)].map((m) => m[0]);
}

describe('畫面用詞', () => {
  it('src 的字串常數', () => {
    const bad: string[] = [];
    for (const f of files(join(ROOT, 'src'))) for (const s of strings(readFileSync(f, 'utf8')))
      for (const [name, re] of BANNED) if (re.test(s)) bad.push(`${relative(ROOT, f)}：${name}：${s.slice(0, 60)}`);
    expect(bad).toEqual([]);
  });

  it('index.html、guide.html', () => {
    const bad: string[] = [];
    for (const f of ['index.html', 'guide.html']) {
      const html = readFileSync(join(ROOT, f), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
      for (const [name, re] of BANNED) if (re.test(html)) bad.push(`${f}：${name}`);
    }
    expect(bad).toEqual([]);
  });

  it('檢查本身有效：抓得到舊叫法', () => {
    expect(strings("const a = '錯誤即停'; // Bot 註解\n/* 教學示範 */ const b = `40s・`;")).toEqual(["'錯誤即停'", '`40s・`']);
  });
});
