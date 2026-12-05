// The game itself: phases, the scan that answers, the discovery log, the
// mission clock, and the win/lose rules. Fuel and time make every route a
// decision; a discovery changes the next move.

import { CONFIG } from './config.js';
import { buildWorld, distance } from './world.js';
import { createShip, stepShip, collideAsteroids, collectCells } from './physics.js';

export function createGame(audio) {
  const world = buildWorld();
  const ship = createShip(world.station.x + 90, world.station.y + 60);

  const game = {
    world,
    ship,
    phase: 'title', // title | playing | paused | won | lost
    timeLeft: CONFIG.missionSeconds,
    elapsed: 0,
    data: 0,
    surveyed: 0,
    log: [],
    nav: null, // the world the pilot clicked, or null
    scan: null, // { world, progress } while a scan runs
    scanPulse: 0,
    toast: '',
    toastUntil: 0,
    hitFlash: 0,
    loseReason: '',
    docked: false,
    camera: { x: ship.x, y: ship.y, zoom: 0.62 },

    start() {
      this.phase = 'playing';
      this.logLine('Launch from Harborlight. Survey all six worlds before the clock runs out.');
      audio.unlock();
      audio.click();
    },

    restart() {
      const fresh = createGame(audio);
      Object.assign(this, fresh);
      this.phase = 'playing';
      this.logLine('Launch from Harborlight. Survey all six worlds before the clock runs out.');
    },

    toTitle() {
      const fresh = createGame(audio);
      Object.assign(this, fresh);
      this.phase = 'title';
    },

    logLine(text) {
      const sol = Math.floor(this.elapsed / 60) + 1;
      this.log.unshift({ sol, text });
      if (this.log.length > 7) this.log.pop();
    },

    showToast(text, seconds = 3) {
      this.toast = text;
      this.toastUntil = this.elapsed + seconds;
    },

    // The nearest world close enough to scan.
    scanTarget() {
      let best = null;
      let bestD = CONFIG.scanRange;
      for (const w of this.world.worlds) {
        if (w.surveyed) continue;
        const d = distance(this.ship.x, this.ship.y, w.x, w.y) - w.radius;
        if (d < bestD) {
          bestD = d;
          best = w;
        }
      }
      return best;
    },

    beginScan() {
      if (this.scan) return;
      const target = this.scanTarget();
      if (!target) {
        this.showToast('Nothing in scan range. Fly closer to a world.');
        return;
      }
      if (this.ship.fuel < CONFIG.scanCost) {
        this.showToast('Not enough fuel to run the scanner.');
        return;
      }
      this.ship.fuel = Math.max(0, this.ship.fuel - CONFIG.scanCost);
      this.scan = { world: target, progress: 0 };
      audio.scan();
    },

    finishScan() {
      const target = this.scan.world;
      this.scan = null;
      target.surveyed = true;
      this.surveyed += 1;
      this.data += target.data;
      this.scanPulse = 1;
      this.logLine(`${target.discovery} (+${target.data} data)`);
      this.showToast(`Discovery: ${target.name} surveyed — +${target.data} data`, 4);
      audio.discovery();
      if (this.surveyed >= CONFIG.surveyTargets) {
        this.phase = 'won';
        audio.stopHum();
      }
    },

    update(input, dt) {
      if (this.phase === 'playing') {
        this.elapsed += dt;
        this.timeLeft = Math.max(0, CONFIG.missionSeconds - this.elapsed);
        if (this.timeLeft <= 0) {
          this.phase = 'lost';
          this.loseReason = 'The mission clock ran out with worlds still unsurveyed.';
          audio.stopHum();
          return;
        }
      }
      if (this.phase !== 'playing') {
        this.hitFlash = Math.max(0, this.hitFlash - dt * 2);
        this.scanPulse = Math.max(0, this.scanPulse - dt * 0.8);
        return;
      }

      // Pause.
      if (input.hit('KeyP', 'Escape')) {
        this.phase = 'paused';
        audio.stopHum();
        return;
      }
      if (input.hit('KeyM')) {
        const muted = audio.toggleMute();
        this.showToast(muted ? 'Sound off.' : 'Sound on.');
      }

      stepShip(this.ship, input, dt);
      if (this.ship.thrusting) audio.startHum();
      else audio.stopHum();

      // Docking at the station refuels.
      const dockD = distance(this.ship.x, this.ship.y, this.world.station.x, this.world.station.y);
      const wasDocked = this.docked;
      this.docked = dockD < CONFIG.dockRange;
      if (this.docked && this.ship.fuel < CONFIG.fuelMax) {
        this.ship.fuel = Math.min(CONFIG.fuelMax, this.ship.fuel + CONFIG.refuelRate * dt);
        if (!wasDocked) {
          this.showToast('Docked at Harborlight — refuelling.');
          audio.dock();
        }
      }

      // Asteroids drift; hitting one costs hull.
      for (const rock of this.world.asteroids) {
        rock.x += rock.vx * dt;
        rock.y += rock.vy * dt;
        rock.rot += rock.spin * dt;
        const d = Math.hypot(rock.x, rock.y);
        if (d > CONFIG.beltOuter + 60 || d < CONFIG.beltInner - 60) {
          rock.vx *= -1;
          rock.vy *= -1;
        }
      }
      collideAsteroids(this.ship, this.world.asteroids, () => {
        this.hitFlash = 1;
        audio.thud();
        this.showToast('Hull hit! Steer clear of the belt rocks.');
        if (this.ship.hull <= 0) {
          this.phase = 'lost';
          this.loseReason = 'The hull gave out in the asteroid belt.';
          audio.stopHum();
        }
      });

      collectCells(this.ship, this.world.cells, () => {
        audio.pickup();
        this.showToast(`Fuel cell collected (+${CONFIG.cellFuel} fuel).`);
      });

      // Scanning: E, Space, or the on-screen SCAN button.
      if (input.hit('KeyE', 'Space')) this.beginScan();
      if (this.scan) {
        this.scan.progress += dt / CONFIG.scanSeconds;
        if (this.scan.progress >= 1) this.finishScan();
      }

      // Out of fuel and drifting far from the station: the run is over.
      if (this.ship.fuel <= 0 && !this.docked) {
        const speed = Math.hypot(this.ship.vx, this.ship.vy);
        if (speed < 8) {
          this.phase = 'lost';
          this.loseReason = 'Out of fuel, adrift between the worlds.';
          audio.stopHum();
        }
      }

      // Camera follows the ship, gently.
      const cam = this.camera;
      cam.x += (this.ship.x - cam.x) * Math.min(1, dt * 3);
      cam.y += (this.ship.y - cam.y) * Math.min(1, dt * 3);
      this.hitFlash = Math.max(0, this.hitFlash - dt * 2);
      this.scanPulse = Math.max(0, this.scanPulse - dt * 0.8);
    },
  };

  return game;
}
