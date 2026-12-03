// AI driving: follow the racing line, brake for the corner ahead, and
// keep the field close with a little rubber-banding. The same driver
// steers the player's car in the screenshot scenes.
import { cornerAhead, sampleDistance } from './track.js';

/**
 * Drive input for `car` this step. `targetSpeedScale` lets the field
 * breathe: a car far behind the leader goes a touch faster, one far
 * ahead a touch slower, so the race stays close for whole laps.
 */
export function driveAI(car, track, dt, targetSpeedScale = 1) {
  const n = track.count;
  const speed = Math.abs(car.speed);
  const look = Math.round(14 + speed * 0.09);
  const aimIndex = (car.sample + look) % n;
  const aim = track.line[aimIndex];
  const dx = aim[0] - car.x;
  const dy = aim[1] - car.y;
  const wantHeading = Math.atan2(dy, dx);
  let diff = wantHeading - car.heading;
  diff = Math.atan2(Math.sin(diff), Math.cos(diff));
  const steer = Math.max(-1, Math.min(1, diff * 2.4));

  // Brake for the corner ahead: the tighter it is, the earlier and harder.
  const corner = cornerAhead(track, car.sample, Math.round(26 + speed * 0.1));
  const cornerSpeed = 430 - Math.min(300, Math.abs(corner) * 5200);
  const target = Math.min(car.spec.topSpeed, cornerSpeed) * targetSpeedScale;
  const throttle = speed < target ? 1 : 0;
  const brake = speed > target + 18 ? 1 : 0;
  return { steer, throttle, brake, handbrake: false };
}

/** Rubber-band scale: behind the leader speeds up a little, ahead slows. */
export function rubberBand(carProgress, leaderProgress, trackLength) {
  const gap = leaderProgress - carProgress;
  if (gap > trackLength * 0.12) return 1.06;
  if (gap < -trackLength * 0.12) return 0.96;
  return 1;
}

/** Progress along the race: laps done plus distance along this lap. */
export function raceProgress(car, lap, track) {
  return lap * track.length + sampleDistance(track, car.sample);
}
