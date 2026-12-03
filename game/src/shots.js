// Screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh race for a fixed number of steps, the player's
// car steered by the same AI driver as the rivals, so the frame is what a
// real race looks like and the same seed always gives the same frame.
import { PHASE_COUNTDOWN, PHASE_RACING, createRace, resetRace, stepRace } from './game.js';
import { driveAI } from './ai.js';
import { STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY } from './render.js';

const PLAY_MIN_SECONDS = 8;
const PLAY_LIMIT_SECONDS = 40;
// Samples along the main straight: the frame shows the field at speed,
// the track ahead, and the HUD — not a lone car in a hairpin.
const PLAY_STRAIGHT_FROM = 60;
const PLAY_STRAIGHT_TO = 180;
const END_LIMIT_SECONDS = 300;

/** The player's car driven by the AI: full throttle, brake for corners. */
function autopilot(race, dt) {
  const player = race.cars[0];
  return driveAI(player, race.track, dt, 1);
}

function runSeconds(race, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (race.phase !== PHASE_RACING) break;
    stepRace(race, autopilot(race, STEP), STEP);
  }
}

/**
 * Set `race` to the named scene (start, play or end) and return the screen
 * to draw over it and the best race time to show.
 */
export function stageShot(name, race, bestMs) {
  if (name === 'play') {
    const fresh = resetRace(race);
    fresh.phase = PHASE_RACING;
    fresh.raceTime = 0;
    // Run until the player is flying down the main straight with the field
    // still bunched, so the frame shows a race, not a lone car.
    const steps = Math.round(PLAY_LIMIT_SECONDS / STEP);
    for (let i = 0; i < steps; i += 1) {
      if (fresh.phase !== PHASE_RACING) break;
      stepRace(fresh, autopilot(fresh, STEP), STEP);
      const sample = fresh.cars[0].sample;
      if (fresh.raceTime > PLAY_MIN_SECONDS && sample >= PLAY_STRAIGHT_FROM && sample <= PLAY_STRAIGHT_TO) break;
    }
    return { race: fresh, screen: SCREEN_PLAY, best: bestMs };
  }
  if (name === 'end') {
    const fresh = resetRace(race);
    fresh.phase = PHASE_RACING;
    fresh.raceTime = 0;
    runSeconds(fresh, END_LIMIT_SECONDS);
    return { race: fresh, screen: SCREEN_OVER, best: bestMs };
  }
  // Start: the grid, countdown showing 3, engines about to go.
  const fresh = resetRace(race);
  fresh.phase = PHASE_COUNTDOWN;
  fresh.countdown = 2.6;
  return { race: fresh, screen: SCREEN_PLAY, best: bestMs };
}

export function createShotRace(track, random) {
  return createRace(track, random);
}
