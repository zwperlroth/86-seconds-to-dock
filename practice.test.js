import test from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG, crewCount, fireTether, oxygenSeconds, portPosition, togglePause } from './physics.js';
import { createPractice, stepPractice, tutorialGuide } from './practice.js';

function fly(s, seconds, input = {}) {
  for (let i = 0; i < Math.round(seconds / CONFIG.fixedStep); i++) {
    stepPractice(s, input, CONFIG.fixedStep);
  }
}

function flyThroughBrake(s) {
  fly(s, 0.2, { up: true });
  assert.equal(s.practice.stage, 'coast');
  fly(s, 1.25);
  assert.equal(s.practice.stage, 'brake');
  fly(s, 1, { left: true });
  assert.equal(s.practice.stage, 'brake', 'Turning without thrust does not brake');
  fly(s, 0.2, { up: true });
  assert.equal(s.practice.stage, 'latch');
}

test('a pilot flies every practice step with the normal flight, rescue, and docking controls', () => {
  const s = createPractice();
  assert.equal(s.astronauts.length, 1);
  assert.equal(s.debris.length, 0);
  assert.ok(Math.hypot(s.x - s.astronauts[0].x, s.y - s.astronauts[0].y) >
    CONFIG.noseOffset + CONFIG.tetherRange + CONFIG.astronautRadius);
  assert.match(tutorialGuide(s, true).title, /Survey/);
  assert.match(tutorialGuide(s).text, /centered/);
  fly(s, 0.25);
  assert.equal(s.practice.stage, 'thrust');
  flyThroughBrake(s);
  fly(s, 34 * CONFIG.fixedStep, { up: true });
  fly(s, 7);
  fireTether(s);
  assert.equal(s.practice.stage, 'latch', 'Firing alone has not caught anyone');
  fly(s, 0.6);
  assert.equal(s.astronauts[0].status, 'reeling');
  assert.equal(s.practice.stage, 'dock');
  for (let tick = 0; tick < 500 && s.tether.phase === 'reeling'; tick++) fly(s, CONFIG.fixedStep);
  assert.equal(crewCount(s), 1);
  assert.match(tutorialGuide(s).title, /Intercept the station/);
  fly(s, 3);
  assert.match(tutorialGuide(s).title, /Dock nose-first/);
  assert.match(tutorialGuide(s).text, /three-second ring/);
  fly(s, 14);
  assert.equal(s.result, 'Tutorial complete', s.reason || s.notice);
  assert.equal(s.practice.stage, 'complete');
  assert.equal(s.oxygen, CONFIG.oxygenCapacity);
  assert.equal(s.fuel, CONFIG.fuelCapacity);
  assert.equal(oxygenSeconds(s), Infinity);
});

test('a pilot can fire on entering practice, miss, then shoot again after retraction', () => {
  const s = createPractice();
  assert.ok(fireTether(s));
  fly(s, 0.1);
  assert.equal(s.tether.phase, 'extending');
  assert.ok(s.tether.length > 0);
  fly(s, CONFIG.tetherRange / CONFIG.tetherSpeed + CONFIG.tetherRange / CONFIG.retractSpeed);
  assert.equal(s.notice, 'Tether missed');
  assert.equal(s.tether.phase, 'idle');
  assert.equal(s.practice.stage, 'thrust');
  assert.ok(fireTether(s));
});

test('an interception before the brake lesson reels the astronaut aboard and prompts docking', () => {
  const s = createPractice();
  fly(s, 1, { left: true });
  fly(s, 0.2, { up: true });
  fly(s, 5);
  assert.equal(s.practice.stage, 'brake');
  assert.ok(fireTether(s));
  fly(s, 0.6);
  assert.equal(s.astronauts[0].status, 'reeling');
  assert.equal(s.practice.stage, 'dock');
  fly(s, 4);
  assert.equal(crewCount(s), 1);
  assert.equal(s.practice.stage, 'dock');
});

test('practice pause freezes a mid-shot including port, astronaut, fuel, and lesson; repeat starts clean', () => {
  const s = createPractice();
  const first = structuredClone(s);
  flyThroughBrake(s);
  fireTether(s);
  fly(s, 0.1);
  assert.equal(s.tether.phase, 'extending');
  assert.ok(s.tether.length > 0);
  togglePause(s);
  const frozen = structuredClone(s);
  fly(s, 10, { up: true, left: true });
  assert.deepEqual(s, frozen);
  togglePause(s);
  fly(s, 0.1);
  assert.notEqual(s.tether.length, frozen.tether.length);
  assert.deepEqual(createPractice(), first);
});

test('the untimed tutorial keeps its station inside the map and predicts its final drift correctly', () => {
  const s = createPractice();
  const first = structuredClone(s);
  fly(s, 1);
  assert.ok(s.station.x > first.station.x);
  fly(s, 97);
  const prediction = portPosition(s, 3);
  fly(s, 3);
  const actual = portPosition(s);
  assert.ok(Math.hypot(prediction.x - actual.x, prediction.y - actual.y) < 1e-7);
  assert.equal(s.station.vx, 0);
  const restingX = s.station.x;
  fly(s, 120);
  assert.equal(s.station.x, restingX);
  assert.ok(s.station.x + CONFIG.stationRadius < s.worldWidth - CONFIG.boundaryInset);
  assert.ok(!s.ended);
  assert.notEqual(s.station.angle, first.station.angle);
  assert.notEqual(s.astronauts[0].x, first.astronauts[0].x);
  assert.equal(s.oxygen, first.oxygen);
  assert.equal(s.practice.stage, 'thrust');
});

test('interception guidance teaches approach, relative speed, aim, reeling and docking in context', () => {
  const s = createPractice();
  flyThroughBrake(s);
  assert.match(tutorialGuide(s).title, /Approach/);
  const suit = s.astronauts[0];
  suit.x = s.x - CONFIG.tetherRange;
  suit.vx = s.vx + CONFIG.latchSpeed + 1;
  assert.match(tutorialGuide(s).title, /Match the drift/);
  suit.vx = s.vx;
  assert.match(tutorialGuide(s).title, /Fire the tether/);
  assert.ok(fireTether(s));
  fly(s, 0.6);
  assert.match(tutorialGuide(s).text, /reels in/);
  fly(s, 4);
  assert.match(tutorialGuide(s).title, /Intercept the station/);
});
