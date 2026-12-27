// 繪製一幀（只讀狀態）。alpha 為固定步長之間的插值比例。
import type { Config } from '../core/config';
import type { EmbraceType, Fix, RenderState } from '../game/state';
import { BOSS, R, type Vec } from '../core/constants';
import { dirV } from '../core/geometry';
import { view, px, text, circle, setCamera, worldTransform, lerp, FF } from './canvas';
import { drawArena } from './arena';
import { drawBoss, drawClouds, drawOrbAndEyes, drawPose, activePose } from './boss';
import { drawTele } from './telegraphs';
import { drawFx } from './effects';
import { drawEnt, placeMe, hitsMe } from './entities';
import { drawP2Field, drawP2Bosses } from './p2';

export interface DrawOpts {
  alpha?: number;
  /** 回放時標出的正確位置 */
  fix?: Fix;
  /** 回放時不顯示提示 */
  noHints?: boolean;
  /** 滑鼠點的目的地 */
  moveTo?: { x: number; y: number } | null;
}

export function draw(G: RenderState | null, cfg: Config, opts: DrawOpts = {}): void {
  if (!G) return;
  const alpha = opts.alpha ?? 1;
  const c = view.ctx, cv = view.cv;
  const P = G.player;
  setCamera(cfg.cam, { x: lerp(P.px, P.x, alpha), y: lerp(P.py, P.y, alpha) }, cfg.zoom);
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.fillStyle = '#05040a';
  c.fillRect(0, 0, cv.width, cv.height);
  worldTransform(c);
  placeMe(G, alpha);
  if (G.p2) drawP2Field(c, G); else drawArena(c, G);
  if (cfg.hint && !opts.noHints) {
    const hs = G.hints.concat(G.embHint ? [G.embHint] : []);
    hs.forEach((h) => {
      if (h.cells) return;
      c.save();
      if (h.r) {
        c.setLineDash([px(6), px(5)]);
        c.strokeStyle = '#43df9f'; c.fillStyle = 'rgba(67,223,159,.12)'; c.lineWidth = px(2);
        circle(c, h.x, h.y, h.r); c.fill(); c.stroke();
      }
      if (h.label) text(c, h.label, h.x, aside(c, h.label, h.x, h.y - (h.r || 0) - 1.3, h.y + (h.r || 0) + 1.3, 12), 12, '#43df9f', 700);
      c.restore();
    });
  }
  G.tele.forEach((t) => drawTele(c, t, G.t));
  if (G.p2) drawP2Bosses(c, G);
  else {
    drawClouds(c, G, cfg);
    drawOrbAndEyes(c, G);
    drawBoss(c, G, cfg);
  }
  G.fx.forEach((f) => { if (f.k !== 'flash') drawFx(c, f, G); });
  G.ents.filter((e) => !e.isPlayer).forEach((e) => drawEnt(c, e, G, alpha));
  drawEnt(c, P, G, alpha);
  if (opts.fix) drawFix(c, opts.fix);
  if (opts.moveTo) {
    const m = opts.moveTo;
    c.save();
    c.strokeStyle = '#8bdcff'; c.lineWidth = px(2);
    circle(c, m.x, m.y, 0.7); c.stroke();
    c.beginPath(); c.moveTo(m.x - 0.4, m.y - 0.4); c.lineTo(m.x + 0.4, m.y + 0.4); c.moveTo(m.x + 0.4, m.y - 0.4); c.lineTo(m.x - 0.4, m.y + 0.4); c.stroke();
    c.restore();
  }
  if (G.fx.some((f) => f.k === 'flash')) {
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = 'rgba(255,60,80,.18)';
    c.fillRect(0, 0, cv.width, cv.height);
  }
  // 跟隨鏡頭時王可能在畫面外：右上角小窗顯示王的手勢
  const pose = activePose(G);
  if (pose && cfg.cam === 'follow') drawPoseInset(c, pose, cfg);
  // 場外的邪眼在畫面外：畫面邊緣畫箭頭指過去
  if (!G.p2 && G.extra.eyes && G.t < G.extra.eyes.until) edgeMarker(c, { x: G.extra.eyes.side * (R + 2.5), y: 0 }, '邪眼');
}

