// All tuning values use world units, seconds, and radians. Heading 0 faces right.
const shipRadius = 10;
const noseOffset = 15;
export const CONFIG = Object.freeze({
  width: 1000, height: 600, boundaryInset: 24, shipRadius, noseOffset,
  astronautRadius: 5, tetherRange: 3 * (shipRadius + noseOffset),
  tetherSpeed: 120, retractSpeed: 160, reelSpeed: 24,
  latchSpeed: 18, fatalHullSpeed: 26, predictionSeconds: 3,
  thrust: 65, turnRate: Math.PI, fuelCapacity: 100, fuelBurnRate: 5,
  fixedStep: 1 / 120, maxFrameTime: 0.25,
});
export function createState() {
  return { x: CONFIG.width / 2, y: CONFIG.height / 2, vx: 0, vy: 0,
    ax: 0, ay: 0, heading: 0, fuel: CONFIG.fuelCapacity, oxygen: 100,
    paused: false, ended: false, notice: '',
    astronaut: { x: CONFIG.width / 2 + 40, y: CONFIG.height / 2,
      vx: 2, vy: 0, status: 'free' },
    tether: { phase: 'idle', length: 0, angle: 0 } };
}
export function acceleration(state, input) {
  const active = input.up && state.fuel > 0 && !state.paused && !state.ended;
  return { ax: active ? Math.cos(state.heading) * CONFIG.thrust : 0,
    ay: active ? Math.sin(state.heading) * CONFIG.thrust : 0 };
}
export function togglePause(state) {
  if (!state.ended) state.paused = !state.paused;
}
export function step(state, input, dt) {
  if (state.paused || state.ended) return;
  const oldShip = { x: state.x, y: state.y };
  const oldTip = tetherTip(state);
  state.heading = (state.heading + ((input.right ? 1 : 0) - (input.left ? 1 : 0)) * CONFIG.turnRate * dt) % (Math.PI * 2);
  const { ax, ay } = acceleration(state, input);
  // A partially depleted tank supplies thrust only for the available burn time.
  const burnTime = input.up ? Math.min(dt, state.fuel / CONFIG.fuelBurnRate) : 0;
  state.x += state.vx * dt + ax * burnTime * (dt - burnTime / 2);
  state.y += state.vy * dt + ay * burnTime * (dt - burnTime / 2);
  state.vx += ax * burnTime;
  state.vy += ay * burnTime;
  state.fuel = Math.max(0, state.fuel - CONFIG.fuelBurnRate * burnTime);
  Object.assign(state, acceleration(state, input));
  advanceRescue(state, oldShip, oldTip, dt);
  const edge = CONFIG.boundaryInset + CONFIG.shipRadius;
  if (state.x < edge || state.x > CONFIG.width - edge || state.y < edge || state.y > CONFIG.height - edge) {
    state.ended = true;
    state.ax = state.ay = 0;
  }
}

export function nose(ship) {
  return { x: ship.x + CONFIG.noseOffset * Math.cos(ship.heading),
    y: ship.y + CONFIG.noseOffset * Math.sin(ship.heading) };
}

export function tetherTip(state) {
  const { tether, astronaut } = state;
  if (tether.phase === 'reeling') return { x: astronaut.x, y: astronaut.y };
  const hatch = nose(state);
  return { x: hatch.x + tether.length * Math.cos(tether.angle),
    y: hatch.y + tether.length * Math.sin(tether.angle) };
}

export function fireTether(state) {
  if (state.paused || state.ended || state.astronaut.status !== 'free' ||
      state.tether.phase !== 'idle') return false;
  state.tether = { phase: 'extending', length: 0, angle: state.heading };
  state.notice = '';
  return true;
}

// Time of first circle contact along two linear paths, as a fraction of one tick.
function contactTime(start, end, targetStart, targetEnd, radius) {
  const x = start.x - targetStart.x;
  const y = start.y - targetStart.y;
  const dx = end.x - targetEnd.x - x;
  const dy = end.y - targetEnd.y - y;
  const c = x * x + y * y - radius * radius;
  if (c <= 0) return 0;
  const a = dx * dx + dy * dy;
  const b = x * dx + y * dy;
  const discriminant = b * b - a * c;
  if (b >= 0 || discriminant < 0) return Infinity;
  const fraction = c / (-b + Math.sqrt(discriminant));
  return fraction <= 1 ? fraction : Infinity;
}

