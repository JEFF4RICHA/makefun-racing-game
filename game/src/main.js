// Boot and the one loop: input is read every frame, the race advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four phases:
// title, countdown, racing and finished.
//
// ?seed=N fixes the world. ?shot=start|play|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP, VIEW_HEIGHT, VIEW_WIDTH } from './config.js';
import { createRandom } from './random.js';
import { buildTrack } from './track.js';
import { PHASE_COUNTDOWN, PHASE_FINISHED, PHASE_RACING, PHASE_TITLE, createRace, resetRace, stepRace } from './game.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createAudio } from './audio.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, createRenderer } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
canvas.width = VIEW_WIDTH;
canvas.height = VIEW_HEIGHT;
const status = document.getElementById('status');
const track = buildTrack();
const random = createRandom(seed);
let race = createRace(track, random);
const renderer = createRenderer(canvas, track, seed);
const audio = createAudio();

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
    // Storage can be off (private windows): the best time then lasts one visit.
  }
}

function runShot(name) {
  const scene = stageShot(name, race, readBest());
  race = scene.race;
  let painted = 0;
  function paint() {
    renderer.draw(race, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, onAction);
  let screen = SCREEN_TITLE;
  let paused = false;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let lastCountdownShown = -1;

  function announce(message) {
    status.textContent = message;
  }

  function startRace() {
    race = resetRace(race);
    screen = SCREEN_PLAY;
    lastCountdownShown = COUNTDOWN_SECONDS;
    audio.unlock();
    announce('Race starting. Three laps.');
  }

  function finishRace() {
    screen = SCREEN_OVER;
    if (race.finishedAt[0] !== null) {
      const total = Math.round(race.finishedAt[0] * 1000);
      if (total < best || best === 0) {
        best = total;
        saveBest(best);
      }
    }
    announce('Race over.');
  }

  function onAction(action) {
    audio.unlock();
    if (action === ACTION_MUTE) {
      audio.setMuted(!audio.isMuted());
      return;
    }
    if (action === ACTION_RESTART && race.phase !== PHASE_TITLE) {
      startRace();
      return;
    }
    if (action === ACTION_PAUSE && race.phase === PHASE_RACING) {
      paused = !paused;
      announce(paused ? 'Paused.' : 'Racing.');
      return;
    }
    if (action !== ACTION_CONFIRM) return;
    if (screen === SCREEN_TITLE) startRace();
    else if (screen === SCREEN_OVER) startRace();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    if (paused) {
      renderer.draw(race, screen, best);
      return;
    }
    accumulator += elapsed;
    let guard = 0;
    while (accumulator >= STEP && guard < 8) {
      if (race.phase === PHASE_COUNTDOWN) {
        const before = Math.ceil(race.countdown);
        stepRace(race, input.readDrive(), STEP);
        const after = Math.ceil(race.countdown);
        if (after !== before) {
          audio.beep(after <= 0);
          lastCountdownShown = after;
        }
      } else if (race.phase === PHASE_RACING) {
        stepRace(race, input.readDrive(), STEP);
      } else if (race.phase === PHASE_FINISHED && screen !== SCREEN_OVER) {
        finishRace();
      }
      accumulator -= STEP;
      guard += 1;
    }
    if (race.phase === PHASE_TITLE) screen = SCREEN_TITLE;
    else if (race.phase === PHASE_FINISHED) screen = SCREEN_OVER;
    else screen = SCREEN_PLAY;
    audio.update(race.cars[0].speed, race.cars[0].drifting, race.phase === PHASE_RACING);
    renderer.draw(race, screen, best);
  }

  announce('Ember Coast Grand Prix. Press Enter to race.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
