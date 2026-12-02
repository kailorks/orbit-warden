// The warden: your ship, locked to its ring around the Heartstone. A/D (or the arrows) orbit it,
// the mouse aims, holding the left button (or Z/J) fires, and Space (or the right button) lets the
// charged flare go. Movement answers in the same frame the key goes down. Boons change how many
// bolts a shot fires, how fast and how far, and add drones that circle the warden.
import { BOLT, CORE, FLARE, ORBIT } from './config.js';

const DRONE = { reach: 50, turnRate: 4.4 };

export function createWarden() {
  const angle = -Math.PI / 2;
  return {
    angle,
    velocity: 0,
    x: CORE.x + Math.cos(angle) * ORBIT.radius,
    y: CORE.y + Math.sin(angle) * ORBIT.radius,
    aim: angle,
    cooldown: 0,
    invulnerable: 0,
    shotCount: 0,
    thrust: 0,
  };
}

/** Moves and aims the warden for one step and fires a bolt when the trigger is held and ready. */
export function updateWarden(world, controls, dt) {
  const ship = world.ship;
  if (controls.turn !== 0) {
    ship.velocity += controls.turn * ORBIT.accel * dt;
    if (Math.sign(ship.velocity) !== controls.turn) ship.velocity = controls.turn * world.stats.orbitSpeed * 0.35;
  } else {
    ship.velocity *= Math.max(0, 1 - ORBIT.friction * dt);
  }
  const top = world.stats.orbitSpeed;
  ship.velocity = Math.max(-top, Math.min(top, ship.velocity));
  ship.thrust = Math.abs(ship.velocity) / top;
  ship.angle += ship.velocity * dt;
  ship.x = CORE.x + Math.cos(ship.angle) * ORBIT.radius;
  ship.y = CORE.y + Math.sin(ship.angle) * ORBIT.radius;
  ship.aim = controls.aimed ? Math.atan2(controls.aimY - ship.y, controls.aimX - ship.x) : ship.angle;
  ship.invulnerable = Math.max(0, ship.invulnerable - dt);
  ship.cooldown = Math.max(-dt, ship.cooldown - dt);
  if (controls.fire && ship.cooldown <= 0) {
    const stats = world.stats;
    ship.cooldown += stats.cooldown;
    ship.shotCount += 1;
    const jitter = (ship.shotCount % 2 === 0 ? 1 : -1) * BOLT.spread;
    for (let index = 0; index < stats.shots; index += 1) {
      const angle = ship.aim + jitter + (index - (stats.shots - 1) / 2) * 0.11;
      world.bolts.push({
        x: ship.x + Math.cos(angle) * 16,
        y: ship.y + Math.sin(angle) * 16,
        vx: Math.cos(angle) * BOLT.speed,
        vy: Math.sin(angle) * BOLT.speed,
        life: stats.boltLife,
        pierce: stats.pierce,
        hits: [],
      });
    }
    world.events.push({ type: 'shoot' });
  }
}

/** Keeps one drone per Orbit Drone boon circling the warden, evenly spaced. */
export function updateDrones(world, dt) {
  const count = world.stats.drones;
  while (world.drones.length < count) world.drones.push({ x: world.ship.x, y: world.ship.y, radius: 10, cooldown: 0 });
  const spin = world.time * DRONE.turnRate;
  world.drones.forEach((drone, index) => {
    const angle = spin + (index / count) * Math.PI * 2;
    drone.angle = angle;
    drone.x = world.ship.x + Math.cos(angle) * DRONE.reach;
    drone.y = world.ship.y + Math.sin(angle) * DRONE.reach;
    drone.cooldown = Math.max(0, drone.cooldown - dt);
  });
}

/** Whether the flare is fully charged and can be released. */
export function flareReady(world) {
  return world.flare.charge >= 1;
}

/** Releases the flare: a nova around the warden; the world resolves who it catches. */
export function releaseFlare(world) {
  if (!flareReady(world)) return false;
  world.flare.charge = 0;
  world.flare.timer = FLARE.duration;
  world.flare.x = world.ship.x;
  world.flare.y = world.ship.y;
  world.ship.invulnerable = Math.max(world.ship.invulnerable, 0.6);
  world.events.push({ type: 'flare', x: world.ship.x, y: world.ship.y });
  return true;
}

