// The game's rules and state, with no drawing and no browser in it: the survey ship, the
// orbiting planets, the asteroid belt, the stations and the hidden anomalies, scanning,
// mining, docking, fuel, hull and the discovery log. step() advances one fixed step and
// returns what happened as bit flags, so the caller can react without the world knowing
// about screens or sound.
import { ANOMALIES, BELT, COLLIDE_DAMAGE, ECONOMY, PLANETS, SHIP, STAR, START, STATIONS } from './config.js';

export const EVENT_SCAN = 1;
export const EVENT_MINE = 2;
export const EVENT_ANOMALY = 4;
export const EVENT_HIT = 8;
export const EVENT_DOCK = 16;
export const EVENT_WIN = 32;
export const EVENT_OVER = 64;
export const EVENT_FUEL_LOW = 128;
export const EVENT_STAR_WARN = 256;

const TAU = Math.PI * 2;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function createWorld(random) {
  const ship = {
    x: 980, y: -820, vx: 0, vy: 0, angle: -Math.PI / 2,
    fuel: START.fuel, hull: START.hull,
  };
  const planets = PLANETS.map((p, i) => ({
    ...p, angle: random() * TAU, scanned: false, surveyWeight: 10,
    index: i,
  }));
  const anomalies = ANOMALIES.map((a) => ({ ...a, found: false, surveyWeight: 10 }));
  const rocks = [];
  for (let i = 0; i < BELT.rocks; i += 1) {
    const angle = random() * TAU;
    const radius = BELT.inner + random() * (BELT.outer - BELT.inner);
    rocks.push({
      x: Math.cos(angle) * radius, y: Math.sin(angle) * radius,
      r: 8 + random() * 16, ore: false, vx: 0, vy: 0,
      spin: (random() - 0.5) * 0.6, rot: random() * TAU,
      cooldown: 0,
    });
  }
  for (let i = 0; i < BELT.oreRocks; i += 1) {
    const angle = random() * TAU;
    const radius = BELT.inner + random() * (BELT.outer - BELT.inner);
    rocks.push({
      x: Math.cos(angle) * radius, y: Math.sin(angle) * radius,
      r: 10 + random() * 8, ore: true, vx: 0, vy: 0,
      spin: (random() - 0.5) * 0.6, rot: random() * TAU,
      cooldown: 0,
    });
  }
  // A deterministic starfield far beyond the system, drawn as background.
  const stars = [];
  for (let i = 0; i < 420; i += 1) {
    stars.push({
      x: (random() - 0.5) * 12000, y: (random() - 0.5) * 12000,
      r: 0.6 + random() * 1.6, tw: random() * TAU,
    });
  }

  const state = {
    ship, planets, anomalies, rocks, stars,
    credits: START.credits, ore: START.ore,
    survey: 0, elapsed: 0, score: 0,
    log: [], docked: null, scanning: null, scanProgress: 0,
    waypoint: null, won: false, over: false, overReason: '',
    fuelLowAnnounced: false, starWarned: false,
    anomalyCount: 0, scansDone: 0,
  };

  function log(message) {
    state.log.push({ t: state.elapsed, text: message });
    if (state.log.length > 40) state.log.shift();
  }

  function planetPos(p) {
    return { x: Math.cos(p.angle) * p.orbit, y: Math.sin(p.angle) * p.orbit };
  }

  function nearestPlanet() {
    let best = null;
    let bestD = Infinity;
    for (const p of planets) {
      const pos = planetPos(p);
      const d = dist(ship.x, ship.y, pos.x, pos.y) - p.size;
      if (d < bestD) { bestD = d; best = { planet: p, x: pos.x, y: pos.y, d }; }
    }
    return best;
  }

  function nearestStation() {
    let best = null;
    let bestD = Infinity;
    for (const s of STATIONS) {
      const d = dist(ship.x, ship.y, s.x, s.y) - s.radius;
      if (d < bestD) { bestD = d; best = { station: s, d }; }
    }
    return best;
  }

  function nearestAnomaly() {
    let best = null;
    let bestD = Infinity;
    for (const a of anomalies) {
      if (a.found) continue;
      const d = dist(ship.x, ship.y, a.x, a.y);
      if (d < bestD) { bestD = d; best = { anomaly: a, d }; }
    }
    return best;
  }

  function finishScan(p) {
    p.scanned = true;
    state.scansDone += 1;
    state.survey += p.surveyWeight;
    if (p.bonus === 'ore') {
      state.ore += p.bonusAmount;
      log(`Scanned ${p.name} — ${p.kind}. +${p.bonusAmount} ore samples.`);
    } else {
      state.credits += p.bonusAmount;
      log(`Scanned ${p.name} — ${p.kind}. Sold survey data +${p.bonusAmount} cr.`);
    }
    if (state.survey >= 100) {
      state.won = true;
      state.score = Math.max(0, Math.round(state.survey * 10 + state.credits + state.ore * 5 + state.anomalyCount * 25 - state.elapsed));
      log('Survey complete — the system is fully charted.');
      return EVENT_SCAN | EVENT_WIN;
    }
    return EVENT_SCAN;
  }

  function reset() {
    ship.x = 980; ship.y = -820; ship.vx = 0; ship.vy = 0; ship.angle = -Math.PI / 2;
    ship.fuel = START.fuel; ship.hull = START.hull;
    for (const p of planets) { p.scanned = false; }
    for (const a of anomalies) { a.found = false; }
    for (const r of rocks) { r.cooldown = 0; }
    state.credits = START.credits; state.ore = START.ore;
    state.survey = 0; state.elapsed = 0; state.score = 0;
    state.log = []; state.docked = null; state.scanning = null; state.scanProgress = 0;
    state.waypoint = null; state.won = false; state.over = false; state.overReason = '';
    state.fuelLowAnnounced = false; state.starWarned = false;
    state.anomalyCount = 0; state.scansDone = 0;
    log('Departed Haven Station. Chart every world and anomaly in the system.');
    log('WASD / arrows to thrust — click space to set a waypoint — E to scan or dock.');
  }

  function step(dt, input, paused) {
    if (state.won || state.over) return 0;
    if (paused) return 0;
    let events = 0;
    state.elapsed += dt;

    for (const p of planets) p.angle += p.speed * dt;
    for (const r of rocks) {
      r.rot += r.spin * dt;
      if (r.cooldown > 0) r.cooldown -= dt;
    }

    // Docked: the ship sits still; trading happens through buy() calls.
    if (state.docked) {
      state.scanning = null;
      state.scanProgress = 0;
      return 0;
    }

    // Steering: manual thrust, or autopilot toward the clicked waypoint.
    let tx = 0;
    let ty = 0;
    if (input.waypoint) { state.waypoint = input.waypoint; }
    if (state.waypoint) {
      const d = dist(ship.x, ship.y, state.waypoint.x, state.waypoint.y);
      if (d < 40) state.waypoint = null;
      else {
        tx = (state.waypoint.x - ship.x) / d;
        ty = (state.waypoint.y - ship.y) / d;
      }
    }
    if (input.x !== 0 || input.y !== 0) {
      tx = input.x; ty = input.y;
      state.waypoint = null;
    }
    const thrusting = (tx !== 0 || ty !== 0) && ship.fuel > 0;
    if (thrusting) {
      const len = Math.hypot(tx, ty) || 1;
      ship.vx += (tx / len) * SHIP.thrust * dt;
      ship.vy += (ty / len) * SHIP.thrust * dt;
      ship.fuel = Math.max(0, ship.fuel - SHIP.fuelPerSecond * dt);
      ship.angle = Math.atan2(ship.vy, ship.vx);
    } else if (input.brake) {
      const sp = Math.hypot(ship.vx, ship.vy);
      if (sp > 0) {
        const cut = Math.min(sp, SHIP.brake * dt);
        ship.vx -= (ship.vx / sp) * cut;
        ship.vy -= (ship.vy / sp) * cut;
      }
    }
    ship.vx *= (1 - SHIP.drag * dt);
    ship.vy *= (1 - SHIP.drag * dt);
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    if (speed > 20) ship.angle = Math.atan2(ship.vy, ship.vx);

    if (ship.fuel <= 0 && !state.fuelLowAnnounced) {
      state.fuelLowAnnounced = true;
      log('Fuel exhausted — drifting. Find a station or finish the survey.');
      events |= EVENT_FUEL_LOW;
    }
    if (ship.fuel <= 0 && speed < 5) {
      state.over = true;
      state.overReason = 'Out of fuel, adrift between the stars.';
      log('The ship went dark, adrift between the stars.');
      return events | EVENT_OVER;
    }

    // The star burns: too close and the hull cooks.
    const starD = dist(ship.x, ship.y, STAR.x, STAR.y);
    if (starD < STAR.dangerRadius) {
      ship.hull -= STAR.dps * dt;
      if (!state.starWarned) {
        state.starWarned = true;
        log('Warning — hull temperature critical near the star!');
        events |= EVENT_STAR_WARN;
      }
    } else if (starD > STAR.dangerRadius + 200) state.starWarned = false;

    // Collisions with planets and rocks.
    for (const p of planets) {
      const pos = planetPos(p);
      const d = dist(ship.x, ship.y, pos.x, pos.y);
      if (d < p.size + SHIP.radius) {
        ship.hull -= COLLIDE_DAMAGE;
        const nx = (ship.x - pos.x) / (d || 1);
        const ny = (ship.y - pos.y) / (d || 1);
        ship.x = pos.x + nx * (p.size + SHIP.radius + 2);
        ship.y = pos.y + ny * (p.size + SHIP.radius + 2);
        const dot = ship.vx * nx + ship.vy * ny;
        if (dot < 0) { ship.vx -= 2 * dot * nx; ship.vy -= 2 * dot * ny; }
        ship.vx *= 0.6; ship.vy *= 0.6;
        log(`Hull scrape on ${p.name} —${COLLIDE_DAMAGE} hull.`);
        events |= EVENT_HIT;
      }
    }
    for (const r of rocks) {
      const d = dist(ship.x, ship.y, r.x, r.y);
      if (d < r.r + SHIP.radius && r.cooldown <= 0) {
        r.cooldown = 1.2;
        if (r.ore) {
          state.ore += 1;
          log(`Mined an ore rock. Ore ${state.ore} — sell it at a station.`);
          events |= EVENT_MINE;
        } else {
          ship.hull -= COLLIDE_DAMAGE / 2;
          const nx = (ship.x - r.x) / (d || 1);
          const ny = (ship.y - r.y) / (d || 1);
          ship.x = r.x + nx * (r.r + SHIP.radius + 2);
          ship.y = r.y + ny * (r.r + SHIP.radius + 2);
          ship.vx *= 0.5; ship.vy *= 0.5;
          log(`Clipped an asteroid —${COLLIDE_DAMAGE / 2} hull.`);
          events |= EVENT_HIT;
        }
      }
    }
    if (ship.hull <= 0) {
      ship.hull = 0;
      state.over = true;
      state.overReason = 'Hull breached — the survey ends in silence.';
      log('Hull breached. The survey ends in silence.');
      return events | EVENT_OVER;
    }

    // Anomalies reveal themselves when the ship comes close.
    const an = nearestAnomaly();
    if (an && an.d < 240) {
      an.anomaly.found = true;
      state.anomalyCount += 1;
      state.survey += an.anomaly.surveyWeight;
      log(`Anomaly found: ${an.anomaly.name} — ${an.anomaly.blurb}`);
      events |= EVENT_ANOMALY;
      if (state.survey >= 100) {
        state.won = true;
        state.score = Math.max(0, Math.round(state.survey * 10 + state.credits + state.ore * 5 + state.anomalyCount * 25 - state.elapsed));
        return events | EVENT_WIN;
      }
    }

    // Scanning: hold E near an unscanned planet.
    const near = nearestPlanet();
    if (input.interact && near && !near.planet.scanned && near.d < SHIP.scanRange) {
      if (state.scanning !== near.planet) { state.scanning = near.planet; state.scanProgress = 0; }
      state.scanProgress += dt / SHIP.scanTime;
      if (state.scanProgress >= 1) {
        state.scanProgress = 0;
        state.scanning = null;
        events |= finishScan(near.planet);
        if (state.won) return events;
      }
    } else {
      state.scanning = null;
      state.scanProgress = 0;
    }

    // Docking: press E near a station.
    if (input.dockPressed) {
      const st = nearestStation();
      if (st && st.d < STATIONS[0].dockRadius) {
        state.docked = st.station;
        state.waypoint = null;
        ship.vx = 0; ship.vy = 0;
        log(`Docked at ${st.station.name}. 1 fuel · 2 repair · 3 sell ore · 0 undock.`);
        events |= EVENT_DOCK;
      }
    }
    return events;
  }

  function buy(kind) {
    if (!state.docked) return null;
    if (kind === 'fuel') {
      if (state.credits < ECONOMY.fuelPrice || ship.fuel >= 100) return null;
      state.credits -= ECONOMY.fuelPrice;
      ship.fuel = Math.min(100, ship.fuel + ECONOMY.fuelAmount);
      log(`Refuelled +${ECONOMY.fuelAmount} — ${ECONOMY.fuelPrice} cr. Fuel ${Math.round(ship.fuel)}.`);
      return 'fuel';
    }
    if (kind === 'repair') {
      if (state.credits < ECONOMY.repairPrice || ship.hull >= 100) return null;
      state.credits -= ECONOMY.repairPrice;
      ship.hull = Math.min(100, ship.hull + ECONOMY.repairAmount);
      log(`Hull patched +${ECONOMY.repairAmount} — ${ECONOMY.repairPrice} cr. Hull ${Math.round(ship.hull)}.`);
      return 'repair';
    }
    if (kind === 'sell') {
      if (state.ore <= 0) return null;
      const gain = state.ore * ECONOMY.orePrice;
      state.credits += gain;
      log(`Sold ${state.ore} ore for +${gain} cr.`);
      state.ore = 0;
      return 'sell';
    }
    return null;
  }

  function undock() {
    if (!state.docked) return;
    log(`Undocked from ${state.docked.name}.`);
    state.docked = null;
    ship.y -= 120;
  }

  reset();
  return {
    state, reset, step, buy, undock, planetPos, nearestPlanet, nearestStation, nearestAnomaly, log,
  };
}
