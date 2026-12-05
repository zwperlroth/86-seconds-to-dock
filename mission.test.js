import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CONFIG, createState, crewCount, fireTether, oxygenSeconds,
  portPosition, step,
} from './physics.js';

const dt = CONFIG.fixedStep;
function fly(state, seconds, controls = {}) {
  for (let tick = 0; tick < Math.round(seconds / dt); tick++) step(state, controls, dt);
}
function near(actual, expected, tolerance = 1e-7) {
  assert.ok(Math.abs(actual - expected) <= tolerance, `Expected ${expected}, got ${actual}`);
}

function stationApproach({ passengers = 1, offset = 0, heading = Math.PI, speed = 12 } = {}) {
  const state = createState();
  state.station.angle = 0;
  state.debris = [];
  state.astronauts.forEach((person, index) => {
    Object.assign(person, { x: 200 + index * 50, y: 100, vx: 0, vy: 0 });
    if (index < passengers) person.status = 'boarded';
  });
  Object.assign(state, {
    x: state.station.x + CONFIG.stationRadius + CONFIG.shipRadius + 1,
    y: state.station.y + offset,
    heading, vx: -speed, vy: CONFIG.stationRadius * CONFIG.stationTurnRate,
  });
  return state;
}

test('oxygen lasts exactly 86 active seconds, including time with one and two aboard', () => {
  const state = createState();
  state.debris = [];
  near(oxygenSeconds(state), 86);
  fly(state, 40);
  state.astronauts[0].status = 'boarded';
  near(oxygenSeconds(state), 46);
  fly(state, 20);
  state.astronauts[1].status = 'boarded';
  near(oxygenSeconds(state), 26);
  fly(state, 26 - dt);
  assert.equal(state.ended, false);
  near(oxygenSeconds(state), dt);
  step(state, {}, dt);
  assert.equal(state.reason, 'Oxygen depleted');
  near(state.elapsed, 86);
  near(oxygenSeconds(state), 0);
});

test('a moving port reaches its predicted position after three seconds', () => {
  const state = createState();
  const initial = portPosition(state);
  const forecast = portPosition(state, 3);
  assert.ok(Math.hypot(forecast.x - initial.x, forecast.y - initial.y) > 1);
  fly(state, 3);
  const actual = portPosition(state);
  near(actual.x, forecast.x);
  near(actual.y, forecast.y);
});

for (const [passengers, result] of [[1, 'Rescue'], [2, 'Full Rescue'], [0, null]]) {
  test(`a nose-first approach docks with ${passengers} aboard`, () => {
    const state = stationApproach({ passengers });
    fly(state, 0.35);
    assert.equal(state.ended, false, 'The nose alone cannot complete docking');
    fly(state, 2.5);
    assert.equal(state.ended, true);
    assert.equal(state.wreck, undefined);
    if (result) assert.equal(state.result, result);
    else assert.ok(!['Rescue', 'Full Rescue'].includes(state.result));
    assert.ok(state.reason);
    assert.equal(crewCount(state), passengers);
  });
}

for (const [description, setup] of [
  ['stern-first', { heading: 0 }],
  ['side-clipping', { offset: 12 }],
]) {
  test(`gentle ${description} station contact bumps the craft clear`, () => {
    const state = stationApproach(setup);
    fly(state, 2.5);
    assert.equal(state.ended, false);
    assert.ok(state.vx > 0, 'Ship must be pushed away from the port');
    assert.equal(state.wreck, undefined);
  });
}

test('the 23-unit hull clears a 41.4-unit port at 9.2 units off-center and clips just beyond it', () => {
  for (const offset of [9.2, 9.21]) {
    const state = stationApproach({ offset });
    // Isolate lateral clearance from the moving port's angular sweep.
    state.station.angularVelocity = 0;
    state.vy = 0;
    fly(state, 3);
    if (offset === 9.2) assert.equal(state.result, 'Rescue', state.notice);
    else {
      assert.equal(state.ended, false);
      assert.ok(state.vx > 0, 'The hull should bump the port wall');
    }
  }
});

test('striking the station at high speed ends the mission', () => {
  const state = stationApproach({ speed: 65, offset: 45 });
  fly(state, 1.5);
  assert.equal(state.ended, true);
  assert.match(state.reason, /station|impact/i);
  near(Math.hypot(state.wreck.x - state.station.x, state.wreck.y - state.station.y), CONFIG.stationRadius + CONFIG.shipRadius);
});

test('drifting debris moves and a fragment striking the ship ends the run', () => {
  const state = createState();
  assert.ok(state.debris.length >= 2);
  const fragment = state.debris[0];
  Object.assign(fragment, { x: state.x - 40, y: state.y, vx: 45, vy: 0 });
  fly(state, 0.2);
  assert.ok(fragment.x > state.x - 40);
  fly(state, 1);
  assert.equal(state.ended, true);
  assert.match(state.reason, /debris/i);
  near(state.wreck.x, state.x);
  near(state.wreck.y, state.y);
});

test('oxygen depletion and crossing the flight boundary have distinct terminal reasons', () => {
  const empty = createState();
  empty.oxygen = dt / 2;
  fly(empty, 0.1);
  assert.equal(empty.ended, true);
  near(empty.oxygen, 0);
  assert.match(empty.reason, /oxygen/i);
  assert.equal(empty.wreck, undefined);
  const outside = createState();
  outside.x = CONFIG.width - CONFIG.boundaryInset - CONFIG.shipRadius;
  outside.vx = 10;
  step(outside, {}, dt);
  assert.equal(outside.ended, true);
  assert.match(outside.reason, /boundary/i);
  assert.equal(outside.wreck, undefined);
});

