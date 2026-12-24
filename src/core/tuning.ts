// 估計值集中處。docs/cod-mechanics.md 第 5 節列的「需實戰校正」數值都在這裡。
// 標「docs」的是文件明寫的數值，其餘都是估計（依實戰校正時只改這個檔）。
// 時間欄位都是「相對機制起點 t0」的秒數。

/** 跑速 m/s（估計） */
export const RUN = 6;
/** 疾跑倍率（估計 +30%） */
export const SPRINT_MUL = 1.3;
/** 加重倍率（估計 −50%） */
export const HEAVY_MUL = 0.5;
/** 角色判定圈半徑 m（估計）。所有 AOE 判定都用「判定圈碰到預兆邊緣即中」，安全區則要求判定圈整個在內 */
export const HIT = 0.5;

/** Bot 看到預兆後多久開始動（反應時間，估計） */
export const REACT = 0.6;
/** 攻擊範圍（地面預兆）出現到實際判定的緩衝（估計） */
export const TELE_SHOW = 2;
/** 模擬固定時間步長（秒） */
export const SIM_DT = 1 / 120;
/** 鏡頭：固定視角時畫面中心到邊的距離、跟隨時的距離（m） */
export const VIEW_FIXED = 40;
/** 固定鏡頭的中心往北移：場地北緣（王、P1 單手安全區）不要被上方的詠唱條擋住（技能列在場地下方另一條，不會擋） */
export const VIEW_FIXED_CY = -7;
export const VIEW_FOLLOW = 21;
/** 跟隨鏡頭的距離（畫面中心到邊幾公尺）：近＝原本的放大、中、遠＝看得到場外邪眼、破片雲 */
export const VIEW_ZOOM = { near: VIEW_FOLLOW, mid: 28, far: 36 } as const;
/** 預兆判定前閃爍的秒數 */
export const TELE_FLASH = 0.3;
/** 回放：判定前後各錄幾秒、錄影頻率、播放倍速 */
export const REPLAY = { before: 4, after: 1, hz: 30, speed: 0.35 } as const;

export const EMBRACE = {
  /** 陰冷擁抱詠唱秒數（估計）；詠唱結束才上減益 */
  cast: 3,
  /** 攥魂之手矩形長度 = 一格（docs） */
  handLen: 8.8,
  /** 矩形寬度（估計，docs【未知】） */
  handW: 4,
  /** 矩形起點在玩家身後的距離（估計） */
  handBack: 1.5,
  /** 手生成後多久判定（估計） */
  handDelay: 1.25,
  /** 剩幾秒時附加加重（docs） */
  heavyAt: 1,
  /** 加重持續（docs） */
  heavyDur: 2,
  /** 剩幾秒時出現提示（docs） */
  warnAt: 5,
  /** 離場邊幾公尺內算「外周」（估計） */
  edgeOk: 8,
} as const;

export const VOLLEY = {
  /** 四輪：雲發光時間（估計） */
  glow: [0, 1.5, 4, 5.5],
  /** 四輪：發射時間（估計） */
  fire: [4, 5.5, 7.5, 9],
  /** 地面預兆提前秒數（估計） */
  teleLead: 1.2,
  /** 雲距離場邊（估計，示意） */
  cloudOut: 3.2,
} as const;

export const FLARE = {
  cast: 6.5,
  /** 丟到指定端點的容許距離（估計） */
  spotTol: 6,
  /** 沒被點的人至少要離目標多遠（估計） */
  safeDist: 8,
  /** 沒被點的人離北邊集合點的容許距離（估計） */
  stackTol: 6,
} as const;

export const HOLY = {
  cast: 4,
  /** 分攤圈半徑（估計） */
  stackR: 3.2,
} as const;

export const BLADE = {
  cast: 4.5,
  /** 單手安全區：王前方、沒舉刀那側的圓（估計） */
  pocketX: 11,
  pocketY: -10.5,
  pocketR: 6.5,
  /** 雙手：王周圍大圓半徑（估計） */
  bothR: 17,
  /** P2 雙手（鋼鐵）：幾乎蓋滿魔法陣的大橢圓，只剩東西角尖和南側（使用者截圖換算，估計） */
  bothCY: -6,
  bothRX: 30,
  bothRY: 26,
} as const;

export const ENHANCE = { cast: 2.5 } as const;

export const PETRIFY = {
  cast: 4.5,
  /** 面向王或邪眼幾度內會石化（估計 ±60°） */
  gazeAngle: Math.PI / 3,
  /** 石化秒數（docs） */
  stoneDur: 9,
  /** 邪眼在場外多遠、南北間距（估計） */
  eyeOut: 2.5,
  eyeY: 4.5,
  /** 角落面壁的位置：王最左／最右側（翅膀盲區）、魔法陣北角切平線下方（估計） */
  cornerX: 11,
  cornerY: -13.5,
} as const;

