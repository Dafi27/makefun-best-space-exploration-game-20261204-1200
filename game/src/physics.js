// Ship physics: thrust and drift you can see. The ship turns, burns fuel
// to accelerate, keeps its velocity when the engine cuts, and bleeds a
// little speed to drag. Asteroids bounce the ship and cost hull.

import { CONFIG } from './config.js';
import { distance } from './world.js';

export function createShip(x, y) {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    thrusting: false,
    fuel: CONFIG.fuelMax,
    hull: CONFIG.hullMax,
  };
}

export function stepShip(ship, input, dt) {
  const turn = (input.down('ArrowLeft', 'KeyA') ? -1 : 0) + (input.down('ArrowRight', 'KeyD') ? 1 : 0);
  ship.angle += turn * CONFIG.turnRate * dt;

  const wantThrust = input.down('ArrowUp', 'KeyW');
  const wantBrake = input.down('ArrowDown', 'KeyS');
  ship.thrusting = false;
  if (wantThrust && ship.fuel > 0) {
    ship.thrusting = true;
    ship.vx += Math.cos(ship.angle) * CONFIG.thrustAccel * dt;
    ship.vy += Math.sin(ship.angle) * CONFIG.thrustAccel * dt;
    ship.fuel = Math.max(0, ship.fuel - CONFIG.thrustDrain * dt);
  }
  if (wantBrake) {
    const damp = Math.max(0, 1 - CONFIG.brakeRate * dt);
    ship.vx *= damp;
    ship.vy *= damp;
  }

  // Gentle drag, then a speed cap, then drift.
  const drag = Math.max(0, 1 - CONFIG.drag * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > CONFIG.maxSpeed) {
    ship.vx = (ship.vx / speed) * CONFIG.maxSpeed;
    ship.vy = (ship.vy / speed) * CONFIG.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
}

// Asteroid impacts: knock the ship away, cost hull, and mark the hit so the
// game can flash the screen and play the thud once per rock.
export function collideAsteroids(ship, asteroids, onHit) {
  for (const rock of asteroids) {
    const d = distance(ship.x, ship.y, rock.x, rock.y);
    const min = rock.radius + 14;
    if (d < min && d > 0.001) {
      const nx = (ship.x - rock.x) / d;
      const ny = (ship.y - rock.y) / d;
      ship.x = rock.x + nx * min;
      ship.y = rock.y + ny * min;
      const push = 140;
      ship.vx = nx * push + rock.vx * 0.4;
      ship.vy = ny * push + rock.vy * 0.4;
      ship.hull = Math.max(0, ship.hull - CONFIG.asteroidDamage);
      onHit(rock);
    }
  }
}

// Fuel cells: drift into one and it tops the tank up.
export function collectCells(ship, cells, onCollect) {
  for (const cell of cells) {
    if (cell.taken) continue;
    if (distance(ship.x, ship.y, cell.x, cell.y) < 34) {
      cell.taken = true;
      ship.fuel = Math.min(CONFIG.fuelMax, ship.fuel + CONFIG.cellFuel);
      onCollect(cell);
    }
  }
}
