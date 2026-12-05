import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, isUnlocked, completedLevels, loadBest, recordReturn } from './campaign.js';
import { createMission } from './layouts.js';
import { step, CONFIG } from './physics.js';

test('playtest opens every valid level; sequential mode requires all preceding clears', () => {
  const ids = LEVELS.map(level => level.id);
  for (const id of ids) {
    assert.equal(isUnlocked(id, [], true), true);
    assert.equal(isUnlocked(id, [], false), id === 1);
    assert.equal(isUnlocked(id, ids.slice(0, id - 1), false), true);
  }
  assert.equal(isUnlocked(5, [4], false), false);
  assert.equal(isUnlocked(6, ids, true), false);
  assert.deepEqual(completedLevels({1:1, 2:1, 3:2, 4:2, 5:3}), [1,3,4]);
});

test('only returned survivors advance the stored best, including a partial rescue', t => {
  let saved = '{"4":9,"1":-1,"foo":"oops"}';
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable:true, value:{
    getItem: () => saved,
    setItem: (_, value) => { saved = value; },
  }});
  t.after(() => {
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor);
    else delete globalThis.localStorage;
  });
  const best = loadBest();
  assert.deepEqual(best, {});
  recordReturn(best, 5, 3);
  assert.deepEqual(completedLevels(loadBest()), []);
  recordReturn(best, 5, 4);
  recordReturn(best, 5, 1);
  assert.deepEqual(loadBest(), {5:4});
  assert.deepEqual(completedLevels(best), [5]);
  saved = 'broken';
  assert.deepEqual(loadBest(), {});
});

test('each engine delivers its rated acceleration and consumes its specified full-burn budget', () => {
  for (const level of LEVELS) {
    const state = createMission({ level:level.id, layout:0, turn:0 });
    state.heading = 0;
    // Isolate the tank from the flight boundary and drifting hazards.
    for (let tick = 0; tick < Math.round(level.burnSeconds / CONFIG.fixedStep); tick++) {
      state.x = 750; state.y = 300;
      state.debris = [];
      step(state, {up:true}, CONFIG.fixedStep);
      if (tick === 0) assert.equal(state.ax, level.thrust);
    }
    assert.ok(state.fuel < 1e-8);
    assert.ok(Math.abs(state.vx - level.thrust * level.burnSeconds) < 1e-7);
    assert.ok(Math.abs(state.oxygen - (86 - level.burnSeconds)) < 1e-7);
  }
});
