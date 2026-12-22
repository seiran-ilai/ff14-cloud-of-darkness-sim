// P3 華容道的單一機制練習：直接在華容道場地開始，只打一個機制（和隨機練習用同一份機制目錄）。
import type { BriefCard, Drill } from '../game/state';
import { at } from '../game/state';
import { enterP2 } from '../mechanics/p2/enter';
import { CATALOG } from './catalog';
import { flowHtml } from './mechinfo';
import { P3_SIM } from './p2';

/** 看暗雲分辨環形／十字（兩套打法共用） */
export const FEAR_TELL = '看王身邊的暗雲：環形暗雲是環形，方形暗雲是十字。';
export const TRIPLE_ORDER = '詠唱中<b>記住三個球的順序</b>。';
export const SEED_LEAVE = '放完種子<b>立刻離開</b>那格，荊棘會佔格。';
export const DIVE_AFTER = '之後的三重暗之戰技只有單手球 2 次和雙手球 1 次。';
export const CHARGE_TELL = ['王周身橙黃色蓄能：凝聚式波動砲，要分攤。', '王周身紫黑色懸浮球：分散式波動砲，要散開。'];

/** P3 單一機制的說明卡（イディル改；子言版見 zy.ts ZY_CARDS） */
export const P3_CARDS: Record<string, BriefCard> = {
  p3tower: {
    lead: '小王連打 3 擊，王同時放波動球。三擊處理完再踩塔。',
    todo: { all: [TRIPLE_ORDER], in: ['單手球：靠那一側的人換到打不到的格子。', '三擊結束後，踩自己角落的塔格。'], out: ['照順序躲三擊。', '踩塔：MT／D1／D3 踩 12／9 點，H2／D2／D4 踩 6／3 點。'] },
    flow: ['三重暗之戰技', '波動球'],
  },
  p3fear: {
    lead: '王放環形或十字的恐懼之雲，打中會恐怖 6 秒。',
    todo: { all: [FEAR_TELL], in: ['環形：站靠王的格子，最外圈的凸出格會被打到。', '十字：站在格子的<b>外半邊</b>。'], out: ['環形：到平臺<b>緊貼華容道</b>的那一小塊。', '十字：沿環狀地板走到斜角。'] },
  },
  p3curse: {
    lead: '外場 12 人上波動的詛咒，結束時朝面向射出細扇形。',
    todo: { in: ['內場沒有詛咒，留在自己的格子。'], out: ['詛咒結束前，<b>面向場外</b>。', '扇形打到人就算失誤。'] },
    sim: ['單練的詛咒是 7／12／17 秒，實戰是 7／33／97 秒。'],
  },
  p3seed: {
    lead: '種子彈點名放圓形，炸完留下荊棘。接著荊棘叢生連線，要拉遠才會斷。',
    todo: { all: [SEED_LEAVE], in: ['被點的人放在面向平臺的直條中段。', '荊棘連線後，跑到<b>直條上下兩端</b>拉斷。'], out: ['被點的人放平臺的 3 點或 9 點（以內周為 12 點）。', '先站到自己要誘導的荊棘旁，連線後沿環狀地板拉遠。'] },
    flow: ['種子彈', '荊棘叢生'],
  },
  p3charge: {
    lead: '凝聚式和分散式波動砲隨機出一種，看王身上的特效分辨。',
    todo: { all: CHARGE_TELL, in: ['凝聚式：角落 3 人站成 <b>L 形</b>。'], out: ['凝聚式：外場整組<b>集合在平臺中央</b>。'] },
  },
  p3spin: {
    lead: '內場處理迴旋式波動砲，外場同時處理跳躍波動砲。',
    todo: { in: ['看王周圍的箭頭：<b>橘色是順時針</b>，藍色是逆時針。', '讀條時先刷新站太久的格子。', '光束開始轉後，一格一格往已經掃過的格子補。'], out: ['正側：先站兩側，再進正面。', '側正：先站正面，再到兩側。', '躲完跳躍波動砲，再避開黃色直線。'] },
  },
  p3swap: {
    lead: '混沌迫近讓全員換位，換位後照新座位站。',
    todo: { all: ['換位後仇恨清零，<b>坦克要挑釁</b>。'], in: ['北端或南端角落的人會換到另一側平臺。'], out: ['外場 D2／D3／D4 東西平臺互換。', 'MT／H2／D1 進另一側的角落。'] },
  },
  p3dive: {
    lead: '內場每角點 1 人，追著他連放圓形。被點的人跑完一圈，接著是三重暗之戰技。',
    todo: { all: [DIVE_AFTER], in: ['被點的人預兆一出來，就沿井字外圈<b>順時針跑一圈</b>。', '沒被點的人進凸出格讓路。'] },
  },
  p3impale: {
    lead: '小王對外場 MT 放圓形死刑。',
    todo: { out: ['MT 到<b>平臺前緣</b>吃。', '其他人往平臺內側退開。'] },
  },
  p3interrupt: {
    lead: '小王詠唱暗之氾濫，外場 MT 要打斷。',
    todo: { out: ['外場 MT 用<b>插言</b>打斷。', '插言在技能列預設的 5。'] },
  },
};


