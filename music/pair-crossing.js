// Beat positions are local to one 4/4 bar. The small gaps between notes let the
// envelopes articulate the phrases. Each line names its own stresses and rests.
function line(band, voice, notes, level, octave = 0) {
  for (const [beat, length, pitch, accent = 1] of notes) {
    band.note(voice, beat, length, pitch + octave, level * accent);
  }
}

function chord(band, voice, pitches, beat, length, level) {
  for (const pitch of pitches) band.note(voice, beat, length, pitch, level);
}

// RESCUE PAIR — The piano sings A–C–D–C. A second voice picks up its last C,
// answering in a lower register. In the refrain the two voices trade places.
const pairVerse = [
  [[0,1.43,69], [1.5,.40,72,.82], [2,1.36,74], [3.5,.43,72,.77]],
  [[0,1.77,67]], // A breath for the other pilot's answer.
  [[0,1.40,69], [1.5,.41,65,.80], [2,1.60,62,.92]],
  [[.5,1.36,65,.94], [2,1.63,67]],
  [[0,1.43,69], [1.5,.40,72,.83], [2,1.70,77]],
  [[0,1.43,74], [1.5,.37,72,.76], [2,1.72,70,.92]],
  [[.5,.84,69,.88], [1.5,.40,67,.8], [2,1.42,67]],
  [[0,2.72,65]],
];
const pairAnswer = [
  [],
  [[2,.63,64,.78], [2.75,.66,67,.87], [3.5,.42,69]],
  [[3.5,.37,60,.76]],
  [[0,.43,62,.84], [2.75,.68,62,.9], [3.5,.4,65]],
  [],
  [[3.5,.43,62,.84]],
  [[0,.38,62,.76], [2.75,.62,64,.86], [3.5,.46,67]],
  [[2.75,.6,60,.76], [3.5,.43,65,.91]],
];
// Mostly common tones above a descending bass, F–E–D–B-flat.
const pairVerseChanges = [
  [41,[53,57,60]], [40,[52,55,60]], [38,[53,57,60]], [34,[53,58,62]],
  [45,[53,57,60]], [43,[53,58,62]], [36,[53,55,62]], [41,[53,57,60]],
];
const pairRefrain = [
  [[0,1.37,74], [1.5,.4,77,.85], [2,1.64,79]],
  [[0,2.55,77], [3,.82,74,.82]],
  [[0,.89,72], [1,.40,69,.88], [1.5,1.34,72], [3,.85,77]],
  [[0,2.73,76]],
  [[0,1.40,74], [1.5,.41,77,.85], [2,1.36,81], [3.5,.42,79,.79]],
  [[0,1.42,77], [1.5,.4,74,.85], [2,1.70,70]],
  [[0,1.42,69], [1.5,.38,67,.82], [2,1.72,64]],
  [[0,2.72,65]],
];
const pairRefrainChanges = [
  [34,[50,53,57]], [43,[50,53,58]], [41,[53,57,60]], [40,[52,55,60]],
  [38,[50,53,57]], [34,[50,53,58]], [36,[52,55,60]], [41,[53,57,60]],
];
const pairBridge = [
  [[.5,.9,65], [1.5,.4,67,.82], [2,1.6,69]],
  [[0,1.78,70], [2.5,1.20,67,.88]],
  [[0,1.37,69], [1.5,.42,72,.82], [2,1.6,74]],
  [[0,1.88,73], [3,.82,69,.79]],
];
const pairBridgeChanges = [
  [38,[53,57,62]], [34,[53,58,62]], [43,[53,58,62]], [33,[52,55,61]],
];
const pairCoda = [
  [[0,1.40,69], [1.5,.43,72,.8], [2,1.64,74]],
  [[0,1.48,70], [2,1.43,65,.9]],
  [[0,1.42,67], [1.5,.39,70,.84], [2,1.64,74]],
  [[0,1.42,73], [1.5,.43,71,.78], [2,1.65,69]],
];
const pairCodaChanges = [
  [38,[53,57,62]], [34,[53,58,62]], [43,[50,55,58]], [33,[52,55,61]],
];

