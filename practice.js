import { CONFIG, createState, step } from './physics.js';

// Small speeds let the pilot turn around and see the effect well before reaching an edge.
const firstBurnSpeed = 5;
const requiredCoastDistance = 1;
const brakeSpeedChange = 3;

export function createPractice() {
  const state = createState();
  state.x = 778;
  state.station.angle = -0.3;
  state.astronauts = [{ x: 633, y: 300, vx: 1, vy: 0, status: 'free' }];
  state.debris = [];
  state.practice = { stage: 'thrust', coastDistance: 0, braking: 0 };
  return state;
}

export function practicePrompt(state) {
  switch (state.practice.stage) {
    case 'thrust': return 'Tap ↑ to build a little speed.';
    case 'coast': return 'Release ↑ and watch the ship coast.';
    case 'brake': return 'Release ↑. Turn until the nose points against the travel arrow, then tap ↑ and watch speed fall.';
    case 'latch': {
      const suit = state.astronauts[0];
      const gap = Math.hypot(suit.x - state.x, suit.y - state.y);
      if (gap > CONFIG.noseOffset + CONFIG.tetherRange + CONFIG.astronautRadius) {
        return 'Coast toward the astronaut. Use a short burn to close the gap.';
      }
      return 'Match the astronaut’s drift, point the nose at the suit, and tap Space.';
    }
    case 'dock': return state.astronauts[0].status === 'reeling'
      ? 'Latched. Let the tether reel the astronaut aboard.'
      : 'Enter the striped port nose-first, below 18 u/s relative to the port.';
    case 'complete': return 'Astronaut returned. Ready for a timed mission.';
  }
}

export function stepPractice(state, input, dt) {
  if (state.paused || state.ended) return;
  const before = Math.hypot(state.vx, state.vy);
  const oldX = state.x;
  const oldY = state.y;
  step(state, input, dt);
  const lesson = state.practice;
  if (state.ended) {
    if (lesson.stage === 'dock' && state.result === 'Rescue') {
      lesson.stage = 'complete';
      state.result = 'Practice complete';
    }
    return;
  }
  const speed = Math.hypot(state.vx, state.vy);
  const thrusting = state.ax !== 0 || state.ay !== 0;
  switch (lesson.stage) {
    case 'thrust':
      if (thrusting && speed >= firstBurnSpeed) lesson.stage = 'coast';
      break;
    case 'coast':
      if (!input.up) {
        lesson.coastDistance += Math.hypot(state.x - oldX, state.y - oldY);
        if (lesson.coastDistance >= requiredCoastDistance) lesson.stage = 'brake';
      }
      break;
    case 'brake':
      // Only an actual speed reduction under power counts. Turning alone cannot brake.
      if (thrusting && speed < before) {
        lesson.braking += before - speed;
        if (lesson.braking >= brakeSpeedChange) lesson.stage = 'latch';
      }
      break;
    case 'latch':
      if (state.astronauts[0].status === 'reeling') lesson.stage = 'dock';
      break;
  }
}
