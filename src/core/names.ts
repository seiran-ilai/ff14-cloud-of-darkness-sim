// 招式名稱對照：台服官方譯名（cactbot 收錄）／玩家俗稱。
// 模擬器一律用官方名；說明文字以一整張說明卡／一整個練習說明／一整個流程清單為單位，第一次出現時寫「火光（俗稱核爆）」，
// 詠唱條、失誤訊息、時間軸等短文字只用官方名。之後的「快速查找」與名詞標示也從這裡取。
// 來源：cactbot cloud_of_darkness_chaotic.ts（台服譯名）、XIVAPI（英文名、Action ID）。

export interface Term {
  /** 台服官方譯名 */
  official: string;
  /** 玩家俗稱（說明文字第一次出現時標註）；沒有＝和官方名相同 */
  common?: string;
  /** 英文名 */
  en: string;
  /** 王技能的 Action ID（十進位，玩家看得到的詠唱） */
  ids?: number[];
}

export const TERMS: Term[] = [
  { official: '暗之刃', en: 'Blade of Darkness', ids: [40443, 40445, 40447] },
  { official: '暗之大氾濫', en: 'Deluge of Darkness', ids: [40509, 40449] },
  { official: '暗之氾濫', en: 'Flood of Darkness', ids: [40510, 40455, 40503] },
  { official: '陰冷擁抱', en: 'Grim Embrace', ids: [40505, 40506] },
  { official: '齊射式波動砲', en: 'Razing-volley Particle Beam', ids: [40511] },
  { official: '火光', common: '核爆', en: 'Flare', ids: [40536, 40537] },
  { official: '黑暗神聖', en: 'Unholy Darkness', ids: [41261] },
  { official: '連射式波動砲', en: 'Rapid-sequence Particle Beam', ids: [40512] },
  { official: '超勁風', common: '飆風', en: 'Aero IV', ids: [40524] },
  { official: '極死', en: 'Death IV', ids: [40515] },
  { official: '附魔超勁風', common: '超賦風', en: 'Enaero IV', ids: [40532] },
  { official: '附魔極死', common: '超賦死', en: 'Endeath IV', ids: [40531] },
  { official: '超石化', en: 'Break IV', ids: [40527] },
  { official: '深暗領域', en: 'Dark Dominion', ids: [40456] },
  { official: '波動球', en: 'Particle Concentration', ids: [40472] },
  { official: '三重暗之戰技', en: 'the Third Art of Darkness', ids: [40480, 40483] },
  { official: '恐懼之雲', en: 'Ghastly Gloom', ids: [40457, 40459] },
  { official: '波動的詛咒', common: '波動詛咒', en: 'Curse of Darkness', ids: [40499] },
  { official: '詛咒式波動砲', en: 'Dark-energy Particle Beam', ids: [40500] },
  { official: '種子彈', en: 'Evil Seed', ids: [40490, 40491] },
  { official: '荊棘叢生', en: 'Thorny Vine', ids: [40492, 40493] },
  { official: '凝聚式波動砲', common: '凝縮式波動炮', en: 'Chaos-condensed Particle Beam', ids: [40461] },
  { official: '分散式波動砲', en: 'Diffusive-force Particle Beam', ids: [40464] },
  { official: '正側跳躍波動砲', common: '跳躍波動炮・正擊側擊', en: 'Core-lateral Phaser', ids: [40495] },
  { official: '側正跳躍波動砲', common: '跳躍波動炮・側擊正擊', en: 'Lateral-core Phaser', ids: [40496] },
  { official: '跳躍波動砲', en: 'Phaser', ids: [40497] },
  { official: '磔殺', en: 'Excruciate', ids: [40502] },
  { official: '迴旋式波動砲', en: 'Active-pivot Particle Beam', ids: [40467, 40469] },
  { official: '混沌迫近', en: 'Looming Chaos', ids: [41675] },
  { official: '潛地式波動砲', en: 'Feint Particle Beam', ids: [40477, 40478, 40479] },
  { official: '雲散', en: 'Evaporation', ids: [40454] },
];

