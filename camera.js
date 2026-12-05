// Camera and charts use logical screen pixels; only the flight physics uses world units.
import { CONFIG, stationDriftRemaining } from './physics.js?v=18';

const W = CONFIG.width, H = CONFIG.height;
const TRACK_ZOOM = 1.5;
const OVERVIEW_HOLD = .85, ZOOM_END = 2.65, PAN_START = 3;
export const INTRO_SECONDS = 4.8;

function ease(t) {
  t = Math.max(0, Math.min(1, t));
  return t * t * (3 - 2 * t);
}

export function flightCamera(state, seconds = INTRO_SECONDS) {
  if (seconds >= INTRO_SECONDS) return { x: state.x, y: state.y, zoom: TRACK_ZOOM };
  const overview = Math.min((W - 50) / state.worldWidth, (H - 50) / state.worldHeight);
  const zoomPhase = ease((seconds - OVERVIEW_HOLD) / (ZOOM_END - OVERVIEW_HOLD));
  const pan = ease((seconds - PAN_START) / (INTRO_SECONDS - PAN_START));
  const midX = state.worldWidth / 2, midY = state.worldHeight / 2;
  const aimX = midX + (state.station.x - midX) * zoomPhase;
  const aimY = midY + (state.station.y - midY) * zoomPhase;
  return {
    x: aimX + (state.x - aimX) * pan,
    y: aimY + (state.y - aimY) * pan,
    zoom: overview * (TRACK_ZOOM / overview) ** zoomPhase,
  };
}

const tileWidth = 1224, tileHeight = 864;
function starLayer(count, depth, color, size, seed) {
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const stars = Array.from({length: count}, () => ({
    x: random() * tileWidth, y: random() * tileHeight, size: size * (.55 + random()),
  }));
  return { depth, color, stars };
}
const layers = [
  starLayer(360, .08, '#565b5c', .95, 86),
  starLayer(145, .31, '#a29d8f', 1.1, 520),
  starLayer(52, .72, '#e1cfaa', 1.45, 1701),
];

// Tiles extend beyond the viewport, so nearby stars leave naturally at either edge.
function drawStars(ctx, camera, state) {
  for (const layer of layers) {
    const scale = camera.zoom ** layer.depth;
    const dx = (camera.x - state.worldWidth / 2) * camera.zoom * layer.depth;
    const dy = (camera.y - state.worldHeight / 2) * camera.zoom * layer.depth;
    const x0 = W / 2 - dx, y0 = H / 2 - dy;
    const tw = tileWidth * scale, th = tileHeight * scale;
    ctx.fillStyle = layer.color;
    for (let tx = Math.floor((-x0 - 5) / tw); tx <= Math.floor((W - x0 + 5) / tw); tx++) {
      for (let ty = Math.floor((-y0 - 5) / th); ty <= Math.floor((H - y0 + 5) / th); ty++) {
        const left = x0 + tx * tw, top = y0 + ty * th;
        for (const star of layer.stars) {
          const x = left + star.x * scale, y = top + star.y * scale;
          if (x < -4 || x > W + 4 || y < -4 || y > H + 4) continue;
          const r = star.size;
          ctx.fillRect(x, y, r, r);
          if (r > 1.96) {
            ctx.fillRect(x - 1.6, y + r / 2, r + 3.2, .55);
            ctx.fillRect(x + r / 2, y - 1.6, .55, r + 3.2);
          }
        }
      }
    }
  }
}

export function drawDeepSpace(ctx, state, camera) {
  ctx.save();
  const wash = ctx.createRadialGradient(W * .44, H * .47, 8, W / 2, H / 2, W * .69);
  wash.addColorStop(0, '#1c2123'); wash.addColorStop(.6, '#13171a'); wash.addColorStop(1, '#0e1012');
  ctx.fillStyle = wash; ctx.fillRect(0, 0, W, H);
  drawStars(ctx, camera, state);

  ctx.restore();
}

