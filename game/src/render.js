// Rendering: a pre-painted static layer (grass, track, curbs, scenery) and,
// every frame, the cars, particles and HUD on top. The camera follows the
// player's car with a little look-ahead so speed reads in the frame.
import { CAR_LENGTH, CAR_WIDTH, TOTAL_LAPS, VIEW_HEIGHT, VIEW_WIDTH } from './config.js';
import { PHASE_COUNTDOWN, PHASE_FINISHED, PHASE_RACING, PHASE_TITLE, formatTime, playerPosition } from './game.js';
import { createRandom } from './random.js';
import { nearestSample } from './track.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

const MINIMAP_W = 210;
const MINIMAP_H = 150;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function offsetPoints(track, side, width) {
  return track.points.map((p, i) => {
    const h = track.headings[i];
    const nx = -Math.sin(h) * side;
    const ny = Math.cos(h) * side;
    return [p[0] + nx * width, p[1] + ny * width];
  });
}

function strokePolyline(ctx, points, close = true) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i][0], points[i][1]);
  if (close) ctx.closePath();
  ctx.stroke();
}

/** Paint the world once: grass, track, curbs, start line and scenery. */
function paintStatic(track, random) {
  const b = track.bounds;
  const w = Math.ceil(b.maxX - b.minX);
  const h = Math.ceil(b.maxY - b.minY);
  const layer = document.createElement('canvas');
  layer.width = w;
  layer.height = h;
  const ctx = layer.getContext('2d');
  ctx.translate(-b.minX, -b.minY);

  // Grass with mowing stripes.
  ctx.fillStyle = '#4a8f3c';
  ctx.fillRect(b.minX, b.minY, w, h);
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  for (let x = b.minX - 400; x < b.maxX + 400; x += 160) {
    ctx.beginPath();
    ctx.moveTo(x, b.minY);
    ctx.lineTo(x + 80, b.minY);
    ctx.lineTo(x - 120, b.maxY);
    ctx.lineTo(x - 200, b.maxY);
    ctx.closePath();
    ctx.fill();
  }
  // Sandy run-off patches outside a few corners.
  ctx.fillStyle = '#d9c27a';
  for (let i = 0; i < 26; i += 1) {
    const s = Math.floor(random() * track.count);
    const p = track.points[s];
    const side = random() > 0.5 ? 1 : -1;
    const nx = -Math.sin(track.headings[s]) * side;
    const ny = Math.cos(track.headings[s]) * side;
    const cx = p[0] + nx * (track.halfWidth + 40 + random() * 60);
    const cy = p[1] + ny * (track.halfWidth + 40 + random() * 60);
    ctx.beginPath();
    ctx.ellipse(cx, cy, 46 + random() * 60, 26 + random() * 30, random() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  // Asphalt.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#33363b';
  ctx.lineWidth = track.halfWidth * 2 + 14;
  strokePolyline(ctx, track.points);
  ctx.strokeStyle = '#43464c';
  ctx.lineWidth = track.halfWidth * 2;
  strokePolyline(ctx, track.points);
  // Centre dashes.
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 3;
  ctx.setLineDash([26, 34]);
  strokePolyline(ctx, track.points);
  ctx.setLineDash([]);
  // White edge lines.
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 3;
  strokePolyline(ctx, offsetPoints(track, 1, track.halfWidth - 4));
  strokePolyline(ctx, offsetPoints(track, -1, track.halfWidth - 4));

  // Red/white curbs where the track bends.
  for (let i = 0; i < track.count; i += 1) {
    if (Math.abs(track.curvature[i]) < 0.004) continue;
    const red = Math.floor(i / 6) % 2 === 0;
    ctx.strokeStyle = red ? '#e23b2e' : '#f5f2ea';
    ctx.lineWidth = 10;
    ctx.beginPath();
    const a = offsetPoints(track, 1, track.halfWidth + 2)[i];
    const b = offsetPoints(track, 1, track.halfWidth + 2)[(i + 6) % track.count];
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.stroke();
    ctx.beginPath();
    const c = offsetPoints(track, -1, track.halfWidth + 2)[i];
    const d = offsetPoints(track, -1, track.halfWidth + 2)[(i + 6) % track.count];
    ctx.moveTo(c[0], c[1]);
    ctx.lineTo(d[0], d[1]);
    ctx.stroke();
  }

  // Checkered start/finish line across the track at sample 0.
  const p0 = track.points[0];
  const h0 = track.headings[0];
  const nx = -Math.sin(h0);
  const ny = Math.cos(h0);
  const ux = Math.cos(h0);
  const uy = Math.sin(h0);
  const rows = 2;
  const cols = 8;
  const cellW = (track.halfWidth * 2) / cols;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#111111' : '#f5f2ea';
      const cx = p0[0] + nx * (-track.halfWidth + c * cellW) + ux * (r * 7 - 7);
      const cy = p0[1] + ny * (-track.halfWidth + c * cellW) + uy * (r * 7 - 7);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(h0);
      ctx.fillRect(0, 0, 7, cellW);
      ctx.restore();
    }
  }

  // Trees and tyre stacks, kept off the asphalt.
  for (let i = 0; i < 90; i += 1) {
    const x = b.minX + random() * (b.maxX - b.minX);
    const y = b.minY + random() * (b.maxY - b.minY);
    const near = nearestSample(track, x, y, 0);
    if (near.dist < track.halfWidth + 55) continue;
    const r = 12 + random() * 14;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(x + 5, y + 7, r, r * 0.7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = random() > 0.5 ? '#2c6b2f' : '#35853a';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath();
    ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }
  // Grandstand beside the main straight.
  const g = track.points[0];
  const gh = track.headings[0];
  ctx.save();
  ctx.translate(g[0] - Math.sin(gh) * (track.halfWidth + 95), g[1] + Math.cos(gh) * (track.halfWidth + 95));
  ctx.rotate(gh);
  ctx.fillStyle = '#5a3d2b';
  ctx.fillRect(-150, -34, 300, 68);
  ctx.fillStyle = '#e8e2d4';
  for (let r = 0; r < 4; r += 1) ctx.fillRect(-140, -28 + r * 15, 280, 9);
  ctx.fillStyle = '#ff5a1f';
  ctx.fillRect(-150, -44, 300, 12);
  ctx.restore();
  return { layer, bounds: b };
}

export function createRenderer(canvas, track, seed) {
  const ctx = canvas.getContext('2d');
  const random = createRandom(seed);
  const staticLayer = paintStatic(track, random);
  let camX = track.points[0][0];
  let camY = track.points[0][1];
  let shake = 0;

  function drawCar(car) {
    const spec = car.spec;
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.heading);
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(2, 4, CAR_LENGTH / 2 + 2, CAR_WIDTH / 2 + 2, 0, 0, Math.PI * 2);
    ctx.fill();
    // Wheels.
    ctx.fillStyle = '#141414';
    for (const [wx, wy] of [[13, -13], [13, 11], [-13, -13], [-13, 11]]) {
      roundRect(ctx, wx - 7, wy - 3, 14, 6, 2);
      ctx.fill();
    }
    // Body.
    const grad = ctx.createLinearGradient(0, -CAR_WIDTH / 2, 0, CAR_WIDTH / 2);
    grad.addColorStop(0, spec.color);
    grad.addColorStop(0.5, spec.color);
    grad.addColorStop(1, '#00000033');
    ctx.fillStyle = grad;
    roundRect(ctx, -CAR_LENGTH / 2, -CAR_WIDTH / 2, CAR_LENGTH, CAR_WIDTH, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // Roof and windshield.
    ctx.fillStyle = spec.roof;
    roundRect(ctx, -6, -9, 18, 18, 5);
    ctx.fill();
    ctx.fillStyle = '#1b2a3a';
    roundRect(ctx, 8, -8, 7, 16, 3);
    ctx.fill();
    // Rear wing.
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    roundRect(ctx, -CAR_LENGTH / 2 - 2, -CAR_WIDTH / 2 - 1, 5, CAR_WIDTH + 2, 2);
    ctx.fill();
    // Headlights.
    ctx.fillStyle = '#fff6c9';
    ctx.fillRect(CAR_LENGTH / 2 - 2, -9, 3, 5);
    ctx.fillRect(CAR_LENGTH / 2 - 2, 4, 3, 5);
    ctx.restore();
  }

  function drawHUD(race, screen) {
    const player = race.cars[0];
    const lap = Math.min(race.lap[0] + 1, TOTAL_LAPS);
    const pos = playerPosition(race);
    const speedKmh = Math.round(Math.abs(player.speed) * 0.62);
    ctx.save();
    // Top-left race panel.
    ctx.fillStyle = 'rgba(10,14,20,0.72)';
    roundRect(ctx, 16, 14, 300, 92, 10);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 30px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`LAP ${lap}/${TOTAL_LAPS}`, 32, 40);
    ctx.fillStyle = pos === 1 ? '#ffd23e' : '#ffffff';
    ctx.fillText(`P${pos}/4`, 190, 40);
    ctx.fillStyle = '#cfe3ff';
    ctx.font = '600 20px system-ui, sans-serif';
    ctx.fillText(`TIME ${formatTime(race.raceTime)}`, 32, 76);
    ctx.fillText(`BEST ${formatTime(race.bestLap[0])}`, 190, 76);

    // Minimap top-right.
    const mx = VIEW_WIDTH - MINIMAP_W - 16;
    const my = 14;
    ctx.fillStyle = 'rgba(10,14,20,0.72)';
    roundRect(ctx, mx, my, MINIMAP_W, MINIMAP_H, 10);
    ctx.fill();
    const b = race.track.bounds;
    const sx = MINIMAP_W / (b.maxX - b.minX);
    const sy = MINIMAP_H / (b.maxY - b.minY);
    const s = Math.min(sx, sy) * 0.92;
    const ox = mx + (MINIMAP_W - (b.maxX - b.minX) * s) / 2;
    const oy = my + (MINIMAP_H - (b.maxY - b.minY) * s) / 2;
    ctx.strokeStyle = '#e8e8e8';
    ctx.lineWidth = 5;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    race.track.points.forEach((p, i) => {
      const px = ox + (p[0] - b.minX) * s;
      const py = oy + (p[1] - b.minY) * s;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.stroke();
    for (const car of race.cars) {
      ctx.fillStyle = car.spec.color;
      ctx.beginPath();
      ctx.arc(ox + (car.x - b.minX) * s, oy + (car.y - b.minY) * s, car === player ? 6 : 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Speed bottom-right.
    ctx.fillStyle = 'rgba(10,14,20,0.72)';
    roundRect(ctx, VIEW_WIDTH - 216, VIEW_HEIGHT - 96, 200, 80, 10);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 44px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(String(speedKmh), VIEW_WIDTH - 76, VIEW_HEIGHT - 62);
    ctx.font = '600 18px system-ui, sans-serif';
    ctx.fillStyle = '#cfe3ff';
    ctx.fillText('km/h', VIEW_WIDTH - 28, VIEW_HEIGHT - 62);
    ctx.fillStyle = '#2b2f36';
    roundRect(ctx, VIEW_WIDTH - 200, VIEW_HEIGHT - 30, 168, 8, 4);
    ctx.fill();
    ctx.fillStyle = player.speed > 380 ? '#ff5a1f' : '#37c978';
    roundRect(ctx, VIEW_WIDTH - 200, VIEW_HEIGHT - 30, 168 * Math.min(1, Math.abs(player.speed) / 445), 8, 4);
    ctx.fill();

    // Centre messages.
    ctx.textAlign = 'center';
    if (race.phase === PHASE_COUNTDOWN) {
      const n = Math.ceil(race.countdown);
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 120px system-ui, sans-serif';
      ctx.shadowColor = 'rgba(0,0,0,0.6)';
      ctx.shadowBlur = 18;
      ctx.fillText(String(Math.max(1, n)), VIEW_WIDTH / 2, VIEW_HEIGHT / 2 - 40);
      ctx.shadowBlur = 0;
      ctx.font = '700 30px system-ui, sans-serif';
      ctx.fillText('GET READY', VIEW_WIDTH / 2, VIEW_HEIGHT / 2 + 40);
    } else if (race.message && race.raceTime < race.messageUntil) {
      ctx.fillStyle = race.message === 'FINISH!' ? '#ffd23e' : '#ffffff';
      ctx.font = '900 64px system-ui, sans-serif';
      ctx.shadowColor = 'rgba(0,0,0,0.6)';
      ctx.shadowBlur = 14;
      ctx.fillText(race.message, VIEW_WIDTH / 2, 150);
      ctx.shadowBlur = 0;
    }
    if (race.wrongWay && race.phase === PHASE_RACING) {
      ctx.fillStyle = '#ff5346';
      ctx.font = '900 40px system-ui, sans-serif';
      ctx.fillText('WRONG WAY — TURN AROUND', VIEW_WIDTH / 2, 210);
    }
    ctx.textAlign = 'left';
    ctx.restore();
  }

  function drawTitle(race, bestMs) {
    ctx.save();
    ctx.fillStyle = 'rgba(8,12,18,0.55)';
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff5a1f';
    ctx.font = '900 92px system-ui, sans-serif';
    ctx.shadowColor = 'rgba(0,0,0,0.7)';
    ctx.shadowBlur = 24;
    ctx.fillText('EMBER COAST', VIEW_WIDTH / 2, 250);
    ctx.fillStyle = '#ffd23e';
    ctx.fillText('GRAND PRIX', VIEW_WIDTH / 2, 340);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.font = '600 26px system-ui, sans-serif';
    ctx.fillText('3 laps · 4 cars · one coastal circuit — brake late, drift the hairpin', VIEW_WIDTH / 2, 400);
    ctx.fillStyle = '#ffd23e';
    ctx.font = '700 34px system-ui, sans-serif';
    ctx.fillText('PRESS ENTER TO RACE', VIEW_WIDTH / 2, 480);
    ctx.fillStyle = '#cfe3ff';
    ctx.font = '500 20px system-ui, sans-serif';
    ctx.fillText('↑ / W accelerate · ↓ / S brake · ← → steer · SPACE handbrake · P pause · M mute', VIEW_WIDTH / 2, 540);
    if (Number.isFinite(bestMs)) {
      ctx.fillStyle = '#ffffff';
      ctx.fillText(`Best race: ${formatTime(bestMs / 1000)}`, VIEW_WIDTH / 2, 580);
    }
    ctx.restore();
  }

  function drawResults(race) {
    ctx.save();
    ctx.fillStyle = 'rgba(8,12,18,0.62)';
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    const panelW = 620;
    const panelH = 380;
    const px = (VIEW_WIDTH - panelW) / 2;
    const py = (VIEW_HEIGHT - panelH) / 2 - 20;
    ctx.fillStyle = 'rgba(10,14,20,0.92)';
    roundRect(ctx, px, py, panelW, panelH, 14);
    ctx.fill();
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23e';
    ctx.font = '900 44px system-ui, sans-serif';
    ctx.fillText(race.finishOrder[0] === 0 ? 'YOU WIN!' : 'RACE OVER', VIEW_WIDTH / 2, py + 62);
    ctx.font = '600 22px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    const rows = race.positions;
    rows.forEach((carIndex, rank) => {
      const y = py + 116 + rank * 56;
      const car = race.cars[carIndex];
      ctx.fillStyle = car.spec.color;
      ctx.beginPath();
      ctx.arc(px + 56, y - 6, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 24px system-ui, sans-serif';
      ctx.fillText(`${rank + 1}.  ${car.spec.name}${carIndex === 0 ? '  (YOU)' : ''}`, px + 84, y);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#cfe3ff';
      ctx.font = '600 22px system-ui, sans-serif';
      const total = race.finishedAt[carIndex];
      ctx.fillText(total === null ? 'DNF' : formatTime(total), px + panelW - 40, y);
      ctx.font = '500 16px system-ui, sans-serif';
      ctx.fillStyle = '#8fa8c8';
      ctx.fillText(`best lap ${formatTime(race.bestLap[carIndex])}`, px + panelW - 40, y + 22);
      ctx.textAlign = 'left';
    });
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23e';
    ctx.font = '700 24px system-ui, sans-serif';
    ctx.fillText('PRESS ENTER TO RACE AGAIN', VIEW_WIDTH / 2, py + panelH - 28);
    ctx.restore();
  }

  function draw(race, screen, bestMs) {
    const player = race.cars[0];
    // Camera follows the player with a look-ahead in its direction of travel.
    const lookX = Math.cos(player.heading) * Math.min(120, Math.abs(player.speed) * 0.28);
    const lookY = Math.sin(player.heading) * Math.min(120, Math.abs(player.speed) * 0.28);
    const tx = player.x + lookX - VIEW_WIDTH / 2;
    const ty = player.y + lookY - VIEW_HEIGHT / 2;
    camX += (tx - camX) * 0.12;
    camY += (ty - camY) * 0.12;
    if (player.scraping) shake = 5;
    const shX = shake > 0 ? (Math.random() - 0.5) * shake : 0;
    const shY = shake > 0 ? (Math.random() - 0.5) * shake : 0;
    shake *= 0.8;
    const b = staticLayer.bounds;
    camX = Math.max(b.minX - 60, Math.min(b.maxX - VIEW_WIDTH + 60, camX));
    camY = Math.max(b.minY - 60, Math.min(b.maxY - VIEW_HEIGHT + 60, camY));

    ctx.fillStyle = '#2c4a26';
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    ctx.save();
    ctx.translate(-Math.round(camX + shX), -Math.round(camY + shY));
    ctx.drawImage(staticLayer.layer, b.minX, b.minY);
    // Skid marks.
    ctx.strokeStyle = 'rgba(20,20,20,0.4)';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    for (const s of race.skids) {
      ctx.globalAlpha = Math.max(0, s.life / s.max) * 0.8;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x + 2, s.y + 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // Particles.
    for (const p of race.particles) {
      if (p.kind === 'smoke') {
        ctx.globalAlpha = Math.max(0, p.life / p.max) * 0.5;
        ctx.fillStyle = '#dfe3e6';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1.6 - p.life / p.max), 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.globalAlpha = Math.max(0, p.life / p.max);
        ctx.fillStyle = '#ffb347';
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      }
    }
    ctx.globalAlpha = 1;
    // Cars, back markers first so the player draws on top.
    const order = [...race.positions].reverse();
    for (const i of order) drawCar(race.cars[i]);
    ctx.restore();

    // Speed streaks at the screen edges when flat out.
    const speedKmh = Math.abs(player.speed) * 0.62;
    if (speedKmh > 200 && race.phase === PHASE_RACING) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.35, (speedKmh - 200) / 400);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      for (let i = 0; i < 6; i += 1) {
        const y = ((i * 137 + Math.floor(performance.now() / 16) * 7) % 720);
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(46, y);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(VIEW_WIDTH, (y + 360) % 720);
        ctx.lineTo(VIEW_WIDTH - 46, (y + 360) % 720);
        ctx.stroke();
      }
      ctx.restore();
    }

    if (screen === SCREEN_TITLE) {
      // Title over a slow pan of the grid: draw the world first, then the panel.
      drawHUD(race, screen);
      drawTitle(race, bestMs);
    } else if (screen === SCREEN_OVER) {
      drawHUD(race, screen);
      drawResults(race);
    } else {
      drawHUD(race, screen);
    }
  }

  return { draw, drawCar };
}
