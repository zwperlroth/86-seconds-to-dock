// Original four-phrase score in 4/4. Each row is one bar: bass, chord, then a
// melody on eight swung eighth notes. A dash (0) gives the phrase room to breathe.
const BARS = [
  [38, [53, 57, 60], [69, 0, 72, 0, 74, 0, 0, 69]],
  [41, [53, 57, 64], [67, 0, 0, 69, 72, 0, 64, 0]],
  [36, [52, 55, 62], [67, 0, 71, 0, 69, 0, 0, 67]],
  [43, [53, 58, 62], [65, 0, 62, 0, 0, 0, 67, 0]],
  [38, [53, 57, 64], [69, 0, 72, 0, 76, 0, 0, 74]],
  [34, [53, 58, 62], [77, 0, 0, 74, 69, 0, 65, 0]],
  [41, [53, 57, 60], [72, 0, 69, 0, 67, 0, 0, 65]],
  [33, [52, 55, 61], [64, 0, 61, 0, 0, 0, 0, 0]],
  [34, [50, 53, 57], [65, 0, 69, 0, 72, 0, 0, 65]],
  [43, [50, 55, 58], [67, 0, 0, 70, 74, 0, 69, 0]],
  [38, [53, 57, 64], [76, 0, 74, 0, 69, 0, 0, 65]],
  [36, [52, 55, 62], [67, 0, 64, 0, 0, 0, 62, 0]],
  [41, [53, 57, 64], [69, 0, 72, 0, 76, 0, 0, 72]],
  [43, [53, 58, 62], [74, 0, 0, 70, 67, 0, 65, 0]],
  [33, [52, 55, 61], [64, 0, 67, 0, 73, 0, 0, 69]],
  [38, [50, 53, 57], [74, 0, 69, 0, 62, 0, 0, 0]],
];
const RATE = 16000;
const BEAT = 60 / 96;
const BAR = 4 * BEAT;
const SCORE_BARS = 36;
const TUTORIAL_BARS = 4;
const CODA_START = 32 * BAR;
const TAU = 2 * Math.PI;
// Leave headroom for simultaneous music, motor and rescue cues.
const OUTPUT_GAIN = 1.65;

function samples(ctx, seconds, write) {
  const buffer = ctx.createBuffer(1, Math.round(seconds * RATE), RATE);
  write(buffer.getChannelData(0));
  return buffer;
}

// A fundamental and a second harmonic share a short attack and soft release.
function note(out, start, duration, pitch, gain, harmonic) {
  const offset = Math.round(start * RATE);
  const count = Math.min(Math.round(duration * RATE), out.length - offset);
  const step = TAU * 440 * 2 ** ((pitch - 69) / 12) / RATE;
  for (let i = 0; i < count; i++) {
    const envelope = Math.min(1, i / 160, (count - 1 - i) / 400);
    const phase = i * step;
    out[offset + i] += gain * envelope * (1 - .65 * i / count) *
      (Math.sin(phase) + harmonic * Math.sin(2 * phase));
  }
}

// A pitched drum drops toward its fundamental, leaving room for the warning tick.
function drum(out, start, gain) {
  const offset = Math.round(start * RATE);
  const count = Math.min(.2 * RATE, out.length - offset);
  for (let i = 0; i < count; i++) {
    const t = i / RATE;
    const phase = TAU * (54 * t + .95 * (1 - Math.exp(-42 * t)));
    out[offset + i] += gain * Math.sin(phase) * Math.min(1, i / 32) * Math.exp(-32 * t);
  }
}

// Four bars over a D pedal: minor, flat II, G minor, then an altered A dominant.
// The brass answers in pairs and leaves a rest before the next downbeat.
const CHASE = [
  { chord: [50, 53, 57], lead: [74, 77, 76, 74], bass: 38 },
  { chord: [51, 55, 58], lead: [75, 79, 77, 75], bass: 38 },
  { chord: [50, 55, 58], lead: [79, 82, 81, 79], bass: 43 },
  { chord: [49, 52, 58], lead: [81, 82, 79, 73], bass: 33 },
];

