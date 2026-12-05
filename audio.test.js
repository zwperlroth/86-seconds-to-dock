import test from 'node:test';
import assert from 'node:assert/strict';
import { createFlightAudio } from './audio.js';

// A controllable audio clock exposes the starts, stops and sample offsets that
// Web Audio would send to the device. The buffers contain the real score/effects.
function clock() {
  const sources = [];
  const ctx = {
    currentTime: 0, state: 'running', destination: {},
    createGain: () => ({ connect() {}, gain: { setTargetAtTime() {}, cancelScheduledValues() {}, setValueAtTime() {}, linearRampToValueAtTime() {} } }),
    createBuffer(channels, length, rate) {
      const data = Array.from({length: channels}, () => new Float32Array(length));
      return { sampleRate: rate, numberOfChannels: channels, duration: length / rate, getChannelData: ch => data[ch] };
    },
    createBufferSource() {
      const source = {
        connect() {}, disconnect() {},
        start(when, offset) { this.offset = offset; },
        stop() { this.stopped = true; },
      };
      sources.push(source);
      return source;
    },
  };
  return { ctx, sources, live: () => sources.filter(source => !source.stopped) };
}

test('tutorial loops the opening four bars, resumes in phase and keeps flight effects', () => {
  const { ctx, live } = clock();
  let opens = 0;
  const audio = createFlightAudio(() => { opens++; return ctx; });
  audio.warning(); audio.engine(true); audio.board();
  assert.equal(opens, 0);
  audio.begin(false);
  audio.warning();
  const [loop] = live();
  assert.equal(live().length, 1);
  assert.ok(loop.loop);
  assert.equal(loop.buffer.duration, 10);
  audio.engine(true); audio.engine(true);
  assert.equal(live().length, 2);
  audio.engine(false);
  audio.latch(); audio.board();
  assert.equal(live().length, 3);
  ctx.currentTime = 24.75;
  audio.setPaused(true); audio.latch();
  assert.equal(live().length, 0);
  ctx.currentTime += 9;
  audio.setPaused(false);
  assert.equal(live().length, 1);
  assert.equal(live()[0].offset, 4.75);
  audio.begin(true);
  assert.equal(live().length, 1);
  const intro = loop.buffer.getChannelData(0);
  const mission = live()[0].buffer.getChannelData(0);
  // The loop gives the last pickup a short release at the seam.
  assert.deepEqual(intro.subarray(0, -4000), mission.subarray(0, intro.length - 4000));
  assert.equal(intro.at(-1), 0);
});

test('oxygen depletion resolves once, rings through results and clears on retry or exit', () => {
  const { ctx, live } = clock();
  const audio = createFlightAudio(() => ctx);
  audio.begin(true);
  audio.engine(true);
  audio.finish(true);
  audio.finish(true); audio.enable(); audio.engine(true); audio.warning();
  assert.equal(live().length, 1);
  const [ending] = live();
  assert.equal(ending.loop, false);
  const pcm = ending.buffer.getChannelData(0);
  const sr = pcm.length / ending.buffer.duration;
  const peak = (start, end) => pcm.subarray(start * sr, end * sr)
    .reduce((max, sample) => Math.max(max, Math.abs(sample)), 0);
  assert.ok(peak(0, 1) > .1);
  assert.ok(peak(1.25, 2) > .1, 'final chord sounds over the results');
  assert.ok(peak(3, 4) < peak(1.25, 2) / 4);
  assert.equal(pcm.at(-1), 0);
  audio.begin(true);
  assert.ok(ending.stopped);
  assert.equal(live().length, 1);
  audio.finish(false);
  assert.equal(live().length, 0);
  audio.begin(false); audio.finish(false);
  assert.equal(live().length, 0);
  audio.begin(true); audio.finish(true); audio.stop();
  assert.equal(live().length, 0);
});

