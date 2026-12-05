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

function replay(state, legs, expectedCrew = state.astronauts.length) {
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
  const outcome = expectedCrew === state.astronauts.length ? 'Full Rescue' : 'Rescue';
  assert.equal(state.result, outcome, state.reason || state.notice);
  assert.equal(crewCount(state), expectedCrew);
  assert.ok(state.oxygen > 0);
}

// Each higher-level route visits every signal, including the optional ones, before docking.
const campaignFlights = [
  { level: 1, layout: 0, legs: [
    'left:45 thrust:127 coast:226 left:120 thrust:127 right:64 right:1 space coast:124',
    'right:106 thrust:72 coast:460 left:120 thrust:72 left:66 thrust:45 coast:951',
  ] },
  { level: 3, layout: 0, legs: [
    'left:22 thrust:94 coast:156 left:120 thrust:94 right:66 left:1 space coast:62',
    'left:92 thrust:94 coast:339 left:120 thrust:94 right:85 thrust:94 coast:270 left:120 thrust:94 right:80 thrust:94 coast:374 left:120 thrust:94 left:73 right:1 space coast:53',
    'left:114 thrust:59 coast:2 left:120 thrust:59 right:97 thrust:26 coast:1025',
  ] },
  { level: 4, layout: 0, legs: [
    'right:17 thrust:40 coast:322 left:120 thrust:40 right:100 space coast:47',
    'right:53 thrust:40 coast:818 left:120 thrust:40 right:67 space coast:70',
    'right:103 thrust:40 coast:714 left:120 thrust:40 right:68 space coast:103',
    'right:99 thrust:40 coast:569 left:120 thrust:40 right:64 space coast:138',
    'right:95 thrust:40 coast:562 left:120 thrust:40 right:82 left:1 space coast:82',
    'right:120 thrust:31 coast:71 left:120 thrust:31 left:116 thrust:13 coast:1105',
  ] },
  { level: 5, layout: 0, legs: [
    'right:5 thrust:47 coast:552 left:120 thrust:47 right:54 space coast:100',
    'right:84 thrust:47 coast:801 left:120 thrust:47 right:63 space coast:188',
    'right:77 thrust:47 coast:747 left:120 thrust:47 right:61 space coast:228',
    'right:67 thrust:47 coast:890 left:120 thrust:47 right:63 left:1 space coast:51',
    'left:118 thrust:47 coast:921 left:120 thrust:47 right:91 space coast:41',
    'left:41 thrust:22 coast:1 left:120 thrust:22 right:31 thrust:18 left:1 coast:950',
  ] },
  ...routes.map((legs, layout) => ({ level: 2, layout, legs })),
];

for (const { level, layout, legs } of campaignFlights) {
  const name = createMission({ level, layout, turn: 0 }).layoutName;
  test(`Level ${level} / ${name}: all suits return at each quarter-turn, including on retry`, () => {
    for (let turn = 0; turn < 4; turn++) {
      const selection = { level, layout, turn };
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

// Exercise the choice to dock as soon as the quota is met on the two larger maps.
const quotaFlights = [
  { level: 4, legs: [
    'right:19 thrust:40 coast:359 left:120 thrust:40 right:79 right:1 space coast:37',
    'right:73 thrust:40 coast:748 left:120 thrust:40 right:70 space coast:143',
    'right:93 thrust:40 coast:621 left:120 thrust:40 right:103 space coast:77',
    'right:64 thrust:40 coast:646 left:120 thrust:40 right:79 left:1 space coast:48',
    'right:77 thrust:40 coast:552 left:120 thrust:40 left:49 thrust:28 coast:309 left:120 thrust:28 left:99 thrust:13 right:1 coast:1088',
  ] },
  { level: 5, legs: [
    'right:3 thrust:48 coast:496 left:120 thrust:48 right:74 right:1 space coast:41',
    'right:62 thrust:48 coast:827 left:120 thrust:48 right:75 space coast:88',
    'right:68 thrust:48 coast:820 left:120 thrust:48 right:47 space coast:95',
    'right:84 thrust:48 coast:784 left:120 thrust:48 right:91 left:1 space coast:81',
    'right:90 thrust:37 coast:1099 left:120 thrust:37 left:45 thrust:13 right:3 coast:906',
  ] },
];
for (const { level, legs } of quotaFlights) {
  test(`Level ${level}: the crew can dock at quota and leave the optional astronaut in flight`, () => {
    for (let turn = 0; turn < 4; turn++) {
      const state = createMission({ level, layout: 0, turn });
      replay(state, legs, state.quota);
      assert.equal(state.astronauts.filter(person => person.status === 'free').length, 1);
      const retry = createMission({ level, layout: 0, turn });
      replay(retry, legs, retry.quota);
      assert.deepEqual(retry, state);
      if (level === 5) assert.equal(state.astronauts[4].status, 'free');
    }
  });
}
