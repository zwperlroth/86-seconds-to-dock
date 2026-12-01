import {
  CONFIG, acceleration, step, togglePause, fireTether, tetherTip,
  nose, oxygenSeconds, portPosition, crewCount, dockingApproach,
} from './physics.js';
import { chooseMission, createMission } from './layouts.js';
import { createPractice, stepPractice, practicePrompt } from './practice.js';
import { createFlightAudio } from './audio.js';
import { drawOrbitalPlate, drawCapsule, drawSuit, drawFragment } from './flight-art.js';

const canvas = document.querySelector('#flight');
const ctx = canvas.getContext('2d');
const hud = Object.fromEntries([...document.querySelectorAll('[id]')].map(el => [el.id, el]));
const seats = [...document.querySelectorAll('.seats i')];
const instruments = document.querySelector('.instruments');
const input = { up: false, left: false, right: false };
const keys = { ArrowUp: 'up', ArrowLeft: 'left', ArrowRight: 'right' };
const tau = 2 * Math.PI;
// The manual owns no simulation or clock. A selection is kept separately from
// live state so a retry can rebuild every body from the original coordinates.
let state = null;
let selection = null;
let previousTime = null;
let accumulator = 0;
let burnTicks = 0;
let soundLabel = '';
const sound = createFlightAudio();

function clearInput() {
  input.up = input.left = input.right = false;
  accumulator = 0;
  previousTime = null;
  burnTicks = 0;
  sound.engine(false);
}
function begin(next) {
  clearInput();
  state = next;
  const practice = Boolean(state.practice);
  sound.begin(!practice);
  canvas.setAttribute('aria-label', practice
    ? 'Guided flight practice. Rescue one astronaut and dock at the striped opening.'
    : 'Timed rescue mission. Rescue the two astronauts and dock at the striped opening.');
  hud.manual.hidden = true;
  hud.console.hidden = false;
  hud.overlay.hidden = true;
  hud.tutorial.hidden = !practice;
  hud.skipPractice.hidden = !practice;
  hud.repeatPractice.hidden = !practice;
  hud.newMission.hidden = practice;
  hud.restart.textContent = practice ? 'Repeat Practice' : 'Retry This Layout';
  hud.dialogNewMission.textContent = practice ? 'Launch Mission' : 'New Mission';
  hud.layoutInfo.textContent = practice ? 'Guided practice' : state.layoutName + ' · ' + selection.turn * 90 + '°';
  seats.forEach((icon,i) => { icon.hidden = i >= state.astronauts.length; });
  canvas.focus({ preventScroll: true });
}
function newMission() {
  selection = chooseMission();
  begin(createMission(selection));
}
function startPractice() {
  selection = null;
  begin(createPractice());
}
function retry() {
  if (state.practice) startPractice();
  else begin(createMission(selection));
}
function showManual() {
  sound.stop();
  state = null;
  selection = null;
  clearInput();
  hud.console.hidden = true;
  hud.manual.hidden = false;
  hud.practice.focus({ preventScroll: true });
}
function pause() {
  if (!state || state.ended) return;
  togglePause(state);
  sound.setPaused(state.paused);
  clearInput();
  if (!state.paused) canvas.focus({ preventScroll: true });
}
function suspend() {
  if (state && !state.ended) {
    state.paused = true;
    sound.setPaused(true);
  }
  clearInput();
}
function updateSoundControl() {
  const output = sound.outputState();
  const label = output === 'running' ? 'Sound on' : output === 'muted' ? 'Sound off' : 'Enable sound';
  if (soundLabel === label) return;
  soundLabel = label;
  hud.soundToggle.textContent = label;
  hud.soundToggle.setAttribute('aria-pressed', String(output === 'running'));
}
function toggleSound() {
  sound.setMuted(sound.outputState() === 'running');
  updateSoundControl();
  if (state && !state.paused && !state.ended) canvas.focus({ preventScroll: true });
}
hud.soundToggle.addEventListener('click', toggleSound);
canvas.tabIndex = -1;
window.addEventListener('keydown', event => {
  if (!state || event.ctrlKey || event.altKey || event.metaKey) return;
  if (event.code === 'KeyR' && !event.repeat) return retry();
  if (event.code === 'KeyP' && !event.repeat) return pause();
  if (state.paused || state.ended || event.target instanceof HTMLButtonElement) return;
  if (event.key in keys || event.code === 'Space') {
    event.preventDefault();
    if (event.repeat) return;
    if (sound.outputState() === 'blocked') sound.enable();
    if (event.code === 'Space') fireTether(state);
    if (event.key in keys) input[keys[event.key]] = true;
  }
});
window.addEventListener('keyup', event => {
  if (event.key in keys) input[keys[event.key]] = false;
  if (event.key === 'ArrowUp') {
    burnTicks = 0;
    sound.engine(false);
  }
});
window.addEventListener('blur', suspend);
document.addEventListener('visibilitychange', () => { if (document.hidden) suspend(); });
hud.resume.addEventListener('click', pause);
hud.restart.addEventListener('click', retry);
hud.backManual.addEventListener('click', showManual);
hud.practice.addEventListener('click', startPractice);
hud.repeatPractice.addEventListener('click', startPractice);
for (const button of [hud.launch, hud.newMission, hud.skipPractice, hud.dialogNewMission]) {
  button.addEventListener('click', newMission);
}

