import test from 'node:test';
import assert from 'node:assert/strict';
import { createMission } from './layouts.js';
import { CONFIG, crewCount, fireTether, step } from './physics.js';

// Recorded key holds, in 1/120-second simulation ticks. Each line ends a leg
// of the route. Space is a single press; coast means all arrows are released.
const routes = [
  [
    'right:1 space coast:172',
    'right:27 space coast:265',
    'right:83 thrust:30 right:3 coast:933',
  ],
  [
    'space coast:324',
    'right:43 space coast:361',
    'right:94 thrust:30 right:5 coast:735',
  ],
  [
    // Pass to one side of the crossing fragment, then brake for both pickups.
    'left:5 thrust:59 coast:434 left:120 thrust:59',
    'left:102 space coast:259',
    'right:72 space coast:67',
    'left:16 thrust:30 right:4 coast:1008',
  ],
  [
    // Intercept the outbound suit first, then return through the nearer one.
    'left:30 thrust:59 coast:79 left:120 thrust:59',
    'right:112 space coast:331',
    'right:104 space coast:273',
    'right:19 thrust:33 coast:284 left:120 thrust:33',
    'left:72 thrust:30 right:1 coast:865',
  ],
];

const keys = { left: { left: true }, right: { right: true }, thrust: { up: true }, coast: {} };

function replay(state, legs) {
  for (const leg of legs) {
    for (const command of leg.split(' ')) {
      if (command === 'space') {
        assert.equal(fireTether(state), true, state.notice);
        continue;
      }
      const [action, duration] = command.split(':');
      for (let tick = 0; tick < Number(duration) && !state.ended; tick++) {
        step(state, keys[action], CONFIG.fixedStep);
      }
    }
  }
  assert.equal(state.result, 'Full Rescue', state.reason || state.notice);
  assert.equal(crewCount(state), 2);
  assert.ok(state.oxygen > 0);
}

for (const [layout, legs] of routes.entries()) {
  const name = createMission({ layout, turn: 0 }).layoutName;
  test(`${name}: both suits return at each quarter-turn, including on retry`, () => {
    for (let turn = 0; turn < 4; turn++) {
      const selection = { layout, turn };
      const first = createMission(selection);
      const startingState = structuredClone(first);
      replay(first, legs);
      const retry = createMission(selection);
      assert.deepEqual(retry, startingState);
      replay(retry, legs);
      assert.deepEqual(retry, first);
    }
  });
}
