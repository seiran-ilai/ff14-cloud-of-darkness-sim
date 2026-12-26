// 機制教學頁的「依時間軸」排序：直接排一次練習項目的時間軸（G.seq，和練習畫面右欄的時間軸同一份資料），
// 把每一列整理成「哪一招、第幾次、換位前或後、和另一次差在哪」。只讀資料，不跑模擬。
// 時間＝單獨練那一段時的時間（P1 開場、P2 時間軸 1、P2 時間軸 2、P3 華容道各自從 0 算），和練習畫面一致。
import { defaultConfig } from '../core/config';
import { createRng } from '../core/rng';
import { keyFor, type Strategy } from '../core/strategy';
import { createState } from '../game/state';
import { getDrill } from '.';

export interface TlItem {
  /** 秒（單獨練這一段時的時間軸時間） */
  t: number;
  /** 顯示的招式名（隨機的樣式合併，例如「超勁風／極死」） */
  name: string;
  /** 機制說明要列哪幾招（mechinfo 的名稱） */
  info: string[];
  /** 同一段裡第幾次（只出現一次的是 0） */
  nth: number;
  /** P3：換位後 */
  after: boolean;
  /** 這一次的差異 */
  note: string;
  /** 時間軸原本那一列的文字（減傷標記照這個比對） */
  label: string;
}
export interface TlSeg { id: string; title: string; sub: string; items: TlItem[] }

/** 時間軸列 → 顯示名＋機制說明。照順序比對，先比到的算；null＝不列（階段標題、陰冷擁抱的減益結束列另外處理） */
const NAME_RULES: [RegExp, string, string[]][] = [
  [/^暗之刃＋/, '暗之刃＋存的超勁風／極死', ['暗之刃', '超賦']],
  [/^附魔/, '附魔超勁風／附魔極死', ['超賦']],
  [/^(超勁風|極死)$/, '超勁風／極死', ['超勁風', '極死']],
  [/^暗之大氾濫/, '', ['暗之大氾濫']],
  [/^暗之氾濫（小王/, '暗之氾濫（小王）', ['暗之氾濫（小王）']],
  [/^暗之氾濫/, '暗之氾濫', ['暗之氾濫']],
  [/^恐懼之雲/, '恐懼之雲', ['恐懼之雲']],
  [/^(凝聚式|分散式)波動砲/, '凝聚式／分散式波動砲', ['凝聚式波動砲', '分散式波動砲']],
  [/跳躍波動砲/, '跳躍波動砲', ['跳躍波動砲']],
  [/^陰冷擁抱/, '陰冷擁抱', ['陰冷擁抱']],
];
const BASE_INFO = ['暗之刃', '齊射式波動砲', '火光', '黑暗神聖', '超石化', '連射式波動砲', '深暗領域', '三重暗之戰技', '波動球', '波動的詛咒', '種子彈', '荊棘叢生',
  '磔殺', '迴旋式波動砲', '混沌迫近', '潛地式波動砲', '雲散', '阿托莫斯'];

function nameOf(label: string): { name: string; info: string[] } {
  for (const [re, name, info] of NAME_RULES) if (re.test(label)) return { name: name || label, info };
  const base = BASE_INFO.find((n) => label.startsWith(n));
  return { name: base ?? label, info: base ? [base] : [] };
}

