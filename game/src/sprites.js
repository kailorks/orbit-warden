// The look of every actor, drawn in code: the warden, the Heartstone and each kind of the Hollow
// Swarm. Bold silhouettes with a dark outline and a coloured glow, one hue per kind, so the eye
// finds the nearest threat at a glance. Every function draws centred on (x, y).
import { COLORS, CORE } from './config.js';
import { BULWARK_SHIELD_HALF_ARC, ENEMY_KINDS } from './enemies.js';

const OUTLINE = '#0a0614';

function glow(ctx, color, blur) {
  ctx.shadowColor = color;
  ctx.shadowBlur = blur;
}

function noGlow(ctx) {
  ctx.shadowBlur = 0;
}

/** The warden: a cyan arrowhead aimed along `aim`, with a thruster flare when it orbits. */
export function drawWarden(ctx, ship, time) {
  if (ship.invulnerable > 0 && Math.floor(time * 14) % 2 === 0) return;
  ctx.save();
  ctx.translate(ship.x, ship.y);
  // Orbit thrust: a short comet tail along the ring.
  if (ship.thrust > 0.05) {
    const back = ship.angle + (ship.velocity > 0 ? -Math.PI / 2 : Math.PI / 2);
    const tail = ctx.createLinearGradient(0, 0, Math.cos(back) * 40, Math.sin(back) * 40);
    tail.addColorStop(0, 'rgba(63, 243, 255, 0.7)');
    tail.addColorStop(1, 'rgba(63, 243, 255, 0)');
    ctx.strokeStyle = tail;
    ctx.lineWidth = 8 * ship.thrust;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(back) * 40 * ship.thrust, Math.sin(back) * 40 * ship.thrust);
    ctx.stroke();
  }
  ctx.rotate(ship.aim);
  ctx.scale(1.3, 1.3);
  glow(ctx, COLORS.ship, 22);
  ctx.fillStyle = COLORS.ship;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-12, -14);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-12, 14);
  ctx.closePath();
  ctx.stroke();
  ctx.fill();
  noGlow(ctx);
  ctx.fillStyle = COLORS.shipCore;
  ctx.beginPath();
  ctx.moveTo(11, 0);
  ctx.lineTo(-4, -5);
  ctx.lineTo(-1, 0);
  ctx.lineTo(-4, 5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** The Heartstone: a slowly turning golden gem with a breathing glow. */
export function drawHeartstone(ctx, x, y, radius, time, hurt) {
  const pulse = 1 + Math.sin(time * 2.4) * 0.06;
  const halo = ctx.createRadialGradient(x, y, radius * 0.4, x, y, radius * 3.4 * pulse);
  halo.addColorStop(0, hurt > 0 ? 'rgba(255, 80, 90, 0.75)' : COLORS.coreGlow);
  halo.addColorStop(1, 'rgba(255, 160, 40, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(x, y, radius * 3.4 * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(time * 0.35);
  glow(ctx, COLORS.core, 30);
  ctx.fillStyle = COLORS.core;
  ctx.strokeStyle = '#3a2200';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let index = 0; index < 6; index += 1) {
    const angle = (index / 6) * Math.PI * 2;
    ctx.lineTo(Math.cos(angle) * radius * pulse, Math.sin(angle) * radius * pulse);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  noGlow(ctx);
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  for (let index = 0; index < 6; index += 1) {
    const angle = (index / 6) * Math.PI * 2 + Math.PI / 6;
    ctx.lineTo(Math.cos(angle) * radius * 0.48, Math.sin(angle) * radius * 0.48);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(90, 50, 0, 0.55)';
  ctx.lineWidth = 1.5;
  for (let index = 0; index < 6; index += 1) {
    const angle = (index / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(angle) * radius * pulse, Math.sin(angle) * radius * pulse);
    ctx.stroke();
  }
  ctx.restore();
}

function eye(ctx, x, y, size, lookAngle) {
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x, y, size, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = OUTLINE;
  ctx.beginPath();
  ctx.arc(x + Math.cos(lookAngle) * size * 0.45, y + Math.sin(lookAngle) * size * 0.45, size * 0.55, 0, Math.PI * 2);
  ctx.fill();
}

function body(ctx, color, flash) {
  ctx.fillStyle = flash > 0 ? '#ffffff' : color;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3;
}

/** One enemy of any kind, with its kind's silhouette. `ship` lets eyes and shields look at the warden. */
export function drawEnemy(ctx, enemy, ship, time) {
  const spec = ENEMY_KINDS[enemy.kind];
  const r = enemy.radius;
  const look = Math.atan2(ship.y - enemy.y, ship.x - enemy.x);
  ctx.save();
  ctx.translate(enemy.x, enemy.y);
  glow(ctx, spec.color, spec.boss ? 40 : 18);
  switch (enemy.kind) {
    case 'mote': {
      body(ctx, spec.color, enemy.flash);
      const squash = 1 + Math.sin(time * 9 + enemy.phase) * 0.08;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * squash, r / squash, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fill();
      noGlow(ctx);
      eye(ctx, 0, -1, r * 0.48, look);
      break;
    }
    case 'seeder': {
      body(ctx, spec.color, enemy.flash);
      ctx.rotate(enemy.age * 1.4);
      ctx.beginPath();
      for (let index = 0; index < 16; index += 1) {
        const angle = (index / 16) * Math.PI * 2;
        const reach = index % 2 === 0 ? r * 1.25 : r * 0.82;
        ctx.lineTo(Math.cos(angle) * reach, Math.sin(angle) * reach);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.fill();
      noGlow(ctx);
      ctx.fillStyle = '#ff4fa3';
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(side * r * 0.35, 0, r * 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'weaver': {
      const heading = Math.atan2(enemy.y - CORE.y, enemy.x - CORE.x) + enemy.spin * Math.PI / 2;
      ctx.rotate(heading);
      ctx.strokeStyle = 'rgba(166, 255, 61, 0.45)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      for (let step = 0; step <= 12; step += 1) ctx.lineTo(-r - step * 3.2, Math.sin(time * 10 - step * 0.7) * 5);
      ctx.stroke();
      body(ctx, spec.color, enemy.flash);
      ctx.beginPath();
      ctx.moveTo(r * 1.35, 0);
      ctx.lineTo(0, -r * 0.85);
      ctx.lineTo(-r * 0.9, 0);
      ctx.lineTo(0, r * 0.85);
      ctx.closePath();
      ctx.stroke();
      ctx.fill();
      noGlow(ctx);
      eye(ctx, r * 0.25, 0, r * 0.36, look - heading);
      break;
    }
    case 'lancer': {
      ctx.rotate(enemy.facing === undefined ? 0 : enemy.state === 'approach' ? Math.atan2(enemy.vy, enemy.vx) : enemy.facing);
      body(ctx, enemy.state === 'aim' && Math.floor(time * 16) % 2 === 0 ? '#ffffff' : spec.color, enemy.flash);
      ctx.beginPath();
      ctx.moveTo(r * 1.9, 0);
      ctx.lineTo(-r * 0.6, -r * 0.95);
      ctx.lineTo(-r * 1.1, -r * 0.35);
      ctx.lineTo(-r * 0.7, 0);
      ctx.lineTo(-r * 1.1, r * 0.35);
      ctx.lineTo(-r * 0.6, r * 0.95);
      ctx.closePath();
      ctx.stroke();
      ctx.fill();
      noGlow(ctx);
      ctx.fillStyle = '#ffe1e4';
      ctx.beginPath();
      ctx.arc(r * 0.2, 0, r * 0.28, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'bulwark': {
      body(ctx, spec.color, enemy.flash);
      ctx.beginPath();
      for (let index = 0; index < 6; index += 1) {
        const angle = (index / 6) * Math.PI * 2 + enemy.age * 0.4;
        ctx.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.fill();
      noGlow(ctx);
      eye(ctx, 0, 0, r * 0.38, look);
      glow(ctx, '#e7d4ff', 16);
      ctx.strokeStyle = '#efe2ff';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, r + 9, enemy.facing - BULWARK_SHIELD_HALF_ARC, enemy.facing + BULWARK_SHIELD_HALF_ARC);
      ctx.stroke();
      noGlow(ctx);
      break;
    }
    case 'spore': {
      body(ctx, spec.color, enemy.flash);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fill();
      noGlow(ctx);
      ctx.fillStyle = '#fff0fb';
      ctx.beginPath();
      ctx.arc(-r * 0.3, -r * 0.3, r * 0.35, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'maw': {
      const bite = 0.35 + Math.abs(Math.sin(time * 3)) * 0.35;
      ctx.rotate(enemy.facing);
      body(ctx, enemy.flash > 0 ? '#7a1844' : '#3b0a24', 0);
      ctx.beginPath();
      for (let index = 0; index < 28; index += 1) {
        const angle = (index / 28) * Math.PI * 2;
        const reach = r * (index % 2 === 0 ? 1.12 : 0.96);
        ctx.lineTo(Math.cos(angle) * reach, Math.sin(angle) * reach);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = spec.color;
      ctx.lineWidth = 4;
      ctx.stroke();
      noGlow(ctx);
      // The mouth, opening and closing, lined with teeth.
      ctx.fillStyle = '#12020a';
      ctx.beginPath();
      ctx.moveTo(r * 0.05, 0);
      ctx.arc(r * 0.05, 0, r * 0.8, -bite, bite);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffe6ef';
      for (let index = 0; index < 5; index += 1) {
        const angle = -bite + (index + 0.5) * (bite * 2 / 5);
        const tx = Math.cos(angle) * r * 0.78;
        const ty = Math.sin(angle) * r * 0.78;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(tx * 0.72 + Math.sin(angle) * 5, ty * 0.72 - Math.cos(angle) * 5);
        ctx.lineTo(tx * 0.72 - Math.sin(angle) * 5, ty * 0.72 + Math.cos(angle) * 5);
        ctx.closePath();
        ctx.fill();
      }
      for (const side of [-1, 1]) {
        glow(ctx, '#ff2d6f', 14);
        ctx.fillStyle = '#ffde3c';
        ctx.beginPath();
        ctx.arc(-r * 0.32, side * r * 0.45, r * 0.16, 0, Math.PI * 2);
        ctx.fill();
        noGlow(ctx);
        ctx.fillStyle = OUTLINE;
        ctx.beginPath();
        ctx.ellipse(-r * 0.28, side * r * 0.45, r * 0.05, r * 0.12, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'coil': {
      // An armoured link of the Wyrm: a dark plate with a molten seam and a spike to each side.
      ctx.rotate(enemy.facing);
      const hot = enemy.flash > 0;
      ctx.fillStyle = hot ? '#ffe2c4' : '#2a0f08';
      ctx.strokeStyle = spec.color;
      ctx.lineWidth = 3;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(-r * 0.3, side * r * 0.7);
        ctx.lineTo(-r * 0.75, side * r * 1.45);
        ctx.lineTo(r * 0.35, side * r * 0.78);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.95, r, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      noGlow(ctx);
      ctx.strokeStyle = hot ? '#ffffff' : '#ffcf6b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(-r * 0.25, 0, r * 0.62, -1.1, 1.1);
      ctx.stroke();
      ctx.fillStyle = '#ffcf6b';
      ctx.beginPath();
      ctx.arc(r * 0.2, 0, r * 0.18, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'wyrm': {
      // The head of the Wyrm: a horned, armoured skull with burning eyes; its jaws gape when it rears.
      ctx.rotate(enemy.facing);
      const rearing = enemy.state === 'warn' || enemy.state === 'dive';
      const gape = rearing ? 0.45 + Math.abs(Math.sin(time * 9)) * 0.2 : 0.18;
      ctx.fillStyle = enemy.flash > 0 ? '#ffe2c4' : rearing && Math.floor(time * 10) % 2 === 0 ? '#5a1a08' : '#2a0f08';
      ctx.strokeStyle = spec.color;
      ctx.lineWidth = 4;
      for (const side of [-1, 1]) {
        // Horns sweeping back.
        ctx.beginPath();
        ctx.moveTo(-r * 0.2, side * r * 0.6);
        ctx.quadraticCurveTo(-r * 1.2, side * r * 1.5, -r * 1.9, side * r * 1.1);
        ctx.lineTo(-r * 0.7, side * r * 0.35);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Jaws.
        ctx.save();
        ctx.rotate(side * gape);
        ctx.beginPath();
        ctx.moveTo(r * 0.1, side * r * 0.2);
        ctx.lineTo(r * 1.55, side * r * 0.12);
        ctx.lineTo(r * 1.25, side * r * 0.55);
        ctx.lineTo(r * 0.2, side * r * 0.85);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.beginPath();
      ctx.ellipse(-r * 0.1, 0, r * 1.05, r * 0.9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      noGlow(ctx);
      for (const side of [-1, 1]) {
        glow(ctx, '#ffde3c', 16);
        ctx.fillStyle = rearing ? '#ffffff' : '#ffde3c';
        ctx.beginPath();
        ctx.ellipse(r * 0.35, side * r * 0.38, r * 0.24, r * 0.13, side * 0.5, 0, Math.PI * 2);
        ctx.fill();
        noGlow(ctx);
      }
      ctx.strokeStyle = '#ffcf6b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-r * 0.75, 0);
      ctx.lineTo(r * 0.05, 0);
      ctx.stroke();
      break;
    }
    default:
      break;
  }
  noGlow(ctx);
  ctx.restore();
}

/** A small icon of `kind` for the title's swarm guide and the side panel, `scale` times its size. */
export function drawEnemyIcon(ctx, kind, x, y, time, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.translate(-x, -y);
  const fake = { kind, x, y, radius: Math.min(ENEMY_KINDS[kind].radius, 22), flash: 0, phase: 1, age: time, spin: 1, state: 'aim', facing: -0.6, vx: 1, vy: 0 };
  if (kind === 'maw') fake.radius = 24;
  if (kind === 'wyrm') {
    fake.radius = 17;
    fake.facing = 0;
    fake.state = 'warn';
  }
  drawEnemy(ctx, fake, { x: x + 40, y: y - 30 }, time);
  ctx.restore();
}
