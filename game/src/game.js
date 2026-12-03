// Race state: the grid, the countdown, laps, checkpoints, positions and
// timing. One `step` advances everything by a fixed slice of time.
import { CARS, COUNTDOWN_SECONDS, STEP, TOTAL_LAPS } from './config.js';
import { createCar, stepCar } from './physics.js';
import { driveAI, raceProgress, rubberBand } from './ai.js';
import { createRandom } from './random.js';
import { nearestSample, sampleDistance } from './track.js';

export const PHASE_TITLE = 'title';
export const PHASE_COUNTDOWN = 'countdown';
export const PHASE_RACING = 'racing';
export const PHASE_FINISHED = 'finished';

const CHECKPOINTS = [0.25, 0.5, 0.75];

export function createRace(track, random) {
  const cars = [];
  // Grid: two rows behind the start line, player at the back of the front row.
  const start = track.points[0];
  const heading = track.headings[0];
  const backX = -Math.cos(heading);
  const backY = -Math.sin(heading);
  const sideX = -Math.sin(heading);
  const sideY = Math.cos(heading);
  const order = [0, 1, 2, 3];
  for (let slot = 0; slot < 4; slot += 1) {
    const spec = CARS[order[slot]];
    const row = Math.floor(slot / 2);
    const col = slot % 2 === 0 ? -1 : 1;
    const x = start[0] + backX * (26 + row * 58) + sideX * col * 30;
    const y = start[1] + backY * (26 + row * 58) + sideY * col * 30;
    cars.push(createCar(spec, x, y, heading));
  }
  const race = {
    track,
    random,
    phase: PHASE_TITLE,
    countdown: COUNTDOWN_SECONDS,
    cars,
    lap: [0, 0, 0, 0],
    nextCheckpoint: [0, 0, 0, 0],
    lapStart: [0, 0, 0, 0],
    lapTimes: [[], [], [], []],
    bestLap: [Infinity, Infinity, Infinity, Infinity],
    raceTime: 0,
    finishedAt: [null, null, null, null],
    finishOrder: [],
    positions: [0, 1, 2, 3],
    wrongWay: false,
    particles: [],
    skids: [],
    message: '',
    messageUntil: 0,
  };
  // Point each car at its true place on the track from the start: a stale
  // sample of 0 would read as "just past the line" and fake a first lap.
  for (const car of cars) car.sample = nearestSample(track, car.x, car.y, 0).index;
  return race;
}

export function resetRace(race) {
  const fresh = createRace(race.track, race.random);
  fresh.phase = PHASE_COUNTDOWN;
  fresh.countdown = COUNTDOWN_SECONDS;
  return fresh;
}

function showMessage(race, text, seconds = 2.5) {
  race.message = text;
  race.messageUntil = race.raceTime + seconds;
}

function addSmoke(race, x, y) {
  if (race.particles.length > 220) return;
  race.particles.push({ kind: 'smoke', x, y, life: 0.7, max: 0.7, size: 9 + race.random() * 8 });
}

function addSparks(race, x, y) {
  for (let i = 0; i < 4; i += 1) {
    race.particles.push({
      kind: 'spark', x, y,
      vx: (race.random() - 0.5) * 260, vy: (race.random() - 0.5) * 260,
      life: 0.35, max: 0.35, size: 2 + race.random() * 2,
    });
  }
}

function addSkid(race, car) {
  if (race.skids.length > 420) race.skids.shift();
  const hx = Math.cos(car.heading);
  const hy = Math.sin(car.heading);
  const px = -hy;
  const py = hx;
  for (const side of [-1, 1]) {
    race.skids.push({
      x: car.x - hx * 14 + px * side * 10,
      y: car.y - hy * 14 + py * side * 10,
      life: 5, max: 5,
    });
  }
}

/** Car-vs-car: a soft push apart so the field does not pile through itself. */
function separateCars(race) {
  const cars = race.cars;
  for (let i = 0; i < cars.length; i += 1) {
    for (let j = i + 1; j < cars.length; j += 1) {
      const a = cars[i];
      const b = cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.01 && d < 40) {
        const push = (40 - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
        const avg = (a.speed + b.speed) / 2;
        a.speed = avg * 0.985;
        b.speed = avg * 0.985;
      }
    }
  }
}

