// 子言+MMW 打法的練習項目：key 加上前綴 zy:（例如 zy:run:one:p3、zy:p3fear）。
// 時間軸、機制目錄和イディル改共用（drills/p2.ts、catalog.ts 依 G.strategy 選處理方式），這裡只換說明卡。
// 階段命名兩套相同：P1 開場／P2 第一次魔法陣／P3 華容道／P4 回到鑽石場地（第二次魔法陣）。
import type { BriefCard, Drill } from '../game/state';
import { P3_CARD, P3_DROP, P3_GRID, P3_FLOW, P3_GROUPS, P3_SIM, P3_ATOMOS, P3_ATOMOS_SIM } from './p2';
import { FEAR_TELL, TRIPLE_ORDER, SEED_LEAVE, DIVE_AFTER, CHARGE_TELL } from './p3singles';
import { PHASE_CARD, parseRun, PHASES, runCard } from './run';
import { DIFF_FIELD_LINE, DIFF_P3_LINE } from './stratdiff';

/** 混沌迫近：模擬器和實戰不同的地方 */
const SWAP_SIM = '混沌迫近每局東西兩側各自隨機換北角或南角（實戰看當下落點）。換位規則是照 cycleapple 資料每個座位的三種落點推定；B 隊 H2 的資料寫在平臺，模擬器照備註當成東南角。';

/** 單一階段・P3 華容道（子言+MMW）：規格 3.1 */
export const ZY_P3_CARD: BriefCard = {
  lead: '場地變成井字格。內場 12 人在格子上換格躲招，外場 12 人在東西兩側的平臺打小王。',
  todo: {
    all: [P3_DROP],
    in: [P3_GRID, '荊棘叢生連線時，<b>補師不動，坦克沿橫條跑開</b>把線拉斷。'],
    out: ['波動的詛咒快結束時，<b>面向場外</b>。扇形打到人就算失誤。', '小王詠唱暗之氾濫時，外場坦克用<b>插言</b>打斷。'],
  },
  flow: P3_FLOW,
  more: [...P3_GROUPS,
    // 兩套打法的差異清單只有一份（drills/stratdiff.ts），教學頁的對照表也用同一份
    DIFF_P3_LINE,
    '混沌迫近詠唱時，內場四角站在縱向凸出格的人進十字路口格。', P3_ATOMOS],
  sim: [SWAP_SIM, P3_SIM, P3_ATOMOS_SIM],
  seatSwap: 'zy',
};

/** 魔法陣階段（P1、P2、P4 和單一機制）：子言只有火光不同 */
const ZY_FIELD_MORE = DIFF_FIELD_LINE;