function brass(out, start, beats, pitch, gain) {
  const freq = 440 * 2 ** ((pitch - 69) / 12);
  const offset = Math.round(start * RATE);
  const count = Math.min(Math.round(beats * BEAT * RATE), out.length - offset);
  for (let i = 0; i < count; i++) {
    const t = i / RATE;
    const phase = TAU * freq * t;
    const swell = Math.min(1, t / .045, (count - 1 - i) / (.06 * RATE));
    const tone = Math.sin(phase) + .45 * Math.sin(2 * phase) + .25 * Math.sin(3 * phase);
    out[offset + i] += gain * swell * (.8 * tone + .2 * Math.sin(phase * 1.006));
  }
}

function snare(out, start, gain, noise) {
  const offset = Math.round(start * RATE);
  const count = Math.min(.15 * RATE, out.length - offset);
  let previous = 0;
  for (let i = 0; i < count; i++) {
    const t = i / RATE;
    const white = noise();
    const snap = .52 * (white - previous) + .48 * Math.sin(TAU * 185 * t);
    out[offset + i] += gain * snap * Math.min(1, i / 20, (count - 1 - i) / 48) * Math.exp(-32 * t);
    previous = white;
  }
}

function chaseBar(out, bar, noise) {
  const start = bar * BAR;
  const { chord, lead, bass } = CHASE[bar % CHASE.length];
  const climax = bar >= 30; // Enter the final push with eleven seconds of oxygen left.
  const gain = .052 + .003 * Math.min(bar - 20, 12);
  // Three-three-two accents across eight bass notes suggest a gathering sprint.
  for (let n = 0; n < 8; n++) {
    const accent = n === 0 || n === 3 || n === 6;
    note(out, start + n * BEAT / 2, BEAT * .38, bass + (accent ? 0 : 12), accent ? .12 : .068, .56);
    if (accent) drum(out, start + n * BEAT / 2, climax ? .15 : .11);
  }
  for (let n = 0; n < 16; n++) {
    const pitch = chord[n % 3] + (n % 4 === 3 ? 24 : 12);
    note(out, start + n * BEAT / 4, .18 * BEAT, pitch, .047, .53);
  }
  for (const beat of [1, 3]) snare(out, start + beat * BEAT, .11, noise);
  if (bar < 24) {
    brass(out, start, 1.55, lead[0] - 12, gain);
    brass(out, start + 2.5 * BEAT, .85, lead[1] - 12, gain);
    return;
  }
  // The low calls open into a rising four-note fanfare, doubled in octaves at the peak.
  const entrances = [0, 1.5, 2.25, 3];
  for (let n = 0; n < entrances.length; n++) {
    const at = start + entrances[n] * BEAT;
    const length = n === 0 ? 1.32 : .58;
    brass(out, at, length, lead[n], gain);
    if (climax) brass(out, at, length, lead[n] - 12, .067);
  }
  if (climax) {
    // A marching pickup on beat four, with a triplet roll into every other bar.
    const strokes = bar % 2 ? 6 : 3;
    for (let n = 1; n < strokes; n++) {
      snare(out, start + (3 + n / strokes) * BEAT, .04 + .055 * n / strokes, noise);
    }
  }
}

