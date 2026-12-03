import test from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG, createState, fireTether, nose, step, tetherTip } from './physics.js';

function coastUntil(state, condition, description) {
  for (let tick = 0; tick < 4 / CONFIG.fixedStep; tick++) {
    if (condition()) return;
    step(state, {}, CONFIG.fixedStep);
  }
  assert.fail(description);
}

// Keep the established single-target maneuvers in an unobstructed test lane.
function rescueFixture() {
  const state = createState();
  Object.assign(state, { x: 350, y: 300, heading: 0, vx: 0, vy: 0 });
  Object.assign(state.station, { x: 800, y: 470 });
  Object.assign(state.astronauts[0], { x: 390, y: 300, vx: 2, vy: 0 });
  Object.assign(state.astronauts[1], { x: 100, y: 500, vx: 0, vy: 0 });
  state.debris = [];
  return state;
}

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

test('Space on an aligned target latches, reels visibly, then boards at the hatch', () => {
  const state = rescueFixture();
  const person = state.astronauts[0];
  fireTether(state);
  assert.equal(state.tether.phase, 'extending');
  assert.equal(distance(tetherTip(state), nose(state)), 0);
  assert.equal(person.status, 'free');
  coastUntil(state, () => person.status === 'reeling', 'Practice shot never latched');

  const latchedDistance = distance(person, nose(state));
  step(state, {}, CONFIG.fixedStep);
  assert.equal(person.status, 'reeling');
  assert.ok(distance(person, nose(state)) < latchedDistance);
  assert.ok(distance(person, nose(state)) > 0);
  coastUntil(state, () => person.status === 'boarded', 'Astronaut never boarded');
  assert.equal(state.tether.phase, 'idle');
  assert.ok(state.oxygen < 86);
});

test('fast ships can rescue an astronaut on a nearly matched velocity vector', () => {
  const state = rescueFixture();
  state.vx = 110;
  state.vy = -25;
  state.astronauts[0].vx = 112;
  state.astronauts[0].vy = -25;
  fireTether(state);
  coastUntil(state, () => state.astronauts[0].status === 'boarded', 'Matched velocities should allow pickup');
});

test('a head-on shot retracts with a speed warning while the astronaut is still alive', () => {
  const state = rescueFixture();
  state.vx = 70;
  state.astronauts[0].vx = -70;
  fireTether(state);
  coastUntil(state, () => state.tether.phase === 'retracting', 'Expected an overspeed release');
  assert.equal(state.notice, 'Too fast to latch');
  assert.equal(state.astronauts[0].impact, undefined);
  assert.equal(state.astronauts[0].status, 'free');
  assert.equal(state.ended, false);
  assert.ok(distance(state, state.astronauts[0]) > CONFIG.shipRadius);
});

test('a shot aimed away misses, returns to the nose, and can be fired again', () => {
  const state = rescueFixture();
  state.heading = Math.PI / 2;
  fireTether(state);
  coastUntil(state, () => state.tether.phase === 'retracting', 'Miss failed to retract');
  assert.equal(state.astronauts[0].status, 'free');
  coastUntil(state, () => state.tether.phase === 'idle', 'Miss did not reset');
  state.heading = 0;
  fireTether(state);
  coastUntil(state, () => state.astronauts[0].status === 'boarded', 'Second shot failed');
});

test('gentle direct hull contact pushes a freely drifting astronaut', () => {
  const state = rescueFixture();
  state.vx = 6;
  state.astronauts[0].x = state.x + 18;
  state.astronauts[0].vx = 0;
  coastUntil(state, () => state.astronauts[0].vx > 0, 'No nudge on gentle contact');
  assert.equal(state.astronauts[0].status, 'free');
  assert.equal(state.ended, false);
  assert.equal(state.tether.phase, 'idle');
  assert.equal(state.astronauts[0].impact, undefined);
});

test('a hard direct hull impact is fatal without firing a tether', () => {
  const state = rescueFixture();
  state.vx = 100;
  const target = state.astronauts[0];
  const initialX = target.x;
  coastUntil(state, () => state.astronauts[0].status === 'dead', 'Expected fatal hull impact');
  assert.equal(state.tether.phase, 'idle');
  assert.equal(state.ended, false);
  const impact = target.impact;
  assert.ok(impact.time > state.elapsed - CONFIG.fixedStep && impact.time <= state.elapsed);
  assert.ok(Math.abs(impact.x - (initialX + target.vx * impact.time)) < 1e-8);
  assert.equal(impact.heading, 0);
  assert.equal(state.astronauts[1].impact, undefined);
  step(state, {}, CONFIG.fixedStep);
  assert.equal(target.impact, impact, 'The burst is emitted only on first contact');
});

test('a target initially on the firing line can drift clear before the tip arrives', () => {
  const state = rescueFixture();
  state.astronauts[0].x = nose(state).x + 50;
  state.astronauts[0].vx = 0;
  // Cross well beyond the enlarged suit's radius before the tip arrives.
  state.astronauts[0].vy = 3.4 * CONFIG.astronautRadius;
  fireTether(state);
  coastUntil(state, () => state.tether.phase === 'retracting', 'The moving tip should miss');
  assert.equal(state.notice, 'Tether missed');
  assert.equal(state.astronauts[0].status, 'free');
  const shipLength = CONFIG.noseOffset + CONFIG.shipRadius;
  assert.ok(Math.abs(distance(nose(state), tetherTip(state)) - 3 * shipLength) < 1e-8);
});

test('a crossing between ticks hits the moving tip even with both endpoints clear', () => {
  const state = rescueFixture();
  const hatch = nose(state);
  state.astronauts[0].x = hatch.x + 25;
  state.astronauts[0].y = hatch.y - 260;
  state.astronauts[0].vx = 0;
  // Cross the firing line halfway through tick 25, outside the hull.
  state.astronauts[0].vy = 260 / (24.5 * CONFIG.fixedStep);
  fireTether(state);
  coastUntil(state, () => state.tether.phase === 'retracting', 'Swept tip contact was lost');
  assert.equal(state.notice, 'Too fast to latch');
  assert.equal(state.astronauts[0].status, 'free');
});

test('the tether catches the enlarged suit at 12 units off-axis and misses at 12.5', () => {
  for (const offset of [12, 12.5]) {
    const state = rescueFixture();
    const person = state.astronauts[0];
    Object.assign(person, { x: nose(state).x + 45, y: state.y + offset, vx: 0, vy: 0 });
    fireTether(state);
    coastUntil(state, () => state.tether.phase !== 'extending', 'Shot did not resolve');
    assert.equal(person.status, offset === 12 ? 'reeling' : 'free');
    assert.equal(state.tether.phase, offset === 12 ? 'reeling' : 'retracting');
  }
});
