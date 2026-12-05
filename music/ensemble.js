// Original instrument patches for the later mission scores. Write dry stereo first,
// then give the ensemble one shared room so solo phrases and massed chords sit together.
export const SAMPLE_RATE = 32000;
const BEAT = 60 / 96;
const TABLE_SIZE = 2048;
const MASK = TABLE_SIZE - 1;
const sine = Float32Array.from({ length: TABLE_SIZE }, (_, i) => Math.sin(i * 2 * Math.PI / TABLE_SIZE));

// Partials describe the bright end of each instrument's range. The amplitude and
// brightness envelopes evolve independently, particularly on a struck or plucked note.
const patches = {
  keys:    { partials: [1,.5,.24,.09,.13,.05], gain: .153, attack: .009, release: .29, decay: .72, sustain: .23, pan: -.19 },
  lead:    { partials: [1,.28,.48,.08,.18,.04,.08], gain: .121, attack: .043, release: .13, decay: .45, sustain: .85, pan: .02 },
  strings: { partials: [.8,.55,.43,.32,.29,.19,.18,.12,.08,.08,.07,.05], gain: .112, attack: .17, release: .30, decay: .85, sustain: .88, pan: -.12 },
  horn:    { partials: [.94,.68,.58,.39,.22,.12,.05,.02], gain: .138, attack: .085, release: .19, decay: .50, sustain: .81, pan: .16 },
  bass:    { partials: [1,.61,.26,.15,.09,.04], gain: .174, attack: .012, release: .082, decay: .25, sustain: .61, pan: 0 },
  pluck:   { partials: [.86,.52,.31,.18,.11,.13,.06,.04], gain: .126, attack: .005, release: .16, decay: .22, sustain: .11, pan: .25 },
  bell:    { partials: [1,.13,.05,.18], gain: .125, attack: .008, release: .48, decay: 1.1, sustain: .22, pan: -.29 },
};

const waves = new Map();
function wavetable(name, freq) {
  const patch = patches[name];
  const partials = Math.min(patch.partials.length, Math.floor(.46 * SAMPLE_RATE / freq));
  const key = name + partials;
  if (!waves.has(key)) {
    const table = new Float32Array(TABLE_SIZE);
    let peak = 0;
    for (let n = 0; n < TABLE_SIZE; n++) {
      let value = 0;
      for (let h = 1; h <= partials; h++) value += patch.partials[h - 1] * sine[(n * h) & MASK];
      table[n] = value;
      peak = Math.max(peak, Math.abs(value));
    }
    for (let n = 0; n < TABLE_SIZE; n++) table[n] /= peak;
    waves.set(key, table);
  }
  return waves.get(key);
}
function lookup(wave, phase) {
  const i = phase | 0, fraction = phase - i;
  return wave[i & MASK] * (1 - fraction) + wave[(i + 1) & MASK] * fraction;
}

