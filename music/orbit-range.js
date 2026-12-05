// Each melody lists an entrance in beats, its gate, and a concert-pitch MIDI note.
// A fourth value shapes individual accents. A gap in the line is a written rest.
function phrase(band, voice, notes, velocity) {
  for (const [beat, length, pitch, accent = 1] of notes) {
    band.note(voice, beat, length, pitch, velocity * accent);
  }
}

const T = 2 / 3;
// Broken Orbit, in G minor. The six lilting subdivisions of a bar fall in
// two groups of three. The tune's D–G–B-flat ascent keeps returning to G.
const orbitChords = {
  gm: [31, 55, 58, 62], eb: [39, 55, 58, 63], bbD: [38, 53, 58, 62],
  d7: [38, 54, 57, 60], cm: [36, 55, 58, 63], gmBb: [34, 55, 58, 62],
  ebG: [31, 55, 58, 63], dsus: [38, 55, 57, 62], cmEb: [39, 55, 60, 63],
  aHalfDim: [33, 55, 60, 63], gmD: [38, 55, 58, 62],
};
const orbitTheme = [
  [[0, .56, 62], [T, 1.17, 67], [2, 1.17, 70], [5*T, .52, 69, .84]],
  [[0, 1.81, 67], [2, .54, 65, .87], [4*T, 1.12, 63]],
  [[0, .54, 62], [T, 1.18, 65], [2, 1.72, 70]],
  [[0, 1.79, 69], [2, .59, 66], [4*T, .77, 62, .80]],
  [[0, .56, 62], [T, 1.17, 67], [2, 1.17, 70], [5*T, .53, 74]],
  [[0, 1.82, 75], [2, .57, 74, .87], [4*T, 1.17, 72]],
  [[0, 1.20, 70], [2*T, .56, 67, .85], [2, .58, 65], [4*T, 1.10, 67]],
  [[0, 2.51, 66], [5*T, .48, 62, .73]],
];
const orbitRefrain = [
  [[0, 2.47, 75], [4*T, .57, 74], [5*T, .50, 72]],
  [[0, 1.84, 70], [2, 1.17, 65], [5*T, .49, 67]],
  [[0, 2.48, 72], [4*T, .54, 70], [5*T, .51, 69]],
  [[0, 2.98, 67]],
  [[0, 1.83, 67], [2, 1.18, 70], [5*T, .48, 74]],
  [[0, 1.17, 75], [2*T, .56, 72], [2, 1.72, 67]],
  [[0, 1.85, 69], [2, 1.72, 67]],
  [[0, 2.57, 66]],
];
const orbitBridge = [
  [[0, 1.80, 67], [2, 1.54, 63]],
  [[T, 1.18, 67], [2, 1.72, 70]],
  [[0, .57, 69], [T, 1.18, 72], [2, 1.17, 75], [5*T, .51, 72]],
  [[0, 1.16, 74], [2*T, .55, 72], [2, .58, 69], [4*T, .69, 66]],
];
const orbitCoda = [
  orbitTheme[0], orbitTheme[1],
  [[0, .56, 62], [T, 1.19, 67], [2, 1.18, 70], [5*T, .53, 74]],
  [[0, 1.21, 72], [2*T, .56, 69], [2, 1.14, 66]],
];
const orbitVerseHarmony = ['gm','eb','bbD','d7','gm','cm','eb','d7'];
const orbitHarmony = [
  ...orbitVerseHarmony, 'eb','bbD','cm','gmBb','ebG','cm','dsus','d7',
  ...orbitVerseHarmony, 'cmEb','eb','aHalfDim','d7','gm','eb','bbD','d7',
  'gm','eb','gmD','d7',
];

