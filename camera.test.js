import test from 'node:test';
import assert from 'node:assert/strict';
import { flightCamera, drawDeepSpace, drawNavigation, drawStationCourse, drawSurveyLabels, INTRO_SECONDS } from './camera.js';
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

test('tracked vessel stays centered through coasting, turns, and travel beyond the surveyed sector', () => {
  for (const [x, y, heading] of [[-3500, -900, 0], [6365, 4405, 2], [600, 702, Math.PI]]) {
    const camera = flightCamera({ ...state, x, y, heading }, 86);
    assert.equal(camera.x, x); assert.equal(camera.y, y);
    assert.ok(CONFIG.width / camera.zoom >= 650 && CONFIG.width / camera.zoom <= 720);
  }
});

function sampleSky(camera, flight = state) {
  const stars = {};
  const ctx = {
    save() {}, restore() {}, createRadialGradient: () => ({addColorStop() {}}),
    fillRect(x, y, w, h) {
      if (w === h && w < 4) (stars[this.fillStyle] ||= []).push([x, y]);
    },
  };
  drawDeepSpace(ctx, flight, camera);
  return stars;
}

test('the same stars persist while near, middle, and far layers move at distinct rates', () => {
  const camera = flightCamera(state);
  const before = sampleSky(camera), after = sampleSky({...camera, x: camera.x + 12});
  assert.deepEqual(before, sampleSky(camera), 'retrying reproduces the background');
  const drifts = [];
  for (const color of Object.keys(before)) {
    const p = before[color].find(([x, y]) => x > 50 && x < 950 && y > 10 && y < 590);
    const moved = after[color].find(q => q[1] === p[1] && Math.abs(q[0] - p[0]) < 20);
    assert.ok(moved);
    drifts.push(p[0] - moved[0]);
  }
  assert.equal(drifts.length, 3);
  assert.ok(drifts[0] > 0 && drifts[0] < drifts[1] && drifts[1] < drifts[2]);
  assert.ok(12 * camera.zoom > drifts[2], 'foreground stars move more slowly than a nearby object');
});

test('preview centers the sector first, then follows a drifting station into the close-up', () => {
  const flight = {...state, station: {x: 1170, y: 700, vx: 3, vy: 1}};
  assert.deepEqual(flightCamera(flight, 0), flightCamera(state, 0));
  const closeUp = flightCamera(flight, 2.8);
  assert.equal(closeUp.x, flight.station.x);
  assert.equal(closeUp.y, flight.station.y);
  assert.deepEqual(sampleSky(closeUp, state), sampleSky(closeUp, flight),
    'star positions only respond to camera travel');
});

test('survey annotations start at full contrast in compact and wide sectors', () => {
  for (const [worldWidth, worldHeight] of [[1000, 600], [2400, 1440]]) {
    const flight = {...state, worldWidth, worldHeight, astronauts: [{x: 650,y: 210}],
      station: {x: worldWidth / 2, y: worldHeight / 2, vx: 0, vy: 0}};
    const labels = [];
    const ctx = {save() {}, restore() {}, measureText: text => ({width:text.length * 6}),
      beginPath() {}, moveTo() {}, lineTo() {}, stroke() {}, fillRect() {},
      fillText(text) {labels.push([text, this.globalAlpha]);}};
    drawSurveyLabels(ctx, flight, flightCamera(flight, 0));
    assert.deepEqual(labels, [['STATION', 1], ['YOUR VESSEL', 1], ['EVA 1', 1]]);
  }
});

test('drift course projects actual remaining motion to a consistent chart position', () => {
  const lines = [];
  const ctx = {save() {},restore() {},setLineDash() {},beginPath() {},moveTo() {},stroke() {},
    lineTo(x,y) {lines.push([x,y]);}};
  drawStationCourse(ctx, {vx: 4, vy: -2}, 100, 60, .5, 60);
  assert.deepEqual(lines[0], [220,0]);
  lines.length = 0;
  drawStationCourse(ctx, {vx: 4, vy: -2}, 130, 45, .5, 45);
  assert.deepEqual(lines[0], [220,0]);
  lines.length = 0;
  drawStationCourse(ctx, {vx: 0, vy: 0}, 100, 60, .5, 60);
  assert.deepEqual(lines, []);
});

test('navigation chart fits the vessel, camera view, rescue targets and station course in open space', () => {
  const flight = { ...state, x: -8000, y: -3000, heading: 0, oxygen: 80,
    station: { x: 400, y: 1500, vx: 40, vy: 10, angle: 0 },
    astronauts: [{x: 4100, y: -5100, status: 'free'}, {x: 5200, y: 3200, status: 'reeling'},
      {x: 1e10, y: 1e10, status: 'dead'}],
  };
  const arcs = [], ship = [], chartRects = [], course = [];
  const ctx = {
    save() {}, restore() {}, beginPath() {}, rect() {}, clip() {}, setLineDash() {},
    rotate() {}, moveTo() {}, stroke() {}, fill() {}, fillText() {}, closePath() {},
    fillRect() {}, strokeRect(...r) {chartRects.push(r);},
    translate(x,y) {ship.push([x,y]);}, arc(x,y,r) {arcs.push([x,y,r]);},
    lineTo(x,y) {if (this.strokeStyle === '#8dd2c3') course.push([x,y]);},
  };
  drawNavigation(ctx, flight, flightCamera(flight));
  const [, viewport, inner] = chartRects;
  const [x,y,w,h] = inner;
  assert.equal(arcs.length, 3, 'station and two live rescue targets');
  assert.ok(arcs[0][2] >= 3, 'station icon remains legible at large distances');
  const [vx,vy,vw,vh] = viewport;
  for (const [px,py] of [...arcs, ...ship, course[0], [vx,vy], [vx+vw,vy+vh]]) {
    assert.ok(px >= x && px <= x+w && py >= y && py <= y+h);
  }
  assert.ok(ship[0][0] < arcs[0][0] && arcs[0][0] < arcs[1][0]);
  assert.ok(course[0][0] > arcs[0][0] && course[0][1] > arcs[0][1]);
  assert.ok(arcs[2][0] - ship[0][0] > w / 2, 'lost suits do not compress the chart');
});
