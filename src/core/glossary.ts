// 詞庫：說明文字的名詞標示與「圖鑑」（快速查找）共用同一份資料。
// - 王招式／小王招式：遊戲裡都是同一個通用圖示（Icon 405），不用圖示，改用顏色徽章（badge 字）。
// - 玩家狀態、玩家技能：遊戲圖示存在 public/icons/<Icon ID>.png（XIVAPI 下載，執行時不外連）。
// - 站位用語：只加底線，也有一句話說明。
// 官方名／俗稱／英文名沿用 names.ts 的 TERMS；招式的效果與處理方式沿用 drills/mechinfo.ts（依目前打法）。
import { TERMS, annotate } from './names';

export type TermCat = 'boss' | 'add' | 'status' | 'skill' | 'pos';
export type PhaseTag = 'P1' | 'P2' | 'P3' | 'P4';

export const CAT_NAME: Record<TermCat, string> = { boss: '王招式', add: '小王招式', status: '狀態', skill: '玩家技能', pos: '站位用語' };

export interface Gloss {
  id: string;
  cat: TermCat;
  /** 官方名（台服譯名） */
  name: string;
  /** 玩家俗稱 */
  common?: string;
  en?: string;
  /** 文字裡也要標示的其他寫法（例如「小王暗之氾濫」） */
  alias?: string[];
  /** 只用來搜尋的關鍵字 */
  keys?: string[];
  /** 遊戲圖示（Icon ID，public/icons/<id>.png） */
  icon?: number;
  /** 王／小王招式的徽章字 */
  badge?: string;
  /** 一句話說明（滑鼠移上去的小卡、圖鑑） */
  short: string;
  /** 效果（沒有對應的機制說明時用） */
  effect?: string;
  /** 對應的機制說明（drills/mechinfo.ts 的名稱；預設＝官方名） */
  mech?: string;
  phases?: PhaseTag[];
  /** 分類的顯示名稱（沒有就照 cat；例如阿托莫斯放在小王招式這一類，但顯示「小怪」） */
  catLabel?: string;
  /** 只給圖鑑搜尋，說明文字裡不加底線（P1～P4、打法名這類到處都會出現的詞） */
  noMark?: boolean;
}

