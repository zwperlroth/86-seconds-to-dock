import { CONFIG, createState, dockingApproach, step } from './physics.js?v=17';

// Small speeds let the pilot turn around and see the effect well before reaching an edge.
const firstBurnSpeed = 5;
const requiredCoastDistance = 8;
const brakeSpeedChange = 3;

export function createPractice() {
  const state = createState();
  state.x = 778;
  Object.assign(state.station, { angle: -.3, vx: 1, driftUntil: 100 });
  state.astronauts = [{ x: 633, y: 300, vx: 1, vy: 0, status: 'free' }];
  state.debris = [];
  state.practice = { stage: 'thrust', coastDistance: 0, braking: 0 };
  return state;
}

const turnKeys = [['←', 'Turn left'], ['→', 'Turn right']];
const steeringKeys = [...turnKeys, ['↑', 'Tap thrust']];
const lessons = {
  survey: {
    title: 'Survey the sector', keys: [['Enter', 'Skip survey']],
    text: 'Locate your vessel, EVA 1 and the station. The teal course shows where the station is drifting.',
  },
  thrust: {
    title: '1 / 6 · Make a short burn', keys: [['↑', 'Hold briefly']],
    text: 'Hold ↑ to accelerate along the nose. Your ship stays centered as the stars and sector border slide past.',
  },
  coast: {
    title: '2 / 6 · Coast', keys: [['↑', 'Release']],
    text: 'Release ↑. Your ship keeps drifting. The travel arrow shows where you will coast in three seconds.',
  },
  brake: {
    title: '3 / 6 · Brake', keys: steeringKeys,
    text: 'Turn either way until your nose points against the travel arrow. Tap ↑ to shorten the arrow and slow down.',
  },
  approach: {
    title: '4 / 6 · Approach the astronaut', keys: steeringKeys,
    text: 'Find the orange dot on the lower-right chart. Steer your ivory triangle toward it. Coast within three ship lengths.',
  },
  match: {
    title: '4 / 6 · Match the drift', keys: steeringKeys,
    text: `Match the suit’s speed and direction. Turn against your closing motion and tap ↑. Latch at ${CONFIG.latchSpeed} u/s or less relative to the suit.`,
  },
  latch: {
    title: '4 / 6 · Fire the tether', keys: [...turnKeys, ['Space', 'Fire once']],
    text: 'Aim your nose just ahead of the suit and tap Space. The moving tip must touch it. A miss retracts for another shot.',
  },
  reel: {
    title: '4 / 6 · Bring the astronaut aboard', keys: [['↑', 'Released']],
    text: 'Coast while the tether reels in. Your seat fills when the astronaut reaches the nose hatch.',
  },
  return: {
    title: '5 / 6 · Intercept the station', keys: steeringKeys,
    text: 'Find the ring on the chart. Follow its teal drift course and fly around to the striped opening.',
  },
  returnAfterDrift: {
    title: '5 / 6 · Return to the port', keys: steeringKeys,
    text: 'Find the ring on the chart. Fly around to the striped opening and watch the amber marker lead its rotation.',
  },
  dock: {
    title: '6 / 6 · Dock nose-first', keys: steeringKeys,
    text: `Line up your travel arrow’s tip with the amber three-second ring. Aim nose-in and coast between the stripes at ${CONFIG.dockSpeed} u/s or less relative to the port.`,
  },
  complete: {
    title: 'Tutorial complete', keys: [],
    text: 'Your astronaut is home. Timed missions give you 86 seconds to return the crew quota. Coast to save fuel.',
  },
};

export function tutorialGuide(state, surveying = false) {
  if (surveying) return lessons.survey;
  const stage = state.practice.stage;
  const suit = state.astronauts[0];
  if (stage === 'dock') {
    if (suit.status === 'reeling') return lessons.reel;
    const { port, depth } = dockingApproach(state);
    if (depth <= 0 || Math.hypot(state.x - port.x, state.y - port.y) > 60) {
      return state.station.vx || state.station.vy ? lessons.return : lessons.returnAfterDrift;
    }
    return lessons.dock;
  }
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
    if (state.returned > 0) {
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
