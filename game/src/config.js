// Tuning for The Vireo Reach: a complete space exploration game.
// One star system, six worlds worth reaching, fuel that makes every route
// a decision, and a mission clock that makes dawdling cost the survey.

export const CONFIG = {
  seed: 20261204,
  canvasWidth: 1280,
  canvasHeight: 800,

  // Mission: survey every world before the clock runs out.
  missionSeconds: 360,
  surveyTargets: 6,

  // Ship handling: thrust, drift you can see, a brake for docking.
  thrustAccel: 170,
  turnRate: 3.6,
  drag: 0.12,
  maxSpeed: 360,
  brakeRate: 2.2,

  // Resources: fuel burns on thrust, hull breaks on rock.
  fuelMax: 100,
  thrustDrain: 5.0,
  hullMax: 100,
  asteroidDamage: 12,

  // Scanning: hold near a world, press E (or click SCAN), wait for the ring.
  scanRange: 320,
  scanSeconds: 1.4,
  scanCost: 4,

  // Docking at Harborlight Station refuels the ship.
  dockRange: 170,
  refuelRate: 26,

  // Floating fuel cells scattered through the system.
  cellFuel: 25,
  cellCount: 8,

  // The belt between Kestrel and Iona.
  asteroidCount: 26,
  beltInner: 1480,
  beltOuter: 1780,
};

// Six worlds worth reaching. Each holds one discovery; surveying all six
// completes the mission. Names, colours and findings are the game's own.
export const WORLDS = [
  {
    id: 'vireo',
    name: 'Vireo',
    kind: 'Terraced desert world',
    orbit: 620,
    angle: 0.6,
    radius: 46,
    color: '#d98a4b',
    band: '#b06a33',
    data: 120,
    discovery: 'Glass deserts on Vireo: dunes fused by an old impact flash.',
  },
  {
    id: 'thale',
    name: 'Thale',
    kind: 'Ringed gas giant',
    orbit: 980,
    angle: 2.4,
    radius: 78,
    color: '#c9a86a',
    band: '#a8874e',
    data: 160,
    discovery: 'Storm bands on Thale: a cyclone wider than Vireo, still turning.',
  },
  {
    id: 'kestrel',
    name: 'Kestrel',
    kind: 'Iron canyon world',
    orbit: 1260,
    angle: 4.4,
    radius: 38,
    color: '#b0563f',
    band: '#7e3a2b',
    data: 140,
    discovery: 'Iron canyons on Kestrel: a riverbed that never held water.',
  },
  {
    id: 'iona',
    name: 'Iona',
    kind: 'Ice world',
    orbit: 1980,
    angle: 1.2,
    radius: 52,
    color: '#9fd4e8',
    band: '#6fa8c4',
    data: 150,
    discovery: 'Cryovolcanoes on Iona: blue plumes venting into the dark.',
  },
  {
    id: 'morrow',
    name: 'Morrow',
    kind: 'Dark signal world',
    orbit: 2280,
    angle: 3.5,
    radius: 42,
    color: '#7a6ba8',
    band: '#574a80',
    data: 200,
    discovery: 'Ancient signal on Morrow: a beacon counting down, patiently.',
  },
  {
    id: 'meridian',
    name: 'SS Meridian',
    kind: 'Derelict freighter',
    orbit: 1630,
    angle: 5.5,
    radius: 26,
    color: '#8a93a3',
    band: '#5d6575',
    data: 180,
    discovery: 'Derelict SS Meridian: her log ends mid-sentence, cargo intact.',
  },
];

// Harborlight Station: home, refuel point, and where every run begins.
export const STATION = {
  name: 'Harborlight Station',
  orbit: 420,
  angle: 3.9,
  radius: 34,
};