function vectorText(x, y, unit) {
  const magnitude = Math.hypot(x, y);
  const angle = (Math.round(Math.atan2(y, x) * 180 / Math.PI) + 360) % 360;
  return `${magnitude.toFixed(1)} ${unit} / ${magnitude < .0001 ? '—' : angle + '°'}`;
}

// Paint fixed artwork once. The canvas transform preserves world coordinates on Retina screens.
function buildSky() {
  const layer = document.createElement('canvas');
  layer.width = CONFIG.width * 2;
  layer.height = CONFIG.height * 2;
  const g = layer.getContext('2d');
  g.scale(2, 2);
  const wash = g.createRadialGradient(480, 270, 20, 500, 300, 590);
  wash.addColorStop(0, '#202122'); wash.addColorStop(.65, '#151618'); wash.addColorStop(1, '#0d0e10');
  g.fillStyle = wash; g.fillRect(0, 0, CONFIG.width, CONFIG.height);
  let seed = 86;
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  for (let i = 0; i < 440; i++) {
    const x = random() * CONFIG.width, y = random() * CONFIG.height;
    const size = .35 + random() ** 3 * 1.1;
    g.fillStyle = `rgba(246,225,191,${.18 + random() * .72})`;
    g.fillRect(x, y, size, size);
    if (i % 67 === 0) { g.fillRect(x-1.5,y,4,.65); g.fillRect(x,y-1.5,.65,4); }
  }
  const inset = CONFIG.boundaryInset;
  const w = CONFIG.width - inset * 2, h = CONFIG.height - inset * 2;
  g.strokeStyle = '#ac9e82'; g.lineWidth = 1; g.strokeRect(inset, inset, w, h);
  g.fillStyle = '#a49477';
  for (let n = 0; n <= w; n += 10) {
    const length = n % 50 === 0 ? 5 : 2;
    g.fillRect(inset+n,inset-length, .7,length);
    g.fillRect(inset+n,inset+h, .7,length);
  }
  for (let n = 0; n <= h; n += 10) {
    const length = n % 50 === 0 ? 5 : 2;
    g.fillRect(inset-length,inset+n,length,.7);
    g.fillRect(inset+w,inset+n,length,.7);
  }
  return layer;
}
const sky = buildSky();
const stationArt = document.createElement('canvas');
stationArt.width = stationArt.height = 960;
const plate = stationArt.getContext('2d');
plate.translate(480, 480);
plate.scale(3, 3);
drawOrbitalPlate(plate);

