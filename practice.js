import { CONFIG, createState, step } from './physics.js?v=11';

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

const lessons = {
  thrust: {
    title: '1 / 5 · Make a short burn', keys: [['↑', 'Hold briefly']],
    text: 'You fly the ivory ship. Hold ↑ until it starts moving in the direction of its nose.',
  },
  coast: {
    title: '2 / 5 · Coast', keys: [['↑', 'Release']],
    text: 'Let go of ↑. Watch the travel arrow. The ship keeps moving even with the engine off.',
  },
  brake: {
    title: '3 / 5 · Brake', keys: [['← / →', 'Turn'], ['↑', 'Short burn']],
    text: 'Release ↑. Hold either turn key until the nose points opposite your travel arrow. Tap ↑ to shorten the arrow and slow down.',
  },
  approach: {
    title: '4 / 5 · Approach the astronaut', keys: [['← / →', 'Aim'], ['↑', 'Short burn']],
    text: 'Turn toward the orange suit. Give a short burst, then coast closer. The tether reaches three ship lengths beyond your nose.',
  },
  match: {
    title: '4 / 5 · Match the drift', keys: [['← / →', 'Turn'], ['↑', 'Brake']],
    text: 'You are closing too fast to latch. Point against your travel arrow and tap ↑ until you drift alongside the suit.',
  },
  latch: {
    title: '4 / 5 · Fire the tether', keys: [['← / →', 'Aim'], ['Space', 'Tap once']],
    text: 'Point the nose at the drifting suit and tap Space. The tip must touch it. If the shot misses, wait for the tether to retract and try again.',
  },
  reel: {
    title: '4 / 5 · Bring the astronaut aboard', keys: [['↑', 'Released']],
    text: 'Coast while the tether reels in. Watch the seat icon fill as the astronaut reaches the nose hatch.',
  },
  dock: {
    title: '5 / 5 · Dock nose-first', keys: [['← / →', 'Aim inward'], ['↑', 'Small taps']],
    text: `Aim your travel arrow at the port’s amber three-second ring. Point your nose toward the station center and coast between the stripes at ${CONFIG.dockSpeed} u/s or less relative to the port.`,
  },
  complete: {
    title: 'Tutorial complete', keys: [],
    text: 'Your astronaut is home. Launch a mission to rescue two before oxygen runs out.',
  },
};

export function tutorialGuide(state) {
  const stage = state.practice.stage;
  const suit = state.astronauts[0];
  if (stage === 'dock' && suit.status === 'reeling') return lessons.reel;
  if (stage !== 'latch') return lessons[stage];
  const gap = Math.hypot(suit.x - state.x, suit.y - state.y);
  if (gap > CONFIG.noseOffset + CONFIG.tetherRange + CONFIG.astronautRadius) return lessons.approach;
  const relativeSpeed = Math.hypot(suit.vx - state.vx, suit.vy - state.vy);
  return relativeSpeed > CONFIG.latchSpeed ? lessons.match : lessons.latch;
}

export function stepPractice(state, input, dt) {
  if (state.paused || state.ended) return;
  const before = Math.hypot(state.vx, state.vy);
  const oldX = state.x;
  const oldY = state.y;
  step(state, input, dt);
  const lesson = state.practice;
  if (state.ended) {
    if (state.result === 'Rescue') {
      lesson.stage = 'complete';
      state.result = 'Tutorial complete';
    }
    return;
  }
  if (state.tether.phase === 'reeling') {
    lesson.stage = 'dock';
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
  }
}
