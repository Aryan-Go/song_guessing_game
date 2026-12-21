import { clipSeconds } from './game.mjs';

let context;
let source;
let activeTrack;
let activeBuffer;
let playbackRequest = 0;
let media;
let clipTimer;

// Render original, repeating instrumental themes at the full demo recording length.
function makeDemo(track, audioContext) {
  const sampleRate = 16000;
  const buffer = audioContext.createBuffer(1, track.duration * sampleRate, sampleRate);
  const samples = buffer.getChannelData(0);
  const scale = track.category === 'Bollywood' ? [0, 2, 3, 5, 7, 8, 11] : [0, 2, 4, 5, 7, 9, 11];
  const beat = 60 / (88 + track.seed * 7 % 52);
  const root = 130.81 * 2 ** ((track.seed * 5 % 12) / 12);
  const motif = Array.from({ length: 16 }, (_, i) => (i * i + track.seed * (i + 3)) % scale.length);
  for (let i = 0; i < samples.length; i++) {
    const time = i / sampleRate;
    const step = Math.floor(time / beat * 2);
    const position = time % (beat / 2);
    const frequency = root * 2 ** ((12 + scale[motif[step % motif.length]]) / 12);
    const phase = 2 * Math.PI * frequency * position;
    const envelope = Math.min(1, position * 80) * Math.exp(-position * 7);
    const bass = Math.sin(2 * Math.PI * root * time) * 0.11;
    const kickTime = time % beat;
    const kick = Math.sin(2 * Math.PI * (50 * kickTime + 2 * (1 - Math.exp(-kickTime * 35)))) * Math.exp(-kickTime * 22) * 0.24;
    samples[i] = (Math.sin(phase) + 0.3 * Math.sin(phase * 2)) * envelope * 0.23 + bass + kick;
  }
  return buffer;
}

export function stopAudio() {
  playbackRequest++;
  clearInterval(clipTimer);
  if (media) {
    media.onended = media.onerror = null;
    media.pause();
    media.removeAttribute('src');
    media.load();
    media = null;
  }
  if (source) {
    source.onended = null;
    source.stop();
    source.disconnect();
    source = null;
  }
}

// Stream directly from the official provider. Use the media clock so buffering
// does not consume any of the unlocked listening time.
async function streamClip(track, attempt, request, onEnd, onError, onProgress) {
  const audio = new Audio(track.streamUrl);
  media = audio;
  audio.preload = 'metadata';
  let loadTimeout;
  try {
    await Promise.race([audio.play(), new Promise((_, reject) => {
      loadTimeout = setTimeout(() => reject(new Error('Audio stream timed out')), 20000);
    })]);
  } finally {
    clearTimeout(loadTimeout);
  }
  if (request !== playbackRequest) return;
  if (!Number.isFinite(audio.duration) || audio.duration <= 0) {
    throw new Error('The stream did not report a full duration');
  }
  let seconds;
  if (track.isPreview) {
    const fullDuration = Number.isFinite(track.duration) && track.duration > 0 ? track.duration : audio.duration;
    track.previewDuration = audio.duration;
    seconds = Math.min(clipSeconds(fullDuration, attempt), audio.duration);
  } else {
    if (track.verifiedDuration && Math.abs(audio.duration - track.verifiedDuration) > 4) {
      throw new Error('The live recording duration does not match the verified release');
    }
    seconds = clipSeconds(audio.duration, attempt);
    track.duration = audio.duration;
  }
  const finish = () => {
    if (request !== playbackRequest) return;
    clearInterval(clipTimer);
    audio.pause();
    onProgress(Math.min(audio.currentTime, seconds), seconds);
    onEnd();
  };
  audio.onended = finish;
  audio.onerror = () => {
    if (request === playbackRequest) onError(new Error('Music stream interrupted'));
  };
  onProgress(0, seconds);
  clipTimer = setInterval(() => {
    if (request !== playbackRequest) return;
    if (audio.currentTime >= seconds) finish();
    else onProgress(audio.currentTime, seconds);
  }, 15);
  return seconds;
}