function score(ctx, bars = SCORE_BARS) {
  return samples(ctx, bars * BAR, out => {
    const noise = noiseGenerator();
    for (let bar = 0; bar < bars; bar++) {
      if (bar >= 20) {
        chaseBar(out, bar, noise);
        continue;
      }
      // Replay the former finale at 40–50 seconds, spanning the 50% oxygen mark.
      const coda = bar >= 16;
      const [bass, chord, melody] = BARS[coda ? 12 + bar % 4 : bar % BARS.length];
      const start = bar * BAR;
      chord.forEach(pitch => note(out, start, 3.85 * BEAT, pitch, .021, .13));
      note(out, start, .78 * BEAT, bass, .075, .27);
      note(out, start + 1.5 * BEAT, .32 * BEAT, bass + 12, .038, .24);
      note(out, start + 2 * BEAT, 1.35 * BEAT, bass, .065, .22);
      melody.forEach((pitch, eighth) => {
        if (!pitch) return;
        const onset = (eighth / 2 + (eighth % 2) * .045) * BEAT;
        note(out, start + onset, .73 * BEAT, pitch, .054, .16);
        note(out, start + onset + .21, .39 * BEAT, pitch, .011, .07);
      });

      // The quiet first phrase acquires quarter-, eighth-, then sixteenth-note arpeggios.
      if (bar < 4) continue;
      const pulsesPerBeat = bar < 8 ? 1 : bar < 12 ? 2 : 4;
      const interval = BEAT / pulsesPerBeat;
      const pattern = [chord[0], chord[2], chord[1], chord[2] + 12];
      for (let pulse = 0; pulse < 4 * pulsesPerBeat; pulse++) {
        const pitch = pattern[pulse % pattern.length];
        note(out, start + pulse * interval, interval * .72, pitch, .049, .43);
      }
      if (bar < 8) continue;
      const drumSpacing = bar < 12 ? 2 : 1;
      for (let beat = 0; beat < 4; beat += drumSpacing) {
        drum(out, start + beat * BEAT, .11);
      }
      if (coda) {
        // A high sustained A against the changing chords and a doubled low pulse.
        note(out, start, 3.9 * BEAT, 81, .032, .18);
        drum(out, start + 3.5 * BEAT, .08);
      }
    }
  });
}

// The four campaign arrangements share the flight clock. Each writes one bar
// in its own meter and orchestration, leaving the timeout cadence in the same key.
function relay(out, start, bar, noise) {
  // Two radios trading a question and answer, over F, C, D minor and B-flat.
  const phrase = bar % 4;
  const bass = [41, 36, 38, 34][phrase];
  const call = [[72, 76, 77], [71, 67, 64], [69, 72, 74], [70, 74, 77]][phrase];
  const reply = [[69, 67], [67, 72], [65, 69], [65, 62]][phrase];
  note(out, start, 2.7 * BEAT, bass, .084, .18);
  for (const [i, beat] of [0, .75, 1.25].entries()) {
    note(out, start + beat * BEAT, .54 * BEAT, call[i], .070, .28);
  }
  for (const [i, beat] of [2, 3.25].entries()) {
    brass(out, start + beat * BEAT, .65, reply[i] - (bar % 8 < 4 ? 12 : 0), .050);
  }
  if (bar >= 8) {
    for (const beat of [.5, 1.5, 2.5, 3.5]) {
      note(out, start + beat * BEAT, .3 * BEAT, bass + 19, .065, .43);
    }
  }
  if (bar >= 16) {
    for (const beat of [0, 2]) drum(out, start + beat * BEAT, .13);
    snare(out, start + 3 * BEAT, .10, noise);
    brass(out, start + .75 * BEAT, 1.25, call[1] - 12, .055);
  }
  if (bar >= 26) {
    for (let n = 0; n < 16; n++) {
      note(out, start + n * BEAT / 4, .19 * BEAT, call[n % 3] - 12, .058, .46);
    }
    brass(out, start + 2 * BEAT, 1.75, reply[0] + 12, .072);
  }
}

function crossing(out, start, bar, noise) {
  // Short, syncopated bass strokes against clipped offbeat metal keys.
  const bass = [33, 34, 38, 31, 33, 36, 34, 37][bar % 8];
  const hook = [[76, 70, 69], [77, 74, 70], [77, 76, 74], [74, 70, 67]][bar % 4];
  for (const [i, beat] of [0, 1.5, 3].entries()) {
    note(out, start + beat * BEAT, .47 * BEAT, bass + (i === 1 ? 12 : 0), .105, .68);
    drum(out, start + beat * BEAT, .09);
  }
  for (const [i, beat] of [.5, 2.25, 3.5].entries()) {
    note(out, start + beat * BEAT, .35 * BEAT, hook[i], .084, .68);
  }
  if (bar >= 8) {
    snare(out, start + BEAT, .095, noise);
    snare(out, start + 2.75 * BEAT, .08, noise);
  }
  if (bar >= 16) {
    brass(out, start + .5 * BEAT, 1.6, hook[0] - 12, .073);
    brass(out, start + 2.25 * BEAT, 1.15, hook[1] - 12, .073);
  }
  if (bar >= 26) {
    for (let n = 0; n < 8; n++) {
      note(out, start + (.25 + n / 2) * BEAT, .19 * BEAT, bass + (n % 2 ? 19 : 12), .09, .52);
    }
    for (const beat of [2, 3.25, 3.75]) snare(out, start + beat * BEAT, .11, noise);
    brass(out, start, 2.75, hook[2], .07);
  }
}