/** 王招式／小王招式：徽章字、分類、一句話說明、出現階段 */
const ACTION_META: Record<string, { cat: 'boss' | 'add'; badge: string; short: string; phases: PhaseTag[]; mech?: string; alias?: string[]; keys?: string[] }> = {
  暗之刃: { cat: 'boss', badge: '刃', short: '王揮刀打大範圍。看王舉刀的手決定往哪躲。', phases: ['P1', 'P2', 'P4'] },
  暗之大氾濫: { cat: 'boss', badge: '大', short: '全場大傷害，接著換場地。', phases: ['P1', 'P3', 'P4'] },
  暗之氾濫: { cat: 'boss', badge: '氾', short: '全場 AOE，魔法陣結束。', phases: ['P2', 'P3', 'P4'] },
  陰冷擁抱: { cat: 'boss', badge: '擁', short: '上暗之擁抱減益。時間到時，手從你的面前或背後打出來。', phases: ['P2', 'P4'], keys: ['手勢', '撒鹽', '義大利'] },
  齊射式波動砲: { cat: 'boss', badge: '齊', short: '場外的破片雲分批發光，朝自己那一列射直線。', phases: ['P2', 'P4'], keys: ['雲'] },
  火光: { cat: 'boss', badge: '火', short: '每隊點 1 人，以他為中心放全場 AOE。', phases: ['P2', 'P4'], keys: ['點名'] },
  黑暗神聖: { cat: 'boss', badge: '聖', short: '點 6 名補師放分攤圓。', phases: ['P2', 'P4'], keys: ['分攤'] },
  連射式波動砲: { cat: 'boss', badge: '連', short: '每隊點 1 人，從王射出分攤直線，連續 4 輪。', phases: ['P2', 'P4'], keys: ['分攤'] },
  超勁風: { cat: 'boss', badge: '風', short: '全場傷害，從中心往外擊退。', phases: ['P2', 'P4'], keys: ['擊退'] },
  極死: { cat: 'boss', badge: '死', short: '把所有人吸向中心，接著中央圓和環形 AOE。', phases: ['P2', 'P4'], keys: ['吸引'] },
  附魔超勁風: { cat: 'boss', badge: '賦', short: '把超勁風存進刀裡，之後跟著暗之刃放出。', phases: ['P2', 'P4'], mech: '超賦', keys: ['超賦', '儲存'] },
  附魔極死: { cat: 'boss', badge: '賦', short: '把極死存進刀裡，之後跟著暗之刃放出。', phases: ['P2', 'P4'], mech: '超賦', keys: ['超賦', '儲存'] },
  超石化: { cat: 'boss', badge: '石', short: '凝視：判定時面向王或邪眼就會石化。', phases: ['P2', 'P4'], keys: ['邪眼', '背對', '凝視'] },
  深暗領域: { cat: 'boss', badge: '域', short: '華容道開場與換位後踩塔之後的全場 AOE，外圍地板變成出血區域。', phases: ['P3'] },
  波動球: { cat: 'boss', badge: '塔', short: '內場和外場出現塔，漏踩會全場 AOE。', phases: ['P3'], keys: ['塔', '踩塔'] },
  恐懼之雲: { cat: 'boss', badge: '懼', short: '王身邊的暗雲炸開，環形或十字範圍。', phases: ['P3'], keys: ['甜甜圈', '環形', '十字', '月環'] },
  種子彈: { cat: 'boss', badge: '種', short: '點名放圓形 AOE，炸完留下暗之荊棘。', phases: ['P3'], keys: ['荊棘', '點名'] },
  荊棘叢生: { cat: 'boss', badge: '荊', short: '荊棘連線最近的人，拉夠遠才會斷。', phases: ['P3'], keys: ['連線'] },
  凝聚式波動砲: { cat: 'boss', badge: '凝', short: '點名放分攤直線，和分散式二選一。', phases: ['P3'], keys: ['分攤'] },
  分散式波動砲: { cat: 'boss', badge: '散', short: '每個人腳下各一個圓形 AOE，和凝聚式二選一。', phases: ['P3'], keys: ['散開'] },
  迴旋式波動砲: { cat: 'boss', badge: '旋', short: '王面向東或西，粗直線轉約 90° 掃過華容道。', phases: ['P3'], keys: ['順時針', '逆時針'] },
  混沌迫近: { cat: 'boss', badge: '換', short: '全場傷害加眩暈，外場和內場角落的人換位。', phases: ['P3'], keys: ['換位'] },
  潛地式波動砲: { cat: 'boss', badge: '潛', short: '每角點 1 人，追著他連放圓形 AOE。', phases: ['P3'], keys: ['追蹤', '點名'] },
  三重暗之戰技: { cat: 'add', badge: '戰', short: '小王先依序亮三個特效，再照順序連打三擊。', phases: ['P3'], keys: ['單手球', '雙手球', '黑霧'] },
  詛咒式波動砲: { cat: 'add', badge: '詛', short: '波動的詛咒到期時朝面向射出扇形。', phases: ['P3'], mech: '波動的詛咒' },
  正側跳躍波動砲: { cat: 'add', badge: '跳', short: '小王跳到平臺外側：先打正面再打兩側。', phases: ['P3'], mech: '跳躍波動砲' },
  側正跳躍波動砲: { cat: 'add', badge: '跳', short: '小王跳到平臺外側：先打兩側再打正面。', phases: ['P3'], mech: '跳躍波動砲' },
  跳躍波動砲: { cat: 'add', badge: '跳', short: '小王跳到平臺外側面向內場放扇形，正側或側正兩發。', phases: ['P3'] },
  磔殺: { cat: 'add', badge: '磔', short: '小王對外場 MT 的圓形坦克死刑。', phases: ['P3'], keys: ['死刑'] },
  雲散: { cat: 'add', badge: '雲', short: '小王消失，華容道結束。', phases: ['P3'] },
};

/** 小王的暗之氾濫（可打斷）：和王的暗之氾濫同名，另外一筆 */
const ADD_FLOOD: Gloss = {
  id: 'add-flood', cat: 'add', name: '暗之氾濫（小王）', en: 'Flood of Darkness', badge: '斷', alias: ['小王暗之氾濫', '小王的暗之氾濫', '暗之氾濫（小王，打斷）'], keys: ['打斷', '插言'],
  short: '小王的全場 AOE，可以打斷。', mech: '暗之氾濫（小王）', phases: ['P3'],
};