/** 按鈕的小字、單練的補充說明，以及說明卡要列的機制（效果／預兆／應對在 mechinfo.ts） */
export const P3_INFO: Record<string, { sub: string; brief: string; info: string[] }> = {
  p3tower: { sub: '單手／雙手／黑霧＋踩塔', brief: flowHtml(['三重暗之戰技：記住三個球的順序', '照順序躲三擊', '踩波動球的塔']), info: ['三重暗之戰技', '波動球'] },
  p3fear: { sub: '環形／十字', brief: '', info: ['恐懼之雲'] },
  p3curse: { sub: '詛咒結束時的扇形', brief: '單練用 7／12／17 秒（實戰 7／33／97 秒）。', info: ['波動的詛咒'] },
  p3seed: { sub: '放種子 → 拉荊棘', brief: flowHtml(['種子彈：放種子、立刻離開', '荊棘叢生：拉斷連線']), info: ['種子彈', '荊棘叢生'] },
  p3charge: { sub: '直線分攤／圓形散開', brief: '凝聚式和分散式隨機出一種，看王身上的特效分辨。', info: ['凝聚式波動砲', '分散式波動砲'] },
  p3spin: { sub: '內場補格＋外場跳躍', brief: '內場處理迴旋式，外場同時處理跳躍波動砲。', info: ['迴旋式波動砲', '跳躍波動砲'] },
  p3swap: { sub: '換位', brief: '', info: ['混沌迫近'] },
  p3dive: { sub: '被追擊的人跑一圈', brief: '內場處理潛地式；被點的人跑完一圈後接三重暗之戰技（單手球 2 次＋雙手球 1 次）。', info: ['潛地式波動砲', '三重暗之戰技'] },
  p3impale: { sub: '坦克死刑', brief: '', info: ['磔殺'] },
  p3interrupt: { sub: '外場 MT 插言', brief: '', info: ['暗之氾濫（小王）'] },
};

export const p3singles: Record<string, Drill> = Object.fromEntries(
  CATALOG.filter((m) => m.phase === 'p3').map((m) => [m.id, {
    group: 'p2',
    name: m.name,
    sub: P3_INFO[m.id]?.sub ?? 'P3 單一機制',
    brief: P3_INFO[m.id]?.brief ?? '',
    card: P3_CARDS[m.id] ? { ...P3_CARDS[m.id], sim: [...(P3_CARDS[m.id].sim ?? []), P3_SIM] } : undefined,
    info: P3_INFO[m.id]?.info ?? [],
    setup(G) {
      // 一開始就是華容道場地，所有人在基本站位
      enterP2(G);
      const end = m.seg(G, 1.5);
      at(G, end + 0.5, () => { G.endT = G.t; });
    },
  } satisfies Drill]),
);
