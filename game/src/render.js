// Drawing: the star map, the ship, the HUD, the discovery log, the
// minimap, and the title / win / lose screens. Everything is canvas 2D
// with system fonts — no images, no network, nothing to load.

import { CONFIG } from './config.js';
import { mulberry32, range } from './random.js';

const W = CONFIG.canvasWidth;
const H = CONFIG.canvasHeight;
const FONT = "system-ui, -apple-system, 'Segoe UI', sans-serif";
const MONO = "ui-monospace, 'SF Mono', Consolas, monospace";

function fmtTime(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  // Two pre-rendered starfields for parallax, seeded so they never change.
  const far = makeStars(240, 1.1, 0.5);
  const near = makeStars(110, 1.8, 0.9);
  const nebula = makeNebula();

  function makeStars(count, size, alpha) {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const g = c.getContext('2d');
    const rand = mulberry32(99 + count);
    for (let i = 0; i < count; i++) {
      const x = rand() * W;
      const y = rand() * H;
      const r = range(rand, 0.4, size);
      g.globalAlpha = range(rand, 0.25, alpha);
      g.fillStyle = range(rand, 0, 1) < 0.12 ? '#ffd9a0' : '#ffffff';
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }
    return c;
  }

  function makeNebula() {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const g = c.getContext('2d');
    const rand = mulberry32(7);
    const blobs = [
      ['#1d2b5e', 0.55],
      ['#3d1d5e', 0.45],
      ['#0e3a4a', 0.5],
      ['#4a1d2b', 0.35],
    ];
    for (const [color, a] of blobs) {
      for (let i = 0; i < 3; i++) {
        const x = rand() * W;
        const y = rand() * H;
        const r = range(rand, 180, 380);
        const grad = g.createRadialGradient(x, y, 0, x, y, r);
        grad.addColorStop(0, color);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        g.globalAlpha = a;
        g.fillStyle = grad;
        g.fillRect(x - r, y - r, r * 2, r * 2);
      }
    }
    return c;
  }

  const rects = { launch: null, scan: null, restart: null, menu: null };

  function drawBackground(cam) {
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#050914');
    grad.addColorStop(1, '#0a0618');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
    ctx.drawImage(nebula, 0, 0);
    // Parallax: the layers slide a little against the camera.
    const ox1 = ((-cam.x * 0.02 * cam.zoom) % W + W) % W;
    const oy1 = ((-cam.y * 0.02 * cam.zoom) % H + H) % H;
    ctx.globalAlpha = 0.8;
    ctx.drawImage(far, -ox1, -oy1);
    ctx.drawImage(far, W - ox1, -oy1);
    ctx.drawImage(far, -ox1, H - oy1);
    ctx.drawImage(far, W - ox1, H - oy1);
    const ox2 = ((-cam.x * 0.05 * cam.zoom) % W + W) % W;
    const oy2 = ((-cam.y * 0.05 * cam.zoom) % H + H) % H;
    ctx.drawImage(near, -ox2, -oy2);
    ctx.drawImage(near, W - ox2, -oy2);
    ctx.drawImage(near, -ox2, H - oy2);
    ctx.drawImage(near, W - ox2, H - oy2);
    ctx.globalAlpha = 1;
  }

  function toScreen(cam, x, y) {
    return [(x - cam.x) * cam.zoom + W / 2, (y - cam.y) * cam.zoom + H / 2];
  }

  function drawStar(world, cam) {
    const [sx, sy] = toScreen(cam, world.star.x, world.star.y);
    const r = world.star.radius * cam.zoom;
    const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, r * 3.2);
    glow.addColorStop(0, 'rgba(255, 214, 130, 0.85)');
    glow.addColorStop(0.35, 'rgba(255, 170, 60, 0.28)');
    glow.addColorStop(1, 'rgba(255, 170, 60, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sx, sy, r * 3.2, 0, Math.PI * 2);
    ctx.fill();
    const body = ctx.createRadialGradient(sx - r * 0.3, sy - r * 0.3, r * 0.1, sx, sy, r);
    body.addColorStop(0, '#fff3c4');
    body.addColorStop(0.6, '#ffc85e');
    body.addColorStop(1, '#e8862e');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff8e0';
    ctx.font = `600 13px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('Helios Prime', sx + r + 10, sy - r - 6);
  }

  function drawWorldBody(w, cam, now, hovered) {
    const [sx, sy] = toScreen(cam, w.x, w.y);
    const r = Math.max(4, w.radius * cam.zoom);
    // Orbit ring.
    ctx.strokeStyle = 'rgba(160, 180, 220, 0.18)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(W / 2 - cam.x * cam.zoom, H / 2 - cam.y * cam.zoom, w.orbit * cam.zoom, 0, Math.PI * 2);
    ctx.stroke();
    // Scan-range hint when this is the active target.
    if (hovered) {
      ctx.strokeStyle = 'rgba(120, 220, 255, 0.35)';
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(sx, sy, CONFIG.scanRange * cam.zoom, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    // Rings for the gas giant.
    if (w.ring) {
      ctx.strokeStyle = 'rgba(220, 190, 130, 0.55)';
      ctx.lineWidth = Math.max(2, r * 0.16);
      ctx.beginPath();
      ctx.ellipse(sx, sy, r * 1.9, r * 0.5, -0.35, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 1;
    }
    const shade = ctx.createRadialGradient(sx - r * 0.35, sy - r * 0.35, r * 0.1, sx, sy, r);
    shade.addColorStop(0, w.color);
    shade.addColorStop(1, w.band);
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
    // Surface detail: bands and craters.
    ctx.save();
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.strokeStyle = 'rgba(0,0,0,0.18)';
    ctx.lineWidth = Math.max(1, r * 0.1);
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.arc(sx, sy + i * r * 0.55, r * 1.1, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
    }
    for (const c of w.craters) {
      ctx.fillStyle = c.shade ? 'rgba(0,0,0,0.16)' : 'rgba(255,255,255,0.10)';
      ctx.beginPath();
      ctx.arc(sx + c.dx * r, sy + c.dy * r, c.r * r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    // Surveyed marker.
    if (w.surveyed) {
      ctx.strokeStyle = '#7dffb0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy, r + 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#7dffb0';
      ctx.font = `700 13px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.fillText('✓ SURVEYED', sx + r + 10, sy + 5);
    }
    // Label, clear of the rings on a ringed world.
    const labelX = sx + (w.ring ? r * 2.0 : r) + 10;
    ctx.fillStyle = '#e8eefc';
    ctx.font = `700 14px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(w.name, labelX, sy - r - 6);
    ctx.fillStyle = 'rgba(200, 212, 235, 0.75)';
    ctx.font = `12px ${FONT}`;
    ctx.fillText(w.kind, labelX, sy - r + 10);
  }

  function drawStation(station, cam, now) {
    const [sx, sy] = toScreen(cam, station.x, station.y);
    const r = Math.max(5, station.radius * cam.zoom);
    ctx.strokeStyle = 'rgba(160, 180, 220, 0.18)';
    ctx.beginPath();
    ctx.arc(W / 2 - cam.x * cam.zoom, H / 2 - cam.y * cam.zoom, station.orbit * cam.zoom, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#9fb4d8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.6;
      ctx.beginPath();
      ctx.moveTo(sx + Math.cos(a) * r, sy + Math.sin(a) * r);
      ctx.lineTo(sx + Math.cos(a) * (r + 12), sy + Math.sin(a) * (r + 12));
      ctx.stroke();
    }
    ctx.fillStyle = '#d7e2f5';
    ctx.beginPath();
    ctx.arc(sx, sy, r * 0.32, 0, Math.PI * 2);
    ctx.fill();
    const blink = Math.sin(now / 300) > 0;
    ctx.fillStyle = blink ? '#ffd166' : '#7a6a3a';
    ctx.beginPath();
    ctx.arc(sx, sy - r - 4, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8eefc';
    ctx.font = `700 14px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('Harborlight Station', sx + r + 12, sy - r - 4);
    ctx.fillStyle = 'rgba(200, 212, 235, 0.75)';
    ctx.font = `12px ${FONT}`;
    ctx.fillText('Home · dock here to refuel', sx + r + 12, sy - r + 12);
  }

  function drawAsteroids(asteroids, cam) {
    ctx.fillStyle = '#8d94a6';
    ctx.strokeStyle = '#5d6474';
    ctx.lineWidth = 1.5;
    for (const rock of asteroids) {
      const [sx, sy] = toScreen(cam, rock.x, rock.y);
      const r = Math.max(2, rock.radius * cam.zoom);
      ctx.beginPath();
      rock.points.forEach((p, i) => {
        const a = p.a + rock.rot;
        const px = sx + Math.cos(a) * p.r * r;
        const py = sy + Math.sin(a) * p.r * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  function drawCells(cells, cam, now) {
    for (const cell of cells) {
      if (cell.taken) continue;
      const [sx, sy] = toScreen(cam, cell.x, cell.y);
      const pulse = 1 + Math.sin(now / 400 + cell.pulse) * 0.15;
      const r = 9 * pulse;
      ctx.fillStyle = 'rgba(125, 255, 176, 0.18)';
      ctx.beginPath();
      ctx.arc(sx, sy, r + 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#7dffb0';
      ctx.fillRect(sx - 3, sy - r, 6, r * 2);
      ctx.fillRect(sx - r, sy - 3, r * 2, 6);
    }
  }

  function drawShip(ship, cam, now) {
    const [sx, sy] = toScreen(cam, ship.x, ship.y);
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(ship.angle);
    // Engine flame, flickering.
    if (ship.thrusting) {
      const flick = 14 + Math.sin(now / 40) * 5 + Math.random() * 4;
      const flame = ctx.createLinearGradient(-10, 0, -10 - flick, 0);
      flame.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
      flame.addColorStop(1, 'rgba(255, 120, 40, 0)');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.moveTo(-10, -5);
      ctx.lineTo(-10 - flick, 0);
      ctx.lineTo(-10, 5);
      ctx.closePath();
      ctx.fill();
    }
    // Hull: a ship silhouette you can know at a glance.
    ctx.fillStyle = '#e8eefc';
    ctx.strokeStyle = '#5d6b8c';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-10, -10);
    ctx.lineTo(-5, 0);
    ctx.lineTo(-10, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#7dd8ff';
    ctx.beginPath();
    ctx.arc(6, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawNavLine(game, cam) {
    if (!game.nav) return;
    const [x1, y1] = toScreen(cam, game.ship.x, game.ship.y);
    const [x2, y2] = toScreen(cam, game.nav.x, game.nav.y);
    ctx.strokeStyle = 'rgba(125, 216, 255, 0.65)';
    ctx.setLineDash([8, 7]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.setLineDash([]);
    const d = Math.hypot(game.nav.x - game.ship.x, game.nav.y - game.ship.y);
    ctx.fillStyle = '#7dd8ff';
    ctx.font = `600 13px ${MONO}`;
    ctx.textAlign = 'center';
    ctx.fillText(`${game.nav.name} · ${Math.round(d)} km`, (x1 + x2) / 2, (y1 + y2) / 2 - 10);
  }

  function drawScan(game, cam, now) {
    if (game.scan) {
      const w = game.scan.world;
      const [sx, sy] = toScreen(cam, w.x, w.y);
      const maxR = (w.radius + CONFIG.scanRange * 0.55) * cam.zoom;
      const p = game.scan.progress;
      ctx.strokeStyle = `rgba(125, 216, 255, ${0.9 - p * 0.4})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(sx, sy, maxR * (0.25 + p * 0.75), 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#7dd8ff';
      ctx.beginPath();
      ctx.arc(sx, sy, (w.radius + 14) * cam.zoom, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#dff4ff';
      ctx.font = `700 14px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(`SCANNING ${w.name.toUpperCase()}… ${Math.round(p * 100)}%`, sx, sy + (w.radius + 34) * cam.zoom);
    }
    if (game.scanPulse > 0) {
      ctx.strokeStyle = `rgba(125, 255, 176, ${game.scanPulse * 0.7})`;
      ctx.lineWidth = 3;
      const [sx, sy] = toScreen(cam, game.ship.x, game.ship.y);
      ctx.beginPath();
      ctx.arc(sx, sy, (1 - game.scanPulse) * 260 * cam.zoom + 40, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function bar(x, y, w, h, frac, color, label, text) {
    ctx.fillStyle = 'rgba(6, 10, 24, 0.72)';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x + 2, y + 2, Math.max(0, (w - 4) * Math.min(1, Math.max(0, frac))), h - 4);
    ctx.fillStyle = '#eef3ff';
    ctx.font = `700 12px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 8, y + h / 2 + 4);
    ctx.textAlign = 'right';
    ctx.font = `700 12px ${MONO}`;
    ctx.fillText(text, x + w - 8, y + h / 2 + 4);
  }

  function drawHud(game) {
    ctx.fillStyle = 'rgba(5, 8, 20, 0.78)';
    ctx.fillRect(0, 0, W, 52);
    ctx.fillStyle = '#ffd166';
    ctx.font = `800 17px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('THE VIREO REACH', 16, 32);
    bar(210, 14, 170, 24, game.ship.fuel / CONFIG.fuelMax, game.ship.fuel < 25 ? '#ff6b5e' : '#ffb020', 'FUEL', `${Math.round(game.ship.fuel)}%`);
    bar(396, 14, 150, 24, game.ship.hull / CONFIG.hullMax, game.ship.hull < 35 ? '#ff6b5e' : '#7dd8ff', 'HULL', `${Math.round(game.ship.hull)}%`);
    bar(562, 14, 170, 24, game.data / 950, '#7dffb0', 'SURVEY DATA', `${game.data}`);
    ctx.fillStyle = '#eef3ff';
    ctx.font = `700 13px ${MONO}`;
    ctx.textAlign = 'left';
    ctx.fillText(`TIME ${fmtTime(game.timeLeft)}`, 752, 31);
    ctx.fillText(`WORLDS ${game.surveyed}/${CONFIG.surveyTargets}`, 880, 31);
    ctx.fillStyle = 'rgba(200, 212, 235, 0.8)';
    ctx.font = `12px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText('M mute · P pause', W - 16, 31);
  }

  function drawLog(game) {
    const x = W - 316;
    const y = 64;
    const w = 300;
    const h = 300;
    ctx.fillStyle = 'rgba(5, 8, 20, 0.72)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(140, 160, 200, 0.35)';
    ctx.strokeRect(x, y, w, h);
    ctx.fillStyle = '#ffd166';
    ctx.font = `800 13px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('DISCOVERY LOG', x + 12, y + 22);
    ctx.fillStyle = '#eef3ff';
    ctx.font = `12px ${FONT}`;
    let cy = y + 46;
    if (game.log.length === 0) {
      ctx.fillStyle = 'rgba(200, 212, 235, 0.7)';
      ctx.fillText('Nothing found yet. Fly to a world', x + 12, cy);
      ctx.fillText('and press E to scan it.', x + 12, cy + 16);
      return;
    }
    for (const entry of game.log) {
      ctx.fillStyle = '#7dd8ff';
      ctx.font = `700 11px ${MONO}`;
      ctx.fillText(`SOL ${entry.sol}`, x + 12, cy);
      cy += 16;
      ctx.fillStyle = '#eef3ff';
      const wrapped = wrapEntry(ctx, entry.text, w - 24);
      for (const line of wrapped) {
        ctx.fillText(line, x + 12, cy);
        cy += 15;
      }
      cy += 8;
      if (cy > y + h - 18) break;
    }
  }

  function wrapEntry(ctx, text, maxWidth) {
    ctx.font = `12px ${FONT}`;
    return wrapText(ctx, text, maxWidth);
  }

  function drawMinimap(game) {
    const size = 150;
    const x = 16;
    const y = H - size - 16;
    ctx.fillStyle = 'rgba(5, 8, 20, 0.72)';
    ctx.fillRect(x, y, size, size);
    ctx.strokeStyle = 'rgba(140, 160, 200, 0.35)';
    ctx.strokeRect(x, y, size, size);
    const cx = x + size / 2;
    const cy = y + size / 2;
    const scale = (size / 2 - 8) / 2400;
    ctx.fillStyle = '#ffc85e';
    ctx.beginPath();
    ctx.arc(cx, cy, 4, 0, Math.PI * 2);
    ctx.fill();
    for (const w of game.world.worlds) {
      ctx.fillStyle = w.surveyed ? '#7dffb0' : w.color;
      ctx.beginPath();
      ctx.arc(cx + w.x * scale, cy + w.y * scale, w.surveyed ? 4 : 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#d7e2f5';
    ctx.fillRect(cx + game.world.station.x * scale - 2, cy + game.world.station.y * scale - 2, 4, 4);
    const sx = cx + game.ship.x * scale;
    const sy = cy + game.ship.y * scale;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(game.ship.angle);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.lineTo(-4, -4);
    ctx.lineTo(-4, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = 'rgba(200, 212, 235, 0.8)';
    ctx.font = `11px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('SYSTEM MAP', x + 6, y + 13);
  }

  function button(label, x, y, w, h, enabled, hover) {
    ctx.fillStyle = enabled ? (hover ? '#ffd166' : '#f5b942') : 'rgba(90, 100, 130, 0.55)';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = enabled ? '#1a1206' : '#cfd6e4';
    ctx.font = `800 15px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(label, x + w / 2, y + h / 2 + 5);
    return { x, y, w, h };
  }

  function drawHints(game) {
    const target = game.scanTarget();
    ctx.fillStyle = 'rgba(5, 8, 20, 0.72)';
    ctx.fillRect(W / 2 - 330, H - 44, 660, 28);
    ctx.fillStyle = '#dfe7f7';
    ctx.font = `13px ${FONT}`;
    ctx.textAlign = 'center';
    const hint = game.docked
      ? 'Docked — refuelling. W A S D to fly · E to scan · click a world to set a course'
      : target
        ? `In range of ${target.name} — press E or click SCAN · W thrust · S brake · click a world to set a course`
        : 'W A S D / arrows to fly · E to scan a nearby world · click a world to set a course';
    ctx.fillText(hint, W / 2, H - 25);
  }

  function drawToast(game) {
    if (!game.toast || game.elapsed > game.toastUntil) return;
    ctx.font = `700 15px ${FONT}`;
    const tw = ctx.measureText(game.toast).width + 32;
    const x = (W - tw) / 2;
    const y = 66;
    ctx.fillStyle = 'rgba(5, 8, 20, 0.85)';
    ctx.fillRect(x, y, tw, 30);
    ctx.strokeStyle = '#7dd8ff';
    ctx.strokeRect(x, y, tw, 30);
    ctx.fillStyle = '#dff4ff';
    ctx.textAlign = 'center';
    ctx.fillText(game.toast, W / 2, y + 20);
  }

  function overlayPanel(title, lines, accent) {
    ctx.fillStyle = 'rgba(4, 6, 16, 0.72)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = accent;
    ctx.font = `800 44px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(title, W / 2, 240);
    ctx.fillStyle = '#eef3ff';
    ctx.font = `16px ${FONT}`;
    let y = 292;
    for (const line of lines) {
      ctx.fillText(line, W / 2, y);
      y += 26;
    }
    return y;
  }

  function drawTitle(game, mouse) {
    // A slow wide view of the whole system behind the briefing.
    const cam = { x: 0, y: 0, zoom: 0.21 };
    drawBackground(cam);
    drawStar(game.world, cam);
    for (const w of game.world.worlds) drawWorldBody(w, cam, 0, false);
    drawStation(game.world.station, cam, 0);
    ctx.fillStyle = 'rgba(4, 6, 16, 0.66)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#ffd166';
    ctx.font = `800 54px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('THE VIREO REACH', W / 2, 190);
    ctx.fillStyle = '#eef3ff';
    ctx.font = `20px ${FONT}`;
    ctx.fillText('A space exploration game — survey six worlds before the clock runs out', W / 2, 232);
    ctx.font = `15px ${FONT}`;
    ctx.fillStyle = '#c9d4ea';
    const brief = [
      'Fly your survey skiff from Harborlight Station across the Helios Prime system.',
      'Thrust burns fuel — dock at the station or grab green fuel cells to keep flying.',
      'Near a world, press E to scan it and log what you find. Asteroids hurt. The clock does not wait.',
    ];
    let y = 292;
    for (const line of brief) {
      ctx.fillText(line, W / 2, y);
      y += 26;
    }
    ctx.fillStyle = '#9fb0cf';
    ctx.font = `14px ${MONO}`;
    ctx.fillText('W A S D / ARROWS fly · S brake · E scan · CLICK a world to set a course · M sound · P pause', W / 2, y + 18);
    const hover = mouse.x >= W / 2 - 110 && mouse.x <= W / 2 + 110 && mouse.y >= 500 && mouse.y <= 548;
    rects.launch = button('▶  LAUNCH', W / 2 - 110, 500, 220, 48, true, hover);
    rects.scan = null;
    rects.restart = null;
    rects.menu = null;
  }

  function drawEnd(game, mouse, won) {
    const y = overlayPanel(
      won ? 'SURVEY COMPLETE' : 'MISSION LOST',
      won
        ? [
            `All six worlds surveyed — ${game.data} survey data logged.`,
            `Time to spare: ${fmtTime(game.timeLeft)} · Fuel left: ${Math.round(game.ship.fuel)}% · Hull: ${Math.round(game.ship.hull)}%`,
            'The Vireo Reach is charted. Harborlight thanks you, pilot.',
          ]
        : [
            game.loseReason,
            `Worlds surveyed: ${game.surveyed} of ${CONFIG.surveyTargets} · Data logged: ${game.data}`,
            'The Reach keeps its secrets — for now.',
          ],
      won ? '#7dffb0' : '#ff6b5e',
    );
    const hoverR = mouse.x >= W / 2 - 230 && mouse.x <= W / 2 - 10 && mouse.y >= y + 24 && mouse.y <= y + 72;
    const hoverM = mouse.x >= W / 2 + 10 && mouse.x <= W / 2 + 230 && mouse.y >= y + 24 && mouse.y <= y + 72;
    rects.restart = button(won ? 'FLY AGAIN' : 'TRY AGAIN', W / 2 - 230, y + 24, 220, 48, true, hoverR);
    rects.menu = button('TITLE SCREEN', W / 2 + 10, y + 24, 220, 48, true, hoverM);
    rects.launch = null;
    rects.scan = null;
  }

  function drawPaused(game, mouse) {
    ctx.fillStyle = 'rgba(4, 6, 16, 0.6)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#eef3ff';
    ctx.font = `800 40px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', W / 2, 360);
    ctx.font = `16px ${FONT}`;
    ctx.fillText('Press P to keep flying', W / 2, 400);
    rects.launch = null;
    rects.scan = null;
    rects.restart = null;
    rects.menu = null;
  }

  function draw(game, input, now) {
    const mouse = input.mouse;
    rects.launch = null;
    rects.scan = null;
    rects.restart = null;
    rects.menu = null;

    if (game.phase === 'title') {
      drawTitle(game, mouse);
      return rects;
    }

    const cam = game.camera;
    drawBackground(cam);
    drawStar(game.world, cam);
    const target = game.phase === 'playing' ? game.scanTarget() : null;
    for (const w of game.world.worlds) drawWorldBody(w, cam, now, w === target);
    drawStation(game.world.station, cam, now);
    drawAsteroids(game.world.asteroids, cam);
    drawCells(game.world.cells, cam, now);
    drawNavLine(game, cam);
    drawShip(game.ship, cam, now);
    drawScan(game, cam, now);
    drawHud(game);
    drawLog(game);
    drawMinimap(game);
    drawHints(game);
    drawToast(game);

    if (game.phase === 'playing') {
      const enabled = target !== null && !game.scan;
      const hover = mouse.x >= W - 176 && mouse.x <= W - 16 && mouse.y >= H - 100 && mouse.y <= H - 56;
      rects.scan = button('◉  SCAN  [E]', W - 176, H - 100, 160, 44, enabled, hover);
    }
    if (game.phase === 'won') drawEnd(game, mouse, true);
    if (game.phase === 'lost') drawEnd(game, mouse, false);
    if (game.phase === 'paused') drawPaused(game, mouse);

    // Hull-hit flash.
    if (game.hitFlash > 0) {
      ctx.fillStyle = `rgba(255, 60, 40, ${game.hitFlash * 0.18})`;
      ctx.fillRect(0, 0, W, H);
    }
    return rects;
  }

  return { draw, rects };
}
