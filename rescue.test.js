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

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

test('Space from the practice setup latches, reels visibly, then boards at the hatch', () => {
  const state = createState();
  const person = state.astronaut;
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
  assert.equal(state.oxygen, 100);
});

test('fast ships can rescue an astronaut on a nearly matched velocity vector', () => {
  const state = createState();
  state.vx = 110;
  state.vy = -25;
  state.astronaut.vx = 112;
  state.astronaut.vy = -25;
  fireTether(state);
  coastUntil(state, () => state.astronaut.status === 'boarded', 'Matched velocities should allow pickup');
});

test('a head-on shot retracts with a speed warning while the astronaut is still alive', () => {
  const state = createState();
  state.vx = 70;
  state.astronaut.vx = -70;
  fireTether(state);
  coastUntil(state, () => state.tether.phase === 'retracting', 'Expected an overspeed release');
  assert.equal(state.notice, 'Too fast to latch');
  assert.equal(state.astronaut.status, 'free');
  assert.equal(state.ended, false);
  assert.ok(distance(state, state.astronaut) > CONFIG.shipRadius);
});

test('a shot aimed away misses, returns to the nose, and can be fired again', () => {
  const state = createState();
  state.heading = Math.PI / 2;
  fireTether(state);
  coastUntil(state, () => state.tether.phase === 'retracting', 'Miss failed to retract');
  assert.equal(state.astronaut.status, 'free');
  coastUntil(state, () => state.tether.phase === 'idle', 'Miss did not reset');
  state.heading = 0;
  fireTether(state);
  coastUntil(state, () => state.astronaut.status === 'boarded', 'Second shot failed');
});

test('gentle direct hull contact pushes a freely drifting astronaut', () => {
  const state = createState();
  state.vx = 6;
  state.astronaut.x = state.x + 18;
  state.astronaut.vx = 0;
  coastUntil(state, () => state.astronaut.vx > 0, 'No nudge on gentle contact');
  assert.equal(state.astronaut.status, 'free');
  assert.equal(state.ended, false);
  assert.equal(state.tether.phase, 'idle');
});

test('a hard direct hull impact is fatal without firing a tether', () => {
  const state = createState();
  state.vx = 100;
  coastUntil(state, () => state.astronaut.status === 'dead', 'Expected fatal hull impact');
  assert.equal(state.tether.phase, 'idle');
  assert.equal(state.ended, true);
});

test('a target initially on the firing line can drift clear before the tip arrives', () => {
  const state = createState();
  state.astronaut.x = nose(state).x + 50;
  state.astronaut.vx = 0;
  state.astronaut.vy = 17;
  fireTether(state);
  coastUntil(state, () => state.tether.phase === 'retracting', 'The moving tip should miss');
  assert.equal(state.astronaut.status, 'free');
  const shipLength = CONFIG.noseOffset + CONFIG.shipRadius;
  assert.ok(Math.abs(distance(nose(state), tetherTip(state)) - 3 * shipLength) < 1e-8);
});

test('a crossing between ticks hits the moving tip even with both endpoints clear', () => {
  const state = createState();
  const hatch = nose(state);
  state.astronaut.x = hatch.x + 25;
  state.astronaut.y = hatch.y - 260;
  state.astronaut.vx = 0;
  // Cross the firing line halfway through tick 25, outside the hull.
  state.astronaut.vy = 260 / (24.5 * CONFIG.fixedStep);
  fireTether(state);
  coastUntil(state, () => state.tether.phase === 'retracting', 'Swept tip contact was lost');
  assert.equal(state.notice, 'Too fast to latch');
  assert.equal(state.astronaut.status, 'free');
});
