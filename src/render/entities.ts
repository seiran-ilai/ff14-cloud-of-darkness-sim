// 玩家與隊友：圓形底座＋面向扇形＋判定圈；石化、加重、眩暈、陣亡時外觀改變
import { ROLE_COL, roleType } from '../core/constants';
import { dirV } from '../core/geometry';
import { HIT } from '../core/tuning';
import type { Entity, RenderState } from '../game/state';
import { px, text, circle, lerp, lerpAng, badge, smallView } from './canvas';
import { drawIconRow, drawHeadMark } from './marks';

/**
 * 這一幀「你」的位置和標籤範圍（世界單位）：小王名稱這類標籤用來避開（render/p2.ts）。
 * 玩家最後才畫，標籤會蓋在別人上面；但先畫的標籤要知道「你」在哪才能讓開，所以每幀先算一次
 */
export const meSpot = { x: 0, y: 0, labelY: 0, hw: 0, hh: 0 };

/** 寬 2hw、高 2hh、中心 (x, y) 的標籤會不會蓋到「你」（標籤或身體） */
export function hitsMe(x: number, y: number, hw: number, hh: number): boolean {
  const near = (cx: number, cy: number, w: number, h: number): boolean => Math.abs(x - cx) < hw + w && Math.abs(y - cy) < hh + h;
  return near(meSpot.x, meSpot.labelY, meSpot.hw, meSpot.hh) || near(meSpot.x, meSpot.y, px(9), px(9));
}

/** 「你」標籤的字級（CSS px）：舞台小的時候大一點 */
const meSize = (): number => (smallView() ? 15 : 13);

/** 算出「你」的位置與標籤範圍（drawEnt 畫玩家時用同一套算法） */
export function placeMe(G: RenderState, alpha: number): void {
  const e = G.player, x = lerp(e.px, e.x, alpha), y = lerp(e.py, e.y, alpha);
  const sz = meSize();
  meSpot.x = x; meSpot.y = y;
  meSpot.labelY = y - meLift(G, e);
  meSpot.hw = px(sz * 0.5 + 6); meSpot.hh = px(sz / 2 + 3);
}

/** 「你」標籤離腳下的高度：頭上有狀態圖示、點名標記時往上讓 */
function meLift(G: RenderState, e: Entity): number {
  const stone = e.stun > G.t && e.stunKind === 'stone', heavy = has(G, e, 'heavy');
  const nIcons = (e.embs.length ? 1 : 0) + (e.curse && e.curse > G.t ? 1 : 0) + (heavy ? 1 : 0) + (stone ? 1 : 0);
  const mk = (e.flareUntil ?? 0) > G.t || (e.mark && e.mark.until > G.t);
  const stack = (nIcons && !e.dead ? 1.5 + 0.2 : 0) + (mk && !e.dead ? MS(true) + 0.2 : 0);
  return Math.max(2.5, 1 + px(meSize() / 2 + 8)) + stack;
}

/** 頭頂標記大小（世界單位） */
const MS = (me: boolean): number => (me ? 1.9 : 1.5);
const has = (G: RenderState, e: Entity, k: 'sprint' | 'akb' | 'heavy'): boolean => (e.buffs[k] || 0) > G.t;

