// The two side panels that frame the arena, like the bezel of an arcade cabinet. Left: the wave and
// its sector, how much of the swarm is left, what is coming up, the run's numbers, how scoring pays
// and the controls. Right: lives, the boons held (with their stacks), the run's four goals and the
// grade the run has earned so far.
import { ARENA, COLORS, FIELD, MONO } from './config.js';
import { ENEMY_KINDS } from './enemies.js';
import { BOONS } from './boons.js';
import { goalStatus } from './goals.js';
import { gradeFor } from './scoring.js';
import { lookAhead, sectorOf } from './waves.js';
import { drawBoonGlyph } from './boon-cards.js';
import { drawEnemyIcon } from './sprites.js';
import { bar, comma, keycap, lifeIcon, text } from './ui-kit.js';

const LEFT = 16;
const RIGHT = ARENA.right + 16;
const INNER = ARENA.left - 32;
const SECTOR_COLORS = ['#3ff3ff', '#ff9d4a', '#b67bff', '#ffd25a', '#ff4fa3', '#7dffb2'];

function backing(ctx, x, width, time) {
  ctx.save();
  const shade = ctx.createLinearGradient(x, 0, x + width, 0);
  shade.addColorStop(0, 'rgba(9, 5, 22, 0.94)');
  shade.addColorStop(1, 'rgba(14, 8, 32, 0.94)');
  ctx.fillStyle = shade;
  ctx.fillRect(x, 0, width, FIELD.height);
  // The neon edge between the panel and the arena.
  const edge = x === 0 ? width : x;
  ctx.shadowColor = COLORS.orbit;
  ctx.shadowBlur = 14;
  ctx.strokeStyle = `rgba(63, 243, 255, ${0.55 + Math.sin(time * 2) * 0.1})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(edge, 0);
  ctx.lineTo(edge, FIELD.height);
  ctx.stroke();
  ctx.restore();
}

function heading(ctx, label, x, y, color = COLORS.hudDim, right = '') {
  text(ctx, label, x, y, { size: 14, color, stroke: false });
  if (right) text(ctx, right, x + INNER, y, { size: 14, color: '#ffffff', align: 'right', stroke: false, font: MONO });
  ctx.fillStyle = 'rgba(140, 120, 255, 0.3)';
  ctx.fillRect(x, y + 6, INNER, 1);
}

function swarmLeft(world) {
  const wave = world.wave;
  const waiting = wave.spawns.length - wave.next;
  const alive = world.enemies.filter((enemy) => enemy.kind !== 'spore' && enemy.kind !== 'coil').length;
  return { left: waiting + alive, total: wave.spawns.length };
}

function drawWaveBlock(ctx, world, time) {
  const sector = sectorOf(world.wave.number);
  const color = SECTOR_COLORS[(sector.number - 1) % SECTOR_COLORS.length];
  text(ctx, 'WAVE', LEFT, 34, { size: 15, color: COLORS.hudDim });
  text(ctx, String(world.wave.number).padStart(2, '0'), LEFT, 86, { size: 52, font: MONO, color: '#3ff3ff', glow: 12 });
  text(ctx, `SECTOR ${sector.number}`, LEFT + INNER, 34, { size: 14, color: COLORS.hudDim, align: 'right' });
  text(ctx, sector.name, LEFT + INNER, 58, { size: 16, color, align: 'right', glow: 6 });
  const { left, total } = swarmLeft(world);
  const cleared = world.waveState !== 'fight';
  text(ctx, cleared ? 'WAVE CLEAR' : `SWARM LEFT ${left}`, LEFT + INNER, 84, { size: 13, color: cleared ? '#7dffb2' : '#ffb3c8', align: 'right', stroke: false });
  bar(ctx, LEFT, 98, INNER, 6, cleared ? 1 : 1 - left / Math.max(1, total + 2), cleared ? '#7dffb2' : '#ff4fa3');
}

function drawComingUp(ctx, world, time) {
  const ahead = lookAhead(world.wave.number);
  let y = 134;
  heading(ctx, 'COMING UP', LEFT, y);
  y += 30;
  const bossName = ENEMY_KINDS[ahead.boss].name.toUpperCase();
  drawEnemyIcon(ctx, ahead.boss, LEFT + 14, y - 5, time, 0.62);
  if (ahead.bossIn === 0) text(ctx, `BOSS: ${bossName}`, LEFT + 34, y, { size: 14, color: ENEMY_KINDS[ahead.boss].color });
  else text(ctx, `${bossName} in ${ahead.bossIn} wave${ahead.bossIn === 1 ? '' : 's'}`, LEFT + 34, y, { size: 14, color: ENEMY_KINDS[ahead.boss].color });
  y += 28;
  if (ahead.unlock) {
    drawEnemyIcon(ctx, ahead.unlock.kind, LEFT + 14, y - 5, time, 0.62);
    text(ctx, `${ENEMY_KINDS[ahead.unlock.kind].name}s join in ${ahead.unlock.in}`, LEFT + 34, y, { size: 14, color: ENEMY_KINDS[ahead.unlock.kind].color });
  } else {
    text(ctx, '+', LEFT + 9, y + 1, { size: 20, color: '#e2ccff' });
    text(ctx, `Swarm armour +1 in ${ahead.armourIn}`, LEFT + 34, y, { size: 14, color: '#e2ccff' });
  }
}

function drawRunBlock(ctx, world, best) {
  const score = world.scoring;
  let y = 230;
  heading(ctx, 'THIS RUN', LEFT, y);
  const rows = [
    ['KILLS', comma(score.kills)],
    ['BRINK KILLS', comma(score.brinkKills)],
    ['GRAZES', comma(score.grazes)],
    ['BEST CHAIN', String(score.bestChain)],
    ['BOSSES FELLED', String(world.bossesFelled)],
    ['HI-SCORE', comma(Math.max(best, score.score))],
  ];
  y += 26;
  for (const [label, value] of rows) {
    text(ctx, label, LEFT, y, { size: 13, color: '#d9d3ff', stroke: false });
    text(ctx, value, LEFT + INNER, y, { size: 15, color: label === 'HI-SCORE' ? COLORS.gold : '#3ff3ff', align: 'right', font: MONO, stroke: false });
    y += 22;
  }
}

function drawScoringBlock(ctx) {
  let y = 400;
  heading(ctx, 'SCORING PAYS FOR RISK', LEFT, y);
  const rows = [
    ['CHAIN', '+x1 per 5 kills, up to x8', COLORS.accent],
    ['BRINK', 'kills inside the ring x2', '#ff7a95'],
    ['GRAZE', 'skim past a foe: points', '#bff8ff'],
    ['', '+ flare charge', '#bff8ff'],
    ['FLAWLESS', 'wave with no life lost', '#7dffb2'],
  ];
  y += 24;
  for (const [label, line, color] of rows) {
    if (label) text(ctx, label, LEFT, y, { size: 13, color, stroke: false });
    text(ctx, line, LEFT + 70, y, { size: 12, color: '#e6e1ff', stroke: false, weight: 'normal' });
    y += 20;
  }
}

function drawControlsBlock(ctx) {
  let y = 548;
  heading(ctx, 'CONTROLS', LEFT, y);
  const rows = [
    [['A', 'D'], 'orbit the ring'],
    [['MOUSE'], 'aim'],
    [['CLICK'], 'hold to fire'],
    [['SPACE'], 'release flare'],
    [['1', '2', '3'], 'pick a boon'],
    [['P'], 'pause', ['M'], 'mute'],
  ];
  y += 28;
  for (const row of rows) {
    let x = LEFT;
    for (let index = 0; index < row.length; index += 2) {
      for (const cap of row[index]) x += keycap(ctx, cap, x, y, { size: 12 }) + 4;
      text(ctx, row[index + 1], x + 4, y - 3, { size: 12, color: '#d9d3ff', stroke: false, weight: 'normal' });
      x += 64;
    }
    y += 24;
  }
}

/** The left panel: wave and sector, what is coming, the run's numbers, scoring and controls. */
export function drawLeftPanel(ctx, world, best, time) {
  backing(ctx, 0, ARENA.left, time);
  drawWaveBlock(ctx, world, time);
  drawComingUp(ctx, world, time);
  drawRunBlock(ctx, world, best);
  drawScoringBlock(ctx);
  drawControlsBlock(ctx);
}

function drawLivesBlock(ctx, world) {
  text(ctx, 'LIVES', RIGHT, 34, { size: 15, color: COLORS.hudDim });
  const shown = Math.min(world.lives, 6);
  for (let index = 0; index < shown; index += 1) lifeIcon(ctx, RIGHT + 14 + index * 34, 66, 13);
  if (world.lives === 0) text(ctx, 'LAST STAND', RIGHT, 72, { size: 18, color: COLORS.danger });
  text(ctx, `extra life every 25,000`, RIGHT + INNER, 34, { size: 11, color: COLORS.hudDim, align: 'right', stroke: false, weight: 'normal' });
}

function drawBoonsBlock(ctx, world) {
  const ids = [...new Set(world.taken)].filter((id) => id !== 'mend');
  let y = 112;
  heading(ctx, 'BOONS', RIGHT, y, COLORS.hudDim, `${ids.length}/12`);
  y += 26;
  if (ids.length === 0) {
    text(ctx, 'Clear a wave to draft one', RIGHT, y, { size: 13, color: COLORS.hudDim, stroke: false, weight: 'normal' });
    return y + 10;
  }
  for (const id of ids) {
    const spec = BOONS[id];
    drawBoonGlyph(ctx, id, RIGHT + 10, y - 5, 20);
    text(ctx, spec.name, RIGHT + 28, y, { size: 13, color: spec.color, stroke: false });
    for (let pip = 0; pip < spec.max; pip += 1) {
      ctx.beginPath();
      ctx.arc(RIGHT + INNER - 4 - (spec.max - 1 - pip) * 12, y - 5, 4, 0, Math.PI * 2);
      ctx.fillStyle = pip < world.boons[id] ? spec.color : 'rgba(255, 255, 255, 0.16)';
      ctx.fill();
    }
    y += 23;
  }
  return y;
}

function drawGoalsBlock(ctx, world, top) {
  let y = Math.max(top + 12, 330);
  const done = world.goals.reduce((sum, goal) => sum + goal.done, 0);
  heading(ctx, 'RUN GOALS', RIGHT, y, COLORS.hudDim, `${done} done`);
  y += 26;
  for (const goal of world.goals) {
    const status = goalStatus(world, goal);
    const lit = goal.flash > 0;
    const color = lit ? '#7dffb2' : '#f4f1ff';
    // A box, ticked while the goal's completion still flashes.
    ctx.strokeStyle = lit ? '#7dffb2' : 'rgba(230, 225, 255, 0.6)';
    ctx.lineWidth = 2;
    ctx.strokeRect(RIGHT + 1, y - 12, 13, 13);
    if (lit || status.maxed) {
      ctx.beginPath();
      ctx.moveTo(RIGHT + 3, y - 6);
      ctx.lineTo(RIGHT + 7, y - 2);
      ctx.lineTo(RIGHT + 14, y - 13);
      ctx.stroke();
    }
    text(ctx, status.text, RIGHT + 22, y, { size: 13, color: status.maxed ? COLORS.gold : color, stroke: false });
    text(ctx, `${'★'.repeat(goal.done)}${'☆'.repeat(Math.max(0, 3 - goal.done))}`, RIGHT + INNER, y, { size: 11, color: COLORS.gold, align: 'right', stroke: false });
    bar(ctx, RIGHT + 22, y + 6, INNER - 70, 4, status.target > 0 ? status.value / status.target : 1, lit ? '#7dffb2' : '#3ff3ff');
    text(ctx, `${comma(status.value)}/${comma(status.target)}`, RIGHT + INNER, y + 12, { size: 11, color: COLORS.hudDim, align: 'right', stroke: false, font: MONO, weight: 'normal' });
    y += 38;
  }
}

/** The grade this run would earn right now, and how far it is to the next one. */
function drawRankBlock(ctx, world) {
  const points = world.scoring.score;
  const grade = gradeFor(points);
  let y = 628;
  heading(ctx, 'RUN GRADE', RIGHT, y);
  text(ctx, grade.grade, RIGHT + 4, y + 62, { size: 54, color: grade.color, glow: 16, weight: '900' });
  if (grade.next === null) {
    text(ctx, 'TOP GRADE', RIGHT + 56, y + 32, { size: 14, color: grade.color });
    return;
  }
  const floor = gradeFor(points).floor;
  text(ctx, `next at ${comma(grade.next)}`, RIGHT + 56, y + 30, { size: 13, color: '#e6e1ff', stroke: false });
  bar(ctx, RIGHT + 56, y + 40, INNER - 56, 6, (points - floor) / (grade.next - floor), grade.color);
  text(ctx, grade.line, RIGHT + 56, y + 64, { size: 12, color: COLORS.hudDim, stroke: false, weight: 'normal' });
}

/** The right panel: lives, the boons held and the run goals. */
export function drawRightPanel(ctx, world, time) {
  backing(ctx, ARENA.right, FIELD.width - ARENA.right, time);
  drawLivesBlock(ctx, world);
  const bottom = drawBoonsBlock(ctx, world);
  drawGoalsBlock(ctx, world, bottom);
  drawRankBlock(ctx, world);
}