export function rescuePair(band, bar) {
  const pos = bar % 8;
  const intimate = bar < 8 || (bar >= 24 && bar < 28);
  const refrain = bar >= 16 && bar < 24;
  const bridge = bar >= 24 && bar < 28;
  const coda = bar >= 32;
  const rising = bar >= 28 || refrain;
  let tune = pairVerse[pos];
  let change = pairVerseChanges[pos];
  if (refrain) { tune = pairRefrain[pos]; change = pairRefrainChanges[pos]; }
  if (bridge) { tune = pairBridge[pos]; change = pairBridgeChanges[pos]; }
  if (coda) { tune = pairCoda[bar - 32]; change = pairCodaChanges[bar - 32]; }

  const [root, voicing] = change;
  const firstPilot = bar < 8 || bridge ? 'keys' : 'lead';
  line(band, firstPilot, tune, firstPilot === 'keys' ? .94 : .88);
  if (!refrain && !bridge && !coda) {
    line(band, firstPilot === 'keys' ? 'lead' : 'keys', pairAnswer[pos], .73);
    // The second chorus lands softly on its dominant before the refrain enters.
    if (bar === 15) line(band, 'bell', [[3,.42,72],[3.5,.42,69,.86]], .48);
  } else if (refrain && (pos === 1 || pos === 3 || pos === 7)) {
    const reply = pos === 1 ? [[2.75,.67,65],[3.5,.38,67]] :
      pos === 3 ? [[2.75,.68,67],[3.5,.40,72]] : [[2.75,.68,60],[3.5,.40,65]];
    line(band,'keys',reply,.78);
  }
  if (bar >= 28 && !coda) {
    // A tenor line rises underneath the returning theme, then falls back onto F.
    const tenor = [
      [[0,1.81,53],[2,1.60,57]], [[0,1.81,58],[2,1.60,62]],
      [[0,1.81,60],[2,1.60,55]], [[0,2.74,57]],
    ];
    line(band, 'horn', tenor[bar - 28], .72);
  }
  if (coda) line(band, 'horn', tune, .75, -12);

  // A bowed inner line sustains while the bass changes beneath it. The brighter
  // piano enters on the offbeat only once the opening duet is established.
  const suspension = bar === 6 || bar === 14 || bar === 30;
  chord(band, 'strings', voicing, .04, suspension ? 2.33 : 3.76, intimate ? .35 : bar >= 28 ? .52 : .43);
  if (suspension) chord(band, 'strings', [52,55,60], 2.5, 1.31, intimate ? .35 : .43);
  if (intimate) {
    band.note('bass', 0, pos % 2 === 0 ? 3.40 : 2.70, root, .65);
  } else {
    band.note('bass', 0, 1.52, root, bar >= 28 ? .94 : .82);
    band.note('bass', 2, pos % 2 === 0 ? 1.58 : .91, root + (pos % 2 === 0 ? 0 : 12), bar >= 28 ? .78 : .64);
    chord(band, 'keys', voicing, 1.5, .55, .43);
    if (rising) chord(band, 'keys', voicing, 3.25, .50, .41);
    if (bar >= 28) band.note('pluck', .75, .52, voicing[2] + 12, .63);
  }
  if (suspension) {
    // Let F, the suspension over C, fall to E.
    band.note('keys', 2.5, 1.28, 64, .57);
  }
  if (!intimate) {
    band.hit('kick', 0, rising ? .75 : .49);
    band.hit('snare', 2.02, rising ? .55 : .37);
    if (rising) { band.hit('hat', .52,.44); band.hit('hat', 2.52,.36); }
    if (bar >= 28) { band.hit('kick', 1.5, .57); band.hit('ride', 2.5, .42); }
  }
  if (rising && pos % 2 === 1) band.hit('kick', 3.5, .50);
  if ([15,23,31,35].includes(bar)) {
    band.hit('tom', 3.25, .53); band.hit('tom', 3.75, .66);
  }
  if ([16,28,32].includes(bar)) band.hit('ride', 0, .61);
}

// THE CROSSING — Four clipped notes (D–F–E–D) leave a deliberate gap before a
// low A. The second bar answers from an octave higher. Its eight-bar period
// alternates a held melody with a low ostinato in a 3+3+2 accent pattern.
const crossingTheme = [
  [[.50,.28,62,.78],[.875,.29,65],[1.25,.33,64,.89],[1.75,.91,62],[3.25,.53,57,.85]],
  [[.50,.27,62,.77],[.875,.31,65],[1.25,.35,67,.90],[2,1.36,69]],
  [[0,1.36,70],[1.5,.42,69,.83],[2,1.32,65],[3.5,.34,62,.78]],
  [[0,2.37,64],[3,.34,61,.85],[3.5,.34,64]],
  [[.5,.28,62,.78],[.875,.29,65],[1.25,.33,64,.89],[1.75,.94,62],[3.25,.53,69,.94]],
  [[.5,.28,67,.78],[.875,.29,70],[1.25,.33,69,.89],[1.75,1.48,67]],
  [[0,1.34,65],[1.5,.39,67,.85],[2,1.40,70],[3.5,.36,69,.80]],
  [[0,1.9,69],[2,.84,64,.85],[3,.36,61,.75]],
];
const crossingChanges = [
  [38,[53,57,62]], [36,[53,57,62]], [34,[53,58,62]], [33,[52,55,61]],
  [41,[53,57,62]], [43,[50,55,58]], [34,[53,58,62]], [33,[52,55,61]],
];
// The middle eight lengthen the very same rise-and-fall into a bowed line.
const crossingMiddle = [
  [[0,1.35,69],[1.5,.43,72,.83],[2,1.58,70]],
  [[0,2.45,67],[3,.80,64,.85]],
  [[0,1.36,67],[1.5,.41,70,.86],[2,1.58,69]],
  [[0,2.85,65]],
  [[.5,.64,65,.83],[1.25,.44,70],[2,1.68,74]],
  [[0,1.32,74],[1.5,.38,72,.86],[2,1.64,70]],
  [[0,1.88,69],[2,1.59,67,.88]],
  [[0,2.48,64],[3,.35,61,.8],[3.5,.35,64]],
];
const crossingMiddleChanges = [
  [41,[53,57,60]], [40,[52,55,60]], [43,[50,55,58]], [41,[50,53,57]],
  [34,[50,53,58]], [43,[50,55,58]], [33,[50,55,57]], [33,[52,55,61]],
];
// The second statement turns upward and then slips down to E, the leading
// note of the middle eight's F-major arrival.
const crossingTurn = [
  [[.5,.32,62,.8],[.875,.3,65],[1.25,.36,70],[1.75,1.16,74],[3.25,.55,72,.82]],
  [[0,1.4,73],[1.5,.43,69,.83],[2,1.15,67],[3.5,.41,64,.83]],
];
const crossingTag = [
  crossingTheme[0], crossingTheme[2], crossingTheme[5], crossingTheme[7],
];
const crossingTagChanges = [
  [38,[53,57,62]], [34,[53,58,62]], [43,[50,55,58]], [33,[52,55,61]],
];

