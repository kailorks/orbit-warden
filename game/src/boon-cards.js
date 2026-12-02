// How boons look: one bold glyph per boon, the three draft cards between waves, the build shown as
// chips in the HUD's bottom-right corner, and the same chips on the game over screen.
import { COLORS, FIELD, FONT, MONO } from './config.js';
import { BOONS, DRAFT_CARDS } from './boons.js';

const INK = '#0a0614';

function line(ctx, points) {
  ctx.beginPath();
  points.forEach(([x, y], index) => (index === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.stroke();
}

/** The glyph of boon `id`, centred on (x, y), about `size` across. */
export function drawBoonGlyph(ctx, id, x, y, size) {
  const color = BOONS[id].color;
  const s = size / 24;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.shadowColor = color;
  ctx.shadowBlur = 8;
  switch (id) {
    case 'twin':
      line(ctx, [[-10, -5], [10, -5]]);
      line(ctx, [[-10, 5], [10, 5]]);
      line(ctx, [[5, -9], [10, -5], [5, -1]]);
      line(ctx, [[5, 1], [10, 5], [5, 9]]);
      break;
    case 'rapid':
      for (const dx of [-8, 0, 8]) line(ctx, [[dx - 4, -8], [dx + 3, 0], [dx - 4, 8]]);
      break;
    case 'lance':
      line(ctx, [[-12, 0], [11, 0]]);
      line(ctx, [[4, -6], [11, 0], [4, 6]]);
      line(ctx, [[-12, -4], [-8, 0], [-12, 4]]);
      break;
    case 'pierce':
      ctx.beginPath();
      ctx.arc(1, 0, 6, 0, Math.PI * 2);
      ctx.stroke();
      line(ctx, [[-12, 0], [12, 0]]);
      line(ctx, [[7, -5], [12, 0], [7, 5]]);
      break;
    case 'drone':
      ctx.globalAlpha = 0.6;
      ctx.beginPath();
      ctx.arc(0, 0, 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.moveTo(9, -5);
      ctx.lineTo(13, 0);
      ctx.lineTo(9, 5);
      ctx.lineTo(5, 0);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, 0, 3, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'nova':
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, Math.PI * 2);
      ctx.fill();
      for (let index = 0; index < 8; index += 1) {
        const angle = (index / 8) * Math.PI * 2;
        line(ctx, [[Math.cos(angle) * 7, Math.sin(angle) * 7], [Math.cos(angle) * 12, Math.sin(angle) * 12]]);
      }
      break;
    case 'spark':
      ctx.beginPath();
      ctx.moveTo(3, -12);
      ctx.lineTo(-6, 2);
      ctx.lineTo(0, 2);
      ctx.lineTo(-3, 12);
      ctx.lineTo(7, -3);
      ctx.lineTo(1, -3);
      ctx.closePath();
      ctx.fill();
      break;
    case 'halo':
      ctx.beginPath();
      ctx.ellipse(0, 0, 12, 6, 0, 0, Math.PI * 2);
      ctx.stroke();
      line(ctx, [[-3, -2], [4, -9]]);
      line(ctx, [[0, -9], [4, -9], [4, -5]]);
      break;
    case 'ward':
      ctx.beginPath();
      ctx.moveTo(0, -11);
      ctx.lineTo(10, -6);
      ctx.quadraticCurveTo(9, 7, 0, 12);
      ctx.quadraticCurveTo(-9, 7, -10, -6);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'chain':
      ctx.beginPath();
      ctx.ellipse(-5, 0, 7, 4.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(5, 0, 7, 4.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      break;
    case 'hunter':
      ctx.beginPath();
      ctx.arc(0, 0, 8, 0, Math.PI * 2);
      ctx.stroke();
      line(ctx, [[0, -12], [0, -4]]);
      line(ctx, [[0, 4], [0, 12]]);
      line(ctx, [[-12, 0], [-4, 0]]);
      line(ctx, [[4, 0], [12, 0]]);
      break;
    case 'thrust':
      ctx.beginPath();
      ctx.arc(0, 4, 10, Math.PI * 1.1, Math.PI * 1.85);
      ctx.stroke();
      line(ctx, [[3, -9], [8, -4], [2, -1]]);
      break;
    case 'mend':
      ctx.fillRect(-3, -10, 6, 20);
      ctx.fillRect(-10, -3, 20, 6);
      break;
    default:
      break;
  }
  ctx.restore();
}

function roundPanel(ctx, x, y, width, height, radius, fill, stroke, lineWidth = 2) {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lineWidth;
  ctx.stroke();
}

/** One boon chip: its glyph in a small tile, with its stack count when above one. */
export function drawBoonChip(ctx, id, count, x, y, size = 34) {
  const color = BOONS[id].color;
  ctx.save();
  roundPanel(ctx, x, y, size, size, 7, 'rgba(10, 6, 24, 0.8)', color, 2);
  drawBoonGlyph(ctx, id, x + size / 2, y + size / 2, size * 0.62);
  if (count > 1) {
    ctx.font = `bold ${Math.round(size * 0.36)}px ${MONO}`;
    ctx.textAlign = 'right';
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK;
    ctx.strokeText(String(count), x + size + 3, y + size + 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(String(count), x + size + 3, y + size + 3);
  }
  ctx.restore();
}

/** The build so far as chips, in the order first taken, laid out from (x, y) in rows of `perRow`. */
export function drawBuild(ctx, world, x, y, { size = 34, perRow = 7, align = 'left' } = {}) {
  const ids = [...new Set(world.taken)].filter((id) => id !== 'mend');
  const step = size + 8;
  ids.forEach((id, index) => {
    const column = index % perRow;
    const row = Math.floor(index / perRow);
    const across = Math.min(perRow, ids.length - row * perRow);
    const left = align === 'right' ? x - across * step + 8 + column * step : align === 'center' ? x - (across * step - 8) / 2 + column * step : x + column * step;
    drawBoonChip(ctx, id, world.boons[id], left, y + row * step, size);
  });
  return ids.length;
}

function wrapText(ctx, value, maxWidth) {
  const words = value.split(' ');
  const lines = [''];
  for (const word of words) {
    const next = lines[lines.length - 1] ? `${lines[lines.length - 1]} ${word}` : word;
    if (ctx.measureText(next).width > maxWidth && lines[lines.length - 1]) lines.push(word);
    else lines[lines.length - 1] = next;
  }
  return lines;
}

function drawCard(ctx, world, id, index, highlighted, time) {
  const card = DRAFT_CARDS[index];
  const spec = BOONS[id];
  const lift = highlighted ? -8 - Math.sin(time * 5) * 2 : 0;
  const x = card.x;
  const y = card.y + lift;
  ctx.save();
  ctx.shadowColor = spec.color;
  ctx.shadowBlur = highlighted ? 34 : 14;
  roundPanel(ctx, x, y, card.width, card.height, 16, 'rgba(14, 8, 32, 0.94)', spec.color, highlighted ? 4 : 2.5);
  ctx.shadowBlur = 0;
  // A tinted band behind the glyph.
  const band = ctx.createLinearGradient(x, y, x, y + 130);
  band.addColorStop(0, `${spec.color}44`);
  band.addColorStop(1, `${spec.color}00`);
  ctx.fillStyle = band;
  ctx.beginPath();
  ctx.roundRect(x + 3, y + 3, card.width - 6, 127, 13);
  ctx.fill();
  // Hotkey badge.
  roundPanel(ctx, x + 14, y + 14, 34, 34, 8, spec.color, INK, 2);
  ctx.font = `900 22px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = INK;
  ctx.fillText(String(index + 1), x + 31, y + 39);
  drawBoonGlyph(ctx, id, x + card.width / 2, y + 78, 74);
  ctx.font = `900 26px ${FONT}`;
  ctx.lineWidth = 5;
  ctx.strokeStyle = INK;
  ctx.strokeText(spec.name, x + card.width / 2, y + 156);
  ctx.fillStyle = spec.color;
  ctx.fillText(spec.name, x + card.width / 2, y + 156);
  ctx.font = `bold 17px ${FONT}`;
  ctx.fillStyle = '#f1edff';
  wrapText(ctx, spec.line, card.width - 36).forEach((text, row) => ctx.fillText(text, x + card.width / 2, y + 184 + row * 21));
  // Stack pips: how many of this boon the warden holds, and how many it may.
  if (id !== 'mend') {
    const owned = world.boons[id];
    const pips = spec.max;
    for (let pip = 0; pip < pips; pip += 1) {
      const px = x + card.width / 2 + (pip - (pips - 1) / 2) * 20;
      ctx.beginPath();
      ctx.arc(px, y + card.height - 14, 6, 0, Math.PI * 2);
      ctx.fillStyle = pip < owned ? spec.color : pip === owned ? '#ffffff' : 'rgba(255, 255, 255, 0.16)';
      ctx.fill();
    }
  }
  ctx.restore();
}

/** The draft between waves: a header, three cards (the highlighted one lifted) and how to choose. */
export function drawDraft(ctx, world, time) {
  const draft = world.draft;
  if (!draft) return;
  const appear = Math.min(1, draft.time / 0.25);
  ctx.save();
  ctx.globalAlpha = appear;
  ctx.fillStyle = 'rgba(4, 2, 12, 0.62)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.font = `900 22px ${FONT}`;
  ctx.fillStyle = '#7dffb2';
  ctx.fillText(`WAVE ${world.wave.number} CLEAR`, FIELD.width / 2, 176);
  ctx.font = `900 46px ${FONT}`;
  ctx.lineWidth = 7;
  ctx.strokeStyle = INK;
  ctx.strokeText('CHOOSE A BOON', FIELD.width / 2, 226);
  ctx.shadowColor = COLORS.gold;
  ctx.shadowBlur = 20;
  ctx.fillStyle = COLORS.gold;
  ctx.fillText('CHOOSE A BOON', FIELD.width / 2, 226);
  ctx.shadowBlur = 0;
  draft.options.forEach((id, index) => drawCard(ctx, world, id, index, index === (draft.chosen >= 0 ? draft.chosen : draft.cursor), time));
  ctx.font = `bold 18px ${FONT}`;
  ctx.fillStyle = '#d9d3ff';
  ctx.fillText('Press 1 / 2 / 3   ·   or A / D and ENTER   ·   or CLICK a card', FIELD.width / 2, 530);
  ctx.restore();
}
