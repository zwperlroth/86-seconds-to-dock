import test from 'node:test';
import assert from 'node:assert/strict';
import { chooseMission, createMission } from './layouts.js';
import { CONFIG, fireTether, portPosition, step } from './physics.js';

test('independent selections reach all sixteen layouts and orientations', () => {
  const names = new Set();
  for (let layout = 0; layout < 4; layout++) {
    for (let turn = 0; turn < 4; turn++) {
      const draws = [(layout + .5) / 4, (turn + .5) / 4];
      const choice = chooseMission(() => draws.shift());
      assert.deepEqual(choice, { level: 2, layout, turn });
      names.add(createMission(choice).layoutName);
    }
  }
  assert.equal(names.size, 4);
});

const campaignMaps = [
  { level: 1, layout: 0 }, ...[0, 1, 2, 3].map(layout => ({ level: 2, layout })),
  { level: 3, layout: 0 }, { level: 4, layout: 0 }, { level: 5, layout: 0 },
];

function spawns(s) {
  return [
    [s, CONFIG.shipRadius], [s.station, CONFIG.stationRadius],
    ...s.astronauts.map(person => [person, CONFIG.astronautRadius]),
    ...s.debris.map(fragment => [fragment, fragment.radius]),
  ];
}

test('quarter-turns preserve positions, velocities and headings, clear of walls and each other', () => {
  for (const { level, layout } of campaignMaps) {
    const base = createMission({ level, layout, turn: 0 });
    for (let turn = 0; turn < 4; turn++) {
      const rotated = createMission({ level, layout, turn });
      const angle = turn * Math.PI / 2;
      const bodies = spawns(rotated);
      for (const [i, [entity, radius]] of bodies.entries()) {
        const [before] = spawns(base)[i];
        const dx = before.x - base.station.x, dy = before.y - base.station.y;
        const c = Math.cos(angle), s = Math.sin(angle);
        assert.ok(Math.abs(entity.x - base.station.x - (dx*c - dy*s)) < 1e-8);
        assert.ok(Math.abs(entity.y - base.station.y - (dx*s + dy*c)) < 1e-8);
        if ('vx' in entity) {
          assert.ok(Math.abs(entity.vx - (before.vx*c - before.vy*s)) < 1e-8);
          assert.ok(Math.abs(entity.vy - (before.vx*s + before.vy*c)) < 1e-8);
        }
        const edge = CONFIG.boundaryInset + radius;
        assert.ok(entity.x >= edge && entity.x <= rotated.worldWidth - edge);
        assert.ok(entity.y >= edge && entity.y <= rotated.worldHeight - edge);
        for (const [other, otherRadius] of bodies.slice(i + 1)) {
          assert.ok(Math.hypot(entity.x-other.x, entity.y-other.y) > radius + otherRadius);
        }
      }
      assert.equal(rotated.heading, base.heading + angle);
      assert.equal(rotated.station.angle, base.station.angle + angle);
    }
  }
});

test('layout retry restores the entire initial configuration after flight', () => {
  for (let layout = 0; layout < 4; layout++) {
    for (let turn = 0; turn < 4; turn++) {
      const choice = { layout, turn };
      const state = createMission(choice);
      const original = structuredClone(state);
      fireTether(state);
      for (let i=0; i<120; i++) step(state, { right: true, up: true }, CONFIG.fixedStep);
      assert.notDeepEqual(state, original);
      assert.deepEqual(createMission(choice), original);
    }
  }
});

test('the four encounters have their distinct advertised motion', () => {
  function separation(state, seconds) {
    const [a,b] = state.astronauts;
    return Math.hypot(a.x-b.x+(a.vx-b.vx)*seconds, a.y-b.y+(a.vy-b.vy)*seconds);
  }
  const [together, apart, crossing, outbound] =
    Array.from({length: 4}, (_,layout) => createMission({ layout, turn: 0 }));
  assert.ok(Math.abs(separation(together, 6)-separation(together, 0)) < 2);
  assert.ok(separation(apart, 6) > separation(apart, 0) + 30);
  const hazard = crossing.debris[0];
  const target = crossing.astronauts[0];
  assert.ok(hazard.x < crossing.x && hazard.x + hazard.vx*6 > target.x);
  assert.ok(hazard.y > crossing.y && hazard.y < target.y);
  assert.equal(crossing.x, target.x);
  const second = outbound.astronauts[1];
  const dx = second.x - outbound.station.x, dy = second.y - outbound.station.y;
  assert.ok(Math.hypot(dx+second.vx*6, dy+second.vy*6) > Math.hypot(dx,dy) + 20);
});

