// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical
// view; the renderer scales it to the window and the camera follows the ship, so no rule
// below depends on the screen size.
export const VIEW = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display rate. */
export const STEP = 1 / 60;

export const SHIP = {
  radius: 14,
  thrust: 260,
  maxSpeed: 340,
  brake: 320,
  drag: 0.25,
  fuelPerSecond: 1.6,
  scanRange: 170,
  scanTime: 2.5,
};

export const START = { fuel: 100, hull: 100, credits: 60, ore: 0 };

export const STAR = { x: 0, y: 0, radius: 210, dangerRadius: 340, dps: 9 };

/** Planets orbit the star. surveyWeight adds to 70; the three anomalies add 10 each. */
export const PLANETS = [
  { name: 'Ember',    kind: 'lava world',   orbit: 720,  size: 34, speed: 0.020, color: '#ff7a3c', glow: '#ff9a5c', blurb: 'Rivers of molten rock under a sulphur sky.', bonus: 'ore', bonusAmount: 4 },
  { name: 'Thalassa', kind: 'ocean world',  orbit: 1120, size: 42, speed: 0.015, color: '#3fa9f5', glow: '#7cc8ff', blurb: 'One endless sea, and something moving beneath it.', bonus: 'credits', bonusAmount: 25 },
  { name: 'Kestrel',  kind: 'rocky world',  orbit: 1520, size: 30, speed: 0.012, color: '#c98f5f', glow: '#e0aa7a', blurb: 'Canyons cut by an ancient river that no longer flows.', bonus: 'ore', bonusAmount: 5 },
  { name: 'Vireo',    kind: 'jungle world', orbit: 1940, size: 46, speed: 0.010, color: '#5ec96b', glow: '#8fe39a', blurb: 'A green canopy that hums at radio frequencies.', bonus: 'credits', bonusAmount: 30 },
  { name: 'Nix',      kind: 'ice world',    orbit: 2380, size: 36, speed: 0.008, color: '#bfe8ff', glow: '#dff4ff', blurb: 'Geysers of frozen nitrogen paint the sky white.', bonus: 'ore', bonusAmount: 6 },
  { name: 'Halcyon',  kind: 'gas giant',    orbit: 2980, size: 78, speed: 0.006, color: '#e8b45a', glow: '#f5cd85', blurb: 'Storms wider than worlds, turning for centuries.', bonus: 'credits', bonusAmount: 40 },
  { name: 'Ostro',    kind: 'desert world', orbit: 3560, size: 38, speed: 0.005, color: '#e0c078', glow: '#f0d49a', blurb: 'Dunes that sing when the wind crosses them.', bonus: 'ore', bonusAmount: 7 },
];

export const STATIONS = [
  { name: 'Haven Station', x: 980, y: -640, radius: 30, dockRadius: 170 },
  { name: 'Farlight Outpost', x: -2650, y: 1750, radius: 26, dockRadius: 170 },
];

export const ANOMALIES = [
  { name: 'Derelict Ark', kind: 'derelict ship', x: 2050, y: -1450, blurb: 'A generation ship, dark for 300 years. Its log is still warm.' },
  { name: 'The Listener', kind: 'signal beacon', x: -1500, y: -2900, blurb: 'A beacon counting prime numbers into the void. It answers back.' },
  { name: 'Pale Monolith', kind: 'ancient monolith', x: 3300, y: 1250, blurb: 'Older than the star it orbits. It was waiting for a visitor.' },
];

export const BELT = { inner: 2620, outer: 2920, rocks: 64, oreRocks: 14 };

export const ECONOMY = {
  fuelPrice: 10, fuelAmount: 40,
  repairPrice: 15, repairAmount: 40,
  orePrice: 6,
};

export const COLLIDE_DAMAGE = 8;

export const PALETTE = {
  backdrop: '#05070f',
  starCore: '#fff3c4',
  starMid: '#ffb347',
  starEdge: '#ff5e3a',
  ship: '#e8f4ff',
  shipAccent: '#4fc3f7',
  waypoint: '#ffd166',
  text: '#eef1f5',
  muted: '#9aa5b5',
  panel: 'rgba(13, 20, 36, 0.82)',
  panelBorder: 'rgba(120, 160, 220, 0.35)',
  fuel: '#7ee787',
  hull: '#4fc3f7',
  warn: '#ff6b5e',
  gold: '#f2c94c',
  log: '#c9d6e8',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'starfall-cartographer.best';
