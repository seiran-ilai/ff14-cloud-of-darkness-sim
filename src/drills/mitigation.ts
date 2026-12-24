// 時間軸的減傷標記：時間軸清單（ui/brief.ts）每一列招式名後面的小標記。只是提示，不影響判定。
// 分三種：
//   boss＝王減傷（雪仇、牽制、昏亂這類降低敵人傷害的技能；小王的招式要放在小王身上）；
//   party＝受傷減傷（團隊減傷、個人減傷）；
//   shield＝只能靠盾（百分比真實傷害、固定傷害：減傷無效、護盾有效）。
// 判斷依據（灰機 wiki 原文與 XIVAPI 的招式資料）：
//   - 全場 AOE、分攤、距離衰減、坦克死刑這類「一定會吃到」的傷害：王減傷＋受傷減傷都有效。
//   - 波動的詛咒（最大生命 30% 真實傷害）、混沌迫近（目前生命 50% 真實傷害）、荊棘叢生（沒拉斷時每秒固定傷害）：
//     wiki 寫明減傷無效、護盾有效。
//   - 躲得掉的招（陰冷擁抱、齊射式、恐懼之雲、跳躍、迴旋、潛地式、暗之刃）不標。
//   - 小王的暗之氾濫要打斷（打斷成功沒有傷害），不標；強制團滅的暗之大氾濫不標。

export type MitKind = 'boss' | 'party' | 'shield';

export const MIT_NAME: Record<MitKind, string> = { boss: '王減', party: '受減', shield: '盾' };
export const MIT_TIP: Record<MitKind, string> = {
  boss: '王減傷：雪仇、牽制、昏亂這類降低敵人傷害的技能（小王的招式放在小王身上）',
  party: '受傷減傷：團隊減傷或個人減傷',
  shield: '只能靠盾：減傷無效、護盾有效（真實傷害、固定傷害）',
};

const BOTH: MitKind[] = ['boss', 'party'];
/** 時間軸列的開頭（招式名） → 標記；照順序比對，先比到的算 */
const RULES: [string, MitKind[], string?][] = [
  ['暗之大氾濫（強制團滅）', []],
  ['暗之大氾濫', BOTH, '大傷害全場 AOE＋出血'],
  ['暗之氾濫（小王', [], ''],
  ['暗之氾濫', BOTH, '全場 AOE'],
  ['深暗領域', BOTH, '全場 AOE'],
  ['火光', BOTH, '距離衰減的全場 AOE（每隊伍 3 發）'],
  ['黑暗神聖', BOTH, '6 處分攤'],
  ['連射式波動砲', BOTH, '直線分攤連 4 次，最前面 2 人傷害較高'],
  ['超勁風', BOTH, '全場傷害＋擊退'],
  ['極死', BOTH, '距離衰減的吸引傷害'],
  ['暗之刃＋超勁風', BOTH, '無讀條的超勁風：全場傷害＋擊退'],
  ['暗之刃＋極死', BOTH, '無讀條的極死：距離衰減的吸引傷害'],
  // 波動球只標受減：塔的傷害來自內場中央的王，外場碰不到王，王減傷只有內場能放，不列為該做的事
  ['波動球', ['party'], '踩塔的人吃傷害（漏踩會變成全場的波動爆炸）'],
  ['凝聚式波動砲', BOTH, '直線分攤（坦克在最前）'],
  ['分散式波動砲', BOTH, '全員圓形散開'],
  ['磔殺', BOTH, '小王的坦克死刑（王減傷放在小王身上）'],
  ['三重暗之戰技', BOTH, '雙手球：離小王最近 3 人各一個 2 人分攤圓（王減傷放在小王身上）'],
  ['波動的詛咒', ['shield'], '全場最大生命 30% 真實傷害'],
  ['混沌迫近', ['shield'], '全場目前生命 50% 真實傷害'],
  ['荊棘叢生', ['shield'], '沒拉斷的連線每秒固定傷害'],
];

/** 這一列要標哪些減傷（陰冷擁抱的減益列、階段標題不標） */
export function mitOf(label: string): { kinds: MitKind[]; why: string } {
  if (label.startsWith('【')) return { kinds: [], why: '' };
  const r = RULES.find(([k]) => label.startsWith(k));
  return r ? { kinds: r[1], why: r[2] ?? '' } : { kinds: [], why: '' };
}

/** 一個標記（滑過看說明） */
export const mitChip = (k: MitKind, why = ''): string =>
  `<span class="mit mit-${k}" title="${MIT_TIP[k]}${why ? `｜${why}` : ''}">${MIT_NAME[k]}</span>`;

/** 時間軸列的標記串（包在 .mits 裡：幾個標記不拆到兩行） */
export const mitHtml = (label: string): string => { const m = mitOf(label); return m.kinds.length ? `<span class="mits">${m.kinds.map((k) => mitChip(k, m.why)).join('')}</span>` : ''; };

/** 時間軸卡片的圖例（手機沒有滑過，只列名稱） */
export const mitLegend = (mobile: boolean): string =>
  `<p class="mitlegend">減傷標記：${(['boss', 'party', 'shield'] as MitKind[]).map((k) => `${mitChip(k)}${MIT_TIP[k].split('：')[0]}`).join('　')}${mobile ? '' : '（滑過標記看說明）'}</p>`;
