// Staged scenes for the entry's screenshots: real renders of the game's own
// code, set up deterministically from the seeded world. Each shot names a
// moment of play — the cover is the game at its most complete.
//   ?shot=cover   mid-flight toward Thale, log filling, fuel and data on the HUD
//   ?shot=launch  the title screen over the whole system
//   ?shot=scan    a scan landing on Iona, log and toast answering
//   ?shot=survey  the survey-complete screen with the full log

import { CONFIG } from './config.js';

function placeShipNear(game, world, dist, angle) {
  game.ship.x = world.x + Math.cos(angle) * (world.radius + dist);
  game.ship.y = world.y + Math.sin(angle) * (world.radius + dist);
  game.ship.vx = Math.cos(angle + 1.1) * 90;
  game.ship.vy = Math.sin(angle + 1.1) * 90;
  game.ship.angle = angle + Math.PI;
  game.camera.x = game.ship.x;
  game.camera.y = game.ship.y;
}

function logDiscovery(game, world) {
  world.surveyed = true;
  game.surveyed += 1;
  game.data += world.data;
  game.logLine(`${world.discovery} (+${world.data} data)`);
}

function launchLine(game) {
  game.logLine('Launch from Harborlight. Survey all six worlds before the clock runs out.');
}

export function stageShot(game, name) {
  const byId = (id) => game.world.worlds.find((w) => w.id === id);
  game.phase = 'playing';

  if (name === 'launch') {
    game.phase = 'title';
    return true;
  }

  if (name === 'cover') {
    // Mid-flight: two worlds surveyed, burning toward Thale with the nav line set.
    game.elapsed = 0;
    launchLine(game);
    game.elapsed = 42;
    logDiscovery(game, byId('vireo'));
    game.elapsed = 96;
    logDiscovery(game, byId('kestrel'));
    game.elapsed = 125;
    game.timeLeft = CONFIG.missionSeconds - game.elapsed;
    const thale = byId('thale');
    game.nav = thale;
    placeShipNear(game, thale, 340, 2.6);
    game.ship.thrusting = true;
    game.ship.fuel = 62;
    game.ship.hull = 100;
    return true;
  }

  if (name === 'scan') {
    // The scan ring closing on Iona, three discoveries already logged.
    game.elapsed = 0;
    launchLine(game);
    game.elapsed = 38;
    logDiscovery(game, byId('vireo'));
    game.elapsed = 84;
    logDiscovery(game, byId('thale'));
    game.elapsed = 121;
    logDiscovery(game, byId('kestrel'));
    game.elapsed = 148;
    game.timeLeft = CONFIG.missionSeconds - game.elapsed;
    const iona = byId('iona');
    game.nav = iona;
    placeShipNear(game, iona, 150, 0.4);
    game.ship.vx = 0;
    game.ship.vy = 0;
    game.ship.thrusting = false;
    game.ship.fuel = 48;
    game.ship.hull = 88;
    game.scan = { world: iona, progress: 0.62 };
    game.showToast('Scanning Iona…');
    return true;
  }

  if (name === 'survey') {
    // The win screen: every world surveyed, the full log, time to spare.
    game.elapsed = 0;
    launchLine(game);
    let t = 28;
    for (const w of game.world.worlds) {
      game.elapsed = t;
      logDiscovery(game, w);
      t += 34;
    }
    game.elapsed = 212;
    game.timeLeft = 148;
    game.ship.fuel = 31;
    game.ship.hull = 76;
    game.phase = 'won';
    return true;
  }

  return false;
}