test('one lost astronaut leaves a rescue possible; losing the second ends the mission', () => {
  const state = createState();
  state.debris = [];
  Object.assign(state, { x: 160, y: 100, vx: 70, vy: 0 });
  state.astronauts.forEach((person, index) => {
    Object.assign(person, { x: state.x + 30 + index * 80, y: state.y, vx: 0, vy: 0 });
  });
  fly(state, 0.4);
  assert.equal(state.astronauts[0].status, 'dead');
  assert.equal(state.ended, false);
  fly(state, 1.5);
  assert.equal(state.astronauts[1].status, 'dead');
  assert.equal(state.ended, true);
  assert.match(state.reason, /astronaut|crew/i);
});

test('empty fuel still permits coasting, steering, and tether rescue', () => {
  const state = createState();
  state.fuel = 0;
  state.vx = 2;
  const { x, vx, heading } = state;
  fireTether(state);
  fly(state, 2, { up: true });
  assert.equal(crewCount(state), 1);
  near(state.x, x + vx * 2);
  near(state.vx, vx);
  fly(state, 0.25, { right: true, up: true });
  near(state.heading - heading, CONFIG.turnRate * 0.25);
  near(state.vx, vx);
  near(state.vy, 0);
});

test('complete default mission through Space, rotation, thrust, and coast', () => {
  const state = createState();
  fireTether(state);
  fly(state, 1.5);
  assert.equal(crewCount(state), 1);
  const target = state.astronauts[1];
  const aim = Math.atan2(target.y - state.y, target.x - state.x);
  fly(state, -aim / CONFIG.turnRate, { left: true });
  fireTether(state);
  fly(state, 2);
  assert.equal(crewCount(state), 2);
  fly(state, (Math.PI + state.heading) / CONFIG.turnRate, { left: true });
  fly(state, 1.5); // Wait for the rotating opening to enter the return path.
  fly(state, 0.3, { up: true }); // Enter at 10.5 u/s.
  fly(state, 12);
  assert.equal(state.result, 'Full Rescue', state.reason || state.notice);
  assert.ok(state.oxygen > 0 && state.fuel > 0);
});

test('dock speed uses the rotating port’s velocity on both sides of the cutoff', () => {
  const matched = stationApproach({ speed: CONFIG.dockSpeed - 0.002 });
  assert.ok(Math.hypot(matched.vx, matched.vy) > CONFIG.dockSpeed);
  fly(matched, 2);
  assert.equal(matched.result, 'Rescue', matched.reason);

  const opposed = stationApproach({ speed: CONFIG.dockSpeed - 0.05 });
  opposed.vy = -1;
  assert.ok(Math.hypot(opposed.vx, opposed.vy) < CONFIG.dockSpeed);
  fly(opposed, 2);
  assert.ok(opposed.ended);
  assert.match(opposed.reason, /impact|station/i);
  assert.ok(!['Rescue', 'Full Rescue'].includes(opposed.result));
});

test('a drifting port forecast includes translation, rotation and instantaneous velocity', () => {
  const state = createState(2400, 1440);
  const station = state.station;
  Object.assign(station, { vx: 3.5, vy: -2, angle: .31 });
  const { x, y } = station;
  const ahead = portPosition(state, 3);
  const a = station.angle + 3 * station.angularVelocity;
  near(ahead.x, x + 3 * station.vx + CONFIG.stationRadius * Math.cos(a));
  near(ahead.y, y + 3 * station.vy + CONFIG.stationRadius * Math.sin(a));
  near(ahead.vx, station.vx - CONFIG.stationRadius * station.angularVelocity * Math.sin(a));
  near(ahead.vy, station.vy + CONFIG.stationRadius * station.angularVelocity * Math.cos(a));
  state.paused = true;
  fly(state, 2);
  near(station.x, x); near(station.y, y); near(station.angle, .31);
  state.paused = false;
  fly(state, 3);
  const actual = portPosition(state);
  near(actual.x, ahead.x); near(actual.y, ahead.y);
  near(actual.vx, ahead.vx); near(actual.vy, ahead.vy);
});

test('sharing station drift preserves successful docking, gentle bumps and fatal impacts', () => {
  for (const [approach, expected] of [
    [{ speed: 12 }, 'Docked at the station'],
    [{ speed: 12, offset: 26 }, 'Station bump · Align nose with the striped port'],
    [{ speed: 50, offset: 26 }, 'High-speed station impact'],
  ]) {
    const fixed = stationApproach(approach);
    const drifting = structuredClone(fixed);
    const vx = 37, vy = -20;
    drifting.station.vx = vx; drifting.station.vy = vy;
    drifting.vx += vx; drifting.vy += vy;
    fly(fixed, 3); fly(drifting, 3);
    assert.equal(fixed.reason || fixed.notice, expected);
    assert.equal(drifting.reason || drifting.notice, expected);
    near(drifting.elapsed, fixed.elapsed);
    near(drifting.x - drifting.station.x, fixed.x - fixed.station.x);
    near(drifting.y - drifting.station.y, fixed.y - fixed.station.y);
    near(drifting.vx - vx, fixed.vx); near(drifting.vy - vy, fixed.vy);
  }
});

test('the station can strike a stationary vessel between tick endpoints', () => {
  const state = stationApproach();
  state.x = 650; state.y = 360; state.vx = state.vy = 0;
  const clearance = CONFIG.stationRadius + CONFIG.shipRadius + 1;
  Object.assign(state.station, { x: state.x - clearance, y: state.y, vx: 2 * clearance, angularVelocity: 0 });
  step(state, {}, 1);
  assert.equal(state.reason, 'High-speed station impact');
  near(state.wreck.x, 650); near(state.wreck.y, 360);
});
