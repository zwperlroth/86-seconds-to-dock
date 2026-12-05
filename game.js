import {
  CONFIG, acceleration, step, togglePause, fireTether, tetherTip,
  nose, oxygenSeconds, portPosition, crewCount, dockingApproach,
} from './physics.js?v=16';
import { chooseMission, createMission } from './layouts.js?v=16';
import { createPractice, stepPractice, tutorialGuide } from './practice.js?v=16';
import { createFlightAudio } from './audio.js?v=15';
import { drawOrbitalPlate, drawCapsule, drawSuit, drawFragment } from './flight-art.js?v=12';
import { drawShipImpact, drawSuitImpact } from './impact-art.js?v=12';

import { LEVELS, PLAYTEST, isUnlocked, loadBest, recordReturn, completedLevels } from './campaign.js?v=16';
import { renderRoster } from './roster.js?v=16';

import { INTRO_SECONDS, flightCamera, drawDeepSpace, drawSurveyLabels, drawNavigation } from './camera.js?v=16';

const best = loadBest();
const canvas = document.querySelector('#flight');
const ctx = canvas.getContext('2d');
const hud = Object.fromEntries([...document.querySelectorAll('[id]')].map(el => [el.id, el]));
const seats = [...document.querySelectorAll('.seats i')];
const input = { up: false, left: false, right: false };
const keys = { ArrowUp: 'up', ArrowLeft: 'left', ArrowRight: 'right' };
const tau = 2 * Math.PI;
// The manual owns no simulation or clock. A selection is kept separately from
// live state so a retry can rebuild every body from the original coordinates.
let state = null;
let selection = null;
const reportDelayMs = 1000;
let surveyTime = INTRO_SECONDS;
let endedAt = null;
let previousTime = null;
let accumulator = 0;
let burnTicks = 0;
let soundLabel = '';
const sound = createFlightAudio();
hud.speedNotch.textContent = 'Safe ' + CONFIG.dockSpeed;
hud.speedNotch.setAttribute('aria-label', CONFIG.dockSpeed + ' u/s relative approach limit');

