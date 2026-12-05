// Camera and charts use logical screen pixels; only the flight physics uses world units.
import { CONFIG } from './physics.js?v=15';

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
  return {
    x: state.station.x + (state.x - state.station.x) * pan,
    y: state.station.y + (state.y - state.station.y) * pan,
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
function drawStars(ctx, camera, station) {
  for (const layer of layers) {
    const scale = camera.zoom ** layer.depth;
    const dx = (camera.x - station.x) * camera.zoom * layer.depth;
    const dy = (camera.y - station.y) * camera.zoom * layer.depth;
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
  drawStars(ctx, camera, state.station);

  const inset = CONFIG.boundaryInset, z = camera.zoom;
  const left = W / 2 + (inset - camera.x) * z, top = H / 2 + (inset - camera.y) * z;
  const w = (state.worldWidth - inset * 2) * z, h = (state.worldHeight - inset * 2) * z;
  ctx.fillStyle = 'rgba(5,5,7,.54)';
  ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.rect(left, top, w, h); ctx.fill('evenodd');
  ctx.strokeStyle = '#c0a888'; ctx.lineWidth = 1.1; ctx.strokeRect(left, top, w, h);
  ctx.beginPath();
  for (let i = 0; i * 50 * z <= w; i++) {
    const x = left + i * 50 * z, tick = i % 5 ? 3 : 7;
    ctx.moveTo(x, top); ctx.lineTo(x, top - tick);
    ctx.moveTo(x, top + h); ctx.lineTo(x, top + h + tick);
  }
  for (let i = 0; i * 50 * z <= h; i++) {
    const y = top + i * 50 * z, tick = i % 5 ? 3 : 7;
    ctx.moveTo(left, y); ctx.lineTo(left - tick, y);
    ctx.moveTo(left + w, y); ctx.lineTo(left + w + tick, y);
  }
  ctx.stroke();
  ctx.restore();
}

// Keep survey annotations legible at map scale. They fade as the station fills the frame.
export function drawSurveyLabels(ctx, state, camera) {
  if (camera.zoom >= .95) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, (.95 - camera.zoom) / .3);
  ctx.font = 'bold 10px "Courier New", monospace';
  function identify(body, name, color, lift) {
    const x = W / 2 + (body.x - camera.x) * camera.zoom;
    const y = H / 2 + (body.y - camera.y) * camera.zoom - lift;
    const width = ctx.measureText(name).width + 6;
    const left = Math.max(5, Math.min(W - width - 5, x + 9));
    ctx.strokeStyle = color; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 7, y - 7); ctx.lineTo(left + 2, y - 7); ctx.stroke();
    ctx.fillStyle = '#131719'; ctx.fillRect(left, y - 14, width, 13);
    ctx.fillStyle = color; ctx.fillText(name, left + 3, y - 4);
  }
  identify(state.station, 'STATION', '#f2dfb9', CONFIG.stationRadius * camera.zoom);
  identify(state, 'YOUR VESSEL', '#f2dfb9', 5);
  state.astronauts.forEach((suit, i) => identify(suit, 'EVA ' + (i + 1), '#ffab6c', 3));
  ctx.restore();
}

// North-up chart. Its viewport rectangle makes the current zoom and visible sector explicit.
export function drawNavigation(ctx, state, camera) {
  const left = W - 187, top = H - 139, w = 168;
  const scale = w / state.worldWidth, h = state.worldHeight * scale;
  const x = worldX => left + worldX * scale, y = worldY => top + worldY * scale;
  ctx.save();
  ctx.fillStyle = '#121713ed'; ctx.strokeStyle = '#928775'; ctx.lineWidth = 1;
  ctx.fillRect(left - 5, top - 18, w + 10, h + 38);
  ctx.strokeRect(left - 5, top - 18, w + 10, h + 38);
  ctx.font = 'bold 10px "Courier New", monospace'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#eddbb9'; ctx.fillText('SECTOR NAV', left + 1, top - 8);
  ctx.textAlign = 'right'; ctx.fillStyle = '#aaab95'; ctx.fillText('N ↑', left + w, top - 8);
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
  const sx = x(station.x), sy = y(station.y), r = CONFIG.stationRadius * scale;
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
  ctx.font = '10px "Courier New", monospace';
  ctx.fillStyle = '#fff0ce'; ctx.fillText('▸ YOU', left + 2, top + h + 10);
  ctx.fillStyle = '#ff9f54'; ctx.fillText('● EVA', left + 62, top + h + 10);
  ctx.fillStyle = '#dcceae'; ctx.fillText('○ PORT', left + 119, top + h + 10);
  ctx.restore();
}
