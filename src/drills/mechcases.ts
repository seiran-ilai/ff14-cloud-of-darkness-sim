// 圖鑑「處理」區用的整理版：先看什麼（look）＋「情況 → 做法」對照（cases，最多 4 列，做法 60 字內）。
// 內容是 mechinfo.ts 的 how／tell 拆開重排（イディル改），不另外加新說法；子言+MMW 不同的招式在 zyinfo.ts 的 ZY_CASES。
// how／effect／tell 保留不動：機制提示卡、失誤分析、說明卡還在用；沒有 cases 的招式圖鑑退回顯示 how。
import { handSvg } from '../render/hands';
import type { Alliance, Role, RoleType } from '../core/constants';

/**
 * 情況表的一列。zone／roles／als／types／side 是這一列適用的座位（應對依座位篩選只看這些欄位，見 drills/seathow.ts）：
 * zone：P3 華容道的內場（in）、外場（out）或全部（all，魔法陣的招式一律 all）；
 * roles／als／types：限定職能、隊伍、職能類型；side：限定平臺（-1 西、1 東）。不確定就標 all、不加限定
 */
export interface Case { zone: 'in' | 'out' | 'all'; roles?: Role[]; als?: Alliance[]; types?: RoleType[]; side?: -1 | 1; when: string; do: string }
export interface CaseSet { look?: string; cases: Case[] }

