// Switch this off for the sequential release. Flight results are recorded in both modes.
export const PLAYTEST = true;
export const LEVELS = [
  { id: 1, name: 'First Contact', crew: 1, quota: 1, thrust: 35, burnSeconds: 12.5, spin: 1,
    brief: 'Match one drifting suit, bring it aboard, and return to the striped port.' },
  { id: 2, name: 'Rescue Pair', crew: 2, quota: 2, thrust: 35, burnSeconds: 12.5, spin: 1,
    brief: 'Choose your first pickup. Both astronauts must make it home.' },
  { id: 3, name: 'The Crossing', crew: 2, quota: 2, thrust: 55, burnSeconds: 10.5, spin: 1.1,
    brief: 'Time your crossing through the broken panels. Use short burns with the stronger engine.' },
  { id: 4, name: 'Broken Orbit', crew: 5, quota: 4, thrust: 100, burnSeconds: 6.5, spin: 1.3,
    brief: 'Sweep the broken arc. Once four are aboard, weigh the fifth pickup against your return burn.' },
  { id: 5, name: 'Long Range', crew: 5, quota: 4, thrust: 100, burnSeconds: 6.5, spin: 1.3,
    brief: 'Station stabilizers offline. Return four survivors, or intercept the fifth along the station’s drift path.' },
];

export function isUnlocked(level, completed, playtest = PLAYTEST) {
  return LEVELS.some(entry => entry.id === level) &&
    (playtest || LEVELS.slice(0, level - 1).every(entry => completed.includes(entry.id)));
}

const progressKey = '86-seconds-to-dock.campaign.v2';
const previousKey = '86-seconds-to-dock.campaign.v1';
// A best is crew actually delivered to the station. Completion follows from that record.
export function completedLevels(best) {
  return LEVELS.filter(level => best[level.id] >= level.quota).map(level => level.id);
}
export function loadBest() {
  const best = {};
  try {
    const current = globalThis.localStorage.getItem(progressKey);
    let saved = JSON.parse(current);
    if (current === null) {
      const old = JSON.parse(globalThis.localStorage.getItem(previousKey));
      // Broken Orbit was the fifth flight. Long Range starts with an empty record.
      saved = { 1: old?.[1], 2: old?.[2], 3: old?.[3], 4: old?.[5] };
    }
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
