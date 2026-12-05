// The star system: one star, six worlds on fixed orbits, a drifting
// asteroid belt, floating fuel cells, and the station. Built once from the
// seed, so every pilot flies the same map.

import { CONFIG, WORLDS, STATION } from './config.js';
import { mulberry32, range } from './random.js';

export function buildWorld() {
  const rand = mulberry32(CONFIG.seed);
  const star = { x: 0, y: 0, radius: 110 };

  const station = {
    name: STATION.name,
    x: Math.cos(STATION.angle) * STATION.orbit,
    y: Math.sin(STATION.angle) * STATION.orbit,
    radius: STATION.radius,
    orbit: STATION.orbit,
  };

  const worlds = WORLDS.map((w) => ({
    id: w.id,
    name: w.name,
    kind: w.kind,
    x: Math.cos(w.angle) * w.orbit,
    y: Math.sin(w.angle) * w.orbit,
    orbit: w.orbit,
    radius: w.radius,
    color: w.color,
    band: w.band,
    data: w.data,
    discovery: w.discovery,
    surveyed: false,
    // Surface detail, seeded per world so each planet reads as a place.
    craters: Array.from({ length: 7 }, (_, i) => ({
      dx: range(rand, -0.55, 0.55),
      dy: range(rand, -0.55, 0.55),
      r: range(rand, 0.08, 0.22),
      shade: i % 2 === 0,
    })),
    ring: w.id === 'thale',
  }));

  const asteroids = Array.from({ length: CONFIG.asteroidCount }, () => {
    const angle = rand() * Math.PI * 2;
    const dist = range(rand, CONFIG.beltInner, CONFIG.beltOuter);
    return {
      x: Math.cos(angle) * dist,
      y: Math.sin(angle) * dist,
      vx: range(rand, -14, 14),
      vy: range(rand, -14, 14),
      radius: range(rand, 9, 26),
      rot: rand() * Math.PI * 2,
      spin: range(rand, -0.4, 0.4),
      points: Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * Math.PI * 2;
        return { a, r: range(rand, 0.7, 1.05) };
      }),
    };
  });

  const cells = Array.from({ length: CONFIG.cellCount }, () => {
    const angle = rand() * Math.PI * 2;
    const dist = range(rand, 520, 2350);
    return {
      x: Math.cos(angle) * dist,
      y: Math.sin(angle) * dist,
      taken: false,
      pulse: rand() * Math.PI * 2,
    };
  });

  return { star, station, worlds, asteroids, cells, rand };
}

// Distance between two points in world space.
export function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}