/** 綠圈的文字：預設在圈的上方，會蓋到「你」就改放下方（回放、照綠圈走時「你」常站在圈的上緣） */
function aside(c: CanvasRenderingContext2D, s: string, x: number, up: number, down: number, size: number): number {
  c.font = `900 ${px(size)}px ${FF}`;
  const hw = c.measureText(s).width / 2, hh = px(size) / 2 + px(2);
  return hitsMe(x, up, hw, hh) && !hitsMe(x, down, hw, hh) ? down : up;
}

/** 世界座標的點在畫面外時，在畫面邊緣畫紅色箭頭與名稱 */
function edgeMarker(c: CanvasRenderingContext2D, p: Vec, label: string): void {
  const cv = view.cv, D = view.DPR, m = 34 * D;
  const sx = cv.width / 2 + (p.x - view.cx) * view.SCALE, sy = cv.height / 2 + (p.y - view.cy) * view.SCALE;
  if (sx >= 0 && sx <= cv.width && sy >= 0 && sy <= cv.height) return;
  const x = Math.min(cv.width - m, Math.max(m, sx)), y = Math.min(cv.height - m, Math.max(m, sy));
  const a = Math.atan2(sy - y, sx - x);
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.save();
  c.translate(x, y); c.rotate(a);
  c.fillStyle = '#ff5d6c';
  c.beginPath(); c.moveTo(22 * D, 0); c.lineTo(4 * D, -11 * D); c.lineTo(4 * D, 11 * D); c.closePath(); c.fill();
  c.restore();
  c.font = `900 ${14 * D}px "Noto Sans TC","Microsoft JhengHei",sans-serif`;
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.lineWidth = 4 * D; c.strokeStyle = 'rgba(0,0,0,.85)';
  const lx = x - Math.cos(a) * 18 * D, ly = y - Math.sin(a) * 18 * D;
  c.strokeText(label, lx, ly); c.fillStyle = '#ff9aa4'; c.fillText(label, lx, ly);
}

function drawPoseInset(c: CanvasRenderingContext2D, pose: EmbraceType, cfg: Config): void {
  const cv = view.cv, D = view.DPR, size = 116 * D, x0 = cv.width - size - 10 * D, y0 = 86 * D;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.fillStyle = 'rgba(10,8,18,.82)'; c.strokeStyle = 'rgba(233,185,73,.7)'; c.lineWidth = 1.5 * D;
  c.beginPath(); c.roundRect(x0, y0, size, size + 22 * D, 10 * D); c.fill(); c.stroke();
  const saved = view.SCALE;
  view.SCALE = size / 9.5;
  const cy = BOSS.y + 8;
  c.setTransform(view.SCALE, 0, 0, view.SCALE, x0 + size / 2 - BOSS.x * view.SCALE, y0 + size / 2 - cy * view.SCALE);
  drawPose(c, pose, cfg, true);
  view.SCALE = saved;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.font = `900 ${12 * D}px "Noto Sans TC","Microsoft JhengHei",sans-serif`;
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#ffd36b';
  c.fillText(cfg.text ? (pose === 'cover' ? '右手心向下' : '右手心向上') : '王的手勢', x0 + size / 2, y0 + size + 8 * D);
}

/** 回放的「正確位置」標記：綠色圈＋（可選）正確面向箭頭 */
function drawFix(c: CanvasRenderingContext2D, f: Fix): void {
  c.save();
  const r = f.r ?? 1.2;
  c.strokeStyle = '#43df9f'; c.fillStyle = 'rgba(67,223,159,.22)'; c.lineWidth = px(3);
  circle(c, f.x, f.y, r); c.fill(); c.stroke();
  if (f.face != null) {
    const v = dirV(f.face), L = r + 2.4;
    c.strokeStyle = '#43df9f'; c.lineWidth = px(4); c.lineCap = 'round';
    c.beginPath(); c.moveTo(f.x, f.y); c.lineTo(f.x + v.x * L, f.y + v.y * L); c.stroke();
    const n = { x: -v.y, y: v.x }, tip = { x: f.x + v.x * L, y: f.y + v.y * L };
    c.fillStyle = '#43df9f';
    c.beginPath(); c.moveTo(tip.x + v.x * 0.9, tip.y + v.y * 0.9); c.lineTo(tip.x + n.x * 0.7, tip.y + n.y * 0.7); c.lineTo(tip.x - n.x * 0.7, tip.y - n.y * 0.7); c.closePath(); c.fill();
  }
  const s = `正確：${f.label}`;
  text(c, s, f.x, aside(c, s, f.x, f.y - r - 1.6, f.y + r + 1.6, 13), 13, '#43df9f');
  c.restore();
}