function marker(x, y, radius, color) {
  ctx.strokeStyle = color; ctx.lineWidth = 1.1;
  ctx.beginPath(); ctx.arc(x,y,radius,0,tau); ctx.stroke();
}
function predict(body, color, radius) {
  const x = body.x + body.vx * CONFIG.predictionSeconds;
  const y = body.y + body.vy * CONFIG.predictionSeconds;
  ctx.strokeStyle = color; ctx.lineWidth = 1;
  ctx.setLineDash([1,4]); ctx.beginPath(); ctx.moveTo(body.x,body.y); ctx.lineTo(x,y); ctx.stroke();
  ctx.setLineDash([]);
  marker(x,y,radius,color);
  if (body === state && Math.hypot(body.vx,body.vy) > .5) {
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(Math.atan2(body.vy,body.vx));
    ctx.beginPath(); ctx.moveTo(-5,-3); ctx.lineTo(0,0); ctx.lineTo(-5,3); ctx.stroke();
    ctx.restore();
  }
}
function label(text, x, y, color = '#dfcfaf') {
  ctx.font = '9px "Courier New", monospace';
  const width = ctx.measureText(text).width;
  const left = Math.max(26, Math.min(x, CONFIG.width - 27 - width));
  const baseline = Math.max(37, Math.min(y, CONFIG.height - 27));
  ctx.fillStyle = '#121411d9'; ctx.fillRect(left-2,baseline-9,width+4,12);
  ctx.fillStyle = color; ctx.fillText(text,left,baseline);
}
function drawStation() {
  const station = state.station;
  ctx.save(); ctx.translate(station.x, station.y); ctx.rotate(station.angle);
  ctx.drawImage(stationArt,-160,-160,320,320);
  ctx.restore();
  const port = portPosition(state), future = portPosition(state, CONFIG.predictionSeconds);
  ctx.strokeStyle = '#ffb164'; ctx.lineWidth = 1; ctx.setLineDash([1,2]);
  ctx.beginPath(); ctx.arc(station.x, station.y, Math.hypot(port.x-station.x, port.y-station.y),port.angle,future.angle); ctx.stroke(); ctx.setLineDash([]);
  marker(future.x, future.y, 4, '#ffb164');
  const count = crewCount(state);
  const y = port.y + 49;
  ctx.strokeStyle = '#c49c72'; ctx.lineWidth = .7; ctx.beginPath();
  ctx.moveTo(future.x+4, future.y+4); ctx.lineTo(port.x+15, y-3); ctx.lineTo(port.x+23,y-3); ctx.stroke();
  label(count ? `Dock to finish · ${count} of ${state.astronauts.length} aboard` : 'PORT / +3 s', port.x+25,y,'#eebc87');
}
function drawDebris(fragment, index) {
  ctx.save(); ctx.translate(fragment.x,fragment.y);
  ctx.rotate(index + state.station.angle * (index % 2 ? -4 : 3));
  drawFragment(ctx, fragment.radius, index);
  ctx.restore();
}
function paint() {
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  const width = Math.max(1, Math.round(canvas.clientWidth * dpr));
  const height = Math.round(width * CONFIG.height / CONFIG.width);
  if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
  ctx.setTransform(width / CONFIG.width,0,0,height / CONFIG.height,0,0);
  ctx.drawImage(sky,0,0,CONFIG.width,CONFIG.height);
  drawStation();
  state.debris.forEach(drawDebris);
  predict(state, '#decfae', CONFIG.shipRadius+3);
  if (state.tether.phase !== 'idle') {
    const from = nose(state), to = tetherTip(state);
    ctx.strokeStyle = '#f6dcac'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(from.x,from.y); ctx.lineTo(to.x,to.y); ctx.stroke();
    marker(to.x,to.y,2,'#f5c583');
  }
  state.astronauts.forEach((person, index) => {
    if (person.status === 'boarded') return;
    if (person.status === 'free') predict(person, '#d59e61', 7);
    ctx.save(); ctx.translate(person.x,person.y); drawSuit(ctx,person.status === 'dead'); ctx.restore();
    if (person.status === 'free') label(`EVA ${index+1}`,person.x+9,person.y-9,'#efb174');
  });
  ctx.save(); ctx.translate(state.x,state.y); ctx.rotate(state.heading);
  const {ax,ay} = acceleration(state,input);
  const active = ax !== 0 || ay !== 0;
  const plumeFrame = Math.floor(burnTicks * CONFIG.fixedStep * 12) % 4;
  drawCapsule(ctx, active, plumeFrame);
  ctx.restore();
  if (Math.hypot(state.vx,state.vy) < 0.1) label('YOU',state.x-10,state.y+25);
}
function showApproach(count) {
  const approach = dockingApproach(state);
  const distance = Math.hypot(state.x - approach.port.x, state.y - approach.port.y);
  hud.approach.hidden = state.ended || (!count && distance > 65);
  if (hud.approach.hidden) return;
  let cue;
  if (approach.relativeSpeed > CONFIG.dockSpeed) cue = 'Brake against travel';
  else if (approach.depth <= 0) cue = 'Fly around to the striped port';
  else if (!approach.clearsWalls) cue = 'Center hull between stripes';
  else if (!approach.facingIn) cue = 'Turn nose toward station center';
  else if (approach.inwardSpeed <= 0) cue = 'Ease inward';
  else cue = 'Aligned · coast inward';
  hud.portSpeed.textContent = approach.relativeSpeed.toFixed(1) + ' / ' + CONFIG.dockSpeed + ' u/s';
  hud.portCue.textContent = cue;
}

