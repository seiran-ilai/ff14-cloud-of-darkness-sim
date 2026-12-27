// 單一機制練習。每項都有 seg(G, t0) → 結束時間，可以串成「弱點練習」。
import type { BladeMode, Drill, GameState, StoredKind } from '../game/state';
import { at, seqAdd, variant } from '../game/state';
import { EMBRACE } from '../core/tuning';
import { embraceCast } from '../mechanics/embrace';
import { volley } from '../mechanics/volley';
import { flare } from '../mechanics/flare';
import { holy } from '../mechanics/holy';
import { blade, bladeRelease } from '../mechanics/blade';
import { enhance } from '../mechanics/enhance';
import { petrify } from '../mechanics/petrify';
import { aero } from '../mechanics/aero';
import { death } from '../mechanics/death';
import { beam } from '../mechanics/beam';
import { flowHtml } from './mechinfo';

export interface SingleDrill extends Drill {
  /** 從 t0 開始排一次這個機制，回傳可以接下一段的時間 */
  seg(G: GameState, t0: number): number;
  /** 失誤統計裡對應的機制名稱 */
  mechs: string[];
}

/** 用 seg 組出單練：起點 start，結束後 tail 秒收尾 */
const single = (d: Omit<SingleDrill, 'setup'>, start: number, tail: number): SingleDrill => ({
  ...d,
  setup(G) { const end = d.seg(G, start); at(G, end + tail, () => { G.endT = G.t; }); },
});

