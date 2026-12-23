// 頁尾：資料來源依目前的打法顯示（左欄小標、右欄連結用「・」分隔），下面一行估計值說明，最後一行小字版權與商標聲明。
// 遊戲圖示（public/icons/，檔名＝遊戲的 Icon ID）從 XIVAPI 下載後存進專案，執行時不外連。
// 模擬器與教學頁共用。
import { STRATEGY_NAME, type Strategy } from '../core/strategy';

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

/** extra：放在估計值說明前的補充（例如教學頁的動態圖說明） */
export function footerHtml(s: Strategy, extra = ''): string {
  const rows = SOURCES[s].map((g) => `<dt>${g.head}</dt><dd>${g.links.map(a).join('<span class="sep">・</span>')}</dd>`).join('');
  return `<p class="freport">發現問題歡迎回報：<a href="https://www.threads.net/@ilainosu.ffxiv" target="_blank" rel="noopener">Threads @ilainosu.ffxiv</a><span class="sep">・</span><a href="https://github.com/seiran-ilai/ff14-cloud-of-darkness-sim/issues" target="_blank" rel="noopener">GitHub Issues</a></p>
    <p class="fhead" id="sources">資料來源<span class="fstrat">${STRATEGY_NAME[s]}</span></p>
    <dl class="srcgrid">${rows}</dl>
    <p class="fnote">${extra}機制與數值（詠唱秒數、AOE 大小、場地尺寸）多為估計，主要用來練習順序、面向與反應，請和上面的資料來源對照。角色腳下的黃色小圈是判定圈，碰到預兆邊緣就算被打中。</p>
    <p class="flegal">© SQUARE ENIX｜FINAL FANTASY XIV 為 SQUARE ENIX 的商標。本工具為玩家自製的非官方練習工具，與 SQUARE ENIX 無關。模擬器製作 <a href="https://www.threads.net/@ilainosu.ffxiv" target="_blank" rel="noopener">@ilainosu.ffxiv</a>（Threads）</p>`;
}
