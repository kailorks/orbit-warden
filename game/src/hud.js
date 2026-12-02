// The heads-up display and the screens around a run. During play: the two side panels (see
// side-panels.js), the score big at the top of the arena with the chain multiplier under it, the
// flare meter at its foot, a boss's health bar when one is out, the wave / death banners and the
// boon draft between waves. Around play: the title screen with the swarm guide, pause, and the game
// over screen with the final score, its grade, the run goals finished and the build that made it.
import { COLORS, FIELD, FONT, MONO } from './config.js';
import { ENEMY_KINDS } from './enemies.js';
import { gradeFor, multiplier } from './scoring.js';
import { drawEnemyIcon } from './sprites.js';
import { drawBoonGlyph, drawBuild, drawDraft } from './boon-cards.js';
import { drawLeftPanel, drawRightPanel } from './side-panels.js';
import { comma, panel, text } from './ui-kit.js';

function drawScore(ctx, world) {
  const score = world.scoring;
  text(ctx, 'SCORE', FIELD.width / 2, 27, { size: 16, color: COLORS.hudDim, align: 'center' });
  text(ctx, comma(score.score), FIELD.width / 2, 72, { size: 50, font: MONO, align: 'center', glow: 14, color: '#ffffff' });
  const mult = multiplier(score);
  if (score.chain > 0) {
    const label = `x${mult}  CHAIN ${score.chain}`;
    const width = 214;
    const x = FIELD.width / 2 - width / 2;
    panel(ctx, x, 82, width, 32, 0.6);
    text(ctx, label, FIELD.width / 2, 105, { size: 19, font: MONO, align: 'center', color: mult >= 4 ? COLORS.gold : COLORS.accent, glow: 8 });
    ctx.fillStyle = mult >= 4 ? COLORS.gold : COLORS.accent;
    ctx.fillRect(x + 8, 110, (width - 16) * Math.max(0, score.chainTimer / world.stats.chainWindow), 2);
  }
}