function clearInput() {
  input.up = input.left = input.right = false;
  accumulator = 0;
  previousTime = null;
  burnTicks = 0;
  sound.engine(false);
}
function startFlightMusic() {
  const flight = state;
  sound.begin(!flight.practice, () => flight.elapsed, flight.level);
}
function finishSurvey() {
  surveyTime = INTRO_SECONDS;
  previousTime = null;
  startFlightMusic();
}
function begin(next) {
  clearInput();
  state = next;
  endedAt = null;
  const practice = Boolean(state.practice);
  surveyTime = practice ? INTRO_SECONDS : 0;
  if (surveyTime < INTRO_SECONDS) {
    sound.stop();
    sound.enable();
  } else startFlightMusic();
  canvas.setAttribute('aria-label', practice
    ? 'Flight tutorial. Your ivory ship starts on the right, with the orange astronaut to its left. Rescue the astronaut and dock at the striped opening.'
    : 'Timed rescue mission. Return at least ' + state.quota + ' of ' + state.astronauts.length + ' astronauts to the striped port.');
  hud.manual.hidden = hud.roster.hidden = true;
  hud.console.hidden = false;
  hud.overlay.hidden = true;
  hud.tutorial.hidden = !practice;
  hud.skipPractice.hidden = !practice;
  hud.repeatPractice.hidden = !practice;
  hud.newMission.hidden = practice;
  hud.restart.textContent = practice ? 'Repeat Tutorial' : 'Retry This Layout';
  hud.dialogNewMission.textContent = 'Mission Roster';
  hud.layoutInfo.textContent = practice ? 'TUTORIAL' :
    'Level ' + state.level + ' · ' + LEVELS[state.level - 1].name +
    (state.level === 2 ? ' / ' + state.layoutName : '');
  seats.forEach((icon,i) => { icon.hidden = i >= state.astronauts.length; });
  canvas.focus({ preventScroll: true });
}
function launchLevel(level) {
  if (!isUnlocked(level, completedLevels(best), PLAYTEST)) return;
  selection = chooseMission(Math.random, level);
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
function showRoster() {
  sound.stop();
  const previousLevel = state?.level || 1;
  state = selection = null;
  clearInput();
  hud.console.hidden = hud.manual.hidden = true;
  hud.roster.hidden = false;
  renderRoster(completedLevels(best), best, PLAYTEST, launchLevel);
  const entries = hud.rosterEntries.querySelectorAll('button');
  entries[previousLevel - 1]?.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}
function showManual() {
  sound.stop();
  state = null;
  selection = null;
  clearInput();
  hud.console.hidden = hud.roster.hidden = true;
  hud.manual.hidden = false;
  hud.launch.focus({ preventScroll: true });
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
document.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (button && !button.disabled) sound.buttonClick(button === hud.soundToggle);
});
canvas.tabIndex = -1;
window.addEventListener('keydown', event => {
  if (!state || event.ctrlKey || event.altKey || event.metaKey) return;
  if (event.code === 'KeyR' && !event.repeat) return retry();
  if (event.code === 'KeyP' && !event.repeat) return pause();
  if (state.paused || state.ended || event.target instanceof HTMLButtonElement) return;
  if (surveyTime < INTRO_SECONDS) {
    if (event.code === 'Enter' && !event.repeat) finishSurvey();
    if (event.code === 'Enter' || event.key in keys || event.code === 'Space') event.preventDefault();
    return;
  }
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
hud.rosterBack.addEventListener('click', showManual);
hud.skipPractice.addEventListener('click', () => launchLevel(1));
hud.nextLevel.addEventListener('click', () => launchLevel(state.level + 1));
for (const button of [hud.launch, hud.newMission, hud.dialogNewMission]) {
  button.addEventListener('click', showRoster);
}

function updateVelocity(x, y) {
  const speed = Math.hypot(x, y);
  const angle = (Math.round(Math.atan2(y, x) * 180 / Math.PI) + 360) % 360;
  hud.velocity.textContent = `${speed.toFixed(1)} u/s / ${speed < .0001 ? '—' : angle + '°'}`;
  // The approach limit sits at half scale, leaving room for any higher speed.
  hud.speedFill.style.transform = `scaleX(${speed / (speed + CONFIG.dockSpeed)})`;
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
function predict(body, color) {
  const x = body.x + body.vx * CONFIG.predictionSeconds;
  const y = body.y + body.vy * CONFIG.predictionSeconds;
  ctx.strokeStyle = color; ctx.lineWidth = 1;
  ctx.setLineDash([1,4]); ctx.beginPath(); ctx.moveTo(body.x,body.y); ctx.lineTo(x,y); ctx.stroke();
  ctx.setLineDash([]);
  if (body === state && Math.hypot(body.vx,body.vy) > .05) {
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
  const left = Math.max(26, Math.min(x, state.worldWidth - 27 - width));
  const baseline = Math.max(37, Math.min(y, state.worldHeight - 27));
  ctx.fillStyle = '#121411d9'; ctx.fillRect(left-2,baseline-9,width+4,12);
  ctx.fillStyle = color; ctx.fillText(text,left,baseline);
}
// Put the two identification plates on opposite sides of their subjects.
function tutorialCallout(body, text, direction, radius, color) {
  ctx.save();
  const size = Math.max(13, 11 * CONFIG.width / canvas.clientWidth);
  ctx.font = 'bold ' + size + 'px "Courier New", monospace';
  const width = ctx.measureText(text).width + size;
  const height = size * 1.6;
  const left = Math.max(4, Math.min(body.x - width / 2, CONFIG.width - width - 4));
  const space = radius + 4 + size * 1.5 + height;
  if (body.y < space) direction = 1;
  if (CONFIG.height - body.y < space) direction = -1;
  const tipY = body.y + direction * (radius + 4);
  const edgeY = tipY + direction * size * 1.5;
  const top = direction > 0 ? edgeY : edgeY - height;
  ctx.fillStyle = '#171916';
  ctx.fillRect(left, top, width, height);
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = size / 10;
  ctx.strokeRect(left, top, width, height);
  ctx.textBaseline = 'middle';
  ctx.fillText(text, left + size / 2, top + height / 2);
  ctx.beginPath(); ctx.moveTo(body.x, edgeY); ctx.lineTo(body.x, tipY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(body.x, tipY);
  ctx.lineTo(body.x - size / 4, tipY + direction * size / 2);
  ctx.lineTo(body.x + size / 4, tipY + direction * size / 2);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}
function drawStation(scene) {
  const station = scene.station;
  ctx.save(); ctx.translate(station.x, station.y); ctx.rotate(station.angle);
  ctx.drawImage(stationArt,-160,-160,320,320);
  ctx.restore();
  const port = portPosition(scene), future = portPosition(scene, CONFIG.predictionSeconds);
  ctx.strokeStyle = '#ffb164'; ctx.lineWidth = 1; ctx.setLineDash([1,2]);
  ctx.beginPath(); ctx.moveTo(port.x, port.y);
  for (let segment = 1; segment <= 6; segment++) {
    const ahead = portPosition(scene, CONFIG.predictionSeconds * segment / 6);
    ctx.lineTo(ahead.x, ahead.y);
  }
  ctx.stroke(); ctx.setLineDash([]);
  marker(future.x, future.y, 4, '#ffb164');
  const count = crewCount(state);
  const y = port.y + 49;
  ctx.strokeStyle = '#c49c72'; ctx.lineWidth = .7; ctx.beginPath();
  ctx.moveTo(future.x+4, future.y+4); ctx.lineTo(port.x+15, y-3); ctx.lineTo(port.x+23,y-3); ctx.stroke();
  let cue = 'PORT / +3 s';
  if (count) {
    const survivors = state.astronauts.filter(suit => suit.status !== 'dead').length;
    if (!state.practice && survivors < state.quota) cue = 'Quota out of reach · return survivors';
    else if (state.practice || count === survivors) cue = 'Crew aboard · dock to finish';
    else if (count >= state.quota) cue = 'Quota met · dock or go for all ' + state.astronauts.length;
    else cue = (state.quota - count) + ' more needed to clear level';
  }
  label(cue, port.x+25,y,'#eebc87');
}
function drawDebris(fragment, index) {
  ctx.save(); ctx.translate(fragment.x,fragment.y);
  ctx.rotate(index + state.station.angle * (index % 2 ? -4 : 3));
  drawFragment(ctx, fragment.radius, index);
  ctx.restore();
}
// During the flyover the drifting station approaches its authored launch pose.
// Skipping and retrying therefore start the same flight as watching the entire survey.
function surveyScene() {
  const station = state.station;
  if (surveyTime >= INTRO_SECONDS || (!station.vx && !station.vy)) return state;
  const t = surveyTime - INTRO_SECONDS;
  return { ...state, station: { ...station, x: station.x + t * station.vx,
    y: station.y + t * station.vy, angle: station.angle + t * station.angularVelocity } };
}
function paint(aftermathSeconds) {
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  const width = Math.max(1, Math.round(canvas.clientWidth * dpr));
  const height = Math.round(width * CONFIG.height / CONFIG.width);
  if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
  ctx.setTransform(width / CONFIG.width,0,0,height / CONFIG.height,0,0);
  const scene = surveyScene();
  const camera = state.practice ? null : flightCamera(scene, surveyTime);
  ctx.save();
  if (camera) {
    drawDeepSpace(ctx, scene, camera);
    ctx.translate(CONFIG.width / 2, CONFIG.height / 2);
    ctx.scale(camera.zoom, camera.zoom);
    ctx.translate(-camera.x, -camera.y);
  } else ctx.drawImage(sky,0,0,CONFIG.width,CONFIG.height);
  drawStation(scene);
  state.debris.forEach(drawDebris);
  if (!state.wreck) predict(state, '#decfae');
  if (!state.wreck && state.tether.phase !== 'idle') {
    const from = nose(state), to = tetherTip(state);
    ctx.strokeStyle = '#f6dcac'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(from.x,from.y); ctx.lineTo(to.x,to.y); ctx.stroke();
    marker(to.x,to.y,2,'#f5c583');
  }
  const orienting = ['thrust', 'coast'].includes(state.practice?.stage) && !state.ended;
  state.astronauts.forEach((person, index) => {
    if (person.status === 'boarded') return;
    if (person.status === 'free') predict(person, '#d59e61');
    ctx.save(); ctx.translate(person.x,person.y); drawSuit(ctx, person.status === 'dead', state.elapsed, index); ctx.restore();
    if (person.status === 'free' && !orienting && surveyTime >= INTRO_SECONDS) label(`EVA ${index+1}`,person.x + CONFIG.astronautRadius + 2, person.y - CONFIG.astronautRadius / 2,'#efb174');
  });
  if (state.wreck) {
    drawShipImpact(ctx, state.wreck, aftermathSeconds);
  } else {
    ctx.save(); ctx.translate(state.x,state.y); ctx.rotate(state.heading);
    const {ax,ay} = acceleration(state,input);
    const active = ax !== 0 || ay !== 0;
    const plumeFrame = Math.floor(burnTicks * CONFIG.fixedStep * 12) % 4;
    drawCapsule(ctx, active, plumeFrame);
    ctx.restore();
  }
  for (const person of state.astronauts) {
    if (person.impact) {
      const age = state.elapsed - person.impact.time + aftermathSeconds;
      drawSuitImpact(ctx, person.impact, age);
    }
  }
  if (orienting) {
    tutorialCallout(state, 'YOUR SHIP', -1, CONFIG.noseOffset, '#f2dfb9');
    tutorialCallout(state.astronauts[0], 'ASTRONAUT', 1, CONFIG.astronautRadius, '#ffad67');
  } else if (!state.wreck && surveyTime >= INTRO_SECONDS && Math.hypot(state.vx,state.vy) < 0.1) {
    label('YOU',state.x-10,state.y+25);
  }
  ctx.restore();
  if (camera) {
    if (surveyTime < INTRO_SECONDS) drawSurveyLabels(ctx, scene, camera, INTRO_SECONDS - surveyTime);
    else drawNavigation(ctx, state, camera);
  }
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
  if (surveyTime < INTRO_SECONDS) return state.level === 5
    ? 'Stabilizers offline · Follow the station’s drift on the chart. Enter skips to launch.'
    : 'Sector survey · Locate the station and your vessel. Enter skips to launch.';
  if (state.ended) return state.reason;
  if (state.notice === 'Too fast to latch') {
    return `Too fast to latch · Match the suit’s speed and direction. Fire again at ${CONFIG.latchSpeed} u/s relative speed or less.`;
  }
  if (state.notice === 'Tether missed') {
    return `Tip missed · Aim ahead of the drifting suit within ${CONFIG.tetherRange} units. Fire again after retraction.`;
  }
  return state.notice || 'Match drift to latch · Enter the striped port slowly.';
}

function clockSeconds() {
  return Math.max(0, Math.ceil(oxygenSeconds(state) - 1e-9));
}

function readouts(reportReady) {
  updateSoundControl();
  const count = crewCount(state);
  const oxygenPercent = state.oxygen / CONFIG.oxygenCapacity * 100;
  const pct = Math.ceil(oxygenPercent);
  hud.oxygenTank.style.setProperty('--tank-level', oxygenPercent.toFixed(2));
  hud.fuelTank.style.setProperty('--tank-level', (state.fuel / CONFIG.fuelCapacity * 100).toFixed(2));
  updateVelocity(state.vx, state.vy);
  hud.oxygen.textContent = state.practice ? 'Unlimited' : pct + '%';
  const seconds = clockSeconds();
  hud.remaining.textContent = state.practice ? '∞' : Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
  const critical = seconds <= CONFIG.oxygenWarningSeconds;
  hud.missionClock.classList.toggle('low', seconds <= 30);
  hud.missionClock.classList.toggle('critical', critical);
  hud.missionClock.classList.toggle('pulsing', critical && !state.paused && !state.ended);
  hud.fuel.textContent = state.practice ? 'Unlimited' : state.fuel.toFixed(1) + '%';
  hud.seat.textContent = count + ' / ' + state.astronauts.length + ' aboard';
  hud.quota.hidden = Boolean(state.practice);
  if (!state.practice) hud.quota.textContent = count >= state.quota ? 'Quota met · dock to clear' : 'Return ' + state.quota + ' to clear';
  seats.forEach((icon,i) => icon.classList.toggle('on',i<count));
  hud.status.textContent = state.ended ? 'Run ended' : state.paused ? 'Paused' : state.practice ? 'Tutorial' : surveyTime < INTRO_SECONDS ? 'Survey' : 'In flight';
  showApproach(count);
  const notice = flightNotice();
  if (state.practice && (!state.ended || reportReady)) {
    const guide = tutorialGuide(state);
    if (hud.lessonTitle.textContent !== guide.title) {
      hud.lessonTitle.textContent = guide.title;
      hud.lessonText.textContent = guide.text;
      hud.lessonKeys.replaceChildren(...guide.keys.map(([key, action]) => {
        const pair = document.createElement('span');
        const cap = document.createElement('kbd');
        cap.textContent = key;
        pair.append(cap, action);
        return pair;
      }));
    }
  }
  if (hud.notice.textContent !== notice) hud.notice.textContent = notice;
  const showPanel = state.paused || reportReady;
  const opening = hud.overlay.hidden && showPanel;
  hud.overlay.hidden = !showPanel;
  if (!showPanel) return;
  hud.report.textContent = state.ended ? (state.practice ? 'Tutorial report' : 'Mission report') : 'Flight hold';
  hud.message.textContent = state.ended ? state.result : 'Flight paused';
  hud.detail.textContent = state.ended ? state.reason : 'Press P to resume.';
  hud.results.hidden = !state.ended;
  hud.resume.hidden = state.ended;
  const returned = state.returned || 0;
  const cleared = !state.practice && returned >= state.quota;
  hud.returned.textContent = returned + ' / ' + state.astronauts.length;
  hud.nextLevel.hidden = !cleared || state.level === LEVELS.length;
  hud.quotaResult.hidden = !state.ended || Boolean(state.practice);
  if (!hud.quotaResult.hidden) {
    hud.quotaResult.textContent = cleared ? 'Level ' + state.level + ' cleared' +
      (completedLevels(best).length === LEVELS.length ? ' · Campaign complete' : '') :
      'Level ' + state.level + ' requires ' + state.quota + ' returned · ' + returned + ' delivered';
  }
  hud.finalOxygen.textContent = state.practice ? 'Unlimited' : state.oxygen.toFixed(1) + ' units / ' + pct + '%';
  hud.finalFuel.textContent = hud.fuel.textContent;
  if (opening) (state.paused ? hud.resume : hud.nextLevel.hidden ? hud.restart : hud.nextLevel).focus({preventScroll:true});
}
function frame(time) {
  requestAnimationFrame(frame);
  if (!state) return;
  if (previousTime !== null && !state.paused && !state.ended) {
    const delta = (time - previousTime) / 1000;
    if (surveyTime < INTRO_SECONDS) {
      surveyTime = Math.min(INTRO_SECONDS, surveyTime + delta);
      if (surveyTime === INTRO_SECONDS) finishSurvey();
      previousTime = time;
      paint(0);
      readouts(false);
      return;
    }
    // A slow frame still spends real mission time. The untimed tutorial can cap catch-up.
    accumulator += Math.min(delta, state.practice ? CONFIG.maxFrameTime : state.oxygen + CONFIG.fixedStep);
    const secondsBefore = clockSeconds();
    while (accumulator >= CONFIG.fixedStep && !state.ended) {
      const wasReeling = state.tether.phase === 'reeling';
      const crewBefore = crewCount(state);
      if (state.practice) stepPractice(state,input,CONFIG.fixedStep);
      else step(state,input,CONFIG.fixedStep);
      accumulator -= CONFIG.fixedStep;
      if (state.ended) {
        if (!state.practice && state.returned) recordReturn(best, state.level, state.returned);
        sound.finish(state.oxygen === 0);
        break;
      }
      const active = state.ax !== 0 || state.ay !== 0;
      burnTicks = active ? burnTicks + 1 : 0;
      sound.engine(active);
      if (!wasReeling && state.tether.phase === 'reeling') sound.latch();
      if (crewCount(state) > crewBefore) sound.board();
    }
    const seconds = clockSeconds();
    if (!state.ended && seconds <= CONFIG.oxygenWarningSeconds && seconds < secondsBefore) sound.warning();
  }
  previousTime = time;
  if (state.ended && endedAt === null) endedAt = time;
  const aftermathMs = endedAt === null ? 0 : Math.min(time - endedAt, reportDelayMs);
  paint(aftermathMs / 1000);
  readouts(aftermathMs >= reportDelayMs);
}
requestAnimationFrame(frame);