function longRange(out, start, bar, noise) {
  // An ascending call leaves space for its echo, high above the slow-moving bass.
  const root = [38, 34, 41, 36, 43, 39, 38, 33][bar % 8];
  const call = [[69, 74], [65, 72], [69, 76], [67, 74],
    [70, 77], [67, 75], [65, 74], [64, 73]][bar % 8];
  brass(out, start, 3.4, root, .052);
  for (const [i, beat] of [.5, 2].entries()) {
    const at = start + BEAT * beat;
    note(out, at, BEAT * .82, call[i], .089, .17);
    note(out, at + .5 * BEAT, .52 * BEAT, call[i], .033, .10);
  }
  if (bar >= 8) {
    for (const beat of [0, 1.75, 2.5]) {
      note(out, start + beat * BEAT, .48 * BEAT, root + 12, .085, .41);
    }
  }
  if (bar >= 16) {
    brass(out, start + BEAT, 2.7, call[0] - 12, .072);
    for (const beat of [0, 2]) drum(out, start + beat * BEAT, .13);
    snare(out, start + 3 * BEAT, .105, noise);
  }
  if (bar >= 26) {
    for (let beat = 0; beat < 4; beat++) {
      for (const offset of [0, .5, .75]) {
        const at = start + (beat + offset) * BEAT;
        note(out, at, .20 * BEAT, root + (offset ? 19 : 12), .074, .47);
      }
    }
    brass(out, start + 2 * BEAT, 1.86, call[1], .086);
    for (const beat of [1.75, 3.5, 3.75]) snare(out, start + beat * BEAT, .08, noise);
  }
}

function orbit(out, start, bar, noise) {
  // A low pedal and long horn calls, with an uneven five-plus-three pulse.
  const bass = [38, 38, 39, 34, 43, 38, 34, 33][bar % 8];
  const horns = [[57, 62], [60, 57], [58, 63], [65, 62],
    [62, 67], [65, 64], [65, 62], [61, 64]][bar % 8];
  for (const beat of [0, 2.5]) {
    drum(out, start + beat * BEAT, .145);
    note(out, start + beat * BEAT, 1.25 * BEAT, bass, .10, .38);
  }
  brass(out, start, 2.15, horns[0], .075);
  brass(out, start + 2.5 * BEAT, 1.28, horns[1], .077);
  if (bar >= 8) {
    for (const beat of [.5, 1, 1.5, 2, 3, 3.5]) {
      note(out, start + beat * BEAT, .27 * BEAT, bass + 12, .08, .65);
    }
  }
  if (bar >= 16) {
    brass(out, start, 2.15, horns[0] + 12, .068);
    brass(out, start + 2.5 * BEAT, 1.28, horns[1] + 12, .067);
    for (const beat of [1.5, 3.5]) snare(out, start + beat * BEAT, .10, noise);
  }
  if (bar >= 26) {
    for (let n = 0; n < 16; n++) {
      const pitch = n < 10 ? horns[0] : horns[1];
      note(out, start + n * BEAT / 4, .18 * BEAT, pitch + (n % 2 ? 12 : 7), .064, .44);
    }
    for (const beat of [1, 2, 3]) drum(out, start + beat * BEAT, .135);
    snare(out, start + 3.75 * BEAT, .13, noise);
  }
}

const campaignBars = { 2: relay, 3: crossing, 4: orbit, 5: longRange };

function campaignScore(ctx, level) {
  return samples(ctx, SCORE_BARS * BAR, out => {
    const noise = noiseGenerator();
    for (let bar = 0; bar < SCORE_BARS; bar++) campaignBars[level](out, bar * BAR, bar, noise);
  });
}