export const MECH_CASES: Record<string, CaseSet> = {
  暗之刃: {
    look: '王用<b>哪隻手舉刀</b>。',
    cases: [
      { zone: 'all', when: '單手舉刀（刀舉在東側或西側）', do: '站到王<b>放下的那隻手底下</b>（沒舉刀那側，緊貼王身邊），不用跑遠' },
      { zone: 'all', when: '雙手構於身前・P1', do: '退到地面中央正方形的<b>北角</b>，不用退太後面' },
      { zone: 'all', when: '雙手構於身前・魔法陣上', do: '退到<b>南側</b>（或東西角尖）' },
    ],
  },
  暗之大氾濫: {
    look: '詠唱時標出的<b>會消失的地板範圍</b>。',
    cases: [
      { zone: 'all', when: '一般', do: '詠唱中站到<b>不會消失的地板</b>上（下一階段的站位）' },
      { zone: 'all', when: '要進 P3 華容道', do: '跑到華容道站位（綠圈），<b>腳下沒地板會掉下去</b>' },
      { zone: 'all', when: 'P4 最後一次', do: '強制團滅，不用處理' },
    ],
  },
  陰冷擁抱: {
    look: '上減益時<b>王的手勢</b>（放招時不會再擺）。減益結束前都要到外周，讓手朝場外打。',
    cases: [
      { zone: 'all', when: `${handSvg('cover')} 包覆：右手心向下、左手在身前`, do: '手從<b>面前</b>打 → <b>面向場內直走</b>' },
      { zone: 'all', when: `${handSvg('scoop')} 撈起：右手心向上、左手在身後`, do: '手從<b>背後</b>打 → 結束那一刻<b>面向場外</b>，手出現後再轉身往場內' },
      { zone: 'all', when: '跑去外周', do: '建議開<b>疾跑</b>' },
    ],
  },
  齊射式波動砲: {
    look: '雲<b>旋轉發光</b>的順序：一側先亮 2～3 朵，接著換另一側。',
    cases: [
      { zone: 'all', when: '開始', do: '站在第一批和第二批雲的<b>交會點旁</b>' },
      { zone: 'all', when: '第一批炸完', do: '<b>踩進它的線</b>' },
      { zone: 'all', when: '第二批炸完', do: '再<b>踩進交會點</b>，後兩輪都打不到' },
      { zone: 'all', when: '時間軸裡接暗之刃的那一次', do: '全員擠進<b>最靠場中央的安全格</b>，排在坦克後面成一直線' },
    ],
  },
  火光: {
    look: '被點名的人頭上的標記。',
    cases: [
      { zone: 'all', when: '被點名', do: '去角落：<b>A 西、B 南、C 東</b>' },
      { zone: 'all', when: '沒被點', do: '大團到<b>最上面（北邊王前）</b>集合' },
    ],
  },
  極死: {
    look: '場地中央的<b>黑紅色暗球</b>。',
    cases: [
      { zone: 'all', when: '詠唱時', do: '先到<b>西、南或東端</b>（A 西、B 南、C 東）' },
      { zone: 'all', when: '被吸到中央附近', do: '先停住，<b>中央圓炸完立刻進中央</b>躲環形' },
      { zone: 'all', when: '開了防擊退', do: '不會被吸，站近一點就好' },
    ],
  },
  超賦: {
    look: '王的台詞：<b>狂風</b>＝存超勁風，<b>死亡</b>＝存極死。',
    cases: [
      { zone: 'all', when: '存了超勁風', do: '下一次暗之刃躲完，<b>立刻</b>到藍圈外正東或正西' },
      { zone: 'all', when: '存了極死', do: '下一次暗之刃躲完，<b>立刻</b>處理極死' },
      { zone: 'all', when: '兩種都是', do: '攻略建議這時<b>開防擊退</b>' },
    ],
  },
  超石化: {
    look: '2 個邪眼在<b>東或西</b>哪一側（兩個在同一側）。',
    cases: [
      { zone: 'all', when: '原地處理', do: '判定時面向<b>沒有邪眼的東或西方向</b>' },
      { zone: 'all', when: '更安全', do: '跑到<b>王最左側或最右側的角落</b>，<b>面向場外</b>面壁，判定結束再回頭' },
    ],
  },
  三重暗之戰技: {
    look: '詠唱中小王<b>依序亮出的三個特效</b>，<b>記住順序</b>。',
    cases: [
      { zone: 'all', when: '單手球', do: '外場躲到<b>沒球那半邊</b>；內場靠那側的人換到打不到的格子' },
      { zone: 'out', when: '雙手球', do: '<b>MT＋H2、D1＋D3、D2＋D4</b> 分攤' },
      { zone: 'out', when: '黑霧', do: '照相對方向散開，<b>只在前側散</b>' },
    ],
  },
  波動球: {
    look: '格子和平臺上的塔。',
    cases: [
      { zone: 'in', when: '內場', do: '踩<b>自己角落的塔格</b>' },
      { zone: 'out', roles: ['MT', 'D1', 'D3'], when: '外場 MT／D1／D3', do: '踩 <b>12／9 點</b>' },
      { zone: 'out', roles: ['H2', 'D2', 'D4'], when: '外場 H2／D2／D4', do: '踩 <b>6／3 點</b>' },
    ],
  },
  恐懼之雲: {
    look: '王身邊的暗雲：<b>環形</b>，或是<b>方形、紫電往外擴散成十字</b>。',
    cases: [
      { zone: 'in', when: '環形・內場', do: '站<b>靠王的格子</b>（各條中段）；凸出格整格會被打到，十字路口格站<b>靠王那一角</b>' },
      { zone: 'out', when: '環形・外場', do: '到<b>平臺緊貼華容道的那一小塊</b>' },
      { zone: 'in', when: '十字・內場', do: '站在格子的<b>外半邊</b>' },
      { zone: 'out', when: '十字・外場', do: '沿環狀地板到<b>斜角</b>' },
    ],
  },
  波動的詛咒: {
    look: '自己身上的倒數。',
    cases: [{ zone: 'out', when: '倒數快結束', do: '轉向<b>不會打到人的方向</b>（通常朝場外）' }],
  },
  種子彈: {
    look: '頭上有<b>紫色種子</b>的人。',
    cases: [
      { zone: 'out', when: '外場被點', do: '放<b>平臺 3／9 點</b>，照 MT H2 D1 D2 D3 D4 的順序，前者放 9 點' },
      { zone: 'in', when: '內場被點', do: '放<b>面向平臺的直條中段</b>' },
      { zone: 'in', when: '同一角點 2 人', do: '照 <b>H > D > T</b>，前面的人補到同側空角，另一人放自己角落橫條靠中央那格' },
      { zone: 'all', when: '放完', do: '<b>立刻離開那格</b>（荊棘會佔格），其他人讓路' },
    ],
  },
  荊棘叢生: {
    look: '連線最近的 1 人；被連的人身上有<b>紫色荊棘</b>。',
    cases: [
      { zone: 'out', side: -1, when: '外場詠唱時（西平臺）', do: '<b>H2 外側偏北、D4 外側偏南、D2 內側偏北、D3 內側偏南</b>的荊棘旁；MT、D1 留小王腳下' },
      { zone: 'out', side: 1, when: '外場詠唱時（東平臺）', do: '<b>H2 外側偏南、D4 外側偏北、D2 內側偏南、D3 內側偏北</b>的荊棘旁；MT、D1 留小王腳下' },
      { zone: 'out', when: '外場連線後', do: '沿環狀地板拉遠：西平臺 <b>H2／D2 往北、D3／D4 往南</b>，東平臺相反' },
      { zone: 'in', when: '內場', do: '北半、南半各一對（西北＋東北、西南＋東南，多半是坦克），沿橫條跑到<b>東西兩端</b>（約 7 格）' },
    ],
  },
  凝聚式波動砲: {
    look: '王周身<b>橙黃色蓄能</b>（紫黑色懸浮球是分散式）。',
    cases: [
      { zone: 'out', when: '外場', do: '整組<b>集合在平臺中央</b>' },
      { zone: 'in', when: '內場', do: '角落 3 人站 <b>L 形</b>：角落格＋坦克往中間 1 格＋凸出格' },
    ],
  },
  分散式波動砲: {
    look: '王周身<b>紫黑色懸浮球</b>（橙黃色蓄能是凝聚式）。',
    cases: [
      { zone: 'in', when: '內場', do: '站<b>待機格中央</b>' },
      { zone: 'out', when: '外場', do: '散開到平臺四角與環狀地板，<b>MT、H2 站靠內一點</b>' },
    ],
  },
  迴旋式波動砲: {
    look: '王周圍的環形箭頭：<b>橘色＝順時針</b>、<b>藍色＝逆時針</b>，以及王面向東或西。',
    cases: [
      { zone: 'in', when: '內場讀條時', do: '先<b>刷新站太久的格子</b>，坦克先移到深處格' },
      { zone: 'in', when: '內場開始轉後', do: '跟著直線<b>一格一格往已經掃過的格子補</b>（坦克 → 補師 → DPS）' },
      { zone: 'out', when: '外場', do: '躲完跳躍波動砲後<b>避開黃色直線</b>：第一擊掃平臺中線，站到南北兩側' },
    ],
  },
  跳躍波動砲: {
    look: '技能名是<b>正側</b>還是<b>側正</b>。',
    cases: [
      { zone: 'out', when: '正側跳躍波動砲', do: '先站<b>兩側</b>，再進<b>正面</b>' },
      { zone: 'out', when: '側正跳躍波動砲', do: '先站<b>正面</b>，再到<b>兩側</b>' },
    ],
  },
  混沌迫近: {
    cases: [
      { zone: 'out', roles: ['D2', 'D3', 'D4'], when: '外場 D2／D3／D4', do: '<b>東西平臺互換</b>' },
      { zone: 'out', roles: ['MT', 'H2', 'D1'], when: '外場 MT／H2／D1', do: '進<b>另一側</b>的北端或南端角落（A 隊進東側、C 隊進西側）' },
      { zone: 'in', when: '那兩個角落的人', do: '換到<b>另一側平臺</b>（西側角落→東平臺、東側角落→西平臺）' },
      { zone: 'in', when: '其他內場角落', do: '兩角互換。換位後照新座位站，<b>坦克要挑釁</b>' },
    ],
  },
  潛地式波動砲: {
    look: '被點的人腳下的預兆。',
    cases: [
      { zone: 'in', when: '被點名', do: '<b>預兆一出來就</b>從角落格沿井字外圈<b>順時針跑一圈</b>回定點' },
      { zone: 'in', when: '沒被點', do: '進<b>凸出格</b>讓路' },
    ],
  },
};