/** 阿托莫斯：P3 外場環狀地板斜角的小怪（不是招式，放在小王這一類一起篩選，分類顯示「小怪」） */
const ATOMOS_GLOSS: Gloss = {
  id: 'mob-atomos', cat: 'add', catLabel: '小怪', name: '阿托莫斯', en: 'Atomos', badge: '托', alias: ['傳送區'], keys: ['小怪', '亞託莫斯', '傳送', '吸血'],
  short: '華容道外場環狀地板四個斜角出現的小怪，15 秒內要打掉。', mech: '阿托莫斯', phases: ['P3'],
};

/** 玩家狀態（Status）：Icon ID 見 XIVAPI（研究筆記 icons.md） */
const STATUS: Gloss[] = [
  { id: 'st-embrace', cat: 'status', name: '暗之擁抱', en: 'Deadly Embrace', icon: 214242, keys: ['擁抱', '手'], phases: ['P2', 'P4'], mech: '陰冷擁抱',
    short: '陰冷擁抱附加的減益，結束時出現死亡之手。', effect: '籠罩在黑暗中持續受傷，效果結束時出現死亡之手。只有一種狀態，手從前或後由王詠唱時的手勢決定。' },
  { id: 'st-curse', cat: 'status', name: '波動的詛咒', common: '波動詛咒', en: 'Curse of Darkness', icon: 215284, phases: ['P3'], mech: '波動的詛咒', keys: ['詛咒'],
    short: '外場 12 人身上的減益。時間到時，朝你面向的方向射出扇形。', effect: '外場 12 人得到，秒數分 3 種（同一個狀態，只是秒數不同）；結束時朝面向射出扇形，打到別人算失誤。' },
  { id: 'st-vine', cat: 'status', name: '荊棘連線', en: 'Thorny Vine', icon: 215582, phases: ['P3'], mech: '荊棘叢生', keys: ['荊棘', '連線'],
    short: '荊棘叢生連上的狀態，拉到夠遠才會斷。', effect: '和荊棘或另一名玩家連線，距離拉遠就斷；連線本身是特效。' },
  { id: 'st-heavy', cat: 'status', name: '加重', en: 'Heavy', icon: 215002, phases: ['P2', 'P4'], keys: ['緩速'],
    short: '移動速度大幅下降。', effect: '移動速度大幅下降，跑不到安全區。' },
  { id: 'st-stone', cat: 'status', name: '石化', en: 'Petrification', icon: 215001, phases: ['P2', 'P4'], mech: '超石化', keys: ['石'],
    short: '超石化沒背對邪眼時附加，不能動。', effect: '變成石頭，不能移動也不能行動。' },
  { id: 'st-stun', cat: 'status', name: '眩暈', en: 'Stun', icon: 215004, alias: ['暈眩'], phases: ['P3'], keys: ['暈'],
    short: '不能動也不能行動（例如換位時）。', effect: '一段時間內無法移動與行動。' },
  { id: 'st-bleed', cat: 'status', name: '出血', en: 'Bleeding', icon: 215530, phases: ['P1', 'P2', 'P3', 'P4'], keys: ['持續傷害', 'DOT'],
    short: '持續受到傷害。', effect: '暗之大氾濫、沒打斷的小王暗之氾濫、外周出血區域都會附加。' },
  { id: 'st-inner', cat: 'status', name: '內側結界', en: 'Inner Darkness', icon: 214238, alias: ['內結界'], phases: ['P3'],
    short: '站在結界內（內場、打王本體）的人身上的狀態。', effect: '華容道的內場組身上的狀態；雲散後消失。' },
  { id: 'st-outer', cat: 'status', name: '外側結界', en: 'Outer Darkness', icon: 214239, alias: ['外結界'], phases: ['P3'],
    short: '站在結界外（外場、打小王）的人身上的狀態。', effect: '華容道的外場組身上的狀態；雲散後消失。' },
];