/** 同一招出現好幾次時，每一次的差異（key：「招式名|第幾次」；子言另外蓋過） */
const NOTES: Record<string, string> = {
  '陰冷擁抱|1': '第一批 12 人上減益。', '陰冷擁抱|2': '另外 12 人上減益，手勢和第一批相反。',
  '齊射式波動砲|1': '第一次 4 輪。', '齊射式波動砲|2': '第二次 4 輪，相鄰兩輪方向不同。',
  '恐懼之雲|1': '換位前的兩次是環形、十字各一次（順序隨機）。', '恐懼之雲|2': '和第一次相反（環形 ↔ 十字）。', '恐懼之雲|3': '換位後：環形或十字。',
  '深暗領域|1': '進入華容道時：外場站平臺上，不要停在環狀地板。',
  '深暗領域|2': '換位後踩完塔再一次：效果相同，環狀地板又出血約 20 秒，接下來潛地式到三重暗之戰技第二擊左右，外場都不能站上環狀地板（這時在外場的是換位後的人）。',
  '波動的詛咒|1': '換位前：外場 12 人上詛咒，7／33／97 秒結束。',
  '波動的詛咒|2': '換位後：混沌迫近一結束、波動球之前，這時在外場的人上詛咒，25／56／104 秒結束（從內場換出來的人也會拿到）。',
  '三重暗之戰技|1': '第一擊一定是單手球；後兩擊是單手球、雙手球或黑霧。',
  '三重暗之戰技|2': '換位後：只有單手球和雙手球，不會有黑霧；和潛地式重疊，被點的人照跑、經過直條走靠王那一側，其他人不換格，在格子裡站到打不到的位置。',
  '波動球|1': '內場四角單人塔＋雙人塔，外場每個平臺三人塔。', '波動球|2': '換位後：上完詛咒才出塔，外場的人先躲跳躍波動砲，再照換位後的分組踩塔。',
  '凝聚式／分散式波動砲|1': '凝聚式或分散式二選一。', '凝聚式／分散式波動砲|2': '一定和第一次相反。',
  '跳躍波動砲|1': '和迴旋式波動砲同時，外場躲兩發。', '跳躍波動砲|2': '換位後：波動球的塔出來後，外場（換位後的人）先躲兩發再踩塔。', '跳躍波動砲|3': '換位後：恐懼之雲之後再一次。',
  '阿托莫斯|1': '進入華容道時：四個斜角各 1 隻，外場的 D3 打北邊、D4 打南邊（分工是模擬器自訂），15 秒內打掉。',
  '阿托莫斯|2': '第一次恐懼之雲之後：十字時外場站在斜角，別踩到上一批留下的傳送區。',
  '阿托莫斯|3': '磔殺開始詠唱時（詛咒 97 秒那發剛放完）。',
  '阿托莫斯|4': '換位後：三重暗之戰技結束時，由換到外場的 D3／D4 打。',
  '暗之氾濫（小王）|1': '外場坦克插言打斷。', '暗之氾濫（小王）|2': '換位後：由換位後在外場的坦克打斷。',
};
const ZY_NOTES: Record<string, string> = {
  '三重暗之戰技|2': '換位後（潛地式之後）：只有單手球和雙手球，不會有黑霧；外場照換位後的分組站（原內組站圈內）。和潛地式重疊：被點的人照跑、經過直條走靠王那一側，其他人不換格。',
  '波動球|2': '換位後：外場躲完跳躍波動砲再踩塔，原內組踩 12／9 點、原外組踩 6／3 點。',
};

/** 排一次這個練習項目的時間軸（固定種子：樣式隨機的招已經合併成同一個名字，順序不受種子影響） */
function seqOf(s: Strategy, key: string): { t: number; label: string; emb?: boolean }[] {
  const k = keyFor(s, key), drill = getDrill(k);
  const cfg = { ...defaultConfig(), drill: k, strategy: s };
  const G = createState(cfg, true, createRng(1), drill);
  drill.setup(G);
  return [...G.seq].sort((a, b) => a.t - b.t);
}

function items(s: Strategy, key: string, p3 = false): TlItem[] {
  const count = new Map<string, number>(), total = new Map<string, number>();
  const rows = seqOf(s, key).filter((r) => !r.emb && !r.label.startsWith('【')).map((r) => ({ ...r, ...nameOf(r.label) }));
  rows.forEach((r) => total.set(r.name, (total.get(r.name) ?? 0) + 1));
  let after = false;
  return rows.map((r) => {
    const n = (count.get(r.name) ?? 0) + 1;
    count.set(r.name, n);
    const item: TlItem = { t: r.t, name: r.name, info: r.info, nth: total.get(r.name)! > 1 ? n : 0, after: p3 && after, note: '', label: r.label };
    if (p3 && r.name === '混沌迫近') after = true;
    const nk = `${r.name}|${n}`;
    item.note = item.nth ? (s === 'zy' ? ZY_NOTES[nk] : undefined) ?? NOTES[nk] ?? '' : '';
    return item;
  });
}

/** 教學頁的時間軸排序：P1、P2 時間軸 1、P2 時間軸 2、P3 換位前、P3 換位後、P4 */
export function guideTimeline(s: Strategy): TlSeg[] {
  const p3 = items(s, 'run:one:p3', true);
  return [
    { id: 'p1', title: 'P1 開場', sub: '暗之刃有左手、右手、雙手三種：P1 出其中兩種，第三種留給之後第一次不帶雲之魔刃的暗之刃（P2 是時間軸 2 時會延到 P4）。', items: items(s, 'opener') },
    { id: 'tl1', title: 'P2 第一次魔法陣・時間軸 1', sub: '兩套時間軸隨機一套；P4 用另一套。', items: items(s, 'tl1') },
    { id: 'tl2', title: 'P2 第一次魔法陣・時間軸 2', sub: '兩套時間軸隨機一套；P4 用另一套。', items: items(s, 'tl2') },
    { id: 'p3a', title: 'P3 華容道・換位前', sub: '從暗之大氾濫進場到混沌迫近。', items: p3.filter((x) => !x.after) },
    { id: 'p3b', title: 'P3 華容道・換位後', sub: '混沌迫近之後，每個人都在另一區處理。', items: p3.filter((x) => x.after) },
    { id: 'p4', title: 'P4 第二次魔法陣', sub: '用 P2 沒用到的另一套時間軸（順序同上面的時間軸 1 或 2），最後是暗之大氾濫（強制團滅），不是暗之氾濫。', items: [] },
  ];
}