export const AERO = {
  /** 藍圈半徑（估計） */
  blueR: 6,
  /** 擊退距離與時間（估計） */
  kbDist: 16,
  kbTime: 0.6,
  /** 超賦後無讀條：暗之刃判定後幾秒（估計） */
  storedDelay: 2,
} as const;

export const DEATH = {
  /** 吸引距離與時間（估計） */
  pullDist: 16,
  pullTime: 0.7,
  /** 中央圓半徑（估計：場地正中央那塊小菱形的大小） */
  circleR: 6,
  /** 離中心幾公尺以外算「端點」：被吸 pullDist 後會停在中央圓外（西、東、南三側） */
  safeFrom: 22.5,
  /** 吸引後多久出中央圓預兆 / 判定（估計） */
  circleTele: 0.85,
  circleAt: 1.85,
  /** 環形判定（= 圓炸後 1.6 秒，估計；測試回饋：實戰中央圓一炸就要立刻進去） */
  donutAt: 3.45,
  storedDelay: 2,
} as const;

export const BEAM = {
  cast: 4,
  /** 線寬（估計） */
  width: 6.5,
  /** 排最前面的人離王幾公尺（三條線在這之後才分開，估計） */
  front: 17,
  /** 4 輪間隔（估計） */
  interval: 1.2,
} as const;

export const DELUGE = { cast: 4 } as const;

/** 暗之大氾濫：詠唱秒數（估計）；出血 15 秒（docs） */
export const GREAT_DELUGE = { cast: 6, bleed: 15 } as const;

/**
 * P1 開場（準備階段）：場地是大圓形，地面中央有一個轉 45° 的正方形（依實際地圖：四個角離中心約 6.5 m）；
 * 攻略說的「地面直角線」是它的北角（雙手暗之刃退到北角就安全）。尺寸都是估計。
 */
export const OPENER = {
  /**
   * 2 次暗之刃的起點、暗之大氾濫的起點（相對 P1 開始）。間隔參考 cactbot 時間軸：兩次暗之刃判定相隔約 12 秒，
   * 第二次判定到暗之大氾濫判定約 13 秒；暗之大氾濫維持原本的 30 秒，進入 P2 的時間不變。
   */
  blades: [6, 18],
  deluge: 30,
  /** 圓形場地半徑：和 P2 菱形的東、西、南角同一個圓 */
  roundR: 31,
  /** 單手暗之刃安全區：場地北緣、王的左右兩側各一個圓（示意圖 ±0.29R、−0.92R，半徑 0.24R） */
  pocketX: 9,
  pocketY: -28.5,
  pocketR: 7.4,
  /**
   * 雙手暗之刃：北半場的大範圍（橢圓，從場地北緣打到正方形北角再往北一點，y＝−8）；
   * 站到地面中央正方形的北角就安全（攻略：不用退太後面）
   */
  bothCY: -19.5,
  bothRX: 30.4,
  bothRY: 11.5,
} as const;

/** 地面中央正方形：四個角離中心的距離（北角在 y＝−FLOOR_SQ，雙手暗之刃的安全點） */
export const FLOOR_SQ = 6.5;

/** P2 魔法陣：菱形把北角切平，y 小於這條線（王底下）沒有地板（示意圖 −R/2） */
export const GEM_CUT = -15.5;

// ===================== P2 =====================
// 場地形狀依攻略示意圖判讀（docs/p2-strategy.md），尺寸全部是估計。

export const P2 = {
  /** 內場格子邊長 m（估計） */
  cell: 4,
  /** 8×8 方格，只有第 1、6 列與第 1、6 行有地板（攻略圖） */
  n: 8,
  bars: [1, 6] as readonly number[],
  /**
   * 平臺：|x| ∈ [px0, px1]、|y| ≤ ph（估計）。實際場地的平臺是緊貼華容道的長方形（從華容道一路延伸到環狀地板）；
   * 內側留 0.6 m 空隙：一般移動過不去（攻略：平臺與內場相接，一般移動無法通過，突進、縮地有效）
   */
  px0: 12.6,
  px1: 28,
  ph: 5,
  /** 環狀地板半徑範圍（估計） */
  ring0: 23,
  ring1: 27,
  /** 小王在平臺中央，面向場外（攻略：拉王面向場外） */
  sbX: 23.5,
  /** 格子：單人站 40 秒變紅、45 秒消失；2 人以上 1 秒後消失；消失 1 秒後重生（docs） */
  standRed: 40,
  standGone: 45,
  crowdGone: 1,
  regen: 1,
} as const;

export const DOMAIN = {
  cast: 4,
  /** 深暗領域後環狀地板變成出血區域的秒數（估計；docs 寫「持續一段時間的出血區域」，攻略寫「即死地板」） */
  bleed: 20,
} as const;

