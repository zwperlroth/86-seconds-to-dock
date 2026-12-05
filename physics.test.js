import test from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG, createState, step, togglePause, acceleration } from './physics.js';
const near = (a,b) => assert.ok(Math.abs(a-b)<1e-8, `${a} != ${b}`);
// Isolate the upper flight lane from mission traffic.
function flightState() {
 const state = createState();
 Object.assign(state, {x: 200, y: 100, heading: 0, vx: 0, vy: 0});
 state.astronauts.forEach(person => { person.y = 500; });
 state.debris = [];
 return state;
}
function advance(s,input,seconds) { for(let i=0;i<Math.round(seconds/CONFIG.fixedStep);i++) step(s,input,CONFIG.fixedStep); }
test('accelerate right, release, rotate left, retain rightward drift, then brake',()=>{
 const s=flightState(); advance(s,{up:true},1); near(s.vx,35); near(s.vy,0);
 const fuel=s.fuel, x=s.x; advance(s,{left:true},1);
 near(Math.abs(s.heading),Math.PI); near(s.vx,35); near(s.vy,0); near(s.x-x,35); near(s.fuel,fuel); near(s.ax,0); near(s.ay,0);
 advance(s,{up:true},0.5); near(s.vx,17.5); near(s.vy,0); assert.ok(s.fuel<fuel); near(s.oxygen,83.5);
});
test('pause freezes all simulation state, resume continues',()=>{
 const s=flightState(); advance(s,{up:true},0.5); togglePause(s); const frozen=structuredClone(s);
 advance(s,{up:true,right:true},5); assert.deepEqual(s,frozen); assert.deepEqual(acceleration(s,{up:true}),{ax:0,ay:0});
 togglePause(s); advance(s,{},0.5); assert.ok(s.x>frozen.x); near(s.vx,frozen.vx);
});
test('a finished run freezes; a fresh state resets everything',()=>{
 const s=flightState(); s.oxygen=0.01; advance(s,{up:true},1); assert.equal(s.reason,'Oxygen depleted'); assert.equal(s.ended,true); const ended=structuredClone(s);
 advance(s,{up:true},1); togglePause(s); assert.deepEqual(s,ended);
 const fresh=createState(); assert.equal(fresh.ended,false); assert.equal(fresh.paused,false); near(fresh.oxygen,86); near(fresh.fuel,100); assert.equal(fresh.astronauts.length,2);
});
test('fuel is consumed only during thrust and depleted tank cannot accelerate',()=>{
 const s=flightState(); s.fuel=0.01; step(s,{up:true},1/120); near(s.fuel,0); near(s.vx,CONFIG.thrust * .01 / CONFIG.fuelBurnRate);
 const vx=s.vx; advance(s,{up:true},0.5); near(s.vx,vx); near(s.ax,0);
});
test('fixed timestep produces equal results at 30, 60, and 144 render FPS',()=>{
 function simulate(fps){const s=flightState();let accumulator=0;for(let i=0;i<fps*2;i++){accumulator+=1/fps;while(accumulator+1e-12>=CONFIG.fixedStep){step(s,{up:true,right:true},CONFIG.fixedStep);accumulator-=CONFIG.fixedStep;}}return s;}
 assert.deepEqual(simulate(30),simulate(60));assert.deepEqual(simulate(60),simulate(144));
});

test('a full mission tank supplies 12.5 seconds of thrust while the tutorial tank stays full', () => {
  for (const tutorial of [false, true]) {
    const s = flightState();
    if (tutorial) s.practice = { stage: 'thrust' };
    advance(s, {up: true, right: true}, 12.5);
    assert.equal(s.ended, false);
    near(s.fuel, tutorial ? CONFIG.fuelCapacity : 0);
    near(s.oxygen, tutorial ? 86 : 73.5);
    const speed = Math.hypot(s.vx, s.vy);
    advance(s, {up: true}, .2);
    if (tutorial) assert.ok(Math.hypot(s.vx, s.vy) > speed);
    else near(Math.hypot(s.vx, s.vy), speed);
  }
});

test('vessel, free astronaut and debris coast beyond either side of the opening chart', () => {
  for (const [width, height] of [[1000, 600], [2400, 1440]]) {
    for (const sign of [-1, 1]) {
      const s = createState(width, height);
      const x = sign > 0 ? width - 70 : 70;
      const y = sign > 0 ? height - 70 : 70;
      Object.assign(s, {x, y, vx: sign * 60, vy: sign * 60});
      const suit = {x, y: height/2, vx: sign * 50, vy: 0, status: 'free'};
      const fragment = {x: width/2, y, vx: 0, vy: sign * 40, radius: 8};
      s.astronauts = [suit]; s.debris = [fragment];
      advance(s, {}, 3);
      assert.equal(s.ended, false);
      near(s.x, x + sign * 180); near(s.y, y + sign * 180);
      near(suit.x, x + sign * 150); near(fragment.y, y + sign * 120);
      near(suit.vx, sign * 50); near(fragment.vy, sign * 40);
      near(s.oxygen, 83);
    }
  }
});
