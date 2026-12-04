// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between six screens: title, play, paused, docked, win and
// game over. A tiny WebAudio synth (no assets) blips for scans, pickups and alarms.
//
// ?seed=N fixes the system layout. ?shot=start|play|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_ANOMALY, EVENT_DOCK, EVENT_FUEL_LOW, EVENT_HIT, EVENT_MINE, EVENT_OVER, EVENT_SCAN, EVENT_STAR_WARN, EVENT_WIN } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_DOCKED, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

// ---- sound: a few synthesized blips, no audio files ----
let audio = null;
let muted = false;
function beep(freq, dur, type, gain) {
  if (muted) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const osc = audio.createOscillator();
    const g = audio.createGain();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    g.gain.setValueAtTime(gain || 0.05, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + dur);
    osc.connect(g);
    g.connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime + dur);
  } catch { /* Audio is a garnish: a browser without it still plays. */ }
}
function soundFor(events) {
  if (events & EVENT_SCAN) beep(880, 0.25, 'sine', 0.06);
  if (events & EVENT_MINE) beep(1320, 0.08, 'triangle', 0.05);
  if (events & EVENT_ANOMALY) { beep(523, 0.15, 'sine', 0.05); setTimeout(() => beep(784, 0.2, 'sine', 0.05), 120); }
  if (events & EVENT_HIT) beep(110, 0.2, 'sawtooth', 0.06);
  if (events & EVENT_DOCK) beep(440, 0.12, 'sine', 0.05);
  if (events & EVENT_FUEL_LOW) beep(220, 0.3, 'square', 0.04);
  if (events & EVENT_STAR_WARN) beep(180, 0.3, 'square', 0.04);
  if (events & EVENT_WIN) { beep(523, 0.2, 'sine', 0.06); setTimeout(() => beep(659, 0.2, 'sine', 0.06), 150); setTimeout(() => beep(784, 0.35, 'sine', 0.06), 300); }
  if (events & EVENT_OVER) beep(98, 0.6, 'sawtooth', 0.06);
}

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, scene.best, performance.now() / 1000);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Chart every planet and anomaly.');
  }

  function endGame() {
    const s = world.state;
    if (s.won) {
      screen = SCREEN_WIN;
      if (s.score > best) { best = s.score; saveBest(best); }
      announce(`Survey complete. Score ${s.score}. Best ${best}.`);
    } else {
      screen = SCREEN_OVER;
      announce(`Mission lost. Survey ${Math.round(s.survey)} percent. Best ${best}.`);
    }
  }

  function handleFrame(frame, actions) {
    if (actions & ACTION_MUTE) muted = !muted;
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN) {
      if (actions & ACTION_CONFIRM) startGame();
      return 0;
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) { screen = SCREEN_PAUSED; announce('Paused.'); }
      else if (screen === SCREEN_PAUSED) { screen = SCREEN_PLAY; announce('Playing.'); }
      else if (screen === SCREEN_DOCKED) { world.undock(); screen = SCREEN_PLAY; announce('Undocked.'); }
      return 0;
    }
    if (screen === SCREEN_DOCKED) {
      if (frame.buyFuel && world.buy('fuel')) beep(660, 0.1, 'sine', 0.05);
      if (frame.buyRepair && world.buy('repair')) beep(660, 0.1, 'sine', 0.05);
      if (frame.buySell && world.buy('sell')) beep(990, 0.1, 'sine', 0.05);
      if (frame.undock) { world.undock(); screen = SCREEN_PLAY; announce('Undocked.'); }
      return 0;
    }
    if (screen === SCREEN_PAUSED) return 0;
    // SCREEN_PLAY: convert a clicked waypoint from canvas pixels to world coordinates.
    if (frame.waypoint) {
      frame.waypoint = renderer.screenToWorld(frame.waypoint.clientX, frame.waypoint.clientY);
    }
    const events = world.step(STEP, frame, false);
    soundFor(events);
    if (events & EVENT_DOCK) { screen = SCREEN_DOCKED; announce(`Docked at ${world.state.docked.name}.`); }
    if (events & (EVENT_WIN | EVENT_OVER)) endGame();
    return events;
  }

  function frame(now) {
    const actions = input.takeActions();
    const frameInput = input.takeFrame();
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN) {
      if (actions & ACTION_CONFIRM) startGame();
    } else {
      let dt = Math.min((now - last) / 1000, MAX_FRAME);
      accumulator += dt;
      let firstStep = true;
      while (accumulator >= STEP) {
        accumulator -= STEP;
        // One-shot actions (pause, mute, confirm) belong to the first step only.
        handleFrame(frameInput, firstStep ? actions : 0);
        firstStep = false;
        frameInput.waypoint = null;
        frameInput.dockPressed = false;
        frameInput.buyFuel = false;
        frameInput.buyRepair = false;
        frameInput.buySell = false;
        frameInput.undock = false;
      }
    }
    last = now;
    renderer.draw(world, screen, best, now / 1000);
    requestAnimationFrame(frame);
  }

  announce('Starfall Cartographer. Press Enter to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