test('mission score builds across 86 seconds, resumes in phase and only loops its coda', () => {
  const { ctx, live } = clock();
  const audio = createFlightAudio(() => ctx);
  audio.begin(true);
  const song = live()[0];
  assert.ok(song.loop);
  assert.equal(song.buffer.duration, 90);
  assert.equal(song.loopStart, 80);
  const pcm = song.buffer.getChannelData(0);
  const barLength = pcm.length / 36;
  for (let i = 0; i < 36; i++) {
    assert.ok(pcm.subarray(i * barLength, (i + 1) * barLength).some(v => Math.abs(v) > .05));
  }
  assert.ok(pcm.every(v => Number.isFinite(v) && Math.abs(v) <= 1));
  const energy = (startBar, endBar) => {
    const part = pcm.subarray(startBar * barLength, endBar * barLength);
    return part.reduce((sum, sample) => sum + sample ** 2, 0) / part.length;
  };
  const midpoint = energy(16, 20);
  assert.ok(midpoint > energy(0, 4));
  assert.ok(energy(20, 24) > midpoint);
  assert.ok(energy(30, 34) > 2 * midpoint, 'finale builds beyond the former peak');
  assert.equal(pcm[0], 0); assert.equal(pcm.at(-1), 0);
  audio.warning(); audio.engine(true);
  assert.equal(live().length, 3);
  ctx.currentTime = 43.75;
  audio.setPaused(true);
  assert.equal(live().length, 0);
  ctx.currentTime = 52;
  audio.setPaused(false);
  assert.equal(live()[0].offset, 43.75);
  ctx.currentTime += 4.25;
  audio.setPaused(true); audio.setPaused(false);
  assert.equal(live()[0].offset, 48);
  ctx.currentTime += 46;
  audio.setPaused(true); audio.setPaused(false);
  assert.equal(live()[0].offset, 84, 'even a late audio clock loops the urgent ending');
  audio.begin(true);
  assert.equal(live().length, 1);
  assert.equal(live()[0].offset, 0);
  audio.stop(); audio.engine(true); audio.warning(); audio.board(); audio.latch();
  assert.equal(live().length, 0);
});

test('a missing audio device leaves game transitions available', () => {
  const audio = createFlightAudio(() => null);
  audio.begin(true); audio.engine(true); audio.latch(); audio.board(); audio.warning();
  audio.setPaused(true); audio.setPaused(false); audio.setMuted(false); audio.stop();
});

test('a rejected launch unlocks at the current mission time with a single score', async () => {
  const { ctx, live } = clock();
  ctx.state = 'suspended';
  ctx.resume = async () => { throw new Error('Playback needs a gesture'); };
  const audio = createFlightAudio(() => ctx);
  let elapsed = 0;
  audio.begin(true, () => elapsed);
  await Promise.resolve();
  assert.equal(audio.outputState(), 'blocked');
  audio.engine(true);
  audio.latch();
  assert.equal(live().length, 0);

  ctx.resume = async () => { ctx.state = 'running'; ctx.onstatechange(); };
  elapsed = 70;
  audio.setMuted(false);
  await Promise.resolve();
  assert.equal(audio.outputState(), 'running');
  assert.equal(live().length, 1);
  assert.equal(live()[0].buffer.duration, 90);
  assert.equal(live()[0].offset, 70);
  audio.enable();
  assert.equal(live().length, 1);
  audio.latch();
  assert.equal(live().length, 2);
});

test('a late unlock cannot restart music after the mission ends', async () => {
  const { ctx, live } = clock();
  ctx.state = 'suspended';
  let release;
  ctx.resume = () => new Promise(resolve => { release = resolve; });
  const audio = createFlightAudio(() => ctx);
  audio.begin(true);
  audio.stop();
  ctx.state = 'running';
  ctx.onstatechange();
  release();
  await Promise.resolve();
  assert.equal(live().length, 0);
});

