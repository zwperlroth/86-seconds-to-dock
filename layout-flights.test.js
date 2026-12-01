import test from 'node:test';
import assert from 'node:assert/strict';
import { createMission } from './layouts.js';
import { CONFIG, crewCount, fireTether, step } from './physics.js';

// Recorded key holds, in 1/120-second simulation ticks. Each line ends a leg
// of the route. Space is a single press; coast means all arrows are released.
const routes = [
  [
    'left:43 thrust:79 coast:241 left:120 thrust:79',
    'right:50 space coast:120',
    'right:112 thrust:79 coast:405 left:120 thrust:79',
    'left:110 space coast:117',
    'right:99 thrust:37 coast:540 left:120 thrust:37',
    'right:69 thrust:24 right:6 coast:910',
  ],
  [
    'left:6 thrust:48 coast:515 left:120 thrust:48',
    'right:104 right:1 space coast:249',
    'left:97 thrust:48 coast:1312 left:120 thrust:48',
    'left:116 left:1 space coast:312',
    'right:106 thrust:37 coast:572 left:120 thrust:37',
    'right:80 thrust:22 right:7 coast:955',
  ],
  [
    // Pass east of the crossing debris, then swing south of the station for suit two.
    'left:8 thrust:55 coast:487 left:120 thrust:55',
    'left:34 space coast:138',
    'left:33 thrust:55 coast:1093 left:120 thrust:55',
    'right:117 left:1 space coast:43',
    'left:117 thrust:37 coast:1344 left:120 thrust:37',
    'right:26 thrust:26 right:15 coast:817',
  ],
  [
    'left:12 thrust:55 coast:593 left:120 thrust:55',
    'right:112 right:3 space coast:142',
    'left:104 thrust:55 coast:1176 left:120 thrust:55',
    'left:80 space coast:102',
    'right:41 thrust:37 coast:318 left:120 thrust:37',
    'left:108 thrust:26 right:3 coast:891',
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
