import { test } from 'node:test';
import assert from 'node:assert/strict';
import { playClip, stopAudio } from './audio.mjs';

test('clip progress follows media time, stops at the unlocked length and cancels on stop', async t => {
  let media;
  let tick;
  let finished = 0;
  const updates = [];
  const previousAudio = globalThis.Audio;
  globalThis.Audio = class {
    constructor() { media = this; this.duration = 100; this.currentTime = 0; }
    async play() { this.paused = false; }
    pause() { this.paused = true; }
    removeAttribute() {}
    load() {}
  };
  t.mock.method(globalThis, 'setInterval', callback => { tick = callback; return 1; });
  t.mock.method(globalThis, 'clearInterval', () => { tick = undefined; });
  try {
    const duration = await playClip({ streamUrl: 'test', duration: 100 }, 2, () => finished++, assert.fail,
      (elapsed, total) => updates.push([elapsed, total]));
    assert.equal(duration, 4);
    assert.deepEqual(updates.at(-1), [0, 4]);
    media.currentTime = 1.25;
    tick();
    assert.deepEqual(updates.at(-1), [1.25, 4]);
    tick();
    assert.deepEqual(updates.at(-1), [1.25, 4], 'buffering leaves the media clock unchanged');
    media.currentTime = 4.05;
    tick();
    assert.deepEqual(updates.at(-1), [4, 4]);
    assert.equal(finished, 1);
    assert.equal(media.paused, true);
    assert.equal(tick, undefined);
    await playClip({ streamUrl: 'test', duration: 100 }, 0, () => finished++, assert.fail,
      (elapsed, total) => updates.push([elapsed, total]));
    const staleTick = tick;
    stopAudio();
    const count = updates.length;
    staleTick();
    assert.equal(updates.length, count);
    assert.equal(finished, 1);
  } finally {
    stopAudio();
    if (previousAudio === undefined) delete globalThis.Audio;
    else globalThis.Audio = previousAudio;
  }
});

test('decoded audio progress uses the audio context clock', async t => {
  let context;
  let source;
  let tick;
  const updates = [];
  const previousContext = globalThis.AudioContext;
  globalThis.AudioContext = class {
    constructor() { context = this; this.currentTime = 10; this.destination = {}; }
    async resume() {}
    async decodeAudioData() { return { duration: 100 }; }
    createBufferSource() { source = { connect() {}, disconnect() {}, start() {}, stop() {} }; return source; }
  };
  t.mock.method(globalThis, 'setInterval', callback => { tick = callback; return 1; });
  t.mock.method(globalThis, 'clearInterval', () => { tick = undefined; });
  try {
    await playClip({ id: 'local-test', file: { async arrayBuffer() { return new ArrayBuffer(0); } } }, 2,
      () => {}, assert.fail, (elapsed, total) => updates.push([elapsed, total]));
    context.currentTime = 11.5;
    tick();
    assert.deepEqual(updates.at(-1), [1.5, 4]);
    source.onended();
    assert.deepEqual(updates.at(-1), [4, 4]);
    assert.equal(tick, undefined);
  } finally {
    stopAudio();
    if (previousContext === undefined) delete globalThis.AudioContext;
    else globalThis.AudioContext = previousContext;
  }
});