export function theCrossing(band, bar) {
  const pos = bar % 8;
  const middle = bar >= 16 && bar < 24;
  const tag = bar >= 32;
  const late = bar >= 24;
  let tune = crossingTheme[pos];
  if (bar === 14 || bar === 15) tune = crossingTurn[bar - 14];
  if (middle) tune = crossingMiddle[pos];
  if (tag) tune = crossingTag[bar - 32];
  const [root, voicing] = tag ? crossingTagChanges[bar - 32] :
    middle ? crossingMiddleChanges[pos] : crossingChanges[pos];
  const dryCall = !middle && [0,1,4,5].includes(pos);
  if (bar === 1) {
    // Hand the pickup to the reed precisely where the held A answers the opening.
    line(band, 'pluck', tune.slice(0, 3), .90);
    line(band, 'lead', tune.slice(3), .87);
  } else {
    const voice = dryCall && bar < 8 ? 'pluck' : middle ? 'strings' : 'lead';
    line(band, voice, tune, middle ? .94 : .90);
  }
  if (late && (dryCall || tag)) line(band, 'pluck', tune, .64, -12);
  if (tag) {
    // Downbeat brass leaves room for the sharply articulated high answers.
    const calls = [
      [[0,.97,50],[2.75,.83,57,.84]], [[0,1.57,58],[2.75,.83,53,.84]],
      [[0,1.33,55],[2.75,.83,58,.84]], [[0,2.23,57],[3.25,.63,61,.82]],
    ];
    line(band, 'horn', calls[bar - 32], .78);
  }

  // Bass and kick lock to the first accent. The second bass stroke is answered
  // by the keys; leaving beat four sparse is what makes the pickup audible.
  band.note('bass', 0, middle ? 1.76 : .82, root, .87);
  if (!middle) band.note('bass', 1.5, .54, root, .67);
  band.note('bass', middle ? 2.5 : 3, middle ? .96 : .58, root + 12, .68);
  if (pos === 3 || pos === 7) {
    let pickup = 37; // C-sharp into D minor.
    if ((pos === 3 && !tag) || bar === 15) pickup = 40; // E into F.
    if (bar === 19) pickup = 33; // A into B-flat.
    band.note('bass', 3.75, .20, pickup, .55);
  }
  if (bar < 8) {
    chord(band, 'keys', voicing, 2.5, .63, .46);
    if (pos % 2 === 0) band.note('pluck', 0, .47, voicing[0], .50);
  } else if (middle) {
    chord(band, 'keys', voicing, 0, 1.55, .51);
    chord(band, 'keys', voicing, 2.75, .80, .42);
  } else {
    chord(band, 'keys', voicing, .02, .67, .47);
    chord(band, 'keys', voicing, 2.5, .64, .53);
    if (late) chord(band, 'strings', voicing.slice(0,2), .08, 3.67, .41);
  }

  band.hit('kick', 0, .78);
  if (middle) {
    band.hit('snare', 2.01, .54);
    band.hit('hat', 1.52, .44);
    band.hit('hat', 3.52, .39);
  } else {
    if (bar >= 8 || pos % 2) band.hit('kick', 1.5, .53);
    band.hit('snare', 2.015, late ? .71 : .52);
    for (const beat of [.50, 1.52, 2.50, 3.52]) {
      band.hit('hat', beat, beat === 1.52 || beat === 3.52 ? .32 : .49);
    }
  }
  if (late) {
    band.hit('kick', 3, .67);
    if (pos % 2 === 1) band.hit('snare', 3.76, .37);
  }
  if ([7,15,23,31,35].includes(bar)) {
    band.hit('tom', 3.25, .59); band.hit('tom', 3.75,.76);
  }
  if ([8,16,24,32].includes(bar)) band.hit('ride', 0, .65);
}