// A dashed teal line connects the station center to its position at oxygen depletion.
// Coordinates are in chart pixels, keeping the arrowhead readable at all three scales.
export function drawStationCourse(ctx, station, x, y, scale, seconds) {
  const dx = station.vx * seconds * scale, dy = station.vy * seconds * scale;
  const length = Math.hypot(dx, dy);
  if (!(length > 2)) return;
  const ex = x + dx, ey = y + dy, ux = dx / length, uy = dy / length;
  const head = Math.min(5, length / 2);
  ctx.save();
  ctx.strokeStyle = '#8dd2c3'; ctx.lineWidth = 1.4; ctx.setLineDash([4, 3]);
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(ex, ey); ctx.stroke();
  ctx.setLineDash([]); ctx.beginPath();
  ctx.moveTo(ex - head * ux - head * .6 * uy, ey - head * uy + head * .6 * ux);
  ctx.lineTo(ex, ey);
  ctx.lineTo(ex - head * ux + head * .6 * uy, ey - head * uy - head * .6 * ux);
  ctx.stroke(); ctx.restore();
}

// Keep survey annotations legible at map scale. They fade as the station fills the frame.
export function drawSurveyLabels(ctx, state, camera, prelaunchSeconds = 0, logicalPerPixel = 1) {
  const overview = Math.min((W - 50) / state.worldWidth, (H - 50) / state.worldHeight);
  const zoomProgress = (camera.zoom - overview) / (TRACK_ZOOM - overview);
  const opacity = 1 - ease((zoomProgress - .18) / .62);
  if (!opacity) return;
  ctx.save();
  ctx.globalAlpha = opacity;
  const fontSize = Math.max(16, 14 * logicalPerPixel);
  ctx.font = 'bold ' + fontSize + 'px "Courier New", monospace';
  function identify(body, name, color, lift) {
    const x = W / 2 + (body.x - camera.x) * camera.zoom;
    const y = H / 2 + (body.y - camera.y) * camera.zoom - lift;
    const baseline = Math.max(fontSize + 3, Math.min(H - 5, y - 4));
    const width = ctx.measureText(name).width + 6;
    const left = Math.max(5, Math.min(W - width - 5, x + 9));
    ctx.strokeStyle = color; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 7, y - 7); ctx.lineTo(left + 2, y - 7); ctx.stroke();
    ctx.fillStyle = '#131719'; ctx.fillRect(left, baseline - fontSize, width, fontSize * 1.25);
    ctx.fillStyle = color; ctx.fillText(name, left + 3, baseline);
  }
  const station = state.station;
  if (station.vx || station.vy) {
    const seconds = (state.practice ? stationDriftRemaining(state) : state.oxygen) + prelaunchSeconds;
    drawStationCourse(ctx, station, W / 2 + (station.x - camera.x) * camera.zoom,
      H / 2 + (station.y - camera.y) * camera.zoom, camera.zoom, seconds);
    identify({x: station.x + station.vx * seconds, y: station.y + station.vy * seconds},
      state.practice ? 'DRIFT END' : 'STATION AT 0:00', '#8dd2c3', 3);
  }
  identify(state.station, 'STATION', '#f2dfb9', CONFIG.stationRadius * camera.zoom);
  identify(state, 'YOUR VESSEL', '#f2dfb9', 5);
  state.astronauts.forEach((suit, i) => identify(suit, 'EVA ' + (i + 1), '#ffab6c', 3));
  ctx.restore();
}

// Keep the original survey as the baseline. Expand the chart when a flight or
// a drifting rescue target leaves that area. All markers share one north-up scale.
function chartProjection(state, camera, seconds, w, h) {
  const station = state.station;
  const farX = station.x + station.vx * seconds, farY = station.y + station.vy * seconds;
  const halfWidth = W / (2 * camera.zoom), halfHeight = H / (2 * camera.zoom);
  let minX = Math.min(0, camera.x - halfWidth, station.x - CONFIG.stationRadius, farX);
  let minY = Math.min(0, camera.y - halfHeight, station.y - CONFIG.stationRadius, farY);
  let maxX = Math.max(state.worldWidth, camera.x + halfWidth, station.x + CONFIG.stationRadius, farX);
  let maxY = Math.max(state.worldHeight, camera.y + halfHeight, station.y + CONFIG.stationRadius, farY);
  for (const suit of state.astronauts) {
    if (suit.status !== 'free' && suit.status !== 'reeling') continue;
    minX = Math.min(minX, suit.x); minY = Math.min(minY, suit.y);
    maxX = Math.max(maxX, suit.x); maxY = Math.max(maxY, suit.y);
  }
  const scale = Math.min((w - 12) / (maxX - minX), (h - 12) / (maxY - minY));
  return { centerX: (minX + maxX) / 2, centerY: (minY + maxY) / 2, scale };
}

