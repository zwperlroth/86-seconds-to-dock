import { CONFIG, createState, acceleration, step, togglePause } from './physics.js';
const canvas = document.querySelector('#flight');
const ctx = canvas.getContext('2d');
const elements = Object.fromEntries(['velocity','acceleration','fuel','status','overlay','message','detail','resume','restart'].map(id => [id, document.getElementById(id)]));
let state = createState();
const input = { up: false, left: false, right: false };
let previousTime = null;
let accumulator = 0;
function clearInput() { input.up = input.left = input.right = false; }
function pause() { togglePause(state); clearInput(); accumulator = 0; }
function restart() { state = createState(); clearInput(); accumulator = 0; previousTime = null; }
const keys = { ArrowUp: 'up', ArrowLeft: 'left', ArrowRight: 'right' };
window.addEventListener('keydown', event => {
  if (keys[event.key]) { event.preventDefault(); if (!state.paused && !state.ended) input[keys[event.key]] = true; }
  if (event.key.toLowerCase() === 'p' && !event.repeat) { event.preventDefault(); pause(); }
});
window.addEventListener('keyup', event => { if (keys[event.key]) { event.preventDefault(); input[keys[event.key]] = false; } });
function suspend() { clearInput(); if (!state.ended) state.paused = true; accumulator = 0; previousTime = null; }
window.addEventListener('blur', suspend);
document.addEventListener('visibilitychange', () => { if (document.hidden) suspend(); });
elements.resume.addEventListener('click', pause);
elements.restart.addEventListener('click', restart);
function vectorText(x, y, unit) {
  const magnitude = Math.hypot(x, y);
  const direction = magnitude < 0.0001 ? '—' : `${((Math.atan2(y, x) * 180 / Math.PI + 360) % 360).toFixed(0)}°`;
  return `${magnitude.toFixed(1)} ${unit} / ${direction}`;
}
function render() {
  ctx.clearRect(0, 0, CONFIG.width, CONFIG.height);
  // Fixed overhead world; rendering never follows or rotates with the ship.
  ctx.strokeStyle = '#2b3439'; ctx.lineWidth = 1;
  for (let x = 50; x < CONFIG.width; x += 50) { ctx.beginPath(); ctx.moveTo(x,24); ctx.lineTo(x,576); ctx.stroke(); }
  for (let y = 50; y < CONFIG.height; y += 50) { ctx.beginPath(); ctx.moveTo(24,y); ctx.lineTo(976,y); ctx.stroke(); }
  ctx.strokeStyle = state.ended ? '#d9917b' : '#7b9390'; ctx.lineWidth = 2;
  ctx.strokeRect(24,24,952,552);
  ctx.font = '12px monospace'; ctx.fillStyle = '#8c9d9f'; ctx.fillText('FLIGHT BOUNDARY', 40, 47);
  ctx.fillText('0° RIGHT · 90° DOWN', 808, 555);
  ctx.save(); ctx.translate(state.x, state.y); ctx.rotate(state.heading);
  const a = acceleration(state, input);
  if (Math.hypot(a.ax, a.ay) > 0) { ctx.fillStyle = '#e6b67c'; ctx.beginPath(); ctx.moveTo(-9,-4); ctx.lineTo(-23,0); ctx.lineTo(-9,4); ctx.fill(); }
  ctx.fillStyle = '#f1ebd9'; ctx.beginPath(); ctx.arc(0,0,CONFIG.shipRadius,0,Math.PI*2); ctx.fill();
  ctx.strokeStyle = '#252d31'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(9,0); ctx.stroke();
  ctx.fillStyle = '#f1ebd9'; ctx.beginPath(); ctx.moveTo(9,-4); ctx.lineTo(15,0); ctx.lineTo(9,4); ctx.fill(); ctx.restore();
  elements.velocity.textContent = vectorText(state.vx,state.vy,'u/s');
  elements.acceleration.textContent = vectorText(a.ax,a.ay,'u/s²');
  elements.fuel.textContent = `${state.fuel.toFixed(1)}%`;
  elements.status.textContent = state.ended ? 'RUN ENDED' : state.paused ? 'PAUSED' : 'FREE FLIGHT';
  elements.overlay.hidden = !state.paused && !state.ended;
  elements.message.textContent = state.ended ? 'Boundary crossed' : 'Flight paused';
  elements.detail.textContent = state.ended ? 'Your hull left the flight area. Reset and try again.' : 'Press P or resume when you’re ready.';
  elements.resume.hidden = state.ended;
}
function frame(time) {
  const elapsed = previousTime === null ? 0 : Math.min((time - previousTime) / 1000, CONFIG.maxFrameTime);
  previousTime = time;
  if (!state.paused && !state.ended) {
    accumulator += elapsed;
    while (accumulator >= CONFIG.fixedStep) { step(state, input, CONFIG.fixedStep); accumulator -= CONFIG.fixedStep; }
  } else accumulator = 0;
  render(); requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