/** 玩家技能（Action）：Icon ID 見 XIVAPI */
const SKILL: Gloss[] = [
  { id: 'sk-sprint', cat: 'skill', name: '疾跑', en: 'Sprint', icon: 104, keys: ['加速'], phases: ['P1', 'P2', 'P3', 'P4'],
    short: '一段時間內移動速度提高。', effect: '移動速度提高（狀態圖示和技能圖示不同）。陰冷擁抱外周處理、潛地式被點時常用。' },
  { id: 'sk-arm', cat: 'skill', name: '親疏自行', en: "Arm's Length", icon: 822, alias: ['防擊退'], keys: ['擊退', '坦克', '近戰'], phases: ['P2', 'P4'],
    short: '防擊退（坦克、近戰、遠敏）。', effect: '一段時間內免疫大多數擊退與吸引。超勁風、超賦時可以開。' },
  { id: 'sk-surecast', cat: 'skill', name: '沉穩詠唱', en: 'Surecast', icon: 869, keys: ['擊退', '補師', '法系'], phases: ['P2', 'P4'],
    short: '防擊退（補師、法系）。', effect: '一段時間內詠唱不會被打斷，也免疫大多數擊退。' },
  { id: 'sk-interject', cat: 'skill', name: '插言', en: 'Interject', icon: 808, keys: ['打斷', '坦克'], phases: ['P3'],
    short: '坦克的打斷技能：打斷小王的暗之氾濫。', effect: '打斷目標的詠唱（可打斷的技能）。' },
  { id: 'sk-dash', cat: 'skill', name: '前衝', en: 'En Avant（示意）', icon: 3467, keys: ['位移', '突進'], phases: ['P1', 'P2', 'P3', 'P4'],
    short: '往面向位移（模擬器的位移技能）。', effect: '往面向位移一段距離（各職業的位移技能示意）。' },
  { id: 'sk-back', cat: 'skill', name: '後跳', en: 'Elusive Jump（示意）', icon: 2577, keys: ['位移'], phases: ['P1', 'P2', 'P3', 'P4'],
    short: '往背後跳開（模擬器的位移技能）。', effect: '往背後位移一段距離（各職業的位移技能示意）。' },
];

/** 站位與方向用語：只加底線（第 4 欄＝圖鑑細節） */
const POS: [string, string, string[]?, string?][] = [
  ['外周', '場地最外圈（陰冷擁抱讓手打向場外的位置）。'],
  ['十字路口格', '華容道井字上，直條和橫條交叉的 4 格。', ['角落格', '路口格', '交叉格'], '往外凸出去的格子叫凸出格。往東西凸出是橫向凸出格，往南北凸出是縱向凸出格。'],
  ['橫向凸出格', '十字路口格往東西方向凸出去的那格。'],
  ['縱向凸出格', '十字路口格往南北方向凸出去的那格。'],
  ['凸出格', '十字路口格往外凸出去的格子（橫向、縱向各一）。'],
  ['待機格', '華容道內場每個人平時站的格子。'],
  ['直條', '華容道井字南北向的那兩條格子。'],
  ['橫條', '華容道井字東西向的那兩條格子。'],
  ['環狀地板', '華容道外圍的一圈圓環地板（深暗領域後變出血區域）。', ['外環']],
  ['平臺', '華容道東西兩側的長方形平臺（外場、小王所在）。'],
  ['內場', '華容道井字格子上的 12 人（B 隊＋A／C 的 ST、H1）。'],
  ['外場', '東西平臺上的 12 人（A／C 隊的 MT、H2、D1～D4）。'],
  ['順時針', '從上往下看，照時鐘方向轉。'],
  ['逆時針', '從上往下看，和時鐘方向相反。'],
  ['A 西', '火光被點時 A 隊去西邊角落。'],
  ['B 南', '火光被點時 B 隊去南邊角落。'],
  ['C 東', '火光被點時 C 隊去東邊角落。'],
];

/**
 * 新手名詞（階段、時間軸、打法）：放在站位用語這一類，分類顯示「新手名詞」；只給圖鑑搜尋，說明文字裡不加底線。
 * 欄位：名稱、一句話說明、其他寫法（搜尋用）、圖鑑細節
 */