test('switch clicks work on the title, during a pause and after results, and respect mute', async () => {
  const { ctx, sources } = clock();
  const audio = createFlightAudio(() => ctx);
  await audio.buttonClick();
  const click = sources[0];
  assert.equal(click.loop, false);
  assert.ok(click.buffer.duration < .1);
  assert.ok(click.buffer.getChannelData(0).some(sample => Math.abs(sample) > .1));

  audio.begin(false);
  assert.equal(click.stopped, undefined);
  audio.setPaused(true);
  await audio.buttonClick();
  audio.stop();
  await audio.buttonClick();
  assert.deepEqual(sources.filter(source => !source.loop).map(source => source.buffer), Array(3).fill(click.buffer));

  audio.setMuted(true);
  await audio.buttonClick(true); // The switch itself confirms turning sound off.
  await audio.buttonClick();
  assert.equal(sources.length, 5);
  audio.setMuted(false);
  await audio.buttonClick(true);
  assert.equal(sources.length, 6);
});

test('the first manual click can unlock audio without starting the score', async () => {
  const { ctx, sources } = clock();
  ctx.state = 'suspended';
  ctx.resume = async () => { ctx.state = 'running'; };
  const audio = createFlightAudio(() => ctx);
  await audio.buttonClick();
  assert.equal(sources.length, 1);
  assert.equal(sources[0].loop, false);
});

test('the five flight scores have distinct phrases, build toward timeout, and restart in the selected level', () => {
  const { ctx, live } = clock();
  const audio = createFlightAudio(() => ctx);
  const openings = [];
  const energy = pcm => pcm.reduce((total, sample) => total + sample * sample, 0) / pcm.length;
  for (let level = 1; level <= 5; level++) {
    let elapsed = 0;
    audio.begin(true, () => elapsed, level);
    const [song] = live();
    assert.equal(song.loopStart, 80);
    const pcm = song.buffer.getChannelData(0);
    assert.ok(pcm.every(sample => Number.isFinite(sample) && Math.abs(sample) < .58));
    const rate = song.buffer.sampleRate;
    const opening = pcm.slice(0, rate * 10);
    assert.ok(energy(pcm.subarray(rate * 75, rate * 85)) > 1.4 * energy(opening));
    if (level > 1) {
      assert.equal(song.buffer.numberOfChannels, 2);
      const right = song.buffer.getChannelData(1);
      assert.ok(right.every(v => Number.isFinite(v) && Math.abs(v) < .58));
      assert.ok(opening.some((v, i) => Math.abs(v - right[i]) > .005));
      assert.equal(pcm.at(-1), pcm[rate * 80 - 1], 'clean splice into the last four bars');
    }
    for (const other of openings) {
      const difference = opening.reduce((sum, v, i) => sum + (v - other[Math.floor(i * other.length / opening.length)]) ** 2, 0) / opening.length;
      assert.ok(difference > .001, 'each opening has audibly different material');
    }
    openings.push(opening);
    elapsed = 53;
    audio.setPaused(true); audio.setPaused(false);
    assert.equal(live()[0].buffer, song.buffer);
    assert.equal(live()[0].offset, elapsed);
    audio.finish(true);
    const end = live()[0].buffer;
    assert.equal(end.duration, 4.5);
    assert.equal(end.numberOfChannels, song.buffer.numberOfChannels);
    const chord = end.getChannelData(0);
    assert.ok(energy(chord.subarray(end.sampleRate, 2 * end.sampleRate)) >
      8 * energy(chord.subarray(3.5 * end.sampleRate)));
    audio.begin(true, undefined, level);
    assert.equal(live()[0].offset, 0);
    assert.equal(live()[0].buffer, song.buffer);
    assert.equal(live().length, 1);
  }
  audio.begin(false);
  assert.equal(live()[0].buffer.duration, 10);
  audio.begin(true);
  assert.deepEqual(live()[0].buffer.getChannelData(0).subarray(0, openings[0].length), openings[0]);
});