test('no survivor can be reached by firing a tether from launch', () => {
  const shotDuration = CONFIG.tetherRange / CONFIG.tetherSpeed;
  const shotTicks = Math.ceil(shotDuration / CONFIG.fixedStep) +
    Math.ceil(CONFIG.tetherRange / CONFIG.retractSpeed / CONFIG.fixedStep) + 1;
  for (const { level, layout } of campaignMaps) {
    for (let turn = 0; turn < 4; turn++) {
      const state = createMission({ level, layout, turn });
      for (const person of state.astronauts) {
        const distance = Math.hypot(person.x - state.x, person.y - state.y);
        // Even turning toward the suit and allowing it to drift toward the
        // ship for the whole extension leaves the moving tip out of reach.
        const closingDistance = Math.hypot(person.vx, person.vy) * shotDuration;
        const reach = CONFIG.noseOffset + CONFIG.tetherRange + CONFIG.astronautRadius;
        assert.ok(distance >= 135 && distance - closingDistance > reach);
      }
      fireTether(state);
      for (let tick = 0; tick < shotTicks; tick++) step(state, {}, CONFIG.fixedStep);
      assert.equal(state.tether.phase, 'idle');
      assert.equal(state.notice, 'Tether missed');
    }
  }
});

test('half the encounter draws put the two suits on opposite sides of the station', () => {
  const split = Array.from({ length: 4 }, (_,layout) => createMission({ layout, turn: 0 }))
    .filter(({ station, astronauts: [a,b] }) => {
      const dot = (a.x - station.x) * (b.x - station.x) + (a.y - station.y) * (b.y - station.y);
      return dot < 0 && Math.hypot(a.x-b.x, a.y-b.y) >= 330;
    });
  assert.equal(split.length, 2);
});

test('every mission starts with at least 250 units of open space between the suits', () => {
  for (const { level, layout } of campaignMaps) {
    for (let turn = 0; turn < 4; turn++) {
      const { astronauts, layoutName } = createMission({ level, layout, turn });
      for (const [i, a] of astronauts.entries()) {
        for (const b of astronauts.slice(i + 1)) {
          const gap = Math.hypot(a.x - b.x, a.y - b.y) - 2 * CONFIG.astronautRadius;
          assert.ok(gap >= 250, `${layoutName} at ${turn * 90}° leaves ${gap} units`);
        }
      }
    }
  }
});

test('Long Range spans the expanded sector, with the station central and the vessel on a flank', () => {
  for (let turn = 0; turn < 4; turn++) {
    const mission = createMission({ level: 5, layout: 0, turn });
    assert.equal(mission.worldWidth, 2400);
    assert.equal(mission.worldHeight, 1440);
    assert.equal(mission.station.x, mission.worldWidth / 2);
    assert.equal(mission.station.y, mission.worldHeight / 2);
    assert.ok(Math.hypot(mission.x - mission.station.x, mission.y - mission.station.y) > 600);
    assert.ok(mission.astronauts.some(suit => Math.hypot(suit.x - mission.x, suit.y - mission.y) > 1000));
  }
});

test('only Long Range drifts, bringing the port close to EVA 5 within the oxygen window', () => {
  for (const { level, layout } of campaignMaps) {
    const base = createMission({ level, layout, turn: 0 }).station;
    for (let turn = 0; turn < 4; turn++) {
      const state = createMission({ level, layout, turn });
      const station = state.station;
      if (level < 5) {
        assert.equal(Math.hypot(station.vx, station.vy), 0);
        continue;
      }
      const angle = turn * Math.PI / 2;
      assert.ok(Math.abs(station.vx - (base.vx * Math.cos(angle) - base.vy * Math.sin(angle))) < 1e-8);
      assert.ok(Math.abs(station.vy - (base.vx * Math.sin(angle) + base.vy * Math.cos(angle))) < 1e-8);

      // A straight drift stays inside the convex arena if both endpoints clear its walls.
      const margin = CONFIG.stationRadius + CONFIG.boundaryInset;
      for (const t of [0, CONFIG.oxygenCapacity]) {
        const x = station.x + t * station.vx, y = station.y + t * station.vy;
        assert.ok(x > margin && x < state.worldWidth - margin);
        assert.ok(y > margin && y < state.worldHeight - margin);
      }
      const latePickup = 65;
      const suit = state.astronauts[4];
      const aim = portPosition(state, latePickup);
      assert.ok(Math.hypot(suit.x + latePickup * suit.vx - aim.x,
        suit.y + latePickup * suit.vy - aim.y) < CONFIG.tetherRange);
    }
  }
});