export function brokenOrbit(band, bar) {
  const [root, low, middle, high] = orbitChords[orbitHarmony[bar]];
  const refrain = bar >= 8 && bar < 16;
  const bridge = bar >= 24 && bar < 28;
  const last = bar >= 28;
  const strong = bar >= 16 && !bridge;
  const tune = refrain ? orbitRefrain[bar - 8] : bridge ? orbitBridge[bar - 24] :
    bar >= 32 ? orbitCoda[bar - 32] : orbitTheme[bar >= 28 ? bar - 28 : bar % 8];
  const voice = refrain ? 'strings' : bridge ? 'horn' : 'lead';
  phrase(band, voice, tune, strong ? .95 : bridge ? .73 : .83);

  // Low pluck on one, piano offbeats on two and three. The voicing stays
  // close across the bass changes, like the left hand of a single pianist.
  band.note('bass', 0, bridge ? 2.60 : 1.65, root, strong ? .83 : bridge ? .45 : .57);
  if (bridge && bar < 26) {
    for (const pitch of [low, middle, high]) band.note('keys', 0, 2.85, pitch, .39);
    return;
  }
  band.note('bass', 2, 1.24, root + (refrain || bar % 4 === 3 ? 0 : 12), strong ? .64 : .51);
  for (const [at, pitch, velocity] of [[T, middle, .48], [T, high, .41], [2*T, low, .44],
    [4*T, middle, .45], [4*T, high, .40], [5*T, low, .36]]) {
    if (bar % 8 === 7 && at > 2) continue;
    band.note('keys', at, .45, pitch, velocity);
  }

  // In the refrain, horn phrases occupy the gaps after the strings' answers.
  if (refrain && bar % 2 === 1) {
    phrase(band, 'horn', [[2*T, .68, low], [4*T, 1.06, middle]], .60);
  }
  if (strong) {
    band.note('strings', 0, 3.63, high + 12, last ? .49 : .41);
    if (bar % 2 === 0) band.note('strings', 0, 1.86, middle, .38);
    band.hit('kick', 0, last ? .84 : .65);
    band.hit('tom', 2, last ? .71 : .50);
    if (bar % 4 === 3) band.hit('tom', 4*T, .47);
  }
  if (last) {
    // The bass and toms propel the reprise while the reed still carries the tune.
    for (const [beat, pitch, velocity] of [[T,low,.60],[2*T,middle,.50],[4*T,low,.56],[5*T,middle,.46]]) {
      band.note('pluck', beat, .32, pitch - 12, velocity);
    }
    if (bar >= 32) {
      // Horns broaden the return: an octave under the opening call, then a
      // lower answer which moves in contrary motion against the reed.
      if (bar % 2 === 0) {
        for (const [beat, length, pitch] of tune.slice(0, 3)) {
          band.note('horn', beat, length * .96, pitch - 12, .79);
        }
      } else {
        band.note('horn', 0, 1.82, low, .71);
        band.note('horn', 2, 1.13, middle, .65);
      }
      band.hit('ride', 0, .43);
    } else if (bar % 2 === 0) band.note('horn', 2, 1.43, high, .68);
    band.hit('snare', 2, .70);
    if (bar % 4 === 3) band.hit('snare', 5*T, .47);
  } else if (refrain) {
    band.hit('tom', 0, .48);
    if (bar % 2 === 0) band.hit('hat', 2, .29);
  }
}

// Long Range, in D minor. A–D is the beacon call; F–E–D is the answer.
// The signal is first exchanged between a distant bell and a low horn.
// At the relative-major crest they become one continuous singing line.
const rangeChords = {
  dm: [38, 53, 57, 62], bb: [34, 53, 58, 62], fC: [36, 53, 57, 60],
  csus: [36, 53, 55, 62], c: [36, 52, 55, 60], gm: [31, 53, 58, 62],
  dmF: [41, 53, 57, 62], a: [33, 52, 55, 61], f: [41, 53, 57, 60],
  bbD: [38, 53, 58, 62], asus: [33, 52, 57, 62], gBb: [34, 55, 58, 62],
};
const rangeHarmony = [
  'dm','bb','fC','csus','gm','dmF','bb','a',
  'dm','bb','f','c','gm','dmF','bb','a',
  'f','c','dm','bb','gm','bbD','asus','a',
  'bb','fC','gm','a','dm','bb','f','c',
  'dm','bb','gm','a',
];
const beacon = [
  [[.50, .94, 69], [2, 1.49, 74]],
  [[.25, 1.33, 65], [1.75, .55, 64, .85], [2.50, 1.19, 62]],
  [[.50, .94, 69], [2, 1.52, 72]],
  [[.25, 1.29, 67], [2, 1.43, 65]],
  [[0, 1.40, 67], [1.75, .52, 69], [2.5, 1.26, 70]],
  [[0, 1.68, 69], [2.25, 1.34, 65]],
  [[.5, 1.0, 65], [2, 1.53, 69]],
  [[0, 2.66, 64], [3.5, .35, 61, .72]],
];
const rangeTheme = [
  [[0, .88, 69], [1.5, 2.12, 74]],
  [[0, 1.40, 77], [1.5, .60, 76, .87], [2.25, 1.41, 74]],
  [[0, .87, 69], [1.5, 1.28, 72], [3, .71, 69]],
  [[0, 2.62, 67], [3.25, .52, 64, .82]],
  [[0, 1.32, 67], [1.5, .60, 69], [2.25, 1.40, 70]],
  [[0, 1.68, 69], [2.25, 1.42, 65]],
  [[0, .85, 65], [1.5, 1.35, 70], [3, .64, 69]],
  [[0, 2.76, 64], [3.5, .35, 69, .78]],
];
const horizon = [
  [[0, .85, 72], [1.5, 2.14, 77]],
  [[0, 1.41, 79], [1.5, .62, 77, .85], [2.25, 1.41, 76]],
  [[0, .85, 69], [1.5, 1.37, 74], [3, .65, 72]],
  [[0, 2.69, 70], [3.25, .47, 69]],
  [[0, 1.42, 70], [1.5, .58, 72], [2.25, 1.44, 74]],
  [[0, 1.71, 77], [2.25, 1.39, 74]],
  [[0, 2.72, 74], [3, .73, 69]],
  [[0, 2.88, 73]],
];
const homeSignal = [
  [[.50, .91, 69], [2, 1.49, 74]],
  [[.50, 1.33, 69], [2.25, 1.38, 65]],
  [[0, 1.40, 67], [1.5, .60, 69], [2.25, 1.38, 70]],
  [[0, 2.15, 69], [2.75, .92, 73]],
];
const rangeCoda = [
  rangeTheme[0], rangeTheme[1],
  [[0, 1.40, 67], [1.5, .61, 70], [2.25, 1.42, 74]],
  [[0, 1.40, 76], [1.5, .60, 74], [2.25, 1.17, 73]],
];

