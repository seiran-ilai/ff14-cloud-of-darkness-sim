// 每個機制在模擬器裡最適合練的項目（イディル改的 key；子言版在呼叫端加 zy: 前綴）。
// 教學頁的「練這招」與模擬器圖鑑的「練這招」共用。P1 開場、P3 開場這兩段裡的機制就練那一段。
export const MECH_DRILL: Record<string, string> = {
  暗之刃: 'blade', 暗之大氾濫: 'opener', 暗之氾濫: 'run:one:p2', 陰冷擁抱: 'embrace', 齊射式波動砲: 'volley', 火光: 'flareholy', 黑暗神聖: 'flareholy',
  連射式波動砲: 'beam', 超勁風: 'aero', 極死: 'death', 超賦: 'blade', 超石化: 'petrify',
  深暗領域: 'p2open', 三重暗之戰技: 'p3tower', 波動球: 'p3tower', 恐懼之雲: 'p3fear', 波動的詛咒: 'p3curse', 種子彈: 'p3seed', 荊棘叢生: 'p3seed',
  '暗之氾濫（小王）': 'p3interrupt', 凝聚式波動砲: 'p3charge', 分散式波動砲: 'p3charge', 磔殺: 'p3impale', 迴旋式波動砲: 'p3spin', 跳躍波動砲: 'p3spin',
  混沌迫近: 'p3swap', 潛地式波動砲: 'p3dive', 雲散: 'run:one:p3',
};