export function drawNavigation(ctx, state, camera, logicalPerPixel = 1) {
  const drifting = Boolean(state.station.vx || state.station.vy);
  const seconds = drifting ? (state.practice ? stationDriftRemaining(state) : state.oxygen) : 0;
  const fontSize = Math.max(15, Math.min(32, 13 * logicalPerPixel));
  const w = 13 * fontSize, h = 106, left = W - w - 16;
  const { centerX, centerY, scale } = chartProjection(state, camera, seconds, w, h);
  const lineHeight = fontSize * 1.3;
  const legendHeight = (drifting ? 2 : 1) * lineHeight + 4;
  const top = H - h - legendHeight - 11;
  const x = worldX => left + w / 2 + (worldX - centerX) * scale;
  const y = worldY => top + h / 2 + (worldY - centerY) * scale;
  ctx.save();
  ctx.fillStyle = '#121713ed'; ctx.strokeStyle = '#928775'; ctx.lineWidth = 1;
  ctx.fillRect(left - 5, top - lineHeight, w + 10, h + legendHeight + lineHeight);
  ctx.strokeRect(left - 5, top - lineHeight, w + 10, h + legendHeight + lineHeight);
  ctx.font = 'bold ' + fontSize + 'px "Courier New", monospace'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#eddbb9'; ctx.fillText('SECTOR NAV', left + 1, top - lineHeight / 2);
  ctx.textAlign = 'right'; ctx.fillStyle = '#aaab95'; ctx.fillText('N ↑', left + w, top - lineHeight / 2);
  ctx.textAlign = 'left'; ctx.fillStyle = '#1b2422'; ctx.fillRect(left, top, w, h);
  ctx.save();
  ctx.beginPath(); ctx.rect(left, top, w, h); ctx.clip();
  const vw = W / camera.zoom * scale, vh = H / camera.zoom * scale;
  const viewX = x(camera.x) - vw / 2, viewY = y(camera.y) - vh / 2;
  ctx.fillStyle = '#e6d4ae12'; ctx.fillRect(viewX, viewY, vw, vh);
  ctx.strokeStyle = '#8e9782'; ctx.setLineDash([3, 3]); ctx.strokeRect(viewX, viewY, vw, vh);
  ctx.restore();
  ctx.strokeStyle = '#687665'; ctx.strokeRect(left, top, w, h);

  const station = state.station, angle = station.angle;
  const sx = x(station.x), sy = y(station.y), r = Math.max(3, CONFIG.stationRadius * scale);
  if (drifting) drawStationCourse(ctx, station, sx, sy, scale, seconds);
  ctx.strokeStyle = '#dcceae'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(sx, sy, r, angle + .26, angle + Math.PI * 2 - .26); ctx.stroke();
  ctx.fillStyle = '#efb770'; ctx.fillRect(sx + Math.cos(angle) * r - 1, sy + Math.sin(angle) * r - 1, 2, 2);
  ctx.fillStyle = '#ff9f54';
  for (const suit of state.astronauts) {
    if (suit.status !== 'free' && suit.status !== 'reeling') continue;
    ctx.beginPath(); ctx.arc(x(suit.x), y(suit.y), 2.3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.save();
  ctx.translate(x(state.x), y(state.y)); ctx.rotate(state.heading);
  ctx.fillStyle = '#fff0ce'; ctx.beginPath(); ctx.moveTo(5, 0); ctx.lineTo(-3.4, 3.1);
  ctx.lineTo(-2, 0); ctx.lineTo(-3.4, -3.1); ctx.closePath(); ctx.fill(); ctx.restore();
  ctx.font = fontSize + 'px "Courier New", monospace';
  ctx.fillStyle = '#fff0ce'; ctx.fillText('▸ YOU', left + 2, top + h + lineHeight / 2 + 2);
  ctx.fillStyle = '#ff9f54'; ctx.fillText('● EVA', left + w * .35, top + h + lineHeight / 2 + 2);
  ctx.fillStyle = '#dcceae'; ctx.fillText('○ PORT', left + w * .68, top + h + lineHeight / 2 + 2);
  if (drifting) {
    ctx.fillStyle = '#8dd2c3'; ctx.fillText(state.practice ? '⇢ DRIFT END' : '⇢ STATION AT 0:00', left + 2, top + h + lineHeight * 1.5 + 2);
  }
  ctx.restore();
}