const BASIC: [string, string, string[], string?][] = [
  ['P1 開場', '第一階段：大圓形場地，王連放 2 次暗之刃，接著暗之大氾濫把場地變成鑽石形魔法陣。', ['P1', '開場']],
  ['P2 第一次魔法陣', '第二階段：鑽石形場地，陰冷擁抱、齊射式波動砲、火光、黑暗神聖等招式輪流來，最後暗之氾濫把場地恢復成大圓形。', ['P2', '第一次魔法陣'], '時間軸 1、2 隨機出一套，P4 用另一套。'],
  ['P3 華容道', '第三階段：場地變成井字格子（內場）加東西兩個平臺（外場），兩隻小王登場；格子站太久或兩人同格會消失。', ['P3', '華容道', '井字'], '中途的混沌迫近會讓外場和內場角落的人換位。'],
  ['P4 第二次魔法陣', '第四階段：回到鑽石形魔法陣，用 P2 沒出現的那套時間軸，最後的暗之大氾濫是強制團滅。', ['P4', '第二次魔法陣']],
  ['魔法陣', 'P2、P4 的鑽石形場地（暗之大氾濫把大圓形的外圍削掉後剩下的部分）。', ['鑽石形', '鑽石形場地', '魔法陣階段']],
  ['時間軸 1', '魔法陣的其中一套招式順序：火光和黑暗神聖在前段，超石化在後段。P2、P4 各出一套，兩次不重複。', ['時間軸1', 'TL1', '時間軸']],
  ['時間軸 2', '魔法陣的另一套招式順序：連射式波動砲在中段，最後是火光。P2、P4 各出一套，兩次不重複。', ['時間軸2', 'TL2', '時間軸']],
  ['イディル改', '這個模擬器原本照的攻略（打法）。可以在「打法」切換：電腦版在頁首，手機版在「座位」面板。', ['idyll', '打法', '攻略'], '魔法陣（P2、P4）兩套打法幾乎一樣；差最多的是華容道（P3）的站位。'],
  ['子言+MMW', '另一套常見打法，可以在「打法」切換（電腦版在頁首，手機版在「座位」面板）。魔法陣只有火光不同（沒被點的人到王腳下集合），主要差在華容道（P3）的站位。', ['子言', 'MMW', 'zy', '打法', '攻略']],
];

/** 所有詞條 */
export const GLOSSARY: Gloss[] = [
  ...TERMS.filter((t) => ACTION_META[t.official]).map((t): Gloss => {
    const m = ACTION_META[t.official];
    return { id: `a-${t.ids?.[0] ?? t.official}`, cat: m.cat, name: t.official, common: t.common, en: t.en, badge: m.badge, short: m.short, phases: m.phases, mech: m.mech, alias: m.alias, keys: m.keys };
  }),
  ADD_FLOOD,
  ATOMOS_GLOSS,
  ...STATUS,
  ...SKILL,
  ...POS.map(([name, short, alias, effect]): Gloss => ({ id: `pos-${name.replace(/\s/g, '')}`, cat: 'pos', name, short, alias, effect })),
  ...BASIC.map(([name, short, keys, effect], i): Gloss => ({ id: `basic-${i}`, cat: 'pos', catLabel: '新手名詞', name, short, keys, effect, noMark: true })),
];

export const glossById = (id: string): Gloss | undefined => GLOSSARY.find((g) => g.id === id);
/** 名稱（官方名、俗稱、其他寫法）→ 詞條 */
export const glossByName = (s: string): Gloss | undefined => SURFACE.get(s);

const SURFACE = new Map<string, Gloss>();
GLOSSARY.forEach((g) => { if (!g.noMark) [g.name, g.common, ...(g.alias ?? [])].forEach((s) => { if (s && !SURFACE.has(s)) SURFACE.set(s, g); }); });
const esc = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** 比對用：長的先比（「附魔超勁風」不會被拆成「超勁風」、「十字路口格」不會被拆成「路口格」） */
const SURFACE_RE = new RegExp([...SURFACE.keys()].sort((a, b) => b.length - a.length).map(esc).join('|'), 'g');

export const iconSrc = (icon: number): string => `icons/${icon}.png`;

/** 標示內不再標示的標籤（摘要、連結、按鈕、按鍵；重點 <b>／<strong> 裡的字不疊名詞標示） */
const SKIP_TAGS = new Set(['summary', 'a', 'button', 'kbd', 'textarea', 'script', 'style', 'select', 'option', 'b', 'strong']);

/**
 * 一個名詞的標示 HTML：只有灰色點狀底線（styles/glossary.css .tm），內文不放圖示（圖示會撐高行距）。
 * 分類 class（tm-boss 等）留著給名詞小卡用，不帶樣式；圖示由小卡自己從 g.icon 取。
 */
export function termHtml(g: Gloss, text: string): string {
  return `<span class="tm tm-${g.cat}" data-t="${g.id}" tabindex="0">${text}</span>`;
}

/**
 * 說明文字的名詞標示：同一段（一張說明卡、一個 brief、一個流程清單）裡每個詞條只標第一次。
 * HTML 標籤、摘要／連結／按鈕裡的文字不處理。seen：要和別的段落一起算「第一次」時傳同一個集合（詞條 id）。
 */
