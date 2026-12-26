// 練習項目和目前座位的關係：跟你無關的機制在按鈕列變淡（還是可以點）。按鈕列、隨機練習清單、教學頁共用。
// 要考慮混沌迫近（換位）：看這個座位在 P3「可能待過的所有區域」（drills/swapseat.ts 的分類），
// 只要任何一區會碰到這個機制就不變淡。兩套打法換位規則不同，所以要傳打法。
import { zoneOf } from '../core/p2';
import { roleType, type Alliance, type Role } from '../core/constants';
import type { Strategy } from '../core/strategy';
import { swapKind } from './swapseat';

/** 這個座位在 P3 可能待過的區域 */
export function p3Zones(s: Strategy, al: Alliance, role: Role): { inner: boolean; outer: boolean } {
  const k = swapKind(s, al, role);
  // goIn：外場 → 內場；maybeOut：內場，可能換到外場；platform：一直在外場（東西平臺互換）。
  // 內場座位全部是角落座位（maybeOut），所以每個座位都可能到外場
  return { inner: k !== 'platform', outer: k !== 'maybeOut' || zoneOf(al, role) === 'in' };
}

/**
 * 會在外場當 MT 的座位：外場 MT 本人，以及可能換到外場的內場坦克
 * （イディル改：角落坦克和外場 MT 同職能互換；子言：換出去的人照本人職能補位，坦克補 MT）
 */
const mayBeOuterMT = (s: Strategy, al: Alliance, role: Role): boolean =>
  swapKind(s, al, role) === 'maybeOut' ? roleType(role) === 'tank' : role === 'MT';

/** 跟座位無關的話回傳原因（給按鈕的提示文字）；有關回傳 null */
export function unrelated(key: string, al: Alliance, role: Role, s: Strategy): string | null {
  const z = p3Zones(s, al, role);
  switch (key) {
    case 'p3curse': return z.outer ? null : '波動的詛咒只上在外場，這個座位不會到外場';
    // 磔殺整場只有一次、在混沌迫近之前（drills/p2.ts），所以只看原座位
    case 'p3impale': return zoneOf(al, role) === 'in' ? '磔殺在換位前，只有外場的人會遇到' : null;
    case 'p3interrupt': return mayBeOuterMT(s, al, role) ? null : '只有外場的坦克（MT）要用插言打斷';
    case 'p2grid': return z.inner ? null : '這個座位整場都在外場（D2／D3／D4 不會換到內場），沒有格子';
    default: return null;
  }
}

/** 頁首座位資訊（顯示在職能旁邊）：「P3 華容道：」灰字，後面是位置，例如「P3 華容道：西平臺」 */
export const seatHtml = (al: Alliance, role: Role): string => seatText(al, role).replace(/^P3：/, '<span class="muted">P3 華容道：</span>');
/** P3 華容道的座位說明（純文字，「P3：西平臺」；準備卡、教學頁另外加上「華容道」） */
export function seatText(al: Alliance, role: Role): string {
  const z = zoneOf(al, role);
  if (z !== 'in') return `P3：${z < 0 ? '西平臺' : '東平臺'}`;
  const corner = ({ 'A-H1': '西北', 'A-ST': '西北', 'B-D1': '西北', 'C-H1': '東北', 'C-ST': '東北', 'B-D2': '東北', 'B-D3': '西南', 'B-MT': '西南', 'B-H1': '西南', 'B-D4': '東南', 'B-ST': '東南', 'B-H2': '東南' } as Record<string, string>)[`${al}-${role}`];
  return `P3：內場・${corner}角`;
}
