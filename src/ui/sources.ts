// 頁尾：回報錯誤、資料來源（依目前的打法）、估計值說明三塊，最底下一行小字版權與商標聲明。
// 遊戲圖示（public/icons/，檔名＝遊戲的 Icon ID）從 XIVAPI 下載後存進專案，執行時不外連。
// 模擬器與教學頁共用。
import { STRATEGY_NAME, type Strategy } from '../core/strategy';
import { reportBtn, threadsAlt, THREADS } from './report';

interface Link { text: string; href: string }
interface Group { head: string; links: Link[] }

const L = {
  kanatan: { text: 'イディルシャイア居住區（日文原文）', href: 'https://kanatan.info/archives/38822195.html' },
  cycle: { text: 'cycleapple FF14 繁中高難攻略', href: 'https://cycleapple.github.io/xiv-tc-battle-guide/chaotic/cloud-of-darkness/' },
  sheet: { text: 'cycleapple 小抄工具', href: 'https://cycleapple.github.io/xiv-tc-battle-guide/chaotic/cloud-of-darkness-cheatsheet/' },
  zySheet: { text: 'cycleapple 小抄「子言+MMW」', href: 'https://cycleapple.github.io/xiv-tc-battle-guide/chaotic/cloud-of-darkness-cheatsheet/' },
  zyVideo: { text: 'bilibili 子言+MMW 影片（BV1KMPVeSEbr）', href: 'https://www.bilibili.com/video/BV1KMPVeSEbr' },
  wiki: { text: 'FF14 灰機 wiki', href: 'https://ff14.huijiwiki.com/' },
  nuke: { text: 'ぬけまる（日文）', href: 'https://www.youtube.com/watch?v=bY5QzWSGGrc' },
  vivi: { text: 'ViVi（中文）', href: 'https://www.youtube.com/watch?v=sEugY4mFPeQ' },
  xivapi: { text: 'XIVAPI', href: 'https://v2.xivapi.com/' },
} satisfies Record<string, Link>;

export const SOURCES: Record<Strategy, Group[]> = {
  idyll: [
    { head: '攻略（イディル改）', links: [L.kanatan, L.cycle] },
    { head: '站位小抄', links: [L.sheet] },
    { head: '機制資料', links: [L.wiki] },
    { head: '推薦影片', links: [L.nuke, L.vivi] },
    { head: '圖示', links: [L.xivapi] },
  ],
  zy: [
    { head: '華容道（P3）', links: [L.zyVideo, L.zySheet] },
    { head: '其他階段', links: [L.kanatan, L.cycle, L.sheet] },
    { head: '機制資料', links: [L.wiki] },
    { head: '推薦影片', links: [L.nuke, L.vivi] },
    { head: '圖示', links: [L.xivapi] },
  ],
};

const a = (l: Link): string => `<a href="${l.href}" target="_blank" rel="noopener">${l.text}</a>`;

/**
 * 頁尾三塊：左＝回報錯誤（GitHub）＋ Threads 替代＋製作者；中＝資料來源（標籤：連結）；右＝估計值說明。
 * 版權聲明單獨一行放最底下。資料來源依目前的打法（SOURCES[s]），所以中間小標註明「目前打法：X」。
 * extra：放在估計值說明前的補充（例如教學頁的動態圖說明）
 */
/** 版權聲明（頁尾最後一行；電腦版另外放在查資料面板「攻略」分頁的最下面） */
export const LEGAL = '© SQUARE ENIX｜FINAL FANTASY XIV 為 SQUARE ENIX 的商標。本工具為玩家自製的非官方練習工具，與 SQUARE ENIX 無關。';

export function footerHtml(s: Strategy, extra = ''): string {
  const rows = SOURCES[s].map((g) => `<dt>${g.head}</dt><dd>${g.links.map(a).join('<span class="sep">・</span>')}</dd>`).join('');
  return `<div class="fgrid">
    <section class="fblk frep" aria-label="回報錯誤"><p class="fhead">發現錯誤</p>
      <p>${reportBtn()}</p>
      <p>${threadsAlt()}</p>
      <p class="fmaker">製作 <a href="${THREADS}" target="_blank" rel="noopener">@ilainosu.ffxiv</a></p></section>
    <section class="fblk fsrc" aria-labelledby="sources"><p class="fhead" id="sources">資料來源<span class="fstrat">目前打法：${STRATEGY_NAME[s]}</span></p>
      <dl class="srcgrid">${rows}</dl></section>
    <section class="fblk fnotes" aria-label="說明"><p class="fhead">說明</p>
      <p class="fnote">${extra}數值多為估計，請和資料來源對照。詠唱秒數、AOE 大小、場地尺寸主要用來練習順序、面向與反應。</p></section>
  </div>
  <p class="flegal">${LEGAL}</p>`;
}