function drawFlareMeter(ctx, world, time) {
  const width = 320;
  const x = FIELD.width / 2 - width / 2;
  const y = FIELD.height - 40;
  const ready = world.flare.charge >= 1;
  panel(ctx, x - 12, y - 26, width + 24, 50, 0.6);
  text(ctx, ready ? 'FLARE READY  [SPACE]' : 'FLARE', FIELD.width / 2, y - 8, { size: 15, align: 'center', color: ready ? COLORS.flare : COLORS.hudDim, glow: ready ? 10 : 0 });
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
  const boss = world.enemies.find((enemy) => ENEMY_KINDS[enemy.kind].boss);
  if (!boss) return;
  const spec = ENEMY_KINDS[boss.kind];
  const width = 460;
  const x = FIELD.width / 2 - width / 2;
  const y = 140;
  const coils = boss.kind === 'wyrm' ? `   ·   ${boss.links} COILS` : '';
  text(ctx, `${spec.name.toUpperCase()}${coils}`, FIELD.width / 2, y - 7, { size: 16, align: 'center', color: spec.color, glow: 8 });
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.fillRect(x, y, width, 11);
  ctx.fillStyle = spec.color;
  ctx.fillRect(x, y, width * Math.max(0, boss.hp / boss.maxHp), 11);
  if (boss.hp < boss.maxHp / 2) text(ctx, 'ENRAGED', x + width + 10, y + 11, { size: 13, color: COLORS.danger });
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

/** The in-play HUD over the field. */
export function drawHud(ctx, world, best, time) {
  drawLeftPanel(ctx, world, best, time);
  drawRightPanel(ctx, world, time);
  drawScore(ctx, world);
  drawFlareMeter(ctx, world, time);
  if (world.waveState === 'draft') {
    drawDraft(ctx, world, time);
    return;
  }
  drawBossBar(ctx, world);
  drawBanner(ctx, world);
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

const GUIDE = ['mote', 'seeder', 'weaver', 'lancer', 'bulwark', 'maw', 'wyrm'];

/** The title screen: the logo, how to play in one breath, the swarm guide and how to start. */
export function drawTitle(ctx, best, time) {
  dim(ctx, 0.45);
  logo(ctx, 150, time);
  text(ctx, 'Hold the ring. Guard the Heartstone. Outlast the Hollow Swarm.', FIELD.width / 2, 278, { size: 20, align: 'center', color: '#ffffff' });
  panel(ctx, 100, 300, 1080, 240, 0.72);
  text(ctx, 'THE HOLLOW SWARM', 130, 332, { size: 15, color: COLORS.hudDim });
  const cell = (index) => ({ x: 158 + (index % 4) * 262, y: 386 + Math.floor(index / 4) * 92 });
  GUIDE.forEach((kind, index) => {
    const { x, y } = cell(index);
    drawEnemyIcon(ctx, kind, x, y, time);
    const spec = ENEMY_KINDS[kind];
    text(ctx, `${spec.name}  ${comma(spec.points)}`, x + 38, y - 6, { size: 17, color: spec.color });
    text(ctx, spec.blurb, x + 38, y + 16, { size: 13, color: '#e6e1ff', stroke: false, weight: 'normal' });
  });
  const { x, y } = cell(GUIDE.length);
  drawBoonGlyph(ctx, 'drone', x, y, 40);
  text(ctx, 'BOONS', x + 38, y - 6, { size: 17, color: '#7dffb2' });
  text(ctx, 'pick 1 of 3 after every wave', x + 38, y + 16, { size: 13, color: '#e6e1ff', stroke: false, weight: 'normal' });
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

/** The game over screen: the grade, the final score big, the run's numbers, the build that made it. */
export function drawGameOver(ctx, world, best, isNewBest, time) {
  const final = world.final;
  const grade = gradeFor(final.score);
  dim(ctx, 0.64);
  text(ctx, 'GAME OVER', FIELD.width / 2, 126, { size: 72, align: 'center', color: '#ff3b4f', glow: 28, weight: '900' });
  text(ctx, final.reason, FIELD.width / 2, 162, { size: 18, align: 'center', color: '#ffc2ca' });
  panel(ctx, 230, 184, 820, 380, 0.8);
  // The grade, big, on the left.
  panel(ctx, 262, 206, 216, 228, 0.5);
  text(ctx, 'GRADE', 370, 238, { size: 17, align: 'center', color: COLORS.hudDim });
  text(ctx, grade.grade, 370, 352, { size: 128, align: 'center', color: grade.color, glow: 30, weight: '900' });
  text(ctx, grade.line, 370, 392, { size: 16, align: 'center', color: '#ffffff' });
  if (grade.next !== null) text(ctx, `next grade at ${comma(grade.next)}`, 370, 418, { size: 14, align: 'center', color: COLORS.hudDim, stroke: false });
  // The score and the run's numbers on the right.
  text(ctx, 'FINAL SCORE', 762, 236, { size: 18, align: 'center', color: COLORS.hudDim });
  text(ctx, comma(final.score), 762, 302, { size: 64, align: 'center', font: MONO, color: '#ffffff', glow: 22 });
  if (isNewBest && Math.floor(time * 3) % 2 === 0) text(ctx, 'NEW HI-SCORE!', 762, 338, { size: 22, align: 'center', color: COLORS.gold, glow: 14 });
  else text(ctx, `HI-SCORE ${comma(best)}`, 762, 338, { size: 18, align: 'center', color: COLORS.gold, font: MONO });
  const rows = [
    ['WAVE', String(final.wave)],
    ['BOSSES', String(final.bosses)],
    ['KILLS', comma(final.kills)],
    ['BEST CHAIN', String(final.bestChain)],
    ['BRINK KILLS', comma(final.brinkKills)],
    ['RUN GOALS', `${final.goals} done`],
  ];
  rows.forEach(([label, value], index) => {
    const column = index % 2;
    const y = 380 + Math.floor(index / 2) * 28;
    const left = 512 + column * 262;
    text(ctx, label, left, y, { size: 16, color: '#d9d3ff', stroke: false });
    text(ctx, value, left + 228, y, { size: 18, align: 'right', font: MONO, color: '#3ff3ff', stroke: false });
  });
  // The build.
  text(ctx, 'BUILD', 262, 478, { size: 16, color: COLORS.hudDim });
  const shown = drawBuild(ctx, { taken: final.taken, boons: world.boons }, 640, 494, { size: 42, perRow: 13, align: 'center' });
  if (shown === 0) text(ctx, 'no boons taken', 640, 522, { size: 16, align: 'center', color: COLORS.hudDim, stroke: false });
  if (Math.floor(time * 2) % 2 === 0) text(ctx, 'CLICK OR PRESS ENTER TO PLAY AGAIN', FIELD.width / 2, 616, { size: 24, align: 'center', color: COLORS.gold, glow: 14 });
}