export const TRIPLE = {
  /** 三重暗之戰技：詠唱秒數、三次判定的間隔、Bot 每擊前多久開始移動；詠唱中依序亮球的間隔與每個球亮幾秒（估計） */
  cast: 5,
  gap: 3,
  tell: 3,
  show: 1.4,
  showFor: 1.1,
  /**
   * 單手球：小王左／右半場的半圓半徑。使用者回饋：只蓋到小王正前方內場直條（縱向格，|x| 8～12 m）的一半，
   * 所以邊緣在直條中線 |x| = 10 m：sbX 23.5 − 10 = 13.5。站直條格子偏本體側（中線內側）安全、偏平臺側會中。
   * （原本 17 m 會蓋滿整條直條。）
   */
  halfR: 13.5,
  /** 雙手球：最近 3 人的 2 人分攤圓半徑（估計） */
  pairR: 2.2,
  /** 黑霧：最近 6 人的直線寬度的一半、長度（估計） */
  lineHalfW: 1,
  lineLen: 40,
} as const;

/**
 * P3 換位後的時間軸：cactbot cloud_of_darkness_chaotic.txt，混沌迫近判定（808.2）起算的秒數。
 * 全部是「判定／生效」的時間（cactbot 的 Ability 列；多段的招取第一段）；模擬器各招的詠唱開始時間由這些值往回推。
 */
export const POSTSWAP = {
  /** 波動的詛咒上詛咒 820.1（之後 25／56／104 秒的詛咒式波動砲＝845.3、876.2、924.3） */
  curse: 11.9,
  /** 波動球出塔 830.2（Particle Concentration） */
  ballOn: 22.0,
  /** 塔判定 841.5（換位後塔出現到判定 11.3 秒，比開場的估計值長） */
  tower: 33.3,
  /** 跳躍波動砲第一發 833.2（Phaser；831.2 的「正側／側正跳躍波動砲」是預告那一列，不是判定） */
  jumpHit: 25.0,
  /** 深暗領域判定 847.5 */
  domain: 39.3,
  /** 潛地式第一發追擊 861.5（Feint Particle Beam chasing AoEs；856.5 是假詠唱結束）；模擬器詠唱 6 秒、結束後 1 秒第一發 */
  dive: 53.3,
  /** 三重暗之戰技第一擊 864.4（the Third Art of Darkness，duration 7：7 秒內三擊；模擬器詠唱 5 秒、每 3 秒一擊＝56.2／59.2／62.2） */
  triple: 56.2,
  /** 恐懼之雲判定 891.1 */
  fear: 82.9,
  /** 跳躍波動砲第一發 902.2（900.2 是預告那一列） */
  jump2Hit: 94.0,
  /** 凝聚式／分散式判定 909.8 */
  charge: 101.6,
  /** 小王暗之氾濫開始詠唱（會被打斷，cactbot 沒有這一列；照原本放在凝聚式／分散式判定後 5 秒） */
  sbDeluge: 106.6,
  /** 小王不可選中 927.4（--adds untargetable--）：模擬器的雲散在這時判定（小王消失）；cactbot 的 Evaporation（雲散）在 930.4 */
  vanish: 119.2,
  /** 暗之氾濫（階段結束）935.2 */
  flood: 127.0,
} as const;

export const WAVEBALL = {
  /** 波動球詠唱秒數；塔出現後幾秒判定（估計） */
  cast: 10,
  soak: 6,
  /** 外場三人塔：半徑、離小王的距離（估計） */
  outerR: 2.5,
  outerD: 2.5,
} as const;

// ===================== P3 華容道：其餘機制（尺寸、秒數全部是估計） =====================