export function drawEnt(c: CanvasRenderingContext2D, e: Entity, G: RenderState, alpha: number): void {
  const x = lerp(e.px, e.x, alpha), y = lerp(e.py, e.y, alpha), face = lerpAng(e.pface, e.face, alpha);
  const me = e.isPlayer;
  const col = ROLE_COL[roleType(e.role)];
  const r = me ? 1 : 0.72;
  const stone = e.stun > G.t && e.stunKind === 'stone';
  const stunned = e.stun > G.t && !stone;
  const heavy = has(G, e, 'heavy');
  c.save();

  // 面向扇形（90°）
  const fr = me ? 3.4 : 2;
  const a0 = face - Math.PI / 2 - Math.PI / 4, a1 = face - Math.PI / 2 + Math.PI / 4;
  const g = c.createRadialGradient(x, y, r * 0.6, x, y, fr);
  const fc = e.dead ? '120,120,120' : me ? '255,255,255' : '220,220,255';
  g.addColorStop(0, `rgba(${fc},${me ? 0.42 : 0.22})`);
  g.addColorStop(1, `rgba(${fc},0)`);
  c.fillStyle = g;
  c.beginPath(); c.moveTo(x, y); c.arc(x, y, fr, a0, a1); c.closePath(); c.fill();
  if (me) {
    c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = px(1.2);
    c.beginPath(); c.moveTo(x, y); c.arc(x, y, fr, a0, a1); c.closePath(); c.stroke();
  }

  // 加重：腳下橘色鎖鏈環
  if (heavy && !e.dead) {
    c.strokeStyle = '#ff8f3d'; c.lineWidth = px(me ? 3 : 2); c.setLineDash([px(4), px(3)]);
    circle(c, x, y, r + 0.45); c.stroke(); c.setLineDash([]);
  }

  // 你：腳下脈動的金色光圈（螢幕上至少 12～14 px，手機的小舞台也找得到自己）
  if (me && !e.dead) {
    const ring = Math.max(r + 0.5, px(smallView() ? 14 : 12)) + px(2) * (1 + Math.sin(G.t * 5)) / 2;
    c.strokeStyle = 'rgba(255,214,102,.9)'; c.lineWidth = px(2.5);
    circle(c, x, y, ring); c.stroke();
    c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineWidth = px(1);
    circle(c, x, y, ring + px(2)); c.stroke();
  }

  // 底座（手機的小舞台：自己的底座至少 6.5 px，不會小到看不見；實際判定大小是下面的黃色判定圈）
  circle(c, x, y, me ? Math.max(r, px(smallView() ? 6.5 : 0)) : r);
  c.fillStyle = e.dead ? '#444' : stone ? '#8d8d8d' : col;
  c.fill();
  c.lineWidth = px(me ? 3 : 1.2);
  c.strokeStyle = me ? '#fff' : '#0b0a12';
  c.stroke();
  if (stone) {
    // 石化裂紋
    c.strokeStyle = '#3c3c3c'; c.lineWidth = px(1.5);
    c.beginPath(); c.moveTo(x - r * 0.6, y - r * 0.3); c.lineTo(x - r * 0.1, y + r * 0.1); c.lineTo(x + r * 0.2, y - r * 0.4); c.lineTo(x + r * 0.6, y + r * 0.2); c.stroke();
  }
  if (e.dead) {
    c.strokeStyle = '#ff5d6c'; c.lineWidth = px(2.5);
    c.beginPath(); c.moveTo(x - r * 0.6, y - r * 0.6); c.lineTo(x + r * 0.6, y + r * 0.6); c.moveTo(x + r * 0.6, y - r * 0.6); c.lineTo(x - r * 0.6, y + r * 0.6); c.stroke();
  }

  // 面向指示
  const v = dirV(face), L = r + (me ? 1.1 : 0.6);
  c.strokeStyle = me ? '#fff' : 'rgba(255,255,255,.75)';
  c.lineWidth = px(me ? 3 : 1.5);
  c.beginPath(); c.moveTo(x + v.x * r * 0.4, y + v.y * r * 0.4); c.lineTo(x + v.x * L, y + v.y * L); c.stroke();

  // 判定圈（實際判定大小）
  if (me) { c.strokeStyle = '#ffe28a'; c.lineWidth = px(1.5); circle(c, x, y, HIT); c.stroke(); }

  // 眩暈：頭上轉圈的星星
  if (stunned) {
    for (let i = 0; i < 3; i++) { const a = G.t * 4 + (i * 2 * Math.PI) / 3; c.fillStyle = '#ffe066'; circle(c, x + Math.cos(a) * 1.1, y - r - 0.8 + Math.sin(a) * 0.35, 0.22); c.fill(); }
  }
  // 頭上的狀態：遊戲狀態小圖示（暗之擁抱、波動的詛咒、加重、石化）
  const st: number[] = [];
  if (e.embs.length) st.push(214242);
  if (e.curse && e.curse > G.t) st.push(215284);
  if (heavy) st.push(215002);
  if (stone) st.push(215001);
  const ih = me ? 1.5 : 1.15;
  if (st.length && !e.dead) drawIconRow(c, st, x, y - r - 0.35, ih);
  // 頭頂點名標記（自繪）：火光、種子彈、凝聚式、分散式、潛地式、磔殺
  const mk = (e.flareUntil ?? 0) > G.t ? 'flare' : e.mark && e.mark.until > G.t ? e.mark.kind : null;
  if (mk && !e.dead) {
    if (mk === 'spread') { c.strokeStyle = '#a46bff'; c.lineWidth = px(2); circle(c, x, y, r + 1.2); c.stroke(); }
    drawHeadMark(c, mk, x, y - r - 0.5 - (st.length ? ih + 0.2 : 0) - MS(me) / 2, MS(me), G.t);
  }
  if (e.curse && e.curse > G.t) { c.fillStyle = '#7a2a9c'; c.beginPath(); c.moveTo(x, y); c.arc(x, y, r + 0.8, e.face - Math.PI / 2 - 0.26, e.face - Math.PI / 2 + 0.26); c.closePath(); c.fill(); }
  if (G.extra.holy && e.role[0] === 'H') { c.strokeStyle = '#f2c94c'; c.lineWidth = px(2); circle(c, x, y, r + 0.9); c.stroke(); }
  if (G.extra.beam && Object.values(G.extra.beam).includes(e) && G.cast && G.cast.name === '連射式波動砲') {
    c.strokeStyle = '#f2c94c'; c.lineWidth = px(2); c.setLineDash([px(4), px(3)]);
    circle(c, x, y, r + 1.1); c.stroke(); c.setLineDash([]);
  }
  if (has(G, e, 'akb')) { c.strokeStyle = '#43df9f'; c.lineWidth = px(2); circle(c, x, y, r + 0.5); c.stroke(); }
  if (me) {
    // 自己的暗之擁抱倒數顯示在頭上
    // 你：實心金底的標籤（石化時灰底），疊在小王、隊友名稱上面也看得到；倒數寫在標籤上面
    const ly = y - meLift(G, e), cy = ly - px(meSize() / 2 + 3) - px(9);
    const emb = e.embs.slice().sort((a, b) => a.exp - b.exp)[0];
    if (emb && emb.exp - G.t <= 10) text(c, (emb.exp - G.t).toFixed(1), x, cy, 13, emb.exp - G.t <= 5 ? '#ff9aa4' : '#e2c6ff');
    if (e.curse && e.curse - G.t <= 10 && e.curse > G.t) text(c, `詛 ${(e.curse - G.t).toFixed(1)}`, x, cy, 13, e.curse - G.t <= 3 ? '#ff9aa4' : '#e2c6ff');
    if (stone) badge(c, '石化', x, ly, meSize(), '#9a9a9a', '#111');
    else badge(c, '你', x, ly, meSize(), '#ffd666', '#1a1206');
  }
  c.restore();
}
