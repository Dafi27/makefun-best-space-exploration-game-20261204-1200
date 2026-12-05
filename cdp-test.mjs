// Headless-Chrome play-test + screenshot driver for The Vireo Reach.
// Uses Chrome DevTools Protocol over Node's built-in WebSocket — no deps.
// Usage: node cdp-test.mjs [shot-name ...]
//   no args: load the title screen, start the game, thrust, scan, report.
//   with args: capture screenshots/<n>-<shot>.jpg for each named shot.

import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';

const CHROME = `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const PORT = 9333;
const BASE = 'http://localhost:8901';

const chrome = spawn(CHROME, [
  '--headless=new',
  '--no-sandbox',
  '--disable-gpu',
  '--user-data-dir=/tmp/vireo-chrome-profile',
  `--remote-debugging-port=${PORT}`,
  '--window-size=1280,800',
  '--hide-scrollbars',
  'about:blank',
], { stdio: 'ignore' });

let id = 0;
const pending = new Map();
let ws;
const consoleErrors = [];
const failedRequests = [];

async function waitForDebugger() {
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/version`);
      if (res.ok) return;
    } catch { /* not up yet */ }
    await sleep(250);
  }
  throw new Error('chrome debugger never came up');
}

async function connect() {
  await waitForDebugger();
  const targets = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
  const page = targets.find((t) => t.type === 'page');
  ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = reject;
  });
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(JSON.stringify(msg.error)));
      else resolve(msg.result);
    }
    if (msg.method === 'Runtime.exceptionThrown') {
      consoleErrors.push(`EXCEPTION: ${msg.params.exceptionDetails.text} ${msg.params.exceptionDetails.exception?.description ?? ''}`);
    }
    if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
      consoleErrors.push(`CONSOLE.ERROR: ${msg.params.args.map((a) => a.value ?? a.description ?? '').join(' ')}`);
    }
    if (msg.method === 'Network.loadingFailed') {
      failedRequests.push(msg.params.errorText);
    }
  };
}

function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const mid = ++id;
    pending.set(mid, { resolve, reject });
    ws.send(JSON.stringify({ id: mid, method, params }));
  });
}

async function evaluate(expression) {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(`eval failed: ${JSON.stringify(r.exceptionDetails)}`);
  return r.result.value;
}

async function key(type, code, key) {
  await send('Input.dispatchKeyEvent', { type, code, key, windowsVirtualKeyCode: 0 });
}

async function navigate(url) {
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Network.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url });
  await sleep(1500);
}

async function screenshot(path, quality = 82) {
  const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality });
  writeFileSync(path, Buffer.from(shot.data, 'base64'));
}

async function main() {
  const shots = process.argv.slice(2);
  try {
    await connect();
    if (shots.length > 0) {
      mkdirSync('screenshots', { recursive: true });
      const names = { cover: '1-cover', launch: '2-launch', scan: '3-scan', survey: '4-survey' };
      for (const s of shots) {
        await navigate(`${BASE}/?shot=${s}&seed=1`);
        await sleep(800);
        const title = await evaluate('document.title');
        await screenshot(`screenshots/${names[s]}.jpg`);
        console.log(`shot ${s}: title="${title}"`);
      }
      console.log('CONSOLE ERRORS:', consoleErrors.length ? consoleErrors : 'none');
      console.log('FAILED REQUESTS:', failedRequests.length ? failedRequests : 'none');
      return;
    }

    // Full play-test on the live game (no ?shot=).
    await navigate(`${BASE}/`);
    console.log('title:', await evaluate('document.title'));
    console.log('phase at load:', await evaluate('window.__game.phase'));
    console.log('worlds:', await evaluate('window.__game.world.worlds.length'));
    console.log('asteroids:', await evaluate('window.__game.world.asteroids.length'));

    // Click LAUNCH (canvas centre button at 640, 524).
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 640, y: 524, button: 'left', clickCount: 1 });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 640, y: 524, button: 'left', clickCount: 1 });
    await sleep(300);
    console.log('phase after launch click:', await evaluate('window.__game.phase'));

    // Thrust for 2s and check the ship moved and fuel burned.
    const before = await evaluate('({x: window.__game.ship.x, y: window.__game.ship.y, fuel: window.__game.ship.fuel})');
    await key('keyDown', 'KeyW', 'w');
    await sleep(2000);
    await key('keyUp', 'KeyW', 'w');
    const after = await evaluate('({x: window.__game.ship.x, y: window.__game.ship.y, fuel: window.__game.ship.fuel, vx: window.__game.ship.vx, vy: window.__game.ship.vy})');
    console.log('ship before:', JSON.stringify(before));
    console.log('ship after 2s thrust:', JSON.stringify(after));
    console.log('moved:', Math.hypot(after.x - before.x, after.y - before.y).toFixed(1), 'units; fuel burned:', (before.fuel - after.fuel).toFixed(1));

    // Teleport next to Vireo and scan it with E.
    await evaluate(`(() => { const g = window.__game; const w = g.world.worlds[0];
      g.ship.x = w.x + w.radius + 120; g.ship.y = w.y; g.ship.vx = 0; g.ship.vy = 0; g.camera.x = g.ship.x; g.camera.y = g.ship.y; return w.name; })()`);
    await key('keyDown', 'KeyE', 'e');
    await key('keyUp', 'KeyE', 'e');
    await sleep(200);
    console.log('scan active:', await evaluate('window.__game.scan ? window.__game.scan.world.name : null'));
    await sleep(1800);
    console.log('surveyed after scan:', await evaluate('window.__game.surveyed'), 'data:', await evaluate('window.__game.data'));
    console.log('log entries:', await evaluate('window.__game.log.length'), '| first:', await evaluate('window.__game.log[0]?.text'));

    // Survey the rest programmatically through the real scan path to reach the win screen.
    await evaluate(`(() => { const g = window.__game;
      for (const w of g.world.worlds) { if (!w.surveyed) { g.ship.x = w.x + w.radius + 120; g.ship.y = w.y; g.ship.vx = 0; g.ship.vy = 0; g.beginScan(); g.scan.progress = 1; g.finishScan(); } }
      return g.phase; })()`);
    await sleep(300);
    console.log('phase after surveying all:', await evaluate('window.__game.phase'), '| data:', await evaluate('window.__game.data'));

    // Restart from the win screen via the FLY AGAIN button (410-630 x, 394-442 y).
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 520, y: 418, button: 'left', clickCount: 1 });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 520, y: 418, button: 'left', clickCount: 1 });
    await sleep(300);
    console.log('phase after FLY AGAIN:', await evaluate('window.__game.phase'), '| surveyed:', await evaluate('window.__game.surveyed'));

    console.log('CONSOLE ERRORS:', consoleErrors.length ? consoleErrors : 'none');
    console.log('FAILED REQUESTS:', failedRequests.length ? failedRequests : 'none');
  } finally {
    if (ws) ws.close();
    chrome.kill();
  }
}

main().catch((err) => {
  console.error('TEST FAILED:', err);
  chrome.kill();
  process.exitCode = 1;
});
