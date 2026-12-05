// All tuning values use world units, seconds, and radians. Heading 0 faces right.
const shipRadius = 11.5;
const noseOffset = shipRadius * 1.5;
export const CONFIG = Object.freeze({
  width: 1000, height: 600, boundaryInset: 24, shipRadius, noseOffset,
  astronautRadius: 12.25, tetherRange: 3 * (shipRadius + noseOffset),
  tetherSpeed: 120, retractSpeed: 160, reelSpeed: 24,
  latchSpeed: 18, fatalHullSpeed: 26, predictionSeconds: 3,
  oxygenCapacity: 86, oxygenWarningSeconds: 10,
  stationRadius: 108, stationTurnRate: 0.014, portHalfWidth: 20.7,
  dockAngle: 25 * Math.PI / 180, dockSpeed: 18, bumpSpeed: 7,
  thrust: 35, turnRate: Math.PI, fuelCapacity: 100, fuelBurnRate: 8,
  fixedStep: 1 / 120, maxFrameTime: 0.25,
});
export function createState(worldWidth = CONFIG.width, worldHeight = CONFIG.height) {
  return {
    worldWidth, worldHeight,
    x: 670, y: 300, vx: 0, vy: 0, ax: 0, ay: 0, heading: 0,
    thrust: CONFIG.thrust, fuelBurnRate: CONFIG.fuelBurnRate,
    fuel: CONFIG.fuelCapacity, oxygen: CONFIG.oxygenCapacity,
    elapsed: 0, paused: false, ended: false, notice: '', reason: '', result: '',
    station: { x: worldWidth / 2, y: worldHeight / 2, vx: 0, vy: 0, angle: -0.18,
      angularVelocity: CONFIG.stationTurnRate },
    astronauts: [
      { x: 710, y: 300, vx: 2, vy: 0, status: 'free' },
      { x: 626, y: 280, vx: 0.3, vy: 0.4, status: 'free' },
    ],
    debris: [
      { x: 222, y: 139, vx: 6, vy: -1.5, radius: 6 },
      { x: 770, y: 481, vx: -5.5, vy: 1, radius: 8 },
      { x: 304, y: 408, vx: -3, vy: -3.5, radius: 7 },
    ],
    tether: { phase: 'idle', length: 0, angle: 0, target: -1 },
  };
}

export function crewCount(state) {
  return state.astronauts.filter(person => person.status === 'boarded').length;
}

export function oxygenSeconds(state) {
  return state.practice ? Infinity : state.oxygen;
}

export function stationDriftRemaining(state) {
  return Math.max(0, (state.station.driftUntil ?? Infinity) - state.elapsed);
}

export function portPosition(state, seconds = 0) {
  const { station } = state;
  const remaining = stationDriftRemaining(state);
  const travelTime = Math.min(seconds, remaining);
  const angle = station.angle + seconds * station.angularVelocity;
  const dx = CONFIG.stationRadius * Math.cos(angle);
  const dy = CONFIG.stationRadius * Math.sin(angle);
  return { x: station.x + travelTime * station.vx + dx, y: station.y + travelTime * station.vy + dy, angle,
    vx: (seconds < remaining ? station.vx : 0) - dy * station.angularVelocity,
    vy: (seconds < remaining ? station.vy : 0) + dx * station.angularVelocity };
}

function endMission(state, reason, result = 'Mission unsuccessful') {
  state.ended = true;
  state.reason = reason;
  state.result = result;
  state.ax = state.ay = 0;
}
export function acceleration(state, input) {
  const active = input.up && state.fuel > 0 && !state.paused && !state.ended;
  return { ax: active ? Math.cos(state.heading) * state.thrust : 0,
    ay: active ? Math.sin(state.heading) * state.thrust : 0 };
}
export function togglePause(state) {
  if (!state.ended) state.paused = !state.paused;
}
export function step(state, input, dt) {
  if (state.paused || state.ended) return;
  const driftTime = Math.min(dt, stationDriftRemaining(state));
  state.elapsed += dt;
  const oldShip = { x: state.x, y: state.y };
  const oldTip = tetherTip(state);
  state.heading = (state.heading + ((input.right ? 1 : 0) - (input.left ? 1 : 0)) * CONFIG.turnRate * dt) % (Math.PI * 2);
  const { ax, ay } = acceleration(state, input);
  // A partially depleted tank supplies thrust only for the available burn time.
  const burnTime = input.up ? Math.min(dt, state.fuel / state.fuelBurnRate) : 0;
  state.x += state.vx * dt + ax * burnTime * (dt - burnTime / 2);
  state.y += state.vy * dt + ay * burnTime * (dt - burnTime / 2);
  state.vx += ax * burnTime;
  state.vy += ay * burnTime;
  if (!state.practice) state.fuel = Math.max(0, state.fuel - state.fuelBurnRate * burnTime);
  Object.assign(state, acceleration(state, input));
  advanceRescue(state, oldShip, oldTip, dt);
  const station = state.station;
  const oldStation = { x: station.x, y: station.y, angle: station.angle };
  station.x += station.vx * driftTime;
  station.y += station.vy * driftTime;
  if (state.elapsed >= station.driftUntil) station.vx = station.vy = 0;
  station.angle += station.angularVelocity * dt;
  if (!state.practice) state.oxygen = Math.max(0, state.oxygen - dt);
  if (state.oxygen < 1e-9) {
    state.oxygen = 0;
    endMission(state, 'Oxygen depleted');
    return;
  }
  if (state.astronauts.every(person => person.status === 'dead')) {
    endMission(state, state.astronauts.length === 1 ? 'Astronaut lost' : state.astronauts.length === 2 ? 'Both astronauts lost' : 'All astronauts lost');
    return;
  }
  const edge = CONFIG.boundaryInset + CONFIG.shipRadius;
  if (state.x < edge || state.x > state.worldWidth - edge || state.y < edge || state.y > state.worldHeight - edge) {
    endMission(state, 'Flight boundary crossed');
    return;
  }
  for (const fragment of state.debris) {
    const start = { x: fragment.x, y: fragment.y };
    drift(fragment, fragment.radius, dt, state);
    const hit = contactTime(oldShip, state, start, fragment, CONFIG.shipRadius + fragment.radius);
    if (hit !== Infinity) {
      wreckShip(state, oldShip, hit, 'Debris strike');
      return;
    }
  }
  checkStation(state, oldShip, oldStation);
}