function renderNote(left, right, start, gate, name, pitch, velocity) {
  const p = patches[name], freq = 440 * 2 ** ((pitch - 69) / 12);
  const wave = wavetable(name, freq);
  const keys = name === 'keys', bell = name === 'bell', strings = name === 'strings';
  const singing = strings || name === 'lead' || name === 'horn';
  const step = TABLE_SIZE * freq / SAMPLE_RATE;
  // A chord is played by several fingers or desks, with millisecond spreads
  // fixed to the score so a retry reproduces the same performance.
  const nuance = Math.sin(pitch * 8.31 + start * 11.91);
  const first = Math.round((start + .004 * (nuance + 1)) * SAMPLE_RATE);
  const held = Math.max(1, Math.round(gate * SAMPLE_RATE));
  const count = Math.min(left.length - first, held + Math.ceil(p.release * SAMPLE_RATE));
  const attack = Math.min(p.attack, gate * .45) * SAMPLE_RATE;
  const decay = Math.exp(-1 / (p.decay * SAMPLE_RATE));
  const damping = Math.exp(-1 / ((bell ? .32 : keys ? .18 : .12) * SAMPLE_RATE));
  const release = Math.exp(-6 / (p.release * SAMPLE_RATE));
  const pan = (1 + p.pan) * Math.PI / 4;
  const level = p.gain * velocity * (.96 + .04 * nuance);
  const gainL = level * Math.cos(pan), gainR = level * Math.sin(pan);
  let phase = 0, highPhase = 0, companion = (nuance + 1) * .15 * TABLE_SIZE;
  let envelope = 1, brilliance = 1, tail = 1;
  const lfoStep = TABLE_SIZE * (4.55 + .18 * nuance) / SAMPLE_RATE;
  const detune = strings ? 1.0031 : 1.00125;
  const highStep = step * (bell ? 3.97 : 2.006);
  // Velocity changes how sharply the hammer excites the tine. Breath and
  // lip-reed sounds settle gently into pitch as air reaches the instrument.
  const hammer = keys ? 185 * velocity : 0;
  const scoop = name === 'lead' ? .009 : name === 'horn' ? .006 : 0;
  const vibrato = singing ? (strings ? .0029 : .0022) : 0;
  for (let i = 0; i < count; i++) {
    const a = Math.min(1, i / attack);
    const bloom = a * (2 - a);
    if (i >= held) tail *= release;
    const amplitude = bloom * tail * (p.sustain + (1 - p.sustain) * envelope);
    const brightness = singing ? (.35 + .52 * bloom * velocity) : (.18 + .68 * brilliance * velocity);
    const overtone = keys || bell ? lookup(sine, highPhase) : 0;
    const body = lookup(sine, phase + TABLE_SIZE + hammer * brilliance * overtone);
    let tone = body + brightness * (lookup(wave, phase) - body);
    if (keys || bell) tone += (bell ? .35 : .22) * brilliance * overtone;
    if (bell) tone += .23 * brilliance * lookup(sine, phase * 2.71);
    let l = tone, r = tone;
    if (strings || name === 'horn') {
      const desk = lookup(wave, companion);
      l = .83 * tone + .17 * desk;
      r = .50 * tone + .50 * desk;
    }
    left[first + i] += gainL * amplitude * l;
    right[first + i] += gainR * amplitude * r;
    const wobble = vibrato * Math.min(1, i / (SAMPLE_RATE * .38)) * sine[(i * lfoStep) & MASK];
    phase += step * (1 + wobble - scoop * brilliance * brilliance);
    companion += step * (detune - .65 * wobble);
    highPhase += highStep;
    envelope *= decay;
    brilliance *= damping;
  }
}

const kit = new Map();
function drumSample(name) {
  if (kit.has(name)) return kit.get(name);
  const kick = name === 'kick', tom = name === 'tom', snare = name === 'snare';
  const cymbal = name === 'hat' || name === 'ride';
  if (!kick && !tom && !snare && !cymbal) throw Error('Unknown drum: ' + name);
  const time = kick ? .36 : tom ? .49 : snare ? .20 : name === 'ride' ? .48 : .095;
  const sample = new Float32Array(Math.ceil(SAMPLE_RATE * time));
  let seed = 8613, smooth = 0, previous = 0;
  for (let i = 0; i < sample.length; i++) {
    const t = i / SAMPLE_RATE;
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const noise = seed / 2147483648 - 1;
    smooth += .32 * (noise - smooth);
    const snap = noise - previous;
    previous = noise;
    const tap = Math.min(1, i / 28, (sample.length - i - 1) / 140);
    if (kick || tom) {
      const f = kick ? 51 : 86;
      const phase = 2 * Math.PI * (f * t + (kick ? 1.9 : 1.05) * (1 - Math.exp(-38 * t)));
      sample[i] = tap * (.73 * Math.sin(phase) + .17 * Math.sin(1.51 * phase)) * Math.exp(-(kick ? 15 : 10) * t)
        + tap * .14 * smooth * Math.exp(-100 * t);
    } else if (snare) {
      sample[i] = tap * (.72 * smooth * Math.exp(-22 * t) + .25 * snap * Math.exp(-32 * t)
        + .32 * Math.sin(2 * Math.PI * 178 * t) * Math.exp(-42 * t));
    } else {
      const metal = Math.sin(2 * Math.PI * 3461 * t + 1.4 * Math.sin(2 * Math.PI * 1087 * t));
      sample[i] = tap * (.48 * snap + .15 * metal) * Math.exp(-(name === 'ride' ? 13 : 46) * t);
    }
  }
  kit.set(name, sample);
  return sample;
}

function renderHit(left, right, start, name, velocity) {
  const sample = drumSample(name);
  const gain = { kick: .235, tom: .205, snare: .18, hat: .088, ride: .10 }[name] * velocity;
  const at = Math.round((start + (name === 'snare' ? .009 : 0)) * SAMPLE_RATE);
  const n = Math.min(sample.length, left.length - at);
  const spread = name === 'hat' ? .86 : name === 'tom' ? 1.09 : 1;
  for (let i = 0; i < n; i++) {
    left[at + i] += sample[i] * gain;
    right[at + i] += sample[i] * gain * spread;
  }
}

