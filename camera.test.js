import test from 'node:test';
import assert from 'node:assert/strict';
import { flightCamera, drawDeepSpace, INTRO_SECONDS } from './camera.js';
import { CONFIG } from './physics.js';

const state = {
  worldWidth: 2400, worldHeight: 1440,
  station: { x: 1200, y: 720 }, x: 560, y: 720,
};

test('overview contains the whole map, then zooms on the station and pans at locked zoom', () => {
  const overview = flightCamera(state, 0);
  assert.equal(overview.x, state.station.x);
  assert.equal(overview.y, state.station.y);
  assert.ok(overview.zoom * state.worldWidth < CONFIG.width);
  assert.ok(overview.zoom * state.worldHeight < CONFIG.height);
  const frames = Array.from({ length: 481 }, (_, i) => flightCamera(state, INTRO_SECONDS * i / 480));
  const final = frames.at(-1);
  const portHold = frames.find(frame => frame.zoom === final.zoom && frame.x === state.station.x);
  assert.ok(portHold, 'the station fills the frame before the camera travels');
  for (const [i, frame] of frames.entries()) {
    if (frame.x !== state.station.x) assert.equal(frame.zoom, final.zoom);
    if (i) assert.ok(frame.x <= frames[i-1].x && frame.zoom >= frames[i-1].zoom);
  }
  assert.equal(final.x, state.x);
  assert.equal(final.y, state.y);
});

test('tracked vessel stays centered through coasting, turns, and approaches to every edge', () => {
  for (const [x, y, heading] of [[35, 35, 0], [2365, 1405, 2], [600, 702, Math.PI]]) {
    const camera = flightCamera({ ...state, x, y, heading }, 86);
    assert.equal(camera.x, x); assert.equal(camera.y, y);
    assert.ok(CONFIG.width / camera.zoom >= 650 && CONFIG.width / camera.zoom <= 720);
  }
});

function sampleSky(camera) {
  const stars = {}, border = [];
  const ctx = {
    save() {}, restore() {}, createRadialGradient: () => ({addColorStop() {}}),
    beginPath() {}, rect() {}, fill() {}, moveTo() {}, lineTo() {}, stroke() {},
    fillRect(x, y, w, h) {
      if (w === h && w < 4) (stars[this.fillStyle] ||= []).push([x, y]);
    },
    strokeRect(x, y, w, h) { border.push([x, y, w, h]); },
  };
  drawDeepSpace(ctx, state, camera);
  return { stars, border };
}

test('the same stars persist while near, middle, and far layers move at distinct rates', () => {
  const camera = flightCamera(state);
  const before = sampleSky(camera), after = sampleSky({...camera, x: camera.x + 12});
  assert.deepEqual(before, sampleSky(camera), 'retrying reproduces the background');
  const drifts = [];
  for (const color of Object.keys(before.stars)) {
    const p = before.stars[color].find(([x, y]) => x > 50 && x < 950 && y > 10 && y < 590);
    const moved = after.stars[color].find(q => q[1] === p[1] && Math.abs(q[0] - p[0]) < 20);
    assert.ok(moved);
    drifts.push(p[0] - moved[0]);
  }
  assert.equal(drifts.length, 3);
  assert.ok(drifts[0] > 0 && drifts[0] < drifts[1] && drifts[1] < drifts[2]);
  const edgeTravel = before.border[0][0] - after.border[0][0];
  assert.equal(edgeTravel, 12 * camera.zoom);
  assert.ok(edgeTravel > drifts[2], 'boundary moves with the world geometry');
});