function crossStartLine(race, i, prevDist, nextDist) {
  const track = race.track;
  if (prevDist > track.length * 0.9 && nextDist < track.length * 0.1) {
    if (race.nextCheckpoint[i] === CHECKPOINTS.length) {
      race.lap[i] += 1;
      race.nextCheckpoint[i] = 0;
      const lapTime = race.raceTime - race.lapStart[i];
      race.lapStart[i] = race.raceTime;
      race.lapTimes[i].push(lapTime);
      if (lapTime < race.bestLap[i]) race.bestLap[i] = lapTime;
      if (i === 0) {
        if (race.lap[0] === TOTAL_LAPS) {
          race.finishedAt[0] = race.raceTime;
          race.finishOrder.push(0);
          showMessage(race, 'FINISH!', 3);
        } else if (race.lap[0] === TOTAL_LAPS - 1) showMessage(race, 'FINAL LAP', 2.5);
        else showMessage(race, `LAP ${race.lap[0] + 1} / ${TOTAL_LAPS}`, 2);
      }
      if (race.lap[i] >= TOTAL_LAPS && race.finishedAt[i] === null) {
        race.finishedAt[i] = race.raceTime;
        race.finishOrder.push(i);
      }
    }
  }
  // Checkpoints in order keep laps honest: no cutting the course.
  for (let c = race.nextCheckpoint[i]; c < CHECKPOINTS.length; c += 1) {
    const mark = CHECKPOINTS[c] * track.length;
    if (prevDist < mark && nextDist >= mark) race.nextCheckpoint[i] = c + 1;
  }
}

/** Advance the race by one fixed step. `playerDrive` is the player's input. */
export function stepRace(race, playerDrive, dt = STEP) {
  if (race.phase === PHASE_COUNTDOWN) {
    race.countdown -= dt;
    if (race.countdown <= 0) {
      race.phase = PHASE_RACING;
      race.raceTime = 0;
      race.lapStart = [0, 0, 0, 0];
    }
    return;
  }
  if (race.phase !== PHASE_RACING) return;
  race.raceTime += dt;
  const track = race.track;
  const leaderProgress = Math.max(...race.cars.map((car, i) => raceProgress(car, race.lap[i], track)));
  for (let i = 0; i < race.cars.length; i += 1) {
    const car = race.cars[i];
    if (race.finishedAt[i] !== null) {
      // Finished cars cruise on, gently, so the results screen has a scene.
      stepCar(car, { steer: 0, throttle: 0.35, brake: 0, handbrake: false }, dt, track);
      continue;
    }
    const prevDist = sampleDistance(track, car.sample);
    let drive;
    if (i === 0) drive = playerDrive;
    else {
      const scale = rubberBand(raceProgress(car, race.lap[i], track), leaderProgress, track.length);
      drive = driveAI(car, track, dt, scale);
    }
    const events = stepCar(car, drive, dt, track);
    const nextDist = sampleDistance(track, car.sample);
    crossStartLine(race, i, prevDist, nextDist);
    if (events.drift) {
      addSmoke(race, car.x - Math.cos(car.heading) * 18, car.y - Math.sin(car.heading) * 18);
      addSkid(race, car);
    }
    if (events.scrape) addSparks(race, car.x, car.y);
    if (i === 0) {
      // Wrong way: the player is moving against the track direction.
      const h = track.headings[car.sample];
      const along = Math.cos(car.heading - h);
      race.wrongWay = car.speed > 60 && along < -0.4;
    }
  }
  separateCars(race);

  // Positions by progress; finished cars keep their finish order.
  const progress = race.cars.map((car, i) => raceProgress(car, race.lap[i], track));
  race.positions = [0, 1, 2, 3].sort((a, b) => {
    const fa = race.finishedAt[a];
    const fb = race.finishedAt[b];
    if (fa !== null && fb !== null) return fa - fb;
    if (fa !== null) return -1;
    if (fb !== null) return 1;
    return progress[b] - progress[a];
  });

  // Particles age out.
  for (const p of race.particles) {
    p.life -= dt;
    if (p.kind === 'spark') {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }
  race.particles = race.particles.filter((p) => p.life > 0);
  for (const s of race.skids) s.life -= dt;
  race.skids = race.skids.filter((s) => s.life > 0);

  if (race.finishOrder.length === race.cars.length) race.phase = PHASE_FINISHED;
  else if (race.finishedAt[0] !== null && race.raceTime - race.finishedAt[0] > 12) race.phase = PHASE_FINISHED;
}

export function playerPosition(race) {
  return race.positions.indexOf(0) + 1;
}

export function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return '--:--.--';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${String(m).padStart(2, '0')}:${s.toFixed(2).padStart(5, '0')}`;
}