function hitHull(state, oldShip, oldAstronaut, fraction, speed, dt) {
  const astronaut = state.astronaut;
  if (speed > CONFIG.fatalHullSpeed) {
    astronaut.status = 'dead';
    state.tether.phase = 'idle';
    state.tether.length = 0;
    state.ended = true;
    state.ax = state.ay = 0;
    state.notice = 'Fatal hull collision';
    return;
  }
  const x = oldAstronaut.x - oldShip.x +
    fraction * (astronaut.x - oldAstronaut.x - state.x + oldShip.x);
  const y = oldAstronaut.y - oldShip.y +
    fraction * (astronaut.y - oldAstronaut.y - state.y + oldShip.y);
  const distance = Math.hypot(x, y);
  const nx = distance ? x / distance : Math.cos(state.heading);
  const ny = distance ? y / distance : Math.sin(state.heading);
  const closingSpeed = (state.vx - astronaut.vx) * nx + (state.vy - astronaut.vy) * ny;
  const impulse = Math.max(0, closingSpeed) * 1.2;
  astronaut.vx += impulse * nx;
  astronaut.vy += impulse * ny;
  const separation = CONFIG.shipRadius + CONFIG.astronautRadius + 0.001;
  const remaining = (1 - fraction) * dt;
  astronaut.x = state.x + nx * separation + (astronaut.vx - state.vx) * remaining;
  astronaut.y = state.y + ny * separation + (astronaut.vy - state.vy) * remaining;
}

function advanceRescue(state, oldShip, oldTip, dt) {
  const { astronaut, tether } = state;
  if (astronaut.status === 'boarded' || astronaut.status === 'dead') return;
  if (astronaut.status === 'reeling') {
    const hatch = nose(state);
    tether.length = Math.max(0, tether.length - CONFIG.reelSpeed * dt);
    astronaut.x = hatch.x + tether.length * Math.cos(tether.angle);
    astronaut.y = hatch.y + tether.length * Math.sin(tether.angle);
    if (tether.length === 0) {
      astronaut.status = 'boarded';
      tether.phase = 'idle';
      state.notice = 'Astronaut aboard';
    }
    return;
  }

  const oldAstronaut = { x: astronaut.x, y: astronaut.y };
  astronaut.x += astronaut.vx * dt;
  astronaut.y += astronaut.vy * dt;
  const speed = Math.hypot(state.vx - astronaut.vx, state.vy - astronaut.vy);
  const hullHit = contactTime(oldShip, state, oldAstronaut, astronaut,
    CONFIG.shipRadius + CONFIG.astronautRadius);

  if (tether.phase === 'extending') {
    const oldLength = tether.length;
    tether.length = Math.min(CONFIG.tetherRange, oldLength + CONFIG.tetherSpeed * dt);
    const tipHit = contactTime(oldTip, tetherTip(state), oldAstronaut, astronaut, CONFIG.astronautRadius);
    if (tipHit < hullHit) {
      if (speed <= CONFIG.latchSpeed) {
        const hatch = nose(state);
        tether.length = Math.hypot(astronaut.x - hatch.x, astronaut.y - hatch.y);
        tether.angle = Math.atan2(astronaut.y - hatch.y, astronaut.x - hatch.x);
        tether.phase = 'reeling';
        astronaut.status = 'reeling';
        state.notice = 'Reeling in';
        return;
      }
      tether.length = oldLength + (tether.length - oldLength) * tipHit;
      tether.phase = 'retracting';
      state.notice = 'Too fast to latch';
    } else if (tether.length >= CONFIG.tetherRange) {
      tether.phase = 'retracting';
      state.notice = 'Tether missed';
    }
  } else if (tether.phase === 'retracting') {
    tether.length = Math.max(0, tether.length - CONFIG.retractSpeed * dt);
    if (tether.length === 0) tether.phase = 'idle';
  }

  if (hullHit !== Infinity) hitHull(state, oldShip, oldAstronaut, hullHit, speed, dt);
}