function flightNotice() {
  if (state.ended) return state.reason;
  if (state.notice === 'Too fast to latch') {
    return `Too fast to latch · Match the suit’s speed and direction. Fire again at ${CONFIG.latchSpeed} u/s relative speed or less.`;
  }
  if (state.notice === 'Tether missed') {
    return `Tip missed · Aim ahead of the drifting suit within ${CONFIG.tetherRange} units. Fire again after retraction.`;
  }
  return state.notice || 'Match drift to latch · Enter the striped port slowly.';
}

function readouts() {
  updateSoundControl();
  const count = crewCount(state);
  const pct = Math.ceil(state.oxygen / CONFIG.oxygenCapacity * 100);
  hud.velocity.textContent = vectorText(state.vx,state.vy,'u/s');
  const {ax,ay} = acceleration(state,input);
  hud.acceleration.textContent = vectorText(ax,ay,'u/s²');
  hud.oxygen.textContent = state.practice ? 'Unlimited' : pct + '%';
  hud.remaining.textContent = state.practice ? '∞' : Math.ceil(oxygenSeconds(state)) + ' s';
  hud.fuel.textContent = state.fuel.toFixed(1) + '%';
  hud.seat.textContent = count + ' / ' + state.astronauts.length + ' aboard';
  seats.forEach((icon,i) => icon.classList.toggle('on',i<count));
  const underHud = body => body.x < 345 && body.y < 215;
  instruments.classList.toggle('dim',underHud(state) || state.astronauts.some(p=>p.status==='free' && underHud(p)));
  hud.status.textContent = state.ended ? 'Run ended' : state.paused ? 'Paused' : state.practice ? 'Practice' : 'In flight';
  showApproach(count);
  const notice = flightNotice();
  if (state.practice) {
    const prompt = practicePrompt(state);
    if (hud.tutorial.textContent !== prompt) hud.tutorial.textContent = prompt;
  }
  if (hud.notice.textContent !== notice) hud.notice.textContent = notice;
  const showPanel = state.paused || state.ended;
  const opening = hud.overlay.hidden && showPanel;
  hud.overlay.hidden = !showPanel;
  if (!showPanel) return;
  hud.report.textContent = state.ended ? (state.practice ? 'Practice report' : 'Mission report') : 'Flight hold';
  hud.message.textContent = state.ended ? state.result : 'Flight paused';
  hud.detail.textContent = state.ended ? state.reason : 'Press P to resume.';
  hud.results.hidden = !state.ended;
  hud.resume.hidden = state.ended;
  hud.returned.textContent = (['Rescue','Full Rescue','Practice complete'].includes(state.result) ? count : 0) + ' / ' + state.astronauts.length;
  hud.finalOxygen.textContent = state.practice ? 'Unlimited' : state.oxygen.toFixed(1) + ' units / ' + pct + '%';
  hud.finalFuel.textContent = hud.fuel.textContent;
  if (opening) (state.ended ? hud.restart : hud.resume).focus({preventScroll:true});
}
function frame(time) {
  requestAnimationFrame(frame);
  if (!state) return;
  if (previousTime !== null && !state.paused && !state.ended) {
    accumulator += Math.min((time - previousTime) / 1000,CONFIG.maxFrameTime);
    while (accumulator >= CONFIG.fixedStep && !state.ended) {
      const wasReeling = state.tether.phase === 'reeling';
      const crewBefore = crewCount(state);
      const secondsBefore = Math.ceil(oxygenSeconds(state));
      if (state.practice) stepPractice(state,input,CONFIG.fixedStep);
      else step(state,input,CONFIG.fixedStep);
      accumulator -= CONFIG.fixedStep;
      if (state.ended) {
        sound.stop();
        break;
      }
      const active = state.ax !== 0 || state.ay !== 0;
      burnTicks = active ? burnTicks + 1 : 0;
      sound.engine(active);
      if (!wasReeling && state.tether.phase === 'reeling') sound.latch();
      if (crewCount(state) > crewBefore) sound.board();
      const seconds = Math.ceil(oxygenSeconds(state));
      if (seconds <= 10 && seconds > 0 && seconds < secondsBefore) sound.warning();
    }
  }
  previousTime = time;
  paint(); readouts();
}
requestAnimationFrame(frame);