export const singles: Record<string, SingleDrill> = {
  embrace: {
    name: '陰冷擁抱',
    sub: '面向與外周處理',
    brief: '單練只有你這一批的減益，長度可以在「設定」改。',
    card: {
      lead: '王分兩批上「暗之擁抱」。減益結束時，攥魂之手從你面前或背後打出。',
      todo: { all: ['上減益時看王的手勢，放招時不會再擺。', '包覆：到外周後<b>面向場內</b>直走。', '撈起：結束那一刻<b>面向場外</b>，手出現後再轉身往場內。'] },
      sim: ['單練只有你這一批的減益，長度可以在「設定」改。'],
      seatDuty: ['embrace'],
    },
    mechs: ['陰冷擁抱'],
    info: ['陰冷擁抱'],
    seg(G, t0) {
      const d = G.cfg.dur;
      embraceCast(G, t0, [d, d + 8], { withPlayer: true });
      return t0 + EMBRACE.cast + d + 8 + EMBRACE.handDelay + 1.5;
    },
    // 單練：玩家那批判定完就結束
    setup(G) { embraceCast(G, 0.5, [G.cfg.dur, G.cfg.dur + 8], { endOnMine: true, withPlayer: true }); },
  },
  volley: single({
    name: '齊射式波動砲',
    sub: '四輪交替直線',
    brief: '「設定」可以打開地面預兆，先看清楚每一輪打哪裡。',
    card: {
      lead: '場外的雲分兩批發光，朝自己那一列射直線，共 4 輪。',
      todo: { all: ['看哪一側的雲<b>先發光</b>，再看另一側。', '站到兩批雲的<b>交會點旁</b>。', '第一批炸完，踩進它剛炸過的線。第二批炸完，再踩進交會點。'] },
      sim: ['「設定」可以打開地面預兆，先看清楚每一輪打哪裡。'],
    },
    mechs: ['齊射式波動砲'],
    info: ['齊射式波動砲'],
    seg: (G, t0) => volley(G, t0 + 0.5) + 0.8,
  }, 1.5, 0.5),
  death: single({
    name: '極死',
    sub: '吸引 → 圓形 → 環形',
    brief: '',
    card: {
      lead: '王把所有人吸向中心，接著放中央的圓形，再放一圈環形。',
      todo: { all: ['詠唱時先到<b>西、南或東端</b>：A 西、B 南、C 東。', '被吸到中央附近先停住。', '中央圓炸完，<b>立刻進中央</b>躲環形。'] },
      seatDuty: ['death'],
    },
    mechs: ['極死'],
    info: ['極死'],
    seg: (G, t0) => death(G, t0, 7),
  }, 1, 0.8),
  aero: single({
    name: '超勁風',
    sub: '中央擊退・藍圈',
    brief: '',
    card: {
      lead: '王從中心把所有人往外擊退，藍圈內另有高傷害的圓形。',
      todo: { all: ['站在藍圈外的<b>正東或正西</b>，擊退的距離最長。', '往斜邊飛容易掉下去。', '也可以開防擊退。'] },
      seatDuty: ['aero'],
    },
    mechs: ['超勁風'],
    info: ['超勁風'],
    seg: (G, t0) => aero(G, t0, 7),
  }, 1, 1.3),
  blade: single({
    name: '暗之刃＋超賦',
    sub: '刃 → 無讀條超勁風／極死',
    brief: flowHtml(['暗之刃（單手或雙手）', '附魔超勁風／附魔極死（存進刀裡）', '暗之刃（一定單手）＋立刻無讀條的超勁風／極死']),
    card: {
      lead: '王把超勁風或極死存進刀裡。下一次暗之刃一定是單手，刃炸完立刻放出存的招。',
      todo: { all: ['單手：站到王<b>放下的那隻手底下</b>（沒舉刀那側）。', '聽台詞，記住存的是超勁風還是極死。', '第二次暗之刃躲完，<b>立刻</b>處理超勁風或極死。'] },
      flow: ['暗之刃', '附魔超勁風／附魔極死', '暗之刃', '超勁風／極死'],
    },
    mechs: ['暗之刃', '超勁風', '極死'],
    info: ['暗之刃', '超賦', '超勁風', '極死'],
    seg(G, t0) {
      const { rng } = G;
      const k = variant<StoredKind>(G, 'stored', rng.chance(0.5) ? 'aero' : 'death');
      const m1 = variant<BladeMode>(G, 'blade', rng.pickOne<BladeMode>(['L', 'R', 'B']));
      blade(G, t0, m1);
      seqAdd(G, t0, '暗之刃');
      enhance(G, t0 + 6, k);
      const m2 = rng.pickOne((['L', 'R'] as BladeMode[]).filter((x) => x !== m1));
      return bladeRelease(G, t0 + 10, m2, k);
    },
  }, 1, 1),
  flareholy: single({
    name: '火光＋黑暗神聖',
    sub: 'A 西・B 南・C 東',
    brief: flowHtml(['火光（每隊伍點 1 人）', '黑暗神聖（6 處分攤）']),
    card: {
      lead: '每個隊伍點 1 人放火光，接著 6 名補師放黑暗神聖分攤。',
      todo: { all: ['沒被點的人到北邊王前集合。', '被點的人去角落：<b>A 西、B 南、C 東</b>。', '黑暗神聖：A／B／C 由西到東分三處，<b>前排 MT 組、後排 ST 組</b>。'] },
      flow: ['火光', '黑暗神聖'],
      seatDuty: ['flare', 'holy'],
    },
    mechs: ['火光', '黑暗神聖'],
    info: ['火光', '黑暗神聖'],
    seg(G, t0) { flare(G, t0); return holy(G, t0 + 6); },
  }, 1, 0.5),
  petrify: single({
    name: '超石化',
    sub: '背對王與邪眼',
    brief: '',
    card: {
      lead: '場外東或西其中一側出現 2 個邪眼。判定時面向王或邪眼的人會石化。',
      todo: { all: ['看兩個邪眼在<b>東還是西</b>。', '判定時面向<b>沒有邪眼</b>的那一側。', '更安全的做法：跑到王最左或最右的角落，面向場外。'] },
    },
    mechs: ['超石化'],
    info: ['超石化'],
    seg: (G, t0) => petrify(G, t0) + 1.5,
  }, 1, 0),
  beam: single({
    name: '連射式波動砲',
    sub: '直線分攤四輪',
    brief: '',
    card: {
      lead: '每個隊伍點 1 人，王朝他射可以分攤的直線，連續 4 輪。',
      todo: { all: ['各隊伍分開吃自己的線。', '<b>坦克站最前</b>，其他人排在後面。', '不要站到別隊伍的線上。'] },
      seatDuty: ['beam'],
    },
    mechs: ['連射式波動砲'],
    info: ['連射式波動砲'],
    seg: (G, t0) => beam(G, t0) + 0.9,
  }, 1, 0),
};

/** 機制名稱 → 單練項目 */
export const singleForMech = (mech: string): string | undefined => Object.keys(singles).find((k) => singles[k].mechs[0] === mech || singles[k].mechs.includes(mech));
