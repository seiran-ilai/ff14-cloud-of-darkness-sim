// 子言+MMW 打法的練習項目：key 加上前綴 zy:（例如 zy:run:one:p3、zy:p3fear）。
// 時間軸、機制目錄和イディル改共用（drills/p2.ts、catalog.ts 依 G.strategy 選處理方式），這裡只換說明文字。
// 階段命名兩套相同：P1 開場／P2 第一次魔法陣／P3 華容道／P4 回到鑽石場地（第二次魔法陣）。
import type { Drill } from '../game/state';
import { P3_BRIEF } from './p2';
import { flowHtml } from './mechinfo';

export const ZY_P3_BRIEF = '<ul class="bpts"><li>分組：內場 12 人（B 隊伍＋A／C 的 ST、H1）、西平臺 A、東平臺 C（和イディル改相同）。</li>'
  + '<li>內場每格只能站 1 人，連續站 45 秒會消失：平時在自己的區域換格刷新。</li>'
  + '<li>華容道的站位照子言：塔格分配、恐懼之雲、種子彈、荊棘叢生內場連線（補師＋坦克）、凝聚式／分散式、迴旋式（T→H→D 排隊）、跳躍波動砲（南北分組）、換位（固定換北側兩角）、換位後的戰技＋塔、潛地式。</li>'
  + '<li>波動的詛咒到時間面向場外放扇形；小王暗之氾濫由坦克插言打斷；磔殺、雲散照イディル改。</li>'
  + '<li>換位：詠唱時內場四角站在縱向凸出格的人進十字路口格（換線站位）；模擬器固定換北側兩角（實戰依落點，不一定是北側）。</li></ul>'
  + flowHtml(['深暗領域', '三重暗之戰技＋波動球（踩塔）', '恐懼之雲（子言站位）', '波動的詛咒', '種子彈（B 隊先讓到橫向凸出格）→ 恐懼之雲', '荊棘叢生（補師＋坦克連線）＋小王暗之氾濫',
    '凝聚式／分散式波動砲', '磔殺', '迴旋式（T→H→D 排隊）＋跳躍波動砲（南北分組）', '混沌迫近（換北側兩角）', '三重暗之戰技＋波動球（換位後）＋波動的詛咒 2 回', '潛地式波動砲（坦克補位）＋三重暗之戰技',
    '恐懼之雲 → 跳躍波動砲', '分散式／凝聚式（和第一次相反）', '小王暗之氾濫 → 雲散 → 暗之氾濫']);

/** 子言版按鈕小字（只列和イディル改不同的） */
const ZY_SUB: Record<string, string> = {
  p3swap: '換北側兩角 → 戰技＋塔',
  p3fear: '環形／十字（子言站位）',
  p3seed: '先讓凸出格 → 放種子 → 補師＋坦克連線',
  p3charge: '沿斜對角線排一列／散開',
  p3spin: 'T→H→D 排隊＋南北分組',
  p3dive: '跑一圈停 T 格、坦克補位',
  p3tower: 'B 隊 H/D 先選近的塔格',
};

/** 魔法陣階段（P2、P4）的說明：子言沿用イディル改，只有火光不同 */
export const ZY_FIELD_NOTE = '<p class="bnote">子言的魔法陣階段沿用イディル改，只有火光不同（沒被點的人到王腳下集合）。</p>';

/** 把イディル改的練習項目包成子言版：打法、說明文字 */
export function zyDrill(d: Drill, base: string): Drill {
  return {
    ...d,
    strategy: 'zy',
    sub: ZY_SUB[base] ?? d.sub,
    brief: d.brief.includes(P3_BRIEF) ? d.brief.split(P3_BRIEF).join(ZY_P3_BRIEF) + (d.tl && /P2|P4|魔法陣/.test(d.name) ? ZY_FIELD_NOTE : '') : d.group === 'p2' || !d.brief ? d.brief : ZY_FIELD_NOTE + d.brief,
  };
}