export function longRange(band, bar) {
  const [root, low, middle, high] = rangeChords[rangeHarmony[bar]];
  const intro = bar < 8;
  const crest = bar >= 16 && bar < 24;
  const breakaway = bar >= 24 && bar < 28;
  const final = bar >= 28;
  const tune = intro ? beacon[bar] : crest ? horizon[bar - 16] :
    breakaway ? homeSignal[bar - 24] : bar >= 32 ? rangeCoda[bar - 32] : rangeTheme[final ? bar - 28 : bar - 8];
  const voice = intro ? (bar % 2 === 0 ? 'bell' : 'horn') : crest ? 'strings' :
    breakaway ? (bar % 2 === 0 ? 'bell' : 'keys') : 'horn';
  phrase(band, voice, tune, intro ? .82 : breakaway ? .74 : .95);

  band.note('bass', 0, intro || breakaway ? 3.36 : 1.92, root, final ? .87 : breakaway ? .46 : intro ? .53 : .72);
  if (!intro && !breakaway) band.note('bass', 2, 1.65, root + (final ? 12 : 0), final ? .69 : .61);
  if (intro || breakaway) {
    // Stagger the chord gently under the spare beacon; let the radio answer alone.
    band.note('keys', 0, 2.64, low, breakaway ? .37 : .44);
    band.note('keys', .09, 2.59, middle, breakaway ? .30 : .37);
    if (bar % 2 === 0 || breakaway) band.note('keys', .18, 2.54, high, .34);
    if (bar >= 4 && bar !== 24 && bar !== 25) band.note('strings', .5, 3.17, low + 12, .33);
    if (bar === 7 || bar === 27) band.hit('tom', 3.5, .63);
    return;
  }

  // Three grounded keyboard attacks give the horn plenty of open space.
  for (const [beat, length, pitch, velocity] of [[0,1.36,low,.50],[0,1.36,high,.43],
    [1.5,.63,middle,.41],[2.5,1.20,low,.43],[2.5,1.20,high,.43]]) {
    band.note('keys', beat, length, pitch, velocity);
  }
  band.hit('kick', 0, final ? .90 : crest ? .76 : .58);
  if (bar % 2 === 0 || crest || final) band.hit('tom', 2, final ? .81 : .60);
  if (crest) {
    // The distant call reappears below the strings, an octave apart.
    band.note('horn', 0, 1.3, middle, .69);
    band.note('horn', 1.5, 2.08, high, .67);
    if (bar % 2 === 1) band.hit('ride', 3.5, .35);
  } else if (!final) {
    band.note('strings', 0, 3.55, high + 12, .35);
  }
  if (final) {
    if (bar >= 32) {
      // Violins carry the beacon's top line while the horn choir answers
      // below. Keep the penultimate bar's G minor open for the timeout.
      for (const [at, length, pitch] of tune) band.note('strings', at, length, pitch + 12, .59);
      band.note('horn', 0, 2.0, low, .78);
      band.note('horn', 2.25, 1.35, middle, .67);
      band.hit('ride', 0, .49);
    } else {
      band.note('strings', 0, 3.64, high + 12, .49);
    }
    band.note('strings', 0, 2.03, middle, .39);
    // Short-long pulses underneath the big unhurried theme.
    for (const [at, pitch, velocity] of [[.5, low, .66],[.75, middle, .49],
      [1.5, low, .63],[2.5, high, .68],[2.75,middle,.46],[3.5,low,.58]]) {
      band.note('pluck', at, .18, pitch, velocity);
    }
    band.hit('snare', 2, .76);
    if (bar % 2 === 1) {
      band.hit('tom', 3.25, .56);
      band.hit('snare', 3.75, .45);
    }
  }
}