/** 子言版的 P3 單一機制卡（只列和イディル改不同的；其他照用 P3_CARDS） */
const ZY_P3_CARDS: Record<string, BriefCard> = {
  p2open: {
    lead: '進入華容道：深暗領域之後，小王放三重暗之戰技，王同時放波動球。',
    todo: { all: [P3_DROP], in: ['單手球：靠那一側的人換到打不到的格子。', 'B 隊 H1／H2／D1／D2 先選最近的塔格。'], out: [TRIPLE_ORDER, '踩塔：MT／D1／D3 踩 12／9 點，H2／D2／D4 踩 6／3 點。'] },
    flow: ['暗之大氾濫', '深暗領域', '三重暗之戰技', '波動球'],
    more: [...P3_GROUPS, P3_ATOMOS],
    sim: [P3_ATOMOS_SIM],
  },
  p3tower: {
    lead: '小王連打 3 擊，王同時放波動球。三擊處理完再踩塔。',
    todo: { all: [TRIPLE_ORDER], in: ['B 隊 H1／H2／D1／D2 先選最近的塔格。', '同角另外 2 人踩剩下的塔格。'], out: ['第一次踩塔：MT／D1／D3 踩 12／9 點，H2／D2／D4 踩 6／3 點。', '換位後：原內組踩 12／9 點，原外組踩 6／3 點。'] },
    flow: ['三重暗之戰技', '波動球'],
  },
  p3fear: {
    lead: '王放環形或十字的恐懼之雲，打中會恐怖 6 秒。',
    todo: { all: [FEAR_TELL], in: ['環形：站在凸出格的人<b>退到十字路口格</b>，站<b>靠王那一角</b>。', '十字：B 隊 H1／H2／D1／D2 去橫向凸出格，四角坦克進<b>十字路口格</b>。'], out: ['環形：站在平臺<b>最靠內場的邊緣</b>。', '十字：沿環狀地板到斜角。MT／D1／D3 往北，H2／D2／D4 往南。'] },
  },
  p3seed: {
    lead: '種子彈點名放圓形，炸完留下荊棘。接著荊棘叢生連線，要拉遠才會斷。',
    todo: { all: [SEED_LEAVE], in: ['詠唱時 B 隊 H1／H2／D1／D2 先讓到<b>橫向凸出格</b>。', '荊棘連線時，<b>補師不動，坦克沿橫條跑開</b>。'], out: ['被點的 2 人依 MT＞H2＞D1＞D2＞D3＞D4 排，前者放 9 點、後者放 3 點。', '連線後沿環狀地板拉遠，把線拉斷。'] },
    flow: ['種子彈', '荊棘叢生'],
  },
  p3charge: {
    lead: '凝聚式和分散式波動砲隨機出一種，看王身上的特效分辨。',
    todo: { all: CHARGE_TELL, in: ['凝聚式：每角 3 人沿<b>斜對角線</b>排成一列。', '坦克留在路口旁的格子，B 隊 H／D <b>進十字路口格</b>。'], out: ['凝聚式：整個聯盟沿東西直線<b>排在 MT 後面</b>。'] },
  },
  p3spin: {
    lead: '內場處理迴旋式波動砲，外場同時處理跳躍波動砲。',
    todo: { in: ['看王周圍的箭頭：<b>橘色是順時針</b>，藍色是逆時針。', '危險角 3 人依 <b>T → H → D</b> 走到安全區排隊。', '確認前一人離開，再進下一格。'], out: ['MT／D1／D3 往北，H2／D2／D4 往南。', '正側：先站兩側，再進正面。', '側正：先站正面，再到兩側。'] },
  },
  p3swap: {
    lead: '混沌迫近讓每個人都換到對面一側：外場 MT／H2／D1 進內場，內場 12 人一定會換，D2～D4 換到對面平臺。換位後坦克要挑釁。',
    // 先記住依座位分「換位前／換位後」（drills/swapseat.ts）
    seatSwap: 'zy',
    sim: [SWAP_SIM],
  },
  p3dive: {
    lead: '內場每角點 1 人，追著他連放圓形。被點的人跑完一圈，接著是三重暗之戰技。',
    todo: { in: ['詠唱時 T 站逆時針側那格，H 站橫向凸出格，D 站縱向凸出格。', '被點的人<b>順時針跑一圈</b>，停在原本 T 那格。', '同角坦克等被點的人跑遠，再補到他的凸出格。'] },
    more: [DIVE_AFTER],
  },
};

/** 子言版的單一機制卡（魔法陣）：火光不同 */
const ZY_FIELD_CARDS: Record<string, BriefCard> = {
  flareholy: {
    lead: '每個隊伍點 1 人放火光，接著 6 名補師放黑暗神聖分攤。',
    todo: { all: ['沒被點的人到<b>王腳下</b>集合。', '被點的人去角落：<b>A 西、B 南、C 東</b>。', '黑暗神聖：A／B／C 由西到東分三處，<b>前排 MT 組、後排 ST 組</b>。'] },
    flow: ['火光', '黑暗神聖'],
    seatDuty: ['flare', 'holy'],
  },
};

/** 子言版按鈕小字（只列和イディル改不同的） */
const ZY_SUB: Record<string, string> = {
  p3swap: '全員換到對面一側',
  p3fear: '環形／十字（子言站位）',
  p3seed: '先讓凸出格 → 放種子 → 補師＋坦克連線',
  p3charge: '沿斜對角線排一列／散開',
  p3spin: 'T→H→D 排隊＋南北分組',
  p3dive: '跑一圈停 T 格、坦克補位',
  p3tower: 'B 隊 H/D 先選近的塔格',
};

/** 魔法陣的卡：加一條「子言只差在火光」 */
const withField = (c: BriefCard): BriefCard => ({ ...c, more: [...(c.more ?? []), ZY_FIELD_MORE] });
/** 階段卡：華容道整張換成子言版，其他階段加火光那一條 */
const zyPhase = (c: BriefCard): BriefCard => (c === P3_CARD ? ZY_P3_CARD : withField(c));

/** 子言版的說明卡（有對應的子言卡就整張換掉，不用字串替換） */
function zyCard(d: Drill, base: string): BriefCard | undefined {
  if (!d.card) return undefined;
  const run = parseRun(base);
  if (run) return runCard(run.mode === 'cont' ? PHASES.slice(PHASES.indexOf(run.start)) : [run.start], (p) => zyPhase(PHASE_CARD[p]));
  const p3 = ZY_P3_CARDS[base];
  if (p3) return { ...p3, sim: [...(p3.sim ?? []), P3_SIM] };
  if (ZY_FIELD_CARDS[base]) return withField(ZY_FIELD_CARDS[base]);
  if (d.group === 'p2') return d.card;
  return withField(d.card);
}

/** 把イディル改的練習項目包成子言版：打法、說明卡 */
export function zyDrill(d: Drill, base: string): Drill {
  return { ...d, strategy: 'zy', sub: ZY_SUB[base] ?? d.sub, card: zyCard(d, base) };
}