export function nose(ship) {
  return { x: ship.x + CONFIG.noseOffset * Math.cos(ship.heading),
    y: ship.y + CONFIG.noseOffset * Math.sin(ship.heading) };
}

export function tetherTip(state) {
  const { tether } = state;
  if (tether.phase === 'reeling') {
    const astronaut = state.astronauts[tether.target];
    return { x: astronaut.x, y: astronaut.y };
  }
  const hatch = nose(state);
  return { x: hatch.x + tether.length * Math.cos(tether.angle),
    y: hatch.y + tether.length * Math.sin(tether.angle) };
}

export function fireTether(state) {
  if (state.paused || state.ended || !state.astronauts.some(person => person.status === 'free') ||
      state.tether.phase !== 'idle') return false;
  state.tether = { phase: 'extending', length: 0, angle: state.heading, target: -1 };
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

function impactPose(body, start, fraction, heading) {
  return {
    x: start.x + (body.x - start.x) * fraction,
    y: start.y + (body.y - start.y) * fraction,
    vx: body.vx, vy: body.vy, heading,
  };
}

function wreckShip(state, oldShip, fraction, reason) {
  state.wreck = impactPose(state, oldShip, fraction, state.heading);
  endMission(state, reason);
}

function hitHull(state, astronaut, oldShip, oldAstronaut, fraction, speed, dt) {
  if (speed > CONFIG.fatalHullSpeed) {
    const direction = Math.atan2(state.vy - astronaut.vy, state.vx - astronaut.vx);
    astronaut.impact = impactPose(astronaut, oldAstronaut, fraction, direction);
    astronaut.impact.time = state.elapsed - (1 - fraction) * dt;
    astronaut.status = 'dead';
    state.notice = 'Astronaut lost in hull collision';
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

function drift(body, radius, dt, { worldWidth, worldHeight }) {
  const edge = CONFIG.boundaryInset + radius;
  body.x += body.vx * dt;
  body.y += body.vy * dt;
  if (body.x < edge || body.x > worldWidth - edge) {
    body.vx = body.x < edge ? Math.abs(body.vx) : -Math.abs(body.vx);
    body.x = Math.min(worldWidth - edge, Math.max(edge, body.x));
  }
  if (body.y < edge || body.y > worldHeight - edge) {
    body.vy = body.y < edge ? Math.abs(body.vy) : -Math.abs(body.vy);
    body.y = Math.min(worldHeight - edge, Math.max(edge, body.y));
  }
}

function advanceRescue(state, oldShip, oldTip, dt) {
  const { tether, astronauts } = state;
  const oldLength = tether.length;
  if (tether.phase === 'reeling') {
    const person = astronauts[tether.target];
    const hatch = nose(state);
    tether.length = Math.max(0, tether.length - CONFIG.reelSpeed * dt);
    person.x = hatch.x + tether.length * Math.cos(tether.angle);
    person.y = hatch.y + tether.length * Math.sin(tether.angle);
    if (tether.length === 0) {
      person.status = 'boarded';
      tether.phase = 'idle';
      tether.target = -1;
      state.notice = 'Astronaut aboard';
    }
  } else if (tether.phase === 'extending') {
    tether.length = Math.min(CONFIG.tetherRange, oldLength + CONFIG.tetherSpeed * dt);
  } else if (tether.phase === 'retracting') {
    tether.length = Math.max(0, tether.length - CONFIG.retractSpeed * dt);
    if (tether.length === 0) tether.phase = 'idle';
  }

  const events = [];
  const tip = tetherTip(state);
  astronauts.forEach((person, index) => {
    if (person.status !== 'free') return;
    const start = { x: person.x, y: person.y };
    drift(person, CONFIG.astronautRadius, dt, state);
    const hull = contactTime(oldShip, state, start, person, CONFIG.shipRadius + CONFIG.astronautRadius);
    if (hull !== Infinity) events.push({ time: hull, kind: 'hull', index, start });
    if (tether.phase === 'extending') {
      const hit = contactTime(oldTip, tip, start, person, CONFIG.astronautRadius);
      if (hit !== Infinity) events.push({ time: hit, kind: 'tip', index });
    }
  });

  // A shot can reach two suits in one tick. Resolve the earliest physical contact first.
  for (const event of events.sort((a, b) => a.time - b.time)) {
    const person = astronauts[event.index];
    if (person.status !== 'free') continue;
    const speed = Math.hypot(state.vx - person.vx, state.vy - person.vy);
    if (event.kind === 'hull') {
      hitHull(state, person, oldShip, event.start, event.time, speed, dt);
    } else if (tether.phase === 'extending') {
      if (speed > CONFIG.latchSpeed) {
        tether.length = oldLength + (tether.length - oldLength) * event.time;
        tether.phase = 'retracting';
        state.notice = 'Too fast to latch';
      } else {
        const hatch = nose(state);
        tether.length = Math.hypot(person.x - hatch.x, person.y - hatch.y);
        tether.angle = Math.atan2(person.y - hatch.y, person.x - hatch.x);
        tether.target = event.index;
        tether.phase = 'reeling';
        person.status = 'reeling';
        state.notice = 'Reeling in';
      }
    }
  }
  if (tether.phase === 'extending' && tether.length >= CONFIG.tetherRange) {
    tether.phase = 'retracting';
    state.notice = 'Tether missed';
  }
}

// Both the approach display and docking contact use these port-local measurements.
export function dockingApproach(state) {
  const { station } = state;
  const dx = state.x - station.x;
  const dy = state.y - station.y;
  const port = portPosition(state);
  const nx = Math.cos(port.angle);
  const ny = Math.sin(port.angle);
  const depth = dx * nx + dy * ny;
  const lateral = -dx * ny + dy * nx;
  const clearsWalls = depth > 0 && Math.abs(lateral) + CONFIG.shipRadius <= CONFIG.portHalfWidth;
  const facingIn = Math.cos(state.heading - port.angle - Math.PI) >= Math.cos(CONFIG.dockAngle);
  const vx = state.vx - port.vx;
  const vy = state.vy - port.vy;
  return { dx, dy, port, nx, ny, depth, clearsWalls, facingIn,
    relativeSpeed: Math.hypot(vx, vy), inwardSpeed: -(vx * nx + vy * ny) };
}

function checkStation(state, oldShip, oldStation) {
  const { station } = state;
  const contactRadius = CONFIG.stationRadius + CONFIG.shipRadius;
  const hit = contactTime(oldShip, state, oldStation, station, contactRadius);
  if (hit === Infinity) return;

  const { dx, dy, port, nx, ny, depth, clearsWalls, facingIn } = dockingApproach(state);
  const range = Math.hypot(dx, dy);
  // Rotational velocity at solid-ring contact differs from that at the port.
  const surfaceVx = clearsWalls ? port.vx : station.vx - dy * station.angularVelocity;
  const surfaceVy = clearsWalls ? port.vy : station.vy + dx * station.angularVelocity;
  const relativeX = state.vx - surfaceVx;
  const relativeY = state.vy - surfaceVy;
  if (Math.hypot(relativeX, relativeY) > CONFIG.dockSpeed) {
    wreckShip(state, oldShip, hit, 'High-speed station impact');
    return;
  }

  if (clearsWalls && facingIn) {
    const oldDepth = (oldShip.x - oldStation.x) * Math.cos(oldStation.angle) +
      (oldShip.y - oldStation.y) * Math.sin(oldStation.angle);
    const innerPlane = CONFIG.stationRadius - CONFIG.shipRadius;
    if (oldDepth >= innerPlane && depth <= innerPlane && relativeX * nx + relativeY * ny < 0) {
      const crew = crewCount(state);
      state.returned = crew;
      const outcome = !crew ? 'Mission unsuccessful' : crew === state.astronauts.length ? 'Full Rescue' : 'Rescue';
      endMission(state, crew ? 'Docked at the station' : 'Docked without crew', outcome);
    }
    return;
  }

  const outX = range ? dx / range : nx;
  const outY = range ? dy / range : ny;
  state.x = station.x + outX * (contactRadius + 0.1);
  state.y = station.y + outY * (contactRadius + 0.1);
  const normalSpeed = relativeX * outX + relativeY * outY;
  const impulse = Math.max(0, CONFIG.bumpSpeed - normalSpeed);
  state.vx += impulse * outX;
  state.vy += impulse * outY;
  state.notice = 'Station bump · Align nose with the striped port';
}