export function markTerms(html: string, seen: Set<string> = new Set()): string {
  let skip = 0, inTm = 0;
  return html.split(/(<[^>]+>)/).map((x) => {
    if (x.startsWith('<')) {
      const m = /^<(\/?)([a-zA-Z0-9]+)/.exec(x);
      if (m) {
        const tag = m[2].toLowerCase(), close = m[1] === '/';
        if (SKIP_TAGS.has(tag) && !x.endsWith('/>')) skip += close ? -1 : 1;
        // 已經標過的名詞、俗稱括號（.tcom）裡都不再標
        if (tag === 'span' && !close && /class="(tm|tcom)[ "]/.test(x)) inTm++;
        else if (tag === 'span' && close && inTm) inTm--;
      }
      return x;
    }
    if (skip > 0 || inTm > 0 || !x) return x;
    return x.replace(SURFACE_RE, (s) => {
      const g = SURFACE.get(s)!;
      if (seen.has(g.id)) return s;
      seen.add(g.id);
      return termHtml(g, s);
    });
  }).join('');
}

/** 圖鑑搜尋：官方名、俗稱、英文名、其他寫法、關鍵字（不分大小寫、忽略空白）；兩個字以上也搜一句話說明 */
export function searchGlossary(q: string, cat?: TermCat | 'all'): Gloss[] {
  const norm = (s: string): string => s.toLowerCase().replace(/\s+/g, '');
  const k = norm(q);
  return GLOSSARY.filter((g) => {
    if (cat && cat !== 'all' && g.cat !== cat) return false;
    if (!k) return true;
    const names = [g.name, g.common, g.en, ...(g.alias ?? []), ...(g.keys ?? [])].filter(Boolean).map((s) => norm(s!));
    if (names.some((s) => s.includes(k))) return true;
    return k.length >= 2 && norm(g.short).includes(k);
  });
}

/** 俗稱括號「（俗稱…）」包成灰字（.tcom）：降低，不是另一種強調。括號裡還有別的說明（有「；」）就不包 */
export const tcomWrap = (html: string): string => html.replace(/（俗稱[^（）；<>]*）/g, (s) => `<span class="tcom">${s}</span>`);

/** 說明文字：俗稱標註（names.ts annotate）＋名詞標示，同一段只標第一次 */
export const richText = (html: string): string => markTerms(tcomWrap(annotate(html)));

const BLOCK_TAG = /^<(p|ol|ul|li|div|dl|dt|dd|details|summary|h[1-6]|table|section|hr|br)\b/i;
const VOID_TAG = /^<(br|hr|img|input|wbr)\b/i;

/**
 * 舊格式說明（沒有 card 的練習）：把「沒包在段落裡的文字」包一層 span 再加名詞標示。
 * .btext 已經改成 block，這裡只剩保險作用（說明卡的文字由 ui/briefcard.ts 直接包進 <p>／<li>）。
 */
export function wrapLoose(html: string): string {
  const flow = html;
  let out = '', buf = '', depth = 0, inBuf = false;
  const flush = (): void => { if (buf.trim()) out += `<span class="bline">${buf}</span>`; else out += buf; buf = ''; };
  for (const tok of flow.split(/(<[^>]+>)/)) {
    if (!tok) continue;
    const isTag = tok.startsWith('<'), close = tok.startsWith('</'), isVoid = isTag && (VOID_TAG.test(tok) || tok.endsWith('/>'));
    if (depth === 0 && !close) {
      if (isTag && BLOCK_TAG.test(tok)) { flush(); inBuf = false; out += tok; if (!isVoid) depth++; continue; }
      inBuf = true;
    }
    if (isTag && !isVoid) depth += close ? -1 : 1;
    if (inBuf) buf += tok; else out += tok;
  }
  flush();
  return out;
}

/** 說明卡用：包好再標示 */
export const richBlock = (html: string): string => richText(wrapLoose(html));

/** 文字裡第一個出現的招式（王／小王招式、狀態）：時間軸列表的分類徽章用 */
export function glossIn(text: string): Gloss | undefined {
  for (const m of text.matchAll(SURFACE_RE)) {
    const g = SURFACE.get(m[0]);
    if (g && g.cat !== 'pos' && g.cat !== 'skill') return g;
  }
  return undefined;
}
