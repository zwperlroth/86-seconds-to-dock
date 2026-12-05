import { CONFIG, createState } from './physics.js?v=18';
import { LEVELS } from './campaign.js?v=16';

// Spawn coordinates are offsets from the station. Keep each offset within the
// short side of the arena so the same geometry also fits after a quarter-turn.
function body(x, y, vx, vy, radius) {
  return radius === undefined ? { x, y, vx, vy } : { x, y, vx, vy, radius };
}

const layouts = [
  {
    name: 'Shared drift',
    ship: body(35, -170, 0, 0), heading: Math.PI / 2, portAngle: -0.3,
    astronauts: [body(180, -161, 1.5, 2), body(158, 133, 1.5, 1.8)],
    debris: [body(-172, -135, 2, -2, 7), body(-198, 112, 3, 2, 6), body(112, 190, -3, -1, 8)],
  },
  {
    name: 'Drifting apart',
    ship: body(207, 0, 0, 0), heading: -Math.PI / 2, portAngle: -0.1,
    astronauts: [body(150, -174, 0.5, -2.8), body(146, 174, 0.5, 2.8)],
    debris: [body(48, -170, -3.5, 2, 6), body(-191, 69, 2, -2, 8), body(153, 204, -2, 0, 6)],
  },
  {
    name: 'Crossing debris',
    ship: body(159, -116, 0, 0), heading: Math.PI / 2, portAngle: 0.1,
    astronauts: [body(159, 26, 0, 1), body(-110, 160, -0.4, 1.1)],
    // Reaches the straight approach lane after three seconds.
    debris: [body(123, -66, 12, 0, 9), body(-168, 161, 2, 2, 6), body(-94, -184, -3, 1, 7)],
  },
  {
    name: 'Outbound survivor',
    ship: body(0, 216, 0, 0), heading: 0, portAngle: 2.0,
    astronauts: [body(-182, 130, 0.5, 0.35), body(184, 131, 4, 1)],
    debris: [body(17, -207, -3, 1, 8), body(-176, -84, -1.5, 2, 7), body(113, 206, -2, -0.5, 6)],
  },
];

const firstSignal = { ...layouts[0], name: 'Lone signal', astronauts: [layouts[0].astronauts[0]] };
const crossing = {
  name: 'The Crossing',
  ship: body(-100, 241, 0, 0), heading: -Math.PI / 2, portAngle: -1.4,
  astronauts: [body(-206, 139, 1.5, .6), body(171, -159, -.4, .9)],
  // Two moving banks of panels. The break between them travels across the approach lane.
  debris: [body(-237, -72, 3.5, -1.1, 7), body(-201, -46, 3.5, -1.1, 10),
    body(-165, -20, 3.5, -1.1, 6), body(2, 150, 3.5, -1.1, 8),
    body(42, 178, 3.5, -1.1, 11), body(82, 206, 3.5, -1.1, 7)],
};
const brokenOrbit = {
  name: 'Broken Orbit',
  ship: body(-251, 0, 0, 0), heading: -Math.PI / 2, portAngle: 1.38,
  // A broad near-pentagon leaves room for an inner sweep from one suit to the next.
  astronauts: [body(-199, -145, .65, -.4), body(76, -234, -.6, .8),
    body(246, 0, -.85, .3), body(76, 234, .35, -.9), body(-199, 145, .9, .5)],
  debris: [body(-82, -121, -.6, .45, 7), body(-48, -137, -.6, .45, 9),
    body(125, -77, -.25, .55, 7), body(136, -39, -.25, .55, 8),
    body(-11, 143, -.55, -.4, 10), body(-52, 134, -.55, -.4, 6)],
};

// A survey arc crosses the north side of the station, then curls back to the port.
const longRange = {
  name: 'Long Range', width: 2400, height: 1440,
  ship: body(-625, -25, 0, 0), heading: -.92, portAngle: -.05,
  stationDrift: [3.5, 1.3],
  astronauts: [body(-495, -210, .9, -.35), body(-180, -355, .45, .9),
    body(165, -295, -.7, .35), body(505, -83, -1.15, -.7), body(296, 245, -.35, -.05)],
  debris: [body(-415, -325, .9, 1.25, 9), body(-390, -350, .8, 1.3, 7),
    body(-138, -192, .4, -1.6, 8), body(-121, -175, .4, -1.6, 6),
    body(340, -360, -.9, 1.2, 11), body(374, -370, -.9, 1.15, 6),
    body(500, 300, -1.55, .4, 8), body(35, 235, .5, -.3, 7)],
};

function plansFor(level) {
  if (level === 3) return [crossing];
  if (level === 4) return [brokenOrbit];
  if (level === 5) return [longRange];
  return level === 1 ? [firstSignal] : layouts;
}

export function chooseMission(random = Math.random, level = 2) {
  const layout = Math.floor(random() * plansFor(level).length);
  return { level, layout, turn: Math.floor(random() * 4) };
}

function rotate(x, y, turn) {
  switch (turn) {
    case 0: return [x, y];
    case 1: return [-y, x];
    case 2: return [-x, -y];
    case 3: return [y, -x];
  }
}

export function createMission({ layout, turn, level = 2 }) {
  const plan = plansFor(level)[layout];
  const tuning = LEVELS[level - 1];
  const state = createState(plan.width, plan.height);
  const angle = turn * Math.PI / 2;
  function spawn(template) {
    const [dx, dy] = rotate(template.x, template.y, turn);
    const [vx, vy] = rotate(template.vx, template.vy, turn);
    return { ...template, x: state.station.x + dx, y: state.station.y + dy, vx, vy };
  }
  Object.assign(state, spawn(plan.ship));
  state.level = level;
  state.quota = tuning.quota;
  state.thrust = tuning.thrust;
  state.fuelBurnRate = CONFIG.fuelCapacity / tuning.burnSeconds;
  if (plan.stationDrift) [state.station.vx, state.station.vy] = rotate(...plan.stationDrift, turn);
  state.station.angularVelocity = CONFIG.stationTurnRate * tuning.spin;
  state.heading = plan.heading + angle;
  state.station.angle = plan.portAngle + angle;
  state.astronauts = plan.astronauts.map(person => ({ ...spawn(person), status: 'free' }));
  state.debris = plan.debris.map(spawn);
  state.layoutName = plan.name;
  return state;
}
