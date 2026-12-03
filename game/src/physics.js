// Car physics: one step of a car. Heading, speed along the heading, and a
// sideways slip that makes drifting visible. The track pushes back when a
// car leaves the asphalt; grass drags it down.
import { CAR_LENGTH, CAR_WIDTH, DRIFT_SLIP, NORMAL_SLIP, OFFTRACK_DRAG, WALL_BOUNCE } from './config.js';
import { lateralOffset, nearestSample } from './track.js';

export function createCar(spec, x, y, heading) {
  return {
    spec,
    x, y, heading,
    speed: 0,
    slipX: 0, slipY: 0,
    sample: 0,
    offTrack: false,
    drifting: false,
    scraping: false,
    steer: 0,
    throttle: 0,
  };
}

/**
 * Advance one car by dt. `drive` is { steer: -1..1, throttle: 0..1,
 * brake: 0..1, handbrake: bool }. Returns events for sound/particles.
 */
export function stepCar(car, drive, dt, track) {
  const spec = car.spec;
  const events = { drift: false, scrape: false };
  const forward = car.speed >= 0 ? 1 : -1;

  // Steering bites harder the slower you go, and fades at top speed.
  const steerAuthority = 2.7 * Math.min(1, Math.abs(car.speed) / 130 + 0.25) * (1 - 0.28 * Math.min(1, Math.abs(car.speed) / spec.topSpeed));
  car.steer += (drive.steer - car.steer) * Math.min(1, dt * 10);
  car.heading += car.steer * steerAuthority * dt * forward;

  // Throttle, brake, reverse.
  if (drive.throttle > 0) car.speed += spec.accel * drive.throttle * dt;
  if (drive.brake > 0) {
    car.speed -= (car.speed > 5 ? 520 : 260) * drive.brake * dt;
    if (car.speed < -130) car.speed = -130;
  }
  if (drive.throttle <= 0 && drive.brake <= 0) car.speed -= car.speed * 0.35 * dt;

  // Off the asphalt the car drags and loses top speed.
  const near = nearestSample(track, car.x, car.y, car.sample);
  car.sample = near.index;
  const off = lateralOffset(track, near.index, car.x, car.y);
  car.offTrack = Math.abs(off) > track.halfWidth - CAR_WIDTH * 0.45;
  const top = car.offTrack ? spec.topSpeed * OFFTRACK_DRAG : spec.topSpeed;
  if (car.speed > top) car.speed = Math.max(top, car.speed - 380 * dt);
  if (car.offTrack) car.speed -= car.speed * 0.55 * dt;

  // Drift: hard steering at speed keeps sideways velocity alive.
  const wantDrift = Math.abs(car.steer) > 0.75 && Math.abs(car.speed) > 210;
  car.drifting = wantDrift || drive.handbrake;
  const slipKeep = car.drifting ? DRIFT_SLIP : NORMAL_SLIP;
  const hx = Math.cos(car.heading);
  const hy = Math.sin(car.heading);
  // Split velocity into forward and sideways parts, decay the sideways one.
  let vx = hx * car.speed + car.slipX;
  let vy = hy * car.speed + car.slipY;
  const fwdSpeed = vx * hx + vy * hy;
  let sx = vx - hx * fwdSpeed;
  let sy = vy - hy * fwdSpeed;
  const keep = Math.pow(slipKeep, dt * 60);
  sx *= keep;
  sy *= keep;
  if (car.drifting) {
    // Steering while drifting feeds the slide.
    sx += -hy * car.steer * Math.abs(car.speed) * 0.22 * dt;
    sy += hx * car.steer * Math.abs(car.speed) * 0.22 * dt;
    events.drift = Math.hypot(sx, sy) > 26;
  }
  car.slipX = sx;
  car.slipY = sy;
  car.speed = fwdSpeed;
  car.x += (hx * car.speed + sx) * dt;
  car.y += (hy * car.speed + sy) * dt;

  // The wall: the track edge pushes the car back in and scrubs speed.
  const after = nearestSample(track, car.x, car.y, car.sample);
  car.sample = after.index;
  const offAfter = lateralOffset(track, after.index, car.x, car.y);
  const limit = track.halfWidth + 6;
  car.scraping = false;
  if (Math.abs(offAfter) > limit) {
    const p = track.points[after.index];
    const h = track.headings[after.index];
    const nx = -Math.sin(h);
    const ny = Math.cos(h);
    const clamped = Math.sign(offAfter) * limit;
    car.x = p[0] + nx * clamped + Math.cos(h) * 0;
    car.y = p[1] + ny * clamped;
    // Kill the outward velocity, keep the along-track part.
    const ox = nx * Math.sign(offAfter);
    const oy = ny * Math.sign(offAfter);
    const outward = (hx * car.speed + sx) * ox + (hy * car.speed + sy) * oy;
    if (outward > 0) {
      car.speed *= WALL_BOUNCE;
      car.slipX -= ox * outward;
      car.slipY -= oy * outward;
    }
    car.scraping = true;
    events.scrape = true;
  }
  return events;
}

/** Car corners (for drawing and for car-vs-car bumps). */
export function carCorners(car) {
  const hx = Math.cos(car.heading);
  const hy = Math.sin(car.heading);
  const px = -hy;
  const py = hx;
  const hl = CAR_LENGTH / 2;
  const hw = CAR_WIDTH / 2;
  return [
    [car.x + hx * hl + px * hw, car.y + hy * hl + py * hw],
    [car.x + hx * hl - px * hw, car.y + hy * hl - py * hw],
    [car.x - hx * hl - px * hw, car.y - hy * hl - py * hw],
    [car.x - hx * hl + px * hw, car.y - hy * hl + py * hw],
  ];
}
