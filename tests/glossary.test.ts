// 詞庫：名詞標示（分類、只標第一次）、圖鑑搜尋、圖示檔存在且在建置輸出裡
import { describe, it, expect } from 'vitest';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { GLOSSARY, markTerms, richText, searchGlossary, glossByName, glossIn } from '../src/core/glossary';
import { mechInfoHtml } from '../src/drills/mechinfo';

const ids = (html: string): string[] => [...html.matchAll(/data-t="([^"]+)"/g)].map((m) => m[1]);
const cls = (html: string, name: string): string | undefined => new RegExp(`<span class="tm (tm-[a-z]+)" data-t="[^"]+" tabindex="0">(?:<img[^>]*>)?${name}</span>`).exec(html)?.[1];

describe('名詞標示', () => {
  it('依分類加上 class（小卡用，不帶樣式）；內文不放圖示', () => {
    const h = markTerms('火光之後是三重暗之戰技，身上有暗之擁抱，用插言打斷，站十字路口格');
    expect(cls(h, '火光')).toBe('tm-boss');
    expect(cls(h, '三重暗之戰技')).toBe('tm-add');
    expect(cls(h, '暗之擁抱')).toBe('tm-status');
    expect(cls(h, '插言')).toBe('tm-skill');
    expect(cls(h, '十字路口格')).toBe('tm-pos');
    expect(h).not.toContain('<img');
  });

  it('同一段只標第一次；俗稱和官方名算同一個', () => {
    const h = richText('<p>火光點名後，火光落下</p><p>核爆</p>');
    expect(h).toContain('（俗稱核爆）');
    expect(ids(h).filter((x) => x === glossByName('火光')!.id)).toHaveLength(1);
    // 不同段落（各自呼叫）各標一次
    expect(ids(markTerms('火光') + markTerms('火光'))).toHaveLength(2);
  });

  it('長的名稱優先、不拆開；摘要／連結／按鈕裡不標示', () => {
    expect(ids(markTerms('附魔超勁風'))).toEqual([glossByName('附魔超勁風')!.id]);
    expect(ids(markTerms('小王暗之氾濫'))).toEqual(['add-flood']);
    expect(markTerms('<summary>火光</summary><a href="#">火光</a><button>火光</button>')).not.toContain('class="tm');
    expect(markTerms('<a title="火光">x</a>')).toBe('<a title="火光">x</a>');
    // 摘要不標，內文第一次出現才標
    const mi = mechInfoHtml('火光');
    expect(mi).toContain('<summary>火光<span class="tcom">（俗稱核爆）</span></summary>');
    // 內文第一次出現就標（重點 <b> 裡的不標）
    expect(mechInfoHtml('超賦')).toMatch(/<\/summary>.*class="tm tm-/s);
  });

  it('時間軸圖示：取文字裡第一個招式', () => {
    expect(glossIn('三重暗之戰技（小王）')?.cat).toBe('add');
    expect(glossIn('暗之氾濫（小王，打斷）')?.cat).toBe('add');
    expect(glossIn('正側跳躍波動砲（小王）')?.cat).toBe('add');
  });
});

describe('圖鑑搜尋', () => {
  const first = (q: string): string | undefined => searchGlossary(q)[0]?.name;
  it('官方名、俗稱、英文名都找得到同一筆', () => {
    expect(first('火光')).toBe('火光');
    expect(first('核爆')).toBe('火光');
    expect(first('flare')).toBe('火光');
    expect(first('Deadly Embrace')).toBe('暗之擁抱');
    expect(first('超賦風')).toBe('附魔超勁風');
  });
  it('單字搜尋：「石」出石化與超石化', () => {
    const names = searchGlossary('石').map((g) => g.name);
    expect(names).toContain('石化');
    expect(names).toContain('超石化');
  });
  it('分類篩選', () => {
    expect(searchGlossary('', 'status').every((g) => g.cat === 'status')).toBe(true);
    expect(searchGlossary('', 'add').map((g) => g.name)).toContain('磔殺');
    expect(searchGlossary('', 'skill').map((g) => g.name)).toEqual(expect.arrayContaining(['疾跑', '插言', '親疏自行', '沉穩詠唱']));
  });
  it('詞條 id 不重複；狀態與技能都有圖示，王與小王招式沒有（遊戲裡是同一個通用圖示）', () => {
    expect(new Set(GLOSSARY.map((g) => g.id)).size).toBe(GLOSSARY.length);
    GLOSSARY.filter((g) => g.cat === 'boss' || g.cat === 'add' || g.cat === 'pos').forEach((g) => expect(g.icon, g.name).toBeUndefined());
    GLOSSARY.filter((g) => g.cat === 'status' || g.cat === 'skill').forEach((g) => expect(g.icon, g.name).toBeTruthy());
  });
});

describe('圖示檔', () => {
  const root = resolve(__dirname, '..');
  const used = [...new Set([...GLOSSARY.map((g) => g.icon).filter((x): x is number => !!x), 104, 822, 869, 808, 3467, 2577, 214242, 215284, 215002, 215001, 215004, 215530, 210101, 213915, 210452])];
  it('用到的圖示都存在 public/icons/', () => {
    used.forEach((id) => expect(existsSync(join(root, 'public/icons', `${id}.png`)), `${id}.png`).toBe(true));
  });
  it('建置輸出（dist）裡也有圖示', async () => {
    const out = mkdtempSync(join(tmpdir(), 'cod-build-'));
    try {
      const { build } = await import('vite');
      await build({ root, configFile: join(root, 'vite.config.ts'), logLevel: 'silent', build: { outDir: out, emptyOutDir: true } });
      used.forEach((id) => expect(existsSync(join(out, 'icons', `${id}.png`)), `dist/icons/${id}.png`).toBe(true));
    } finally {
      rmSync(out, { recursive: true, force: true });
    }
  });
});

describe('說明卡版面與俗稱括號', () => {
  it('舊格式說明：沒包段落的文字先包 span 再加標示；流程項目不再額外包（.flow li 已經不是 grid）', async () => {
    const { wrapLoose, richBlock } = await import('../src/core/glossary');
    expect(wrapLoose('<ol class="flow"><li>先<b>A</b>再B</li></ol>')).toBe('<ol class="flow"><li>先<b>A</b>再B</li></ol>');
    expect(wrapLoose('開頭<b>粗</b>字<p>段落</p>結尾')).toBe('<span class="bline">開頭<b>粗</b>字</span><p>段落</p><span class="bline">結尾</span>');
    const h = richBlock('<ol class="flow"><li>三重暗之戰技：記住順序</li></ol>');
    expect(h).toMatch(/^<ol class="flow"><li><span class="tm /);
  });
  it('重點（<b>）裡的字不疊名詞標示', async () => {
    const { markTerms } = await import('../src/core/glossary');
    expect(markTerms('<b>火光</b>之後')).not.toContain('class="tm');
  });
  it('官方名後面已經有括號：不疊兩組括號', async () => {
    const { annotate } = await import('../src/core/names');
    expect(annotate('火光（每隊伍點 1 人）')).toBe('火光（俗稱核爆）：每隊伍點 1 人');
    expect(annotate('火光（先躲）再站好')).toBe('火光（俗稱核爆；先躲）再站好');
    expect(annotate('火光（俗稱核爆）')).toBe('火光（俗稱核爆）');
    expect(annotate('火光站好')).toBe('火光（俗稱核爆）站好');
  });
  it('句尾看整句：後面緊接粗體等行內標記仍算句中；句號、區塊結束算句尾', async () => {
    const { annotate } = await import('../src/core/names');
    expect(annotate('火光（先躲）<b>再站好</b>')).toBe('火光（俗稱核爆；先躲）<b>再站好</b>');
    expect(annotate('<li>火光（每隊伍點 1 人）</li><li>下一項</li>')).toBe('<li>火光（俗稱核爆）：每隊伍點 1 人</li><li>下一項</li>');
    expect(annotate('火光（每隊伍點 1 人）。之後散開')).toBe('火光（俗稱核爆）：每隊伍點 1 人。之後散開');
    expect(annotate('火光（每隊伍點 1 人）<b></b>')).toBe('火光（俗稱核爆）：每隊伍點 1 人<b></b>');
  });
  it('黑暗神聖的預兆不再括號套括號', async () => {
    const { mechInfoHtml } = await import('../src/drills/mechinfo');
    const txt = mechInfoHtml('黑暗神聖').replace(/<[^>]+>/g, '');
    expect(txt).not.toMatch(/（[^）]*（/);
  });
});