function mixRoom(left, right) {
  // Three unequal paths with cross-feedback and low-pass damping. The direct
  // sound stays up front; notes at the ends of phrases share a quiet stereo tail.
  const a = new Float32Array(1543), b = new Float32Array(2003), c = new Float32Array(2791);
  let ia = 0, ib = 0, ic = 0, da = 0, db = 0, dc = 0, low = 0;
  for (let i = 0; i < left.length; i++) {
    const l = left[i], r = right[i], mono = (l + r) * .5;
    low += .019 * (mono - low);
    const send = mono - low;
    da += .45 * (a[ia] - da); db += .38 * (b[ib] - db); dc += .32 * (c[ic] - dc);
    a[ia] = send + .50 * db; b[ib] = send - .47 * dc; c[ic] = send + .44 * da;
    left[i] = l + .13 * da + .055 * dc;
    right[i] = r + .13 * db - .045 * dc;
    if (++ia === a.length) ia = 0;
    if (++ib === b.length) ib = 0;
    if (++ic === c.length) ic = 0;
  }
}

export function renderArrangement(ctx, arrange) {
  const buffer = ctx.createBuffer(2, 90 * SAMPLE_RATE, SAMPLE_RATE);
  const left = buffer.getChannelData(0), right = buffer.getChannelData(1);
  let bar = 0;
  const band = {
    note(voice, beat, beats, pitch, velocity) {
      renderNote(left, right, (bar * 4 + beat) * BEAT, beats * BEAT, voice, pitch, velocity);
    },
    hit(instrument, beat, velocity) {
      renderHit(left, right, (bar * 4 + beat) * BEAT, instrument, velocity);
    },
  };
  for (; bar < 36; bar++) arrange(band, bar);
  mixRoom(left, right);
  // Ride the mix across whole phrases. Keep the quieter bridge written into
  // each arrangement, and leave enough headroom for motor and countdown cues.
  const framesPerBar = 4 * BEAT * SAMPLE_RATE;
  for (let i = 0; i < left.length; i++) {
    const bar = i / framesPerBar;
    const gain = .82 + .15 * Math.min(1, bar / 16) + .15 * Math.max(0, Math.min(1, (bar - 22) / 10));
    left[i] *= gain;
    right[i] *= gain;
  }
  // Crossfade into the pickup to bar 32 at the end of the safety loop.
  // The downbeat at 80s plays at full strength on both passes.
  const splice = SAMPLE_RATE * 80, fade = Math.round(SAMPLE_RATE * .045);
  for (const channel of [left, right]) {
    for (let i = 0; i < fade; i++) {
      const target = channel.length - fade + i, t = i / (fade - 1);
      channel[target] += (channel[splice - fade + i] - channel[target]) * t;
    }
  }
  return buffer;
}

// Each oxygen ending answers its level's theme in the same room as the score.
// Entries are seconds: the first call falls over G minor, A7 leads home to D minor.
const lastCalls = {
  2: ['keys', [[0,.40,74],[.44,.23,72],[.71,.48,69],[1.29,1.65,65]]],
  3: ['lead', [[0,.23,67],[.26,.22,70],[.53,.28,69],[.85,.32,61],[1.29,1.42,62]]],
  4: ['strings', [[0,.36,74],[.40,.25,79],[.70,.43,76],[1.29,1.85,74]]],
  5: ['horn', [[0,.51,77],[.63,.49,76],[1.29,1.8,74]]],
};

export function renderCadence(ctx, level) {
  const buffer = ctx.createBuffer(2, Math.round(4.5 * SAMPLE_RATE), SAMPLE_RATE);
  const l = buffer.getChannelData(0), r = buffer.getChannelData(1);
  const [voice, line] = lastCalls[level];
  for (const [at, duration, pitch] of line) renderNote(l, r, at, duration, voice, pitch, .92);
  for (const [at, duration, root, chord] of [
    [0,.59,43,[50,55,58]], [.625,.61,33,[52,55,61]], [1.29,2.28,38,[53,57,62]],
  ]) {
    renderNote(l,r,at,duration,'bass',root,.83);
    for (const pitch of chord) renderNote(l,r,at,duration,'strings',pitch,.53);
  }
  renderHit(l,r,0,'tom',.75);
  renderHit(l,r,1.29,'kick',.75);
  renderNote(l,r,1.33,2.18,'keys',50,.66);
  if (level === 5) renderNote(l,r,1.84,1.22,'bell',69,.49);
  mixRoom(l,r);
  const landing = Math.round(1.43 * SAMPLE_RATE);
  let tail = 1;
  const decay = Math.exp(-.93 / SAMPLE_RATE);
  for (let i = landing; i < l.length; i++) {
    tail *= decay;
    l[i] *= tail; r[i] *= tail;
  }
  return buffer;
}
