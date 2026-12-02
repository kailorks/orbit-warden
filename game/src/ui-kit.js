// The small drawing pieces every screen shares: outlined text, rounded panels, key caps, life icons
// and number formatting, so the HUD, the side panels and the menus look like one machine.
import { COLORS, FONT } from './config.js';

export const comma = (value) => Math.floor(value).toLocaleString('en-US');

/** Text with a dark outline (and an optional glow) so it reads over anything. */
export function text(ctx, value, x, y, { size = 16, color = COLORS.hud, align = 'left', font = FONT, weight = 'bold', glow = 0, stroke = true } = {}) {
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  if (stroke) {
    ctx.lineWidth = Math.max(3, size / 7);
    ctx.strokeStyle = 'rgba(6, 3, 14, 0.85)';
    ctx.lineJoin = 'round';
    ctx.strokeText(value, x, y);
  }
  if (glow > 0) {
    ctx.shadowColor = color;
    ctx.shadowBlur = glow;
  }
  ctx.fillStyle = color;
  ctx.fillText(value, x, y);
  ctx.shadowBlur = 0;
}

/** A rounded, see-through panel with a thin violet rim. */
export function panel(ctx, x, y, width, height, alpha = 0.55, rim = 'rgba(140, 120, 255, 0.35)') {
  ctx.save();
  ctx.fillStyle = `rgba(10, 6, 24, ${alpha})`;
  ctx.strokeStyle = rim;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, 10);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/** A keyboard key cap with `label` on it; returns its width so caps can be laid out in a row. */
export function keycap(ctx, label, x, y, { size = 13, color = '#f4f1ff' } = {}) {
  ctx.font = `bold ${size}px ${FONT}`;
  const width = Math.max(size + 10, ctx.measureText(label).width + 12);
  const height = size + 10;
  ctx.save();
  ctx.fillStyle = 'rgba(230, 225, 255, 0.12)';
  ctx.strokeStyle = 'rgba(230, 225, 255, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y - height + 4, width, height, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(label, x + width / 2, y - 2);
  ctx.restore();
  return width;
}

/** One life: a small warden arrowhead. */
export function lifeIcon(ctx, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-Math.PI / 2);
  ctx.shadowColor = COLORS.ship;
  ctx.shadowBlur = 10;
  ctx.fillStyle = COLORS.ship;
  ctx.strokeStyle = '#0a0614';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(size, 0);
  ctx.lineTo(-size * 0.6, -size * 0.7);
  ctx.lineTo(-size * 0.3, 0);
  ctx.lineTo(-size * 0.6, size * 0.7);
  ctx.closePath();
  ctx.stroke();
  ctx.fill();
  ctx.restore();
}

/** A thin progress bar from (x, y), `fraction` of it filled in `color`. */
export function bar(ctx, x, y, width, height, fraction, color) {
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.fillRect(x, y, width, height);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, width * Math.max(0, Math.min(1, fraction)), height);
}
