import { createState } from './physics.js?v=12';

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

export function chooseMission(random = Math.random) {
  return { layout: Math.floor(random() * layouts.length), turn: Math.floor(random() * 4) };
}

function rotate(x, y, turn) {
  switch (turn) {
    case 0: return [x, y];
    case 1: return [-y, x];
    case 2: return [-x, -y];
    case 3: return [y, -x];
  }
}

export function createMission({ layout, turn }) {
  const plan = layouts[layout];
  const state = createState();
  const angle = turn * Math.PI / 2;
  function spawn(template) {
    const [dx, dy] = rotate(template.x, template.y, turn);
    const [vx, vy] = rotate(template.vx, template.vy, turn);
    return { ...template, x: state.station.x + dx, y: state.station.y + dy, vx, vy };
  }
  Object.assign(state, spawn(plan.ship));
  state.heading = plan.heading + angle;
  state.station.angle = plan.portAngle + angle;
  state.astronauts = plan.astronauts.map(person => ({ ...spawn(person), status: 'free' }));
  state.debris = plan.debris.map(spawn);
  state.layoutName = plan.name;
  return state;
}
