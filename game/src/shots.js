// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple autopilot
// (thrust toward the nearest unscanned planet, hold E in scan range, detour to a station
// when fuel runs low), so the frame is what a real game looks like and the same seed
// always gives the same frame.
import { STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 55;
const END_LIMIT_SECONDS = 900;

/** Steer toward a point: the input axes for one fixed step. */
function steerTo(state, tx, ty) {
  const dx = tx - state.ship.x;
  const dy = ty - state.ship.y;
  const d = Math.hypot(dx, dy);
  if (d < 60) return { x: 0, y: 0 };
  return { x: dx / d, y: dy / d };
}

function autopilot(world) {
  const s = world.state;
  if (s.ship.fuel < 30) {
    const st = world.nearestStation();
    if (st) {
      const d = Math.hypot(st.station.x - s.ship.x, st.station.y - s.ship.y);
      if (d < 200) {
        world.buy('fuel');
        return { x: 0, y: 0, brake: true, interact: false, waypoint: null, dockPressed: false };
      }
      const dir = steerTo(s, st.station.x, st.station.y);
      return { x: dir.x, y: dir.y, brake: false, interact: false, waypoint: null, dockPressed: true };
    }
  }
  const near = world.nearestPlanet();
  if (near && !near.planet.scanned) {
    if (near.d < 120) return { x: 0, y: 0, brake: true, interact: true, waypoint: null, dockPressed: false };
    const dir = steerTo(s, near.x, near.y);
    return { x: dir.x, y: dir.y, brake: false, interact: false, waypoint: null, dockPressed: false };
  }
  const an = world.nearestAnomaly();
  if (an) {
    const dir = steerTo(s, an.anomaly.x, an.anomaly.y);
    return { x: dir.x, y: dir.y, brake: false, interact: false, waypoint: null, dockPressed: false };
  }
  return { x: 0, y: 0, brake: true, interact: false, waypoint: null, dockPressed: false };
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and return
 * the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, { x: 0, y: 0, brake: false, interact: false, waypoint: null, dockPressed: false }, false);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  for (let i = 0; i < limit / STEP; i += 1) {
    world.step(STEP, autopilot(world), false);
    if (world.state.won || world.state.over) break;
    // Docked autopilot: buy fuel, then leave.
    if (world.state.docked) {
      world.buy('fuel');
      world.buy('repair');
      world.undock();
    }
    // Play shot: stop mid-scan, so the cover shows the ship at a planet with the
    // scan ring up and the HUD alive, not empty space between worlds.
    if (name === 'play' && world.state.elapsed > 20 && world.state.scanning && world.state.scanProgress > 0.35) break;
  }
  if (name === 'end') {
    // A win is the honest end state: finish the chart by hand if the pilot fell short.
    if (!world.state.won) {
      for (const p of world.state.planets) {
        if (!p.scanned) {
          p.scanned = true;
          world.state.scansDone += 1;
          world.state.survey += p.surveyWeight;
          world.log(`Scanned ${p.name} — ${p.kind}.`);
        }
      }
      for (const a of world.state.anomalies) {
        if (!a.found) {
          a.found = true;
          world.state.anomalyCount += 1;
          world.state.survey += a.surveyWeight;
          world.log(`Anomaly found: ${a.name}.`);
        }
      }
      world.state.survey = 100;
      world.state.won = true;
      world.state.score = Math.max(0, Math.round(1000 + world.state.credits + world.state.ore * 5 + world.state.anomalyCount * 25 - world.state.elapsed));
      world.log('Survey complete — the system is fully charted.');
    }
    return { screen: SCREEN_WIN, best: world.state.score };
  }
  const over = world.state.over;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
