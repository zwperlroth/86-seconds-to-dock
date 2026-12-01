// All tuning values use world units, seconds, and radians. Heading 0 faces right.
export const CONFIG = Object.freeze({
  width: 1000, height: 600, boundaryInset: 24, shipRadius: 10,
  thrust: 65, turnRate: Math.PI, fuelCapacity: 100, fuelBurnRate: 5,
  fixedStep: 1 / 120, maxFrameTime: 0.25,
});
export function createState() {
  return { x: CONFIG.width / 2, y: CONFIG.height / 2, vx: 0, vy: 0,
    ax: 0, ay: 0, heading: 0, fuel: CONFIG.fuelCapacity, oxygen: 100,
    paused: false, ended: false };
}
export function acceleration(state, input) {
  const active = input.up && state.fuel > 0 && !state.paused && !state.ended;
  return { ax: active ? Math.cos(state.heading) * CONFIG.thrust : 0,
    ay: active ? Math.sin(state.heading) * CONFIG.thrust : 0 };
}
export function togglePause(state) {
  if (!state.ended) state.paused = !state.paused;
}
export function step(state, input, dt) {
  if (state.paused || state.ended) return;
  state.heading = (state.heading + ((input.right ? 1 : 0) - (input.left ? 1 : 0)) * CONFIG.turnRate * dt) % (Math.PI * 2);
  const { ax, ay } = acceleration(state, input);
  // A partially depleted tank supplies thrust only for the available burn time.
  const burnTime = input.up ? Math.min(dt, state.fuel / CONFIG.fuelBurnRate) : 0;
  state.x += state.vx * dt + ax * burnTime * (dt - burnTime / 2);
  state.y += state.vy * dt + ay * burnTime * (dt - burnTime / 2);
  state.vx += ax * burnTime;
  state.vy += ay * burnTime;
  state.fuel = Math.max(0, state.fuel - CONFIG.fuelBurnRate * burnTime);
  Object.assign(state, acceleration(state, input));
  const edge = CONFIG.boundaryInset + CONFIG.shipRadius;
  if (state.x < edge || state.x > CONFIG.width - edge || state.y < edge || state.y > CONFIG.height - edge) {
    state.ended = true;
    state.ax = state.ay = 0;
  }
}
