import test from 'node:test';
import assert from 'node:assert/strict';
import { createMission } from './layouts.js';
import { CONFIG, crewCount, fireTether, step } from './physics.js';

// Recorded key holds, in 1/120-second simulation ticks. Each line ends a leg
// of the route. Space is a single press; coast means all arrows are released.
const routes = [
  [
    'left:40 thrust:144 coast:151 left:120 thrust:144',
    'right:59 space coast:217',
    'right:93 thrust:144 coast:397 left:120 thrust:144',
    'left:86 space coast:117',
    'right:76 thrust:69 coast:579 left:120 thrust:69',
    'right:80 thrust:41 right:3 coast:1015',
  ],
  [
    'left:13 thrust:106 coast:344 left:120 thrust:106',
    'left:110 space coast:192',
    'left:115 thrust:106 coast:977 left:120 thrust:106',
    'right:109 space coast:249',
    'left:112 thrust:69 coast:513 left:120 thrust:69',
    'right:72 thrust:38 right:5 coast:1034',
  ],
  [
    // Pass east of the crossing debris, then swing south of the station for suit two.
    'left:16 thrust:103 coast:587 left:120 thrust:103',
    'left:29 space coast:400',
    'left:33 thrust:103 coast:1163 left:120 thrust:103',
    'left:77 space coast:256',
    'right:71 thrust:69 coast:1208 left:120 thrust:69',
    'right:43 thrust:38 right:10 coast:1041',
  ],
  [
    'left:12 thrust:93 coast:545 left:120 thrust:93',
    'right:117 space coast:220',
    'left:107 thrust:93 coast:1000 left:120 thrust:93',
    'left:96 space coast:292',
    'right:38 thrust:69 coast:269 left:120 thrust:69',
    'left:93 thrust:45 right:9 coast:964',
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
