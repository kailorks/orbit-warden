// Draws the play field: the starfield and polar grid, the Brink, the warden's ring, the Heartstone,
// Lancer warning lines, every enemy, bolts, the flare, sparks, score popups and the aim reticle.
// The HUD and the title / pause / game-over screens are drawn over it by hud.js.
import { ARENA, COLORS, CORE, FIELD, FLARE, MONO, ORBIT } from './config.js';
import { ENEMY_KINDS, isBossPart } from './enemies.js';
import { SPAWN_DELAY, edgePoint } from './world.js';
import { createRandom } from './random.js';
import { drawEnemy, drawHeartstone, drawWarden } from './sprites.js';

let backdrop = null;

/** The static backdrop (gradient, stars, polar grid), drawn once into an offscreen canvas. */
function buildBackdrop() {
  const canvas = document.createElement('canvas');
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;
  const ctx = canvas.getContext('2d');
  const sky = ctx.createRadialGradient(CORE.x, CORE.y, 40, CORE.x, CORE.y, 820);
  sky.addColorStop(0, COLORS.bgInner);
  sky.addColorStop(0.55, '#0e0820');
  sky.addColorStop(1, COLORS.bgOuter);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  // Nebula smudges in the swarm's colours.
  const rng = createRandom(77);
  const tints = ['rgba(255, 79, 163, 0.07)', 'rgba(63, 243, 255, 0.05)', 'rgba(182, 123, 255, 0.07)'];
  for (let index = 0; index < 9; index += 1) {
    const x = rng() * FIELD.width;
    const y = rng() * FIELD.height;
    const radius = 140 + rng() * 260;
    const cloud = ctx.createRadialGradient(x, y, 0, x, y, radius);
    cloud.addColorStop(0, tints[index % tints.length]);
    cloud.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = cloud;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
  for (let index = 0; index < 260; index += 1) {
    const size = rng() < 0.9 ? 1 : 2;
    ctx.fillStyle = `rgba(230, 230, 255, ${0.2 + rng() * 0.6})`;
    ctx.fillRect(Math.floor(rng() * FIELD.width), Math.floor(rng() * FIELD.height), size, size);
  }
  // The polar grid: rings and spokes centred on the Heartstone.
  ctx.strokeStyle = COLORS.grid;
  ctx.lineWidth = 1;
  for (let radius = 90; radius < 820; radius += 86) {
    ctx.beginPath();
    ctx.arc(CORE.x, CORE.y, radius, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let index = 0; index < 24; index += 1) {
    const angle = (index / 24) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(CORE.x + Math.cos(angle) * 60, CORE.y + Math.sin(angle) * 60);
    ctx.lineTo(CORE.x + Math.cos(angle) * 900, CORE.y + Math.sin(angle) * 900);
    ctx.stroke();
  }
  return canvas;
}

function drawBrinkAndRing(ctx, world, time) {
  // The Brink: the danger zone inside the ring, where kills pay double.
  const brink = ctx.createRadialGradient(CORE.x, CORE.y, CORE.radius, CORE.x, CORE.y, ORBIT.radius);
  brink.addColorStop(0, 'rgba(255, 60, 100, 0)');
  brink.addColorStop(1, 'rgba(255, 60, 110, 0.16)');
  ctx.fillStyle = brink;
  ctx.beginPath();
  ctx.arc(CORE.x, CORE.y, ORBIT.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.font = `bold 11px ${MONO}`;
  ctx.fillStyle = 'rgba(255, 120, 150, 0.55)';
  ctx.textAlign = 'center';
  ctx.fillText('BRINK x2', CORE.x, CORE.y + ORBIT.radius - 16);
  ctx.restore();
  // The warden's ring: a glowing track with ticks that drift.
  ctx.save();
  ctx.shadowColor = COLORS.orbit;
  ctx.shadowBlur = 16;
  ctx.strokeStyle = 'rgba(63, 243, 255, 0.55)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(CORE.x, CORE.y, ORBIT.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(63, 243, 255, 0.35)';
  ctx.lineWidth = 2;
  for (let index = 0; index < 48; index += 1) {
    const angle = (index / 48) * Math.PI * 2 + time * 0.08;
    const inner = ORBIT.radius - (index % 4 === 0 ? 9 : 5);
    ctx.beginPath();
    ctx.moveTo(CORE.x + Math.cos(angle) * inner, CORE.y + Math.sin(angle) * inner);
    ctx.lineTo(CORE.x + Math.cos(angle) * (ORBIT.radius + 4), CORE.y + Math.sin(angle) * (ORBIT.radius + 4));
    ctx.stroke();
  }
  ctx.restore();
  const hurt = world.fx.flash > 0 && world.fx.flashColor === '#ff3050' ? 1 : 0;
  drawHeartstone(ctx, CORE.x, CORE.y, CORE.radius, time, hurt);
}

/** The red warning line of every Lancer that is aiming: it shows exactly where the strike will go. */
function drawLancerWarnings(ctx, world, time) {
  ctx.save();
  for (const enemy of world.enemies) {
    if (enemy.kind !== 'lancer' || enemy.state !== 'aim') continue;
    const length = 900;
    ctx.strokeStyle = `rgba(255, 59, 79, ${0.45 + Math.sin(time * 30) * 0.25})`;
    ctx.lineWidth = 3;
    ctx.setLineDash([16, 10]);
    ctx.beginPath();
    ctx.moveTo(enemy.x, enemy.y);
    ctx.lineTo(enemy.x + Math.cos(enemy.facing) * length, enemy.y + Math.sin(enemy.facing) * length);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.restore();
}

/** A chevron at the screen's edge, in the enemy's colour, where each of the next spawns will enter. */
function drawSpawnWarnings(ctx, world, time) {
  const wave = world.wave;
  if (!wave) return;
  ctx.save();
  for (let index = wave.next; index < wave.spawns.length; index += 1) {
    const spawn = wave.spawns[index];
    const until = spawn.at + SPAWN_DELAY - wave.time;
    if (until > 0.9) break;
    const edge = edgePoint(spawn.angle);
    const inward = spawn.angle + Math.PI;
    const x = Math.max(ARENA.left + 22, Math.min(ARENA.right - 22, edge.x + Math.cos(inward) * 48));
    const y = Math.max(ARENA.top + 22, Math.min(ARENA.bottom - 22, edge.y + Math.sin(inward) * 48));
    const blink = Math.floor(time * 10) % 2 === 0 ? 1 : 0.55;
    ctx.save();
    ctx.globalAlpha = blink * Math.min(1, (0.9 - until) * 3 + 0.3);
    ctx.translate(x, y);
    ctx.rotate(inward);
    const boss = Boolean(ENEMY_KINDS[spawn.kind].boss);
    ctx.fillStyle = ENEMY_KINDS[spawn.kind].color;
    ctx.strokeStyle = '#0a0614';
    ctx.lineWidth = 2;
    const size = boss ? 22 : 12;
    ctx.beginPath();
    ctx.moveTo(size, 0);
    ctx.lineTo(-size * 0.7, -size * 0.8);
    ctx.lineTo(-size * 0.3, 0);
    ctx.lineTo(-size * 0.7, size * 0.8);
    ctx.closePath();
    ctx.stroke();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

/** A pulsing red target ring under every enemy inside the Brink: the threats closest to the Heartstone. */
function drawThreatMarks(ctx, world, time) {
  ctx.save();
  ctx.lineWidth = 2.5;
  for (const enemy of world.enemies) {
    if (isBossPart(enemy)) continue;
    const distance = Math.hypot(enemy.x - CORE.x, enemy.y - CORE.y);
    if (distance > ORBIT.radius + 10) continue;
    const pulse = 0.5 + 0.5 * Math.sin(time * 12 + enemy.id);
    ctx.strokeStyle = `rgba(255, 59, 79, ${0.55 + pulse * 0.4})`;
    ctx.beginPath();
    ctx.arc(enemy.x, enemy.y, enemy.radius + 7 + pulse * 4, 0, Math.PI * 2);
    ctx.stroke();
    for (let corner = 0; corner < 4; corner += 1) {
      const angle = corner * Math.PI / 2 + Math.PI / 4;
      const reach = enemy.radius + 12 + pulse * 4;
      ctx.beginPath();
      ctx.moveTo(enemy.x + Math.cos(angle) * reach, enemy.y + Math.sin(angle) * reach);
      ctx.lineTo(enemy.x + Math.cos(angle) * (reach + 7), enemy.y + Math.sin(angle) * (reach + 7));
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** The stretch of ring a rearing Wyrm is about to dive through, lit red until its tail has passed. */
function drawDiveArcs(ctx, world, time) {
  for (const enemy of world.enemies) {
    if (enemy.kind !== 'wyrm' || !enemy.danger) continue;
    const { from, to } = enemy.danger;
    const pulse = 0.55 + 0.45 * Math.sin(time * 18);
    ctx.save();
    ctx.shadowColor = '#ff3b4f';
    ctx.shadowBlur = 20;
    ctx.strokeStyle = `rgba(255, 59, 79, ${0.5 + pulse * 0.45})`;
    ctx.lineWidth = 16;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(CORE.x, CORE.y, ORBIT.radius, from, to, to < from);
    ctx.stroke();
    ctx.shadowBlur = 0;
    if (enemy.state === 'warn') {
      const middle = (from + to) / 2;
      const x = CORE.x + Math.cos(middle) * (ORBIT.radius + 40);
      const y = CORE.y + Math.sin(middle) * (ORBIT.radius + 40);
      ctx.font = `900 22px ${MONO}`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#0a0614';
      ctx.strokeText('DIVE!', x, y + 8);
      ctx.fillStyle = '#ff5a6c';
      ctx.fillText('DIVE!', x, y + 8);
    }
    ctx.restore();
  }
}

/** The drones of the warden, and the faint track they circle on. */
function drawDrones(ctx, world, time) {
  if (world.drones.length === 0 || world.mode !== 'play') return;
  ctx.save();
  ctx.strokeStyle = 'rgba(125, 255, 178, 0.18)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(world.ship.x, world.ship.y, 50, 0, Math.PI * 2);
  ctx.stroke();
  for (const drone of world.drones) {
    ctx.save();
    ctx.translate(drone.x, drone.y);
    ctx.rotate(drone.angle + Math.PI / 2 + time * 2);
    ctx.shadowColor = '#7dffb2';
    ctx.shadowBlur = 14;
    ctx.fillStyle = drone.cooldown > 0.2 ? '#ffffff' : '#7dffb2';
    ctx.strokeStyle = '#0a0614';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -11);
    ctx.lineTo(8, 0);
    ctx.lineTo(0, 11);
    ctx.lineTo(-8, 0);
    ctx.closePath();
    ctx.stroke();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

/** Heart Ward: a golden shell around the Heartstone, one bead per breach it will still stop this wave. */
function drawWard(ctx, world, time) {
  if (world.wardLeft <= 0) return;
  ctx.save();
  ctx.shadowColor = '#ffd25a';
  ctx.shadowBlur = 14;
  ctx.strokeStyle = `rgba(255, 210, 90, ${0.55 + Math.sin(time * 3) * 0.15})`;
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 6]);
  ctx.beginPath();
  ctx.arc(CORE.x, CORE.y, CORE.radius + 18, time * 0.6, time * 0.6 + Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#ffd25a';
  for (let index = 0; index < world.wardLeft; index += 1) {
    const angle = -Math.PI / 2 + (index - (world.wardLeft - 1) / 2) * 0.5;
    ctx.beginPath();
    ctx.arc(CORE.x + Math.cos(angle) * (CORE.radius + 18), CORE.y + Math.sin(angle) * (CORE.radius + 18), 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawBolts(ctx, world) {
  ctx.save();
  ctx.shadowColor = COLORS.orbit;
  ctx.shadowBlur = 12;
  ctx.strokeStyle = COLORS.bolt;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (const bolt of world.bolts) {
    ctx.moveTo(bolt.x, bolt.y);
    ctx.lineTo(bolt.x - bolt.vx * 0.018, bolt.y - bolt.vy * 0.018);
  }
  ctx.stroke();
  ctx.restore();
}

function drawEffects(ctx, world) {
  const fx = world.fx;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  if (world.flare.timer > 0) {
    const progress = 1 - world.flare.timer / FLARE.duration;
    const radius = world.flare.radius ?? FLARE.radius;
    const nova = ctx.createRadialGradient(world.flare.x, world.flare.y, 0, world.flare.x, world.flare.y, radius * (0.4 + progress * 0.7));
    nova.addColorStop(0, `rgba(255, 250, 200, ${0.55 * (1 - progress)})`);
    nova.addColorStop(1, 'rgba(255, 220, 80, 0)');
    ctx.fillStyle = nova;
    ctx.beginPath();
    ctx.arc(world.flare.x, world.flare.y, radius * 1.1, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const ring of fx.rings) {
    const progress = 1 - ring.life / ring.max;
    ctx.globalAlpha = 1 - progress;
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = 4 * (1 - progress) + 1;
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, ring.radius * (0.2 + progress * 0.8), 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const spark of fx.sparks) {
    ctx.globalAlpha = Math.max(0, spark.life / spark.max);
    ctx.fillStyle = spark.color;
    ctx.fillRect(spark.x - spark.size / 2, spark.y - spark.size / 2, spark.size, spark.size);
  }
  ctx.restore();
}

function drawPopups(ctx, world) {
  ctx.save();
  ctx.textAlign = 'center';
  for (const popup of world.popups) {
    ctx.globalAlpha = Math.min(1, popup.life / popup.max * 1.8);
    ctx.font = `bold ${popup.big ? 30 : 17}px ${MONO}`;
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(8, 4, 18, 0.9)';
    ctx.strokeText(popup.text, popup.x, popup.y);
    ctx.fillStyle = popup.color;
    ctx.fillText(popup.text, popup.x, popup.y);
    if (popup.tag) {
      ctx.font = `bold 10px ${MONO}`;
      ctx.fillStyle = '#ffb3c2';
      ctx.fillText(popup.tag, popup.x, popup.y + 12);
    }
  }
  ctx.restore();
}

function drawReticle(ctx, controls, time) {
  if (!controls.aimed) return;
  ctx.save();
  ctx.translate(controls.aimX, controls.aimY);
  ctx.rotate(time * 1.5);
  ctx.strokeStyle = 'rgba(63, 243, 255, 0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 11, 0, Math.PI * 2);
  ctx.stroke();
  for (let index = 0; index < 4; index += 1) {
    ctx.rotate(Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.lineTo(20, 0);
    ctx.stroke();
  }
  ctx.restore();
}

/** Draws one frame of the play field for `world` (the HUD comes after, from hud.js). */
export function drawField(ctx, world, controls, time, options = {}) {
  if (backdrop === null) backdrop = buildBackdrop();
  ctx.save();
  const fx = world.fx;
  if (fx.shake > 0 && !options.still) {
    ctx.translate((fx.rng() - 0.5) * fx.shake, (fx.rng() - 0.5) * fx.shake);
  }
  ctx.drawImage(backdrop, 0, 0);
  drawBrinkAndRing(ctx, world, time);
  drawWard(ctx, world, time);
  drawDiveArcs(ctx, world, time);
  drawSpawnWarnings(ctx, world, time);
  drawLancerWarnings(ctx, world, time);
  drawThreatMarks(ctx, world, time);
  for (const enemy of world.enemies) drawEnemy(ctx, enemy, world.ship, time);
  drawBolts(ctx, world);
  drawDrones(ctx, world, time);
  if (world.mode !== 'over' && world.mode !== 'dying') drawWarden(ctx, world.ship, time);
  drawEffects(ctx, world);
  drawPopups(ctx, world);
  if (!options.hideReticle) drawReticle(ctx, controls, time);
  ctx.restore();
  if (fx.flash > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(0.5, fx.flash * 0.6);
    ctx.fillStyle = fx.flashColor;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.restore();
  }
}