export async function playClip(track, attempt, onEnd, onError, onProgress = () => {}) {
  stopAudio();
  const request = playbackRequest;
  if (track.streamUrl) return streamClip(track, attempt, request, onEnd, onError, onProgress);
  context ??= new AudioContext();
  await context.resume();
  if (activeTrack !== track.id) {
    const buffer = track.demo ? makeDemo(track, context) : await context.decodeAudioData(await track.file.arrayBuffer());
    if (request !== playbackRequest) return;
    activeTrack = track.id;
    activeBuffer = buffer;
  }
  if (request !== playbackRequest) return;
  const seconds = clipSeconds(activeBuffer.duration, attempt);
  source = context.createBufferSource();
  source.buffer = activeBuffer;
  source.connect(context.destination);
  const startedAt = context.currentTime;
  source.onended = () => {
    if (request !== playbackRequest) return;
    clearInterval(clipTimer);
    source?.disconnect();
    source = null;
    onProgress(seconds, seconds);
    onEnd();
  };
  source.start(0, 0, seconds);
  onProgress(0, seconds);
  clipTimer = setInterval(() => {
    if (request === playbackRequest) onProgress(Math.min(context.currentTime - startedAt, seconds), seconds);
  }, 15);
  return seconds;
}

export function revealHookWindow(duration, isPreview = false) {
  if (!Number.isFinite(duration) || duration <= 0) return { start: 0, length: 0 };
  if (isPreview || duration <= 35) return { start: 0, length: duration };
  const length = Math.min(25, duration);
  const start = Math.round(Math.min(duration * 0.28, Math.max(0, duration - length)) * 10) / 10;
  return { start, length };
}

export async function playRevealHook(track, onEnd, onError, onProgress = () => {}) {
  stopAudio();
  const request = playbackRequest;
  if (track.streamUrl) {
    const audio = new Audio(track.streamUrl);
    media = audio;
    audio.preload = 'metadata';
    let loadTimeout;
    try {
      await Promise.race([audio.play(), new Promise((_, reject) => {
        loadTimeout = setTimeout(() => reject(new Error('Audio stream timed out')), 20000);
      })]);
    } finally {
      clearTimeout(loadTimeout);
    }
    if (request !== playbackRequest) return;
    if (!Number.isFinite(audio.duration) || audio.duration <= 0) {
      throw new Error('The stream did not report a full duration');
    }
    const { start, length } = revealHookWindow(audio.duration, Boolean(track.isPreview));
    if (start > 0) {
      try { audio.currentTime = start; } catch { /* Start from 0 if unseekable. */ }
    }
    const endAt = start + length;
    const finish = () => {
      if (request !== playbackRequest) return;
      clearInterval(clipTimer);
      audio.pause();
      onProgress(Math.min(Math.max(0, audio.currentTime - start), length), length);
      onEnd();
    };
    audio.onended = finish;
    audio.onerror = () => {
      if (request === playbackRequest) onError(new Error('Music stream interrupted'));
    };
    onProgress(0, length);
    clipTimer = setInterval(() => {
      if (request !== playbackRequest) return;
      const elapsed = Math.max(0, audio.currentTime - start);
      if (audio.currentTime >= endAt) finish();
      else onProgress(elapsed, length);
    }, 15);
    return length;
  }
  context ??= new AudioContext();
  await context.resume();
  if (activeTrack !== track.id) {
    const buffer = track.demo ? makeDemo(track, context) : await context.decodeAudioData(await track.file.arrayBuffer());
    if (request !== playbackRequest) return;
    activeTrack = track.id;
    activeBuffer = buffer;
  }
  if (request !== playbackRequest) return;
  const { start, length } = revealHookWindow(activeBuffer.duration, false);
  source = context.createBufferSource();
  source.buffer = activeBuffer;
  source.connect(context.destination);
  const startedAt = context.currentTime;
  source.onended = () => {
    if (request !== playbackRequest) return;
    clearInterval(clipTimer);
    source?.disconnect();
    source = null;
    onProgress(length, length);
    onEnd();
  };
  source.start(0, start, length);
  onProgress(0, length);
  clipTimer = setInterval(() => {
    if (request === playbackRequest) onProgress(Math.min(context.currentTime - startedAt, length), length);
  }, 15);
  return length;
}

export async function getAudioDuration(file) {
  context ??= new AudioContext();
  const buffer = await context.decodeAudioData(await file.arrayBuffer());
  return buffer.duration;
}
