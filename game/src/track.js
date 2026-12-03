// Track geometry: a closed Catmull-Rom spline through TRACK_POINTS, sampled
// into a polyline. Every query a car needs — where am I, how far along,
// how wide is the road here, which way does it bend — comes from here.
import { TRACK_HALF_WIDTH, TRACK_POINTS, TRACK_SAMPLES } from './config.js';

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

/** Build the sampled centreline: points, headings, curvature and length. */
export function buildTrack() {
  const points = [];
  const count = TRACK_POINTS.length;
  for (let i = 0; i < count; i += 1) {
    const p0 = TRACK_POINTS[(i - 1 + count) % count];
    const p1 = TRACK_POINTS[i];
    const p2 = TRACK_POINTS[(i + 1) % count];
    const p3 = TRACK_POINTS[(i + 2) % count];
    const steps = Math.round(TRACK_SAMPLES / count);
    for (let s = 0; s < steps; s += 1) points.push(catmullRom(p0, p1, p2, p3, s / steps));
  }
  const n = points.length;
  const headings = new Array(n);
  const curvature = new Array(n);
  let length = 0;
  for (let i = 0; i < n; i += 1) {
    const a = points[i];
    const b = points[(i + 1) % n];
    const c = points[(i + 2) % n];
    headings[i] = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const turn = Math.atan2(c[1] - b[1], c[0] - b[0]) - headings[i];
    curvature[i] = Math.atan2(Math.sin(turn), Math.cos(turn));
    length += Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  // Distance along the track at each sample, for progress and lap timing.
  const dist = new Array(n);
  let acc = 0;
  for (let i = 0; i < n; i += 1) {
    dist[i] = acc;
    const a = points[i];
    const b = points[(i + 1) % n];
    acc += Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  // Racing line: the centreline eased toward the inside of each corner.
  const line = points.map((p, i) => {
    const ahead = curvature[(i + 24) % n];
    const nx = Math.cos(headings[i] + Math.PI / 2);
    const ny = Math.sin(headings[i] + Math.PI / 2);
    const shift = Math.max(-26, Math.min(26, -ahead * 900));
    return [p[0] + nx * shift, p[1] + ny * shift];
  });
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    minX = Math.min(minX, p[0]);
    minY = Math.min(minY, p[1]);
    maxX = Math.max(maxX, p[0]);
    maxY = Math.max(maxY, p[1]);
  }
  return {
    points, headings, curvature, dist, line, length,
    count: n, halfWidth: TRACK_HALF_WIDTH,
    bounds: { minX: minX - 260, minY: minY - 260, maxX: maxX + 260, maxY: maxY + 260 },
  };
}

/**
 * Nearest centreline sample to (x, y), searching outward from a hint index
 * (the car's last sample) so it stays cheap and never jumps across the loop.
 */
export function nearestSample(track, x, y, hint) {
  const n = track.count;
  let best = hint;
  let bestD = Infinity;
  for (let k = -40; k <= 40; k += 1) {
    const i = (hint + k + n * 2) % n;
    const p = track.points[i];
    const d = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  // If the hint was stale (a teleport or the first frame), scan the whole loop.
  if (bestD > 400 * 400) {
    for (let i = 0; i < n; i += 1) {
      const p = track.points[i];
      const d = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
  }
  return { index: best, dist: Math.sqrt(bestD) };
}

/** Signed lateral offset from the centreline: + is left of the driving direction. */
export function lateralOffset(track, sample, x, y) {
  const p = track.points[sample];
  const h = track.headings[sample];
  return (x - p[0]) * -Math.sin(h) + (y - p[1]) * Math.cos(h);
}

/** Distance along the track (0..length) for a sample index. */
export function sampleDistance(track, sample) {
  return track.dist[((sample % track.count) + track.count) % track.count];
}

/** Corner ahead: the largest |curvature| within `look` samples of `sample`. */
export function cornerAhead(track, sample, look) {
  let worst = 0;
  for (let k = 0; k < look; k += 1) {
    const c = Math.abs(track.curvature[(sample + k) % track.count]);
    if (c > worst) worst = c;
  }
  return worst;
}
