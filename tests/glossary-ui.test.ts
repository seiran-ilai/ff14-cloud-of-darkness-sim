// @vitest-environment jsdom
// 圖鑑排版（圖鑑規格 5.2）：每一筆在兩套打法下都畫得出來、三層結構、強調規則、待拆清單、合併詞條後舊名稱還找得到。
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { GLOSSARY, glossByName, searchGlossary } from '../src/core/glossary';
import { entryHtml, dice } from '../src/ui/glossary';
import { MECH_INFO } from '../src/drills/mechinfo';
import { MECH_CASES } from '../src/drills/mechcases';
import { ZY_HOW, ZY_CASES } from '../src/drills/zyinfo';
import type { Strategy } from '../src/core/strategy';

/** 詞條總數寫死：一變就要有人確認（合併「角落格」到「十字路口格」後 64 → 63；加阿托莫斯 63 → 64；加新手名詞 9 條 64 → 73） */
const COUNT = 73;
const STRATS: Strategy[] = ['idyll', 'zy'];
const text = (h: string): string => h.replace(/<[^>]+>/g, '');

function render(s: Strategy): HTMLElement {
  const box = document.createElement('div');
  box.innerHTML = GLOSSARY.map((g) => entryHtml(g, s, true)).join('');
  return box;
}

describe('圖鑑：每一筆都畫得出來', () => {
  it(`詞條總數 ${COUNT}`, () => { expect(GLOSSARY.length).toBe(COUNT); });

  for (const s of STRATS) it(`${s}：每一筆都有 .glitem、摘要不是空的`, () => {
    const box = render(s);
    expect(box.querySelectorAll('.glitem').length).toBe(GLOSSARY.length);
    box.querySelectorAll('.glitem').forEach((it) => expect(it.querySelector('.gshort')!.textContent!.trim()).not.toBe(''));
  });

  for (const s of STRATS) it(`${s}：王招式、小王招式、有 mech 的狀態一定有處理區（情況表或 how）`, () => {
    const box = render(s), bad: string[] = [];
    GLOSSARY.filter((g) => g.cat === 'boss' || g.cat === 'add' || (g.cat === 'status' && g.mech)).forEach((g) => {
      const sec = box.querySelector(`#g-${CSS.escape(g.id)} .gsec`);
      if (!sec || !(sec.querySelector('dl.gcases') || sec.querySelector('.ghow'))) bad.push(g.name);
    });
    expect(bad).toEqual([]);
  });

  it('「子言+MMW 專用」只出現在子言打法、且只標子言有改的招式', () => {
    expect(render('idyll').querySelectorAll('.gzy').length).toBe(0);
    const zy = render('zy');
    expect(zy.querySelector('#g-a-fear .gzy, [id^="g-a-"] .gzy')).not.toBeNull();
    const marked = [...zy.querySelectorAll('.glitem')].filter((x) => x.querySelector('.gzy')).map((x) => x.querySelector('.gnames b')!.textContent);
    expect(marked).toContain('恐懼之雲');
    expect(marked).not.toContain('暗之刃');
  });
});

describe('圖鑑：內容規則', () => {
  for (const s of STRATS) it(`${s}：摘要和細節第一句不重複（Dice < 0.5）`, () => {
    const box = render(s), bad: string[] = [];
    box.querySelectorAll('.glitem').forEach((it) => {
      const first = it.querySelector('details.gmore li');
      if (first && !first.textContent!.startsWith('預兆：') && dice(it.querySelector('.gshort')!.textContent!, first.textContent!) >= 0.5) bad.push(it.querySelector('.gnames b')!.textContent!);
    });
    expect(bad).toEqual([]);
  });

  for (const s of STRATS) it(`${s}：摘要和細節沒有粗體；沒有「名詞」`, () => {
    const box = render(s);
    expect(box.querySelectorAll('.gshort b, details.gmore b').length).toBe(0);
    const names = GLOSSARY.map((g) => g.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
    expect(box.textContent!.match(new RegExp(`「(${names})」`, 'g')) ?? []).toEqual([]);
  });

  for (const s of STRATS) it(`${s}：情況表最多 4 列、每個做法 60 字內、dl 裡只有 dt／dd`, () => {
    const box = render(s), bad: string[] = [];
    box.querySelectorAll('dl.gcases').forEach((dl) => {
      const who = dl.closest('.glitem')!.querySelector('.gnames b')!.textContent;
      if (dl.querySelectorAll('dd').length > 4) bad.push(`${who}：超過 4 列`);
      dl.querySelectorAll('dd').forEach((dd) => { if (dd.textContent!.length > 60) bad.push(`${who}：${dd.textContent}`); });
      dl.childNodes.forEach((n) => { if (n.nodeType === 3 ? n.textContent!.trim() : !['DT', 'DD'].includes((n as Element).tagName)) bad.push(`${who}：dl 裡有其他東西`); });
    });
    expect(bad).toEqual([]);
  });

  it('待拆清單：how 有兩個以上「→」或「；」的招式都要有情況表', () => {
    const many = (h: string): boolean => (text(h).match(/→|；/g) ?? []).length >= 2;
    const todo = [
      ...Object.entries(MECH_INFO).filter(([k, m]) => many(m.how) && !MECH_CASES[k]).map(([k]) => `イディル改：${k}`),
      ...Object.entries(ZY_HOW).filter(([k, h]) => many(h) && !ZY_CASES[k]).map(([k]) => `子言+MMW：${k}`),
    ];
    expect(todo).toEqual([]);
  });

  it('子言改寫 how 的招式都有子言的情況表', () => {
    expect(Object.keys(ZY_HOW).filter((k) => !ZY_CASES[k])).toEqual([]);
  });
});

describe('圖鑑：合併詞條後舊名稱還找得到', () => {
  const { names } = JSON.parse(readFileSync(resolve(__dirname, 'fixtures/gloss-names.json'), 'utf8')) as { names: string[] };
  it(`${names.length} 個舊名稱都查得到、搜得到`, () => {
    const bad = names.filter((n) => !glossByName(n) || !searchGlossary(n).some((g) => g === glossByName(n)));
    expect(bad).toEqual([]);
  });
  it('角落格併進十字路口格；圖鑑標題列只放真的遊戲圖示，沒有圖示的不放文字方塊', () => {
    expect(glossByName('角落格')!.name).toBe('十字路口格');
    expect(GLOSSARY.filter((g) => g.name === '角落格')).toHaveLength(0);
    GLOSSARY.forEach((g) => expect(entryHtml(g), g.name).toMatch(g.icon ? /<div class="ghd"><img class="gicon [^>]*><div class="gnames">/ : /<div class="ghd"><div class="gnames">/));
  });
});
