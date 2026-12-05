// Bootstrap: canvas, game loop, clicks, and the ?shot= staging used for
// the entry's screenshots. The loop runs at the display's refresh rate with
// a clamped step so a slow frame never jumps the ship.

import { CONFIG } from './config.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createGame } from './game.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = CONFIG.canvasWidth;
canvas.height = CONFIG.canvasHeight;

const input = createInput(canvas);
const audio = createAudio();
const game = createGame(audio);
const renderer = createRenderer(canvas);

// A test hook for local play-testing: the page exposes its game state.
window.__game = game;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
let shotMode = false;
if (shot) {
  shotMode = stageShot(game, shot);
  if (shotMode) {
    // A staged shot renders one frozen frame: the same pixels every time.
    renderer.draw(game, input, 1200);
    document.title = `The Vireo Reach — shot ${shot}`;
  }
}

function inside(rect, x, y) {
  return rect && x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

function handleClick() {
  if (!input.click()) return;
  const x = input.mouse.clickX;
  const y = input.mouse.clickY;
  const rects = renderer.rects;

  if (game.phase === 'title' && inside(rects.launch, x, y)) {
    game.start();
    return;
  }
  if ((game.phase === 'won' || game.phase === 'lost') && inside(rects.restart, x, y)) {
    game.restart();
    return;
  }
  if ((game.phase === 'won' || game.phase === 'lost') && inside(rects.menu, x, y)) {
    game.toTitle();
    return;
  }
  if (game.phase === 'playing') {
    if (inside(rects.scan, x, y)) {
      game.beginScan();
      return;
    }
    // Clicking a world sets the nav course to it.
    const cam = game.camera;
    let best = null;
    let bestD = Infinity;
    const candidates = [...game.world.worlds, game.world.station];
    for (const target of candidates) {
      const sx = (target.x - cam.x) * cam.zoom + CONFIG.canvasWidth / 2;
      const sy = (target.y - cam.y) * cam.zoom + CONFIG.canvasHeight / 2;
      const d = Math.hypot(x - sx, y - sy);
      const hit = Math.max(26, (target.radius + 14) * cam.zoom);
      if (d < hit && d < bestD) {
        best = target;
        bestD = d;
      }
    }
    if (best) {
      game.nav = best;
      audio.click();
      game.showToast(`Course set: ${best.name}.`);
    }
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (game.phase === 'playing' || game.phase === 'paused') {
    handleClick();
    game.update(input, dt);
  } else if (game.phase === 'title' || game.phase === 'won' || game.phase === 'lost') {
    handleClick();
  }
  renderer.draw(game, input, now);
  input.endFrame();
  requestAnimationFrame(frame);
}

if (!shotMode) {
  document.title = 'The Vireo Reach — a space exploration game';
  requestAnimationFrame(frame);
}
