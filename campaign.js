// Switch this off for the sequential release. Flight results are recorded in both modes.
export const PLAYTEST = true;
export const LEVELS = [
  { id: 1, name: 'First Contact', crew: 1, quota: 1, thrust: 35, burnSeconds: 12.5, spin: 1,
    brief: 'Match one drifting suit, bring it aboard, and return to the striped port.' },
  { id: 2, name: 'Rescue Pair', crew: 2, quota: 2, thrust: 35, burnSeconds: 12.5, spin: 1,
    brief: 'Choose your first pickup. Both astronauts must make it home.' },
  { id: 3, name: 'The Crossing', crew: 2, quota: 2, thrust: 55, burnSeconds: 10.5, spin: 1.1,
    brief: 'Time your crossing through the broken panels. Use short burns with the stronger engine.' },
  { id: 4, name: 'The Fork', crew: 3, quota: 2, thrust: 75, burnSeconds: 8.5, spin: 1.2,
    brief: 'Three signals mark three arms of a fork. Choose a pair or chase the outbound suit for all three.' },
  { id: 5, name: 'Broken Orbit', crew: 5, quota: 4, thrust: 100, burnSeconds: 6.5, spin: 1.3,
    brief: 'Sweep the broken arc. Once four are aboard, weigh the fifth pickup against your return burn.' },
];

export function isUnlocked(level, completed, playtest = PLAYTEST) {
  return LEVELS.some(entry => entry.id === level) &&
    (playtest || LEVELS.slice(0, level - 1).every(entry => completed.includes(entry.id)));
}

const progressKey = '86-seconds-to-dock.campaign.v1';
// A best is crew actually delivered to the station. Completion follows from that record.
export function completedLevels(best) {
  return LEVELS.filter(level => best[level.id] >= level.quota).map(level => level.id);
}
export function loadBest() {
  const best = {};
  try {
    const saved = JSON.parse(globalThis.localStorage.getItem(progressKey));
    for (const { id, crew } of LEVELS) {
      const count = saved?.[id];
      if (Number.isInteger(count) && count > 0 && count <= crew) best[id] = count;
    }
  } catch { /* Storage can be unavailable in private browsing. */ }
  return best;
}
export function recordReturn(best, level, count) {
  if (!count || (best[level] || 0) >= count) return;
  for (const [id, value] of Object.entries(loadBest())) {
    best[id] = Math.max(best[id] || 0, value);
  }
  best[level] = Math.max(best[level] || 0, count);
  try { globalThis.localStorage.setItem(progressKey, JSON.stringify(best)); }
  catch { /* The current session still has the result. */ }
}
