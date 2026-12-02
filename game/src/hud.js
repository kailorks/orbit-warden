// The heads-up display and the screens around a run. During play: the score big at the top centre
// with the chain multiplier under it, the wave number top left, lives counted as warden icons top
// right, the flare meter at the bottom, the Maw's health bar when it is out, and the wave / death
// banners. Around play: the title screen with the swarm guide, pause, and the game over screen that
// shows the final score.
import { COLORS, FIELD, FONT, MONO, SCORING } from './config.js';
import { ENEMY_KINDS } from './enemies.js';
import { multiplier } from './scoring.js';
import { drawEnemyIcon } from './sprites.js';

const comma = (value) => Math.floor(value).toLocaleString('en-US');

function text(ctx, value, x, y, { size = 16, color = COLORS.hud, align = 'left', font = FONT, weight = 'bold', glow = 0, stroke = true } = {}) {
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

function lifeIcon(ctx, x, y, size) {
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

function panel(ctx, x, y, width, height, alpha = 0.55) {
  ctx.save();
  ctx.fillStyle = `rgba(10, 6, 24, ${alpha})`;
  ctx.strokeStyle = 'rgba(140, 120, 255, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, 10);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawScore(ctx, world) {
  const score = world.scoring;
  text(ctx, 'SCORE', FIELD.width / 2, 26, { size: 14, color: COLORS.hudDim, align: 'center' });
  text(ctx, comma(score.score), FIELD.width / 2, 70, { size: 46, font: MONO, align: 'center', glow: 14, color: '#ffffff' });
  const mult = multiplier(score);
  if (score.chain > 0) {
    const label = `x${mult}  CHAIN ${score.chain}`;
    const width = 190;
    const x = FIELD.width / 2 - width / 2;
    panel(ctx, x, 80, width, 30, 0.6);
    text(ctx, label, FIELD.width / 2, 101, { size: 17, font: MONO, align: 'center', color: mult >= 4 ? COLORS.gold : COLORS.accent, glow: 8 });
    ctx.fillStyle = mult >= 4 ? COLORS.gold : COLORS.accent;
    ctx.fillRect(x + 8, 106, (width - 16) * Math.max(0, score.chainTimer / SCORING.chainWindow), 2);
  }
}

function drawWave(ctx, world, best) {
  panel(ctx, 18, 14, 168, 74);
  text(ctx, 'WAVE', 34, 38, { size: 14, color: COLORS.hudDim });
  text(ctx, String(world.wave.number).padStart(2, '0'), 34, 78, { size: 40, font: MONO, color: '#3ff3ff', glow: 12 });
  text(ctx, 'HI', 112, 38, { size: 12, color: COLORS.hudDim });
  text(ctx, comma(Math.max(best, world.scoring.score)), 112, 56, { size: 14, font: MONO, color: COLORS.gold, stroke: false });
}

function drawLives(ctx, world) {
  panel(ctx, FIELD.width - 196, 14, 178, 74);
  text(ctx, 'LIVES', FIELD.width - 34, 38, { size: 14, color: COLORS.hudDim, align: 'right' });
  const shown = Math.min(world.lives, 5);
  for (let index = 0; index < shown; index += 1) lifeIcon(ctx, FIELD.width - 46 - index * 30, 64, 12);
  if (world.lives > 5) text(ctx, `x${world.lives}`, FIELD.width - 182, 38, { size: 14, font: MONO, color: '#7dffb2' });
  if (world.lives === 0) text(ctx, '0', FIELD.width - 46, 72, { size: 26, font: MONO, color: COLORS.danger, align: 'right' });
}

function drawFlareMeter(ctx, world, time) {
  const width = 320;
  const x = FIELD.width / 2 - width / 2;
  const y = FIELD.height - 40;
  const ready = world.flare.charge >= 1;
  panel(ctx, x - 12, y - 26, width + 24, 50, 0.6);
  text(ctx, ready ? 'FLARE READY  [SPACE]' : 'FLARE', FIELD.width / 2, y - 8, { size: 13, align: 'center', color: ready ? COLORS.flare : COLORS.hudDim, glow: ready ? 10 : 0 });
  ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.fillRect(x, y, width, 10);
  ctx.save();
  if (ready) {
    ctx.shadowColor = COLORS.flare;
    ctx.shadowBlur = 12 + Math.sin(time * 8) * 6;
  }
  ctx.fillStyle = ready ? COLORS.flare : '#e9c74a';
  ctx.fillRect(x, y, width * world.flare.charge, 10);
  ctx.restore();
}

function drawBossBar(ctx, world) {
  const maw = world.enemies.find((enemy) => enemy.kind === 'maw');
  if (!maw) return;
  const width = 420;
  const x = FIELD.width / 2 - width / 2;
  const y = 128;
  text(ctx, 'THE MAW', FIELD.width / 2, y - 6, { size: 14, align: 'center', color: '#ff7aa2', glow: 8 });
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.fillRect(x, y, width, 9);
  ctx.fillStyle = '#ff2d6f';
  ctx.fillRect(x, y, width * Math.max(0, maw.hp / maw.maxHp), 9);
}

function drawBanner(ctx, world) {
  const banner = world.banner;
  if (!banner) return;
  const fade = Math.min(1, banner.time * 2.5);
  ctx.save();
  ctx.globalAlpha = fade;
  const y = 236;
  text(ctx, banner.text, FIELD.width / 2, y, { size: 44, align: 'center', color: banner.color, glow: 22 });
  if (banner.sub) text(ctx, banner.sub, FIELD.width / 2, y + 32, { size: 18, align: 'center', color: '#ffffff' });
  ctx.restore();
}

function drawHints(ctx) {
  text(ctx, 'A/D orbit   MOUSE aim   CLICK fire   SPACE flare   P pause', 22, FIELD.height - 18, { size: 12, color: 'rgba(220, 215, 255, 0.5)', stroke: false });
}

/** The in-play HUD over the field. */
export function drawHud(ctx, world, best, time) {
  drawScore(ctx, world);
  drawWave(ctx, world, best);
  drawLives(ctx, world);
  drawFlareMeter(ctx, world, time);
  drawBossBar(ctx, world);
  drawBanner(ctx, world);
  drawHints(ctx);
}

function dim(ctx, alpha) {
  ctx.fillStyle = `rgba(4, 2, 12, ${alpha})`;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
}

function logo(ctx, y, time) {
  const wobble = Math.sin(time * 1.6) * 3;
  text(ctx, 'ORBIT', FIELD.width / 2, y + wobble, { size: 92, align: 'center', color: '#3ff3ff', glow: 30, font: FONT, weight: '900' });
  text(ctx, 'WARDEN', FIELD.width / 2, y + 86 + wobble, { size: 92, align: 'center', color: '#ffd25a', glow: 30, font: FONT, weight: '900' });
}

const GUIDE = ['mote', 'seeder', 'weaver', 'lancer', 'bulwark', 'maw'];

/** The title screen: the logo, how to play in one breath, the swarm guide and how to start. */
export function drawTitle(ctx, best, time) {
  dim(ctx, 0.45);
  logo(ctx, 150, time);
  text(ctx, 'Hold the ring. Guard the Heartstone. Outlast the Hollow Swarm.', FIELD.width / 2, 278, { size: 20, align: 'center', color: '#ffffff' });
  panel(ctx, 140, 302, 1000, 236, 0.7);
  text(ctx, 'THE HOLLOW SWARM', 170, 334, { size: 15, color: COLORS.hudDim });
  GUIDE.forEach((kind, index) => {
    const column = index % 3;
    const row = Math.floor(index / 3);
    const x = 200 + column * 320;
    const y = 384 + row * 86;
    drawEnemyIcon(ctx, kind, x, y, time);
    const spec = ENEMY_KINDS[kind];
    text(ctx, `${spec.name}  ${comma(spec.points)}`, x + 40, y - 6, { size: 17, color: spec.color });
    text(ctx, spec.blurb, x + 40, y + 16, { size: 13, color: '#e6e1ff', stroke: false, weight: 'normal' });
  });
  text(ctx, 'A/D or ←/→ orbit   ·   MOUSE aim   ·   HOLD CLICK fire   ·   SPACE flare', FIELD.width / 2, 576, { size: 17, align: 'center', color: '#bff8ff' });
  text(ctx, 'Chain kills for up to x8   ·   kills inside the BRINK pay double   ·   graze for flare', FIELD.width / 2, 604, { size: 15, align: 'center', color: '#ffb3c8' });
  if (Math.floor(time * 2) % 2 === 0) text(ctx, 'CLICK OR PRESS ENTER TO START', FIELD.width / 2, 654, { size: 24, align: 'center', color: COLORS.gold, glow: 16 });
  if (best > 0) text(ctx, `HI-SCORE ${comma(best)}`, FIELD.width / 2, 694, { size: 15, align: 'center', color: COLORS.hudDim, font: MONO });
}

export function drawPaused(ctx) {
  dim(ctx, 0.6);
  text(ctx, 'PAUSED', FIELD.width / 2, 330, { size: 64, align: 'center', color: '#3ff3ff', glow: 20 });
  text(ctx, 'P or ESC to resume   ·   M to mute', FIELD.width / 2, 376, { size: 18, align: 'center' });
}

/** The game over screen: the final score big, the run's numbers, and how to play again at once. */
export function drawGameOver(ctx, world, best, isNewBest, time) {
  const final = world.final;
  dim(ctx, 0.62);
  text(ctx, 'GAME OVER', FIELD.width / 2, 150, { size: 78, align: 'center', color: '#ff3b4f', glow: 28, weight: '900' });
  text(ctx, final.reason, FIELD.width / 2, 188, { size: 18, align: 'center', color: '#ffc2ca' });
  panel(ctx, 340, 214, 600, 330, 0.78);
  text(ctx, 'FINAL SCORE', FIELD.width / 2, 258, { size: 18, align: 'center', color: COLORS.hudDim });
  text(ctx, comma(final.score), FIELD.width / 2, 330, { size: 72, align: 'center', font: MONO, color: '#ffffff', glow: 22 });
  if (isNewBest && Math.floor(time * 3) % 2 === 0) text(ctx, 'NEW HI-SCORE!', FIELD.width / 2, 366, { size: 22, align: 'center', color: COLORS.gold, glow: 14 });
  else text(ctx, `HI-SCORE ${comma(best)}`, FIELD.width / 2, 366, { size: 18, align: 'center', color: COLORS.gold, font: MONO });
  const rows = [
    ['WAVE REACHED', String(final.wave)],
    ['SWARM DESTROYED', comma(final.kills)],
    ['BEST CHAIN', String(final.bestChain)],
    ['BRINK KILLS', comma(final.brinkKills)],
    ['GRAZES', comma(final.grazes)],
  ];
  rows.forEach(([label, value], index) => {
    const y = 406 + index * 28;
    text(ctx, label, 400, y, { size: 16, color: '#d9d3ff', stroke: false });
    text(ctx, value, 880, y, { size: 18, align: 'right', font: MONO, color: '#3ff3ff', stroke: false });
  });
  if (Math.floor(time * 2) % 2 === 0) text(ctx, 'CLICK OR PRESS ENTER TO PLAY AGAIN', FIELD.width / 2, 600, { size: 24, align: 'center', color: COLORS.gold, glow: 14 });
}
