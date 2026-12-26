// 教學頁的「兩套打法對照表」：每列一招，イディル改怎麼處理／子言+MMW 怎麼處理（資料：drills/stratdiff.ts，和模擬器說明卡同一份）。
// 目前選的那套打法的欄位加亮。手機版每列改成上下排（CSS：styles/guide.css .gcmp）。網址 #compare 會直接展開並捲到這裡。
import { richText } from '../core/glossary';
import { STRATEGY_NAME, type Strategy } from '../core/strategy';
import { DIFF_PHASE_NAME, STRAT_DIFF, diffLabel, type StratDiff } from './stratdiff';

export function compareHtml(cur: Strategy, open = false): string {
  const phases = [...new Set(STRAT_DIFF.map((d) => d.phase))] as StratDiff['phase'][];
  const th = (s: Strategy): string => `<th scope="col"${s === cur ? ' class="cur"' : ''}>${STRATEGY_NAME[s]}${s === cur ? '<small>（目前）</small>' : ''}</th>`;
  const rows = phases.map((p) => `<tr class="gcmpph"><th colspan="3" scope="rowgroup">${DIFF_PHASE_NAME[p]}</th></tr>`
    + STRAT_DIFF.filter((d) => d.phase === p).map((d) => `<tr><th scope="row">${diffLabel(d)}</th>`
      + `<td data-s="${STRATEGY_NAME.idyll}"${cur === 'idyll' ? ' class="cur"' : ''}>${d.idyll}</td>`
      + `<td data-s="${STRATEGY_NAME.zy}"${cur === 'zy' ? ' class="cur"' : ''}>${d.zy}</td></tr>`).join('')).join('');
  return `<details class="gcmp" id="compare"${open ? ' open' : ''}><summary>兩套打法對照表（${STRAT_DIFF.length} 處不同）</summary>`
    + `<table><thead><tr><th scope="col">機制</th>${th('idyll')}${th('zy')}</tr></thead><tbody>${richText(rows)}</tbody></table>`
    + '<p class="muted">表上沒有的招式，兩套打法處理相同。</p></details>';
}