/**
 * 舊名稱（改用官方譯名前模擬器用的名稱）→ 官方名，依序取代（長的先換）。
 * 用途：舊的失誤統計（localStorage）換成新名稱、legacy 單檔版對照測試。
 */
export const LEGACY_RENAME: [string, string][] = [
  ['跳躍波動炮（正擊・側擊）', '正側跳躍波動砲'],
  ['跳躍波動炮（側擊・正擊）', '側正跳躍波動砲'],
  ['凝縮式波動炮', '凝聚式波動砲'],
  ['波動炮', '波動砲'],
  ['超賦風', '附魔超勁風'],
  ['超賦死', '附魔極死'],
  ['核爆', '火光'],
  ['飆風', '超勁風'],
  ['波動詛咒', '波動的詛咒'],
  ['暗之大泛濫', '暗之大氾濫'],
  ['暗之泛濫', '暗之氾濫'],
];

/** 舊名稱換成官方名 */
export const toOfficial = (s: string): string => LEGACY_RENAME.reduce((acc, [a, b]) => acc.split(a).join(b), s);

const WITH_COMMON = TERMS.filter((t) => t.common).sort((a, b) => b.official.length - a.official.length);
// 後面可能緊接一組括號（例如「火光（每隊伍點 1 人）」）：一起比對，才不會變成「火光（俗稱核爆）（每隊伍點 1 人）」
const COMMON_RE = new RegExp(`(${WITH_COMMON.map((t) => t.official).join('|')})(（[^（）]*）)?`, 'g');
const commonOf = new Map(WITH_COMMON.map((t) => [t.official, t.common!]));

/**
 * 一段文字：有俗稱的官方名第一次出現時加「（俗稱…）」（已經標過的不重複標）。
 * 官方名後面本來就有一組括號時不疊兩組括號：括號在句尾 →「官方名（俗稱…）：括號內容」；在句中 →「官方名（俗稱…；括號內容）」。
 * 句尾＝後面（跨過粗體等行內標記，到段落、項目等區塊結束為止）沒有字，或緊接句號／分號等斷句標點。
 * after：這段文字後面、同一個區塊裡的純文字（annotate 算好傳進來）。
 */
const BLOCK_RE = /^<\/?(p|li|ol|ul|dl|dt|dd|div|br|h[1-6]|summary|details|section|tr|td|th)\b/i;

function annotatePara(text: string, seen: Set<string>, after = ''): string {
  return text.replace(COMMON_RE, (all: string, m: string, paren: string | undefined, off: number, whole: string) => {
    if (seen.has(m)) return all;
    if (paren?.startsWith('（俗稱')) { seen.add(m); return all; }
    seen.add(m);
    // 「附魔超勁風」裡的「超勁風」不會被單獨比對：正規式依長度排序，先比對到較長的名稱
    const tag = `俗稱${commonOf.get(m)}`;
    if (!paren) return `${m}（${tag}）`;
    const inner = paren.slice(1, -1);
    const atEnd = /^\s*([。！？；]|$)/.test(whole.slice(off + all.length) + after);
    return atEnd ? `${m}（${tag}）：${inner}` : `${m}（${tag}；${inner}）`;
  });
}

/**
 * 說明文字（HTML 或純文字）：整段（一張說明卡、一個練習說明）裡第一次出現有俗稱的招式時寫「官方名（俗稱…）」，
 * 之後同一招不再標。標籤內（屬性）不處理。seen：要和別的段落一起算「第一次」時傳同一個集合。
 */
export function annotate(html: string, seen: Set<string> = new Set()): string {
  const parts = html.split(/(<[^>]+>)/);
  // 這段文字後面、同一個區塊裡的純文字（遇到段落、項目、換行等區塊標記就停）
  const afterOf = (i: number): string => {
    let s = '';
    for (let k = i + 1; k < parts.length; k++) {
      const x = parts[k];
      if (x.startsWith('<')) { if (BLOCK_RE.test(x)) break; continue; }
      s += x;
      if (s.trim()) break;
    }
    return s;
  };
  return parts.map((x, i) => (x.startsWith('<') ? x : annotatePara(x, seen, afterOf(i)))).join('');
}