export const P3 = {
  /** 內場 Bot 換格：每一步的間隔（一次走一格） */
  stepDt: 0.7,
  /**
   * 恐懼之雲：詠唱、環形內外半徑、十字半寬、恐怖秒數（docs 6 秒）。
   * 月環（使用者確認）：幾乎蓋滿整個外場，只有平臺緊貼華容道的一小塊安全；內場最外圈的凸出格會被打到。
   * 內緣 r0 只給恐懼之雲用：原本 17 m，使用者回饋安全區太大，照截圖手畫的紅圈（量起來約 14 m）改成 14 m。
   * 凸出格整格會被打到；十字路口格中心（14.1 m）也會被打到，只有靠王那一角安全（使用者確認）。
   */
  fear: { cast: 5, r0: 14, r1: 29.5, crossHW: 10, stun: 6 },
  /** 波動的詛咒：詠唱；詛咒式波動砲扇形半徑、半張角 */
  curse: { cast: 4, r: 20, w: (15 * Math.PI) / 180 },
  /** 種子彈：詠唱、點名到落地、圓形半徑、荊棘範圍、兩個荊棘太近會大爆炸的距離、荊棘佔格的寬限秒數 */
  seed: { cast: 4, mark: 8, r: 3, thornR: 1.5, boom: 3, grace: 1 },
  /** 荊棘叢生：詠唱、連線秒數（docs 18 秒）、剩 5 秒時要拉開的距離（外場荊棘、內場兩人） */
  thorn: { cast: 4, dur: 18, warnLeft: 5, pull: 14, pair: 22 },
  /** 小王暗之氾濫（可打斷） */
  sbDeluge: { cast: 6 },
  /** 凝聚式：詠唱、直線半寬、外場／內場需要的人數；分散式：內場圓形半徑、外場圓形半徑（玩家回饋：外場要大一些）、外場晚幾秒 */
  charge: { cast: 5, hw: 2.5, needOut: 4, needIn: 2 },
  spread: { cast: 5, r: 3, rOut: 5, outerDelay: 2 },
  /**
   * 迴旋式：詠唱、5 擊間隔、每擊轉幾度、直線半寬、長度（打到外場平臺與環狀地板）。
   * 使用者確認：讀條約 10～12 秒；直線寬度大概是內場一格的邊長（全寬 4 m）。
   */
  spin: { cast: 11, gap: 1.4, step: (22.5 * Math.PI) / 180, hw: 2, len: 30 },
  /** 跳躍波動砲：小王跳到平臺外側（相對 f）面向內場、扇形半徑、半張角、兩發間隔 */
  jump: { f: 4, r: 10.5, w: Math.PI / 4, gap: 1.6 },
  /** 混沌迫近：詠唱、眩暈 */
  swap: { cast: 5, stun: 2 },
  /** 潛地式：詠唱、16 發的間隔、落在幾秒前的位置、圓形半徑 */
  dive: { cast: 6, n: 16, gap: 0.3, lag: 1, r: 2.5 },
  /** 磔殺：詠唱、圓形半徑（坦克死刑） */
  impale: { cast: 4, r: 5 },
  /** 雲散：詠唱 */
  vanish: { cast: 5 },
} as const;

// ===================== 子言+MMW 打法（docs/zy-strategy.md）：只有站位相關的估計值，機制本身的尺寸和イディル改共用 =====================

export const ZY = {
  /** 火光：沒被點的人到王腳下集合（估計：魔法陣北角切平線下方 2 m）、容許距離 */
  crowd: { x: 0, y: -13.5 },
  crowdTol: 6,
  /** 恐懼之雲十字：外場沿環狀地板躲到斜角的角度（從東西軸往南北量，度；估計，要離十字線 10.5 m 以上） */
  fearCrossDeg: [31, 37, 43] as readonly number[],
  /**
   * 恐懼之雲環形：外場站平臺靠內場的邊緣（實戰截圖：D 站平臺最靠內場的邊緣、剛好在安全圓內）的 |x|，與由北到南 6 人的 y。
   * 估計：平臺內緣 12.6 m、環形內緣 14 m（判定圈 0.5 m，離王要小於 13.5 m），安全帶不到 1 m 寬；
   * 子言內場種子的荊棘在 (|x| 11.4, |y| 2)、半徑 1.5 m，|x| 13 m 時 |y| 要小於 0.8 m 才不會被刺傷，
   * 所以 6 人擠在平臺內緣中間南北 ±0.5 m（實戰可以重疊站），由北到南排。
   */
  fearRingX: 13,
  fearRingYs: [-0.5, -0.3, -0.1, 0.1, 0.3, 0.5] as readonly number[],
  /** 荊棘叢生：內場「補師＋坦克」連線，坦克沿橫條跑開，兩人要相距幾公尺才算拉斷（估計，artifact 用 12 m） */
  pairBreak: 12,
  /** 凝聚式：外場沿東西直線排在 MT 後面（相對 f, r；估計） */
  chargeOut: { MT: [-4, 0], H2: [-1.5, -1], D1: [-1.5, 1], D2: [1, -1], D3: [1, 1], D4: [3.5, 0] } as Record<string, readonly [number, number]>,
  /** 火光＋黑暗神聖：沒被點的人晚幾秒才離開王腳下集合點，等火光判定（估計） */
  holyDelay: 0.6,
  /**
   * 混沌迫近：外場誘導站位 [f（往場外）, y（絕對南北，北為負）]；估計。平臺外側 MT／H2／D1、內側 D2／D3／D4。
   * 小抄 platform-west-swap／platform-east-swap 都是真北朝上：兩個平臺都是 D1 北、MT 中、H2 南，D2 北、D3 中、D4 南（不左右鏡像）。
   */
  swapOut: { MT: [3.5, 0], H2: [3.5, 2.5], D1: [3.5, -2.5], D2: [-4, -2.5], D3: [-4, 0], D4: [-4, 2.5] } as Record<string, readonly [number, number]>,
} as const;
