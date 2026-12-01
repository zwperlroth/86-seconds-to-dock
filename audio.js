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

function score(ctx) {
  return samples(ctx, SCORE_BARS * BAR, out => {
    for (let bar = 0; bar < SCORE_BARS; bar++) {
      const coda = bar >= 32;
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
      if (bar < 8) continue;
      const pulsesPerBeat = bar < 16 ? 1 : bar < 24 ? 2 : 4;
      const interval = BEAT / pulsesPerBeat;
      const pattern = [chord[0], chord[2], chord[1], chord[2] + 12];
      for (let pulse = 0; pulse < 4 * pulsesPerBeat; pulse++) {
        const pitch = pattern[pulse % pattern.length];
        note(out, start + pulse * interval, interval * .72, pitch, .049, .43);
      }
      if (bar < 16) continue;
      const drumSpacing = bar < 24 ? 2 : 1;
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
  let ctx, master;
  let active = false, timed = false, paused = false, muted = false;
  let music = null, motor = null, musicOffset = 0, musicStart = 0;
  let missionClock;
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
    if (!buffers.has(name)) buffers.set(name, recipes[name](ctx));
    const source = ctx.createBufferSource();
    source.buffer = buffers.get(name);
    source.loop = loop;
    if (name === 'score') source.loopStart = CODA_START;
    // A switch click can finish across a screen change or confirm muting the flight mix.
    source.connect(isButton ? ctx.destination : master);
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
    const duration = SCORE_BARS * BAR;
    if (musicOffset >= duration) {
      musicOffset = CODA_START + (musicOffset - CODA_START) % (duration - CODA_START);
    }
    music = play('score', true, musicOffset);
    if (music) musicStart = ctx.currentTime;
  }
  function syncOutput() {
    if (active && !paused && timed && !music && ctx?.state === 'running') startScore();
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
    begin(isTimed, elapsedSeconds) {
      clearVoices();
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