function noiseGenerator() {
  let seed = 86;
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2147483648 - 1;
  };
}
function engine(ctx) {
  const noise = noiseGenerator();
  return samples(ctx, 1, out => {
    let low = 0;
    for (let i = 0; i < out.length; i++) {
      const t = i / RATE;
      low += .08 * (noise() - low);
      const seam = Math.min(1, i / 160, (out.length - 1 - i) / 160);
      out[i] = .085 * Math.sin(TAU * 45 * t) +
        .032 * Math.sin(TAU * 90 * t) + .045 * Math.sin(TAU * 180 * t) + seam * .28 * low;
    }
  });
}
const recipes = {
  score, engine,
  tutorial: ctx => score(ctx, TUTORIAL_BARS),
  timeout(ctx) {
    // Answer the chase in G minor with a falling brass call, then A7(b9) to D minor.
    return samples(ctx, 4.5, out => {
      for (const [beat, pitch, length] of [[0, 79, .45], [.5, 77, .45], [1, 73, .88]]) {
        brass(out, beat * BEAT, length, pitch, .094);
        brass(out, beat * BEAT, length, pitch - 12, .065);
      }
      drum(out, 0, .15);
      note(out, 0, BEAT, 43, .11, .36);
      for (const pitch of [33, 55, 58, 64]) {
        note(out, BEAT, .94 * BEAT, pitch, .064, .28);
      }
      const landing = 2 * BEAT;
      drum(out, landing, .18);
      for (const pitch of [38, 45, 53, 57, 62, 74]) {
        brass(out, landing, 4.8, pitch, pitch === 38 ? .11 : .055);
      }
      // Let the final chord ring across the report transition and decay to silence.
      const first = Math.round(landing * RATE);
      for (let i = first; i < out.length; i++) {
        out[i] *= Math.exp(-1.5 * (i - first) / RATE);
      }
    });
  },
  button(ctx) {
    const noise = noiseGenerator();
    return samples(ctx, .055, out => {
      for (let i = 0; i < out.length; i++) {
        const t = i / RATE;
        // A switch snaps shut, then settles against its housing.
        const snap = (.18 * noise() + .13 * Math.sin(TAU * 1450 * t)) * Math.exp(-360 * t);
        const tail = Math.max(0, t - .009);
        out[i] = snap + .19 * Math.sin(TAU * 390 * tail) * Math.exp(-130 * tail);
      }
    });
  },
  latch(ctx) {
    const noise = noiseGenerator();
    return samples(ctx, .065, out => {
      for (let i = 0; i < out.length; i++) {
        const t = i / RATE;
        out[i] = (noise() * .25 + .22 * Math.sin(TAU * 980 * t)) * Math.exp(-105 * t);
      }
    });
  },
  board(ctx) {
    return samples(ctx, .34, out => {
      note(out, 0, .13, 76, .22, .23);
      note(out, .12, .22, 83, .19, .12);
    });
  },
  warning(ctx) {
    return samples(ctx, .105, out => note(out, 0, .105, 88, .18, .38));
  },
};

// Launch, flight inputs and the sound control can all unlock browser audio.
// A single looped buffer avoids timer drift and gives resume a precise offset.
export function createFlightAudio(makeContext = () => {
  const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
  return Context ? new Context() : null;
}) {
  let ctx, master, scoreGain;
  let active = false, timed = false, paused = false, muted = false;
  let music = null, motor = null, musicOffset = 0, musicStart = 0;
  let missionClock, musicLevel = 1;
  const buffers = new Map();
  const voices = new Set();

  function silence(source) {
    if (!source) return;
    source.onended = null;
    source.stop();
    source.disconnect();
    voices.delete(source);
  }
  function clearVoices() {
    for (const source of voices) silence(source);
    music = motor = null;
  }
  function play(name, loop = false, offset = 0) {
    const isButton = name === 'button';
    if (ctx?.state !== 'running' || (!isButton && (!active || paused))) return null;
    if (!buffers.has(name)) {
      const buffer = name === 'score' && musicLevel !== 1
        ? campaignScore(ctx, musicLevel) : recipes[name](ctx);
      buffers.set(name, buffer);
    }
    const source = ctx.createBufferSource();
    source.buffer = buffers.get(name);
    source.loop = loop;
    if (name === 'score') source.loopStart = CODA_START;
    // A switch click can finish across a screen change or confirm muting the flight mix.
    const isScore = name === 'score' || name === 'tutorial';
    source.connect(isButton ? ctx.destination : isScore ? scoreGain : master);
    if (!isButton) voices.add(source);
    source.onended = () => {
      source.disconnect();
      voices.delete(source);
    };
    source.start(0, offset);
    return source;
  }
  function startScore() {
    if (missionClock) musicOffset = missionClock();
    const duration = (timed ? SCORE_BARS : TUTORIAL_BARS) * BAR;
    if (!timed) musicOffset %= duration;
    else if (musicOffset >= duration) {
      musicOffset = CODA_START + (musicOffset - CODA_START) % (duration - CODA_START);
    }
    scoreGain.gain.cancelScheduledValues(ctx.currentTime);
    scoreGain.gain.setValueAtTime(1, ctx.currentTime);
    music = play(timed ? 'score' : 'tutorial', true, musicOffset);
    if (music) musicStart = ctx.currentTime;
  }
  function syncOutput() {
    if (active && !paused && !music && ctx?.state === 'running') startScore();
  }
  function enable() {
    try {
      if (!ctx || ctx.state === 'closed') {
        clearVoices();
        ctx = makeContext();
        if (!ctx) return;
        master = ctx.createGain();
        master.gain.value = muted ? 0 : OUTPUT_GAIN;
        master.connect(ctx.destination);
        scoreGain = ctx.createGain();
        scoreGain.connect(master);
        buffers.clear();
        ctx.onstatechange = syncOutput;
      }
      if (ctx.state === 'running') syncOutput();
      else {
        // A browser may defer or reject the launch gesture. A later explicit
        // gesture can retry; never queue stale sound effects while locked.
        return ctx.resume().then(syncOutput, () => {});
      }
    } catch {
      // Device creation can fail; the next gesture may find an output device.
      if (!master) ctx = null;
    }
  }
  return {
    enable,
    async buttonClick(isSoundToggle = false) {
      if (muted && !isSoundToggle) return;
      const pressedAt = performance.now();
      const unlocking = enable();
      if (unlocking) await unlocking;
      // A browser can hold resume() until a later gesture. Drop an expired click.
      if (performance.now() - pressedAt < 250 && (!muted || isSoundToggle)) play('button');
    },
    outputState() {
      if (muted) return 'muted';
      return ctx?.state === 'running' ? 'running' : 'blocked';
    },
    begin(isTimed, elapsedSeconds, level = 1) {
      clearVoices();
      if (musicLevel !== level) {
        buffers.delete('score');
        musicLevel = Object.hasOwn(campaignBars, level) ? level : 1;
      }
      active = true;
      timed = isTimed;
      missionClock = elapsedSeconds;
      paused = false;
      musicOffset = 0;
      enable();
    },
    setPaused(next) {
      if (!active || paused === next) return;
      paused = next;
      if (paused) {
        if (music) musicOffset += ctx.currentTime - musicStart;
        clearVoices();
      } else {
        enable();
      }
    },
    finish(outOfOxygen) {
      if (!active) return;
      if (outOfOxygen && timed && ctx?.state === 'running') {
        // Fade the chase under the first brass note. Keep the ending on the
        // master bus so mute, retry and returning to the manual still apply.
        for (const voice of voices) {
          if (voice !== music) silence(voice);
        }
        if (music) {
          scoreGain.gain.setValueAtTime(1, ctx.currentTime);
          scoreGain.gain.linearRampToValueAtTime(0, ctx.currentTime + .08);
          music.stop(ctx.currentTime + .08);
        }
        play('timeout');
      } else {
        clearVoices();
      }
      active = false;
      music = motor = missionClock = null;
    },
    stop() {
      active = false;
      missionClock = null;
      clearVoices();
      musicOffset = 0;
    },
    engine(thrusting) {
      if (thrusting && !motor) motor = play('engine', true);
      if (!thrusting && motor) {
        silence(motor);
        motor = null;
      }
    },
    latch() { play('latch'); },
    board() { play('board'); },
    warning() { if (timed) play('warning'); },
    setMuted(next) {
      muted = next;
      if (master) master.gain.setTargetAtTime(muted ? 0 : OUTPUT_GAIN, ctx.currentTime, .008);
      if (!muted) enable();
    },
  };
}
