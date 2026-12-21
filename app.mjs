import { demoTracks } from './catalog.mjs';
import { loadMixedCatalog } from './library.mjs';
import { CLIP_PERCENTAGES, POINTS, eligibleTracks, searchTracks, playableClipSeconds, shuffle } from './game.mjs';
import { playClip, playRevealHook, stopAudio } from './audio.mjs';

const $ = id => document.getElementById(id);
let catalogTracks = [];
let catalogCacheKey = '';
let activeSettings;
let pendingSelection = false;
let loading = false;
let category = 'Bollywood';
let pool = [], deck = [], track, selected, attempt = 0, finished = false, playing = false;
let score = 0, streak = 0, solved = 0, played = 0;
let playVersion = 0;
let fxTimer;
let confettiFrame;

const CONFETTI_COLORS = ['#16866a', '#3d48c7', '#f59e0b', '#ec4899', '#10b981', '#6366f1', '#fbbf24'];

function selectionSettings() {
  return {
    category,
    keyword: $('catalog-keyword').value.trim(),
    from: Number($('from').value),
    to: Number($('to').value),
    valid: $('from').checkValidity() && $('to').checkValidity()
      && Boolean($('from').value && $('to').value) && Number($('from').value) <= Number($('to').value),
  };
}

function cacheKey(settings) {
  return `${settings.category}:${settings.keyword.toLowerCase()}`;
}

function selectionPool(settings) {
  return eligibleTracks(catalogTracks, settings.category, settings.from, settings.to);
}

function sameSettings(a, b) {
  return a.category === b.category && a.from === b.from && a.to === b.to && a.keyword === b.keyword;
}

function stopConfetti() {
  cancelAnimationFrame(confettiFrame);
  const canvas = $('fx-canvas');
  const ctx = canvas.getContext('2d');
  ctx?.clearRect(0, 0, canvas.width, canvas.height);
}

function launchConfettiCanvas() {
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const canvas = $('fx-canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const width = window.innerWidth;
  const height = window.innerHeight;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const particles = [];
  const spawnBurst = (originX, originY, baseAngle, spread, count, power) => {
    for (let i = 0; i < count; i++) {
      const angle = baseAngle + (Math.random() - 0.5) * spread;
      const speed = power * (0.45 + Math.random() * 0.75);
      particles.push({
        x: originX,
        y: originY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 6 + Math.random() * 8,
        aspect: 0.45 + Math.random() * 0.65,
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.28,
        tilt: Math.random() * Math.PI * 2,
        vTilt: 0.1 + Math.random() * 0.18,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        shape: i % 5 === 0 ? 'circle' : 'ribbon',
        life: 0,
        maxLife: 115 + Math.random() * 55,
      });
    }
  };

  // Dual side cannons + center burst for a rich full-viewport celebration.
  spawnBurst(width * 0.08, height * 0.92, -Math.PI * 0.34, 0.72, 46, 19);
  spawnBurst(width * 0.92, height * 0.92, -Math.PI * 0.66, 0.72, 46, 19);
  spawnBurst(width * 0.5, height * 0.52, -Math.PI * 0.5, Math.PI * 1.9, 48, 14);

  const frame = () => {
    ctx.clearRect(0, 0, width, height);
    let alive = 0;
    for (const p of particles) {
      p.life++;
      if (p.life > p.maxLife) continue;
      alive++;
      p.vx *= 0.985;
      p.vy = p.vy * 0.985 + 0.34;
      p.x += p.vx;
      p.y += p.vy;
      p.rotation += p.vRot;
      p.tilt += p.vTilt;
      const alpha = p.life > p.maxLife - 32 ? (p.maxLife - p.life) / 32 : 1;
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.scale(1, Math.cos(p.tilt));
      ctx.fillStyle = p.color;
      if (p.shape === 'circle') {
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.45, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(-p.size / 2, -p.size * p.aspect / 2, p.size, p.size * p.aspect);
      }
      ctx.restore();
    }
    if (alive > 0) confettiFrame = requestAnimationFrame(frame);
    else ctx.clearRect(0, 0, width, height);
  };
  confettiFrame = requestAnimationFrame(frame);
}

function clearRoundFx() {
  clearTimeout(fxTimer);
  stopConfetti();
  document.body.classList.remove('fx-win', 'fx-miss', 'fx-wrong-step');
  $('fx-art').replaceChildren();
  $('fx-banner').hidden = true;
}

function triggerRoundFx(kind, song = null, points = 0) {
  clearRoundFx();
  void document.body.offsetWidth;
  if (kind === 'wrong-step') {
    document.body.classList.add('fx-wrong-step');
    fxTimer = setTimeout(clearRoundFx, 540);
    return;
  }
  $('fx-art').replaceChildren(song ? makeArtwork(song) : '');
  $('fx-eyebrow').textContent = kind === 'win'
    ? (streak >= 2 ? `Nailed it · +${points} points · ${streak} streak` : `Nailed it · +${points} points`)
    : 'Missed it — the song was';
  $('fx-title').textContent = song?.title ?? '';
  $('fx-sub').textContent = song ? `${song.artists.join(', ')}${song.year ? ` (${song.year})` : ''}` : '';
  $('fx-banner').hidden = false;
  if (kind === 'win') {
    document.body.classList.add('fx-win');
    launchConfettiCanvas();
    fxTimer = setTimeout(clearRoundFx, 2500);
  } else {
    document.body.classList.add('fx-miss');
    fxTimer = setTimeout(clearRoundFx, 2650);
  }
}

function updatePool() {
  const settings = selectionSettings();
  const needsLoad = catalogCacheKey !== cacheKey(settings);
  const count = settings.valid && !needsLoad ? selectionPool(settings).length : 0;
  $('pool').textContent = !settings.valid ? 'Enter a valid release year range.'
    : loading ? 'Loading tracks…'
    : needsLoad ? 'Start a new game to apply this selection.'
    : count === 0 ? 'No songs matched this year range or filter.'
    : '';
  $('new-game').disabled = loading || !settings.valid;
  const changed = Boolean(activeSettings && !sameSettings(activeSettings, settings));
  if (changed) {
    if (playing) resetPlayback();
    $('play').disabled = true;
    $('guess-area').hidden = true;
    $('answer').hidden = true;
    $('skip-unavailable').hidden = true;
    $('feedback').textContent = 'Start a new game to apply the selected filters.';
  } else if (pendingSelection && !loading) {
    $('play').disabled = !track;
    $('guess-area').hidden = finished || !track;
    $('answer').hidden = !finished || !track;
    $('feedback').textContent = track ? '' : 'No tracks in this selection.';
  }
  pendingSelection = changed;
  document.querySelectorAll('#presets button').forEach(button => {
    const active = button.dataset.from === $('from').value && button.dataset.to === $('to').value;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });
}

function formatClipTime(seconds) {
  const tenths = Math.round(Math.max(0, seconds) * 10);
  const minutes = Math.floor(tenths / 600);
  const wholeSeconds = Math.floor(tenths / 10) % 60;
  return `${minutes}:${String(wholeSeconds).padStart(2, '0')}.${tenths % 10}`;
}

function renderPlaybackPosition(elapsed, duration) {
  const total = Number.isFinite(duration) && duration > 0 ? duration : 0;
  const position = Math.min(total, Math.max(0, elapsed));
  const progress = $('clip-progress');
  progress.style.setProperty('--progress', `${total ? position / total * 100 : 0}%`);
  progress.setAttribute('aria-valuemax', String(total || 1));
  progress.setAttribute('aria-valuenow', String(position));
  $('elapsed-time').textContent = formatClipTime(position);
  $('clip-time').textContent = total ? formatClipTime(total) : '—';
}

function resetPlayback(completed = false) {
  playVersion++;
  stopAudio();
  playing = false;
  $('stage').classList.remove('playing');
  $('play').textContent = '▶';
  $('play').setAttribute('aria-label', finished ? 'Replay hook' : completed ? 'Replay clip' : 'Play clip');
  $('play-label').textContent = finished ? 'Replay the main hook' : completed ? 'Replay the snippet' : 'Play the snippet';
  if (!completed) renderPlaybackPosition(0, track ? playableClipSeconds(track, attempt) : 0);
}

function clearGuess() {
  selected = null;
  $('search').value = '';
  $('results').hidden = true;
  $('selected').hidden = true;
  $('selected').replaceChildren();
  $('submit').disabled = true;
}

function renderStats() {
  for (const [name, value] of Object.entries({ score, streak, solved, played })) $(name).textContent = value;
}

function renderAttempt() {
  $('attempts').replaceChildren();
  CLIP_PERCENTAGES.forEach((percent, index) => {
    const bar = document.createElement('div');
    bar.className = index < attempt ? 'used' : index === attempt ? (finished && selected?.id === track?.id ? 'won' : 'current') : '';
    bar.title = `${percent}%`;
    $('attempts').append(bar);
  });
  $('attempt-label').textContent = `Attempt ${attempt + 1} of 6`;
  $('clip-label').textContent = `${CLIP_PERCENTAGES[attempt]}% unlocked`;
  renderPlaybackPosition(0, track ? playableClipSeconds(track, attempt) : 0);
}

function showMysteryRecord() {
  $('record').hidden = false;
  $('stage-artwork').hidden = true;
  $('stage-artwork').replaceChildren();
}

function nextTrack() {
  clearRoundFx();
  resetPlayback();
  showMysteryRecord();
  clearGuess();
  attempt = 0;
  finished = false;
  $('answer').classList.remove('won', 'missed');
  $('stage-artwork').classList.remove('reveal-pop');
  if (!deck.length) {
    deck = shuffle(pool);
    if (deck.length > 1 && deck.at(-1)?.id === track?.id) {
      [deck[0], deck[deck.length - 1]] = [deck[deck.length - 1], deck[0]];
    }
  }
  track = deck.pop();
  $('round-counter').textContent = `Round ${played + 1}`;
  $('round-title').textContent = track ? 'Mystery track' : 'No tracks available';
  $('stage-caption').textContent = 'Listen closely';
  $('answer').hidden = true;
  $('skip-unavailable').hidden = true;
  $('guess-area').hidden = !track;
  $('play').disabled = !track;
  $('feedback').textContent = track ? '' : 'No songs matched this year range or filter. Try another era.';
  renderAttempt();
}

async function startGame() {
  const settings = selectionSettings();
  if (loading || !settings.valid) return;
  clearRoundFx();
  resetPlayback();
  showMysteryRecord();
  if (catalogCacheKey !== cacheKey(settings)) {
    loading = true;
    $('play').disabled = true;
    $('guess-area').hidden = true;
    $('answer').hidden = true;
    $('skip-unavailable').hidden = true;
    $('round-title').textContent = 'Loading music…';
    $('stage-caption').textContent = 'Preparing your playlist';
    $('feedback').textContent = '';
    updatePool();
    try {
      const loaded = await loadMixedCatalog(settings.category, settings.keyword, [], AbortSignal.timeout(20000));
      catalogTracks = loaded.length || settings.keyword ? loaded : demoTracks.filter(item => item.category === settings.category);
      catalogCacheKey = cacheKey(settings);
    } catch (error) {
      catalogTracks = demoTracks.filter(item => item.category === settings.category);
      catalogCacheKey = '';
      console.error(error);
    } finally {
      loading = false;
      updatePool();
    }
  }
  activeSettings = settings;
  pendingSelection = false;
  pool = selectionPool(settings);
  deck = shuffle(pool);
  score = streak = solved = played = 0;
  $('game-category').textContent = `${settings.category} · ${settings.from === 1900 && settings.to === 2026 ? 'All years' : `${settings.from}–${settings.to}`}`;
  $('library-label').textContent = 'Live music ready';
  $('library-description').textContent = 'Blends verified full-length Audius recordings and official Apple Music 30-second previews with original release years.';
  renderStats();
  nextTrack();
  updatePool();
}

$('categories').addEventListener('click', event => {
  const button = event.target.closest('[data-category]');
  if (!button) return;
  category = button.dataset.category;
  document.querySelectorAll('.category').forEach(item => {
    item.classList.toggle('active', item === button);
    item.setAttribute('aria-pressed', String(item === button));
  });
  updatePool();
});
$('presets').addEventListener('click', event => {
  const button = event.target.closest('[data-from]');
  if (!button) return;
  $('from').value = button.dataset.from;
  $('to').value = button.dataset.to;
  updatePool();
});
for (const id of ['from', 'to', 'catalog-keyword']) $(id).addEventListener('input', updatePool);
$('new-game').addEventListener('click', startGame);
document.addEventListener('visibilitychange', () => {
  if (document.hidden && playing) resetPlayback();
});

async function startRevealPlayback(song) {
  if (!song || pendingSelection) return;
  const version = ++playVersion;
  playing = true;
  $('play').textContent = '■';
  $('play').setAttribute('aria-label', 'Stop song');
  $('play-label').textContent = 'Loading the hook…';
  try {
    const seconds = await playRevealHook(song, () => resetPlayback(true), () => {
      if (version === playVersion) resetPlayback();
    }, (elapsed, duration) => {
      if (version === playVersion) renderPlaybackPosition(elapsed, duration);
    });
    if (version !== playVersion || seconds === undefined) return;
    $('stage').classList.add('playing');
    $('play-label').textContent = 'Playing the main hook…';
  } catch {
    if (version === playVersion) resetPlayback();
  }
}

$('play').addEventListener('click', async () => {
  if (playing) return resetPlayback();
  if (!track || pendingSelection) return;
  if (finished) return startRevealPlayback(track);
  const version = ++playVersion;
  playing = true;
  renderPlaybackPosition(0, playableClipSeconds(track, attempt));
  $('play').textContent = '■';
  $('play').setAttribute('aria-label', 'Stop clip');
  $('play-label').textContent = 'Loading audio…';
  $('feedback').textContent = '';
  $('skip-unavailable').hidden = true;
  const playbackFailed = error => {
    if (version !== playVersion) return;
    resetPlayback();
    $('feedback').textContent = 'Audio could not play. Retry or choose another track.';
    $('skip-unavailable').hidden = false;
    console.error(error);
  };
  try {
    const seconds = await playClip(track, attempt, () => resetPlayback(true), playbackFailed, (elapsed, duration) => {
      if (version === playVersion) renderPlaybackPosition(elapsed, duration);
    });
    if (version !== playVersion || seconds === undefined) return;
    $('stage').classList.add('playing');
    $('play-label').textContent = 'Listening…';
  } catch (error) {
    playbackFailed(error);
  }
});

function makeArtwork(song) {
  const cover = document.createElement('span');
  cover.className = 'track-art';
  cover.setAttribute('aria-hidden', 'true');
  cover.textContent = '♪';
  const sources = [song.artwork, ...(song.artworkMirrors ?? [])].filter(Boolean);
  if (sources.length) {
    const image = document.createElement('img');
    image.alt = '';
    image.loading = 'lazy';
    let index = 0;
    image.addEventListener('error', () => {
      index++;
      if (index < sources.length) image.src = sources[index];
      else image.remove();
    });
    image.src = sources[0];
    cover.append(image);
  }
  return cover;
}

function trackDetails(song) {
  const details = document.createElement('span');
  details.className = 'track-details';
  const title = document.createElement('strong');
  const artists = document.createElement('small');
  title.textContent = song.title;
  artists.textContent = song.artists.join(', ');
  details.append(title, artists);
  return details;
}

$('search').addEventListener('input', () => {
  selected = null;
  $('selected').hidden = true;
  $('submit').disabled = true;
  const query = $('search').value.trim();
  const matches = searchTracks(pool, query);
  $('results').replaceChildren();
  $('results').hidden = !query;
  const searchBounds = $('search').getBoundingClientRect();
  $('results').classList.toggle('above', window.innerHeight - searchBounds.bottom < 240 && searchBounds.top > 240);
  for (const match of matches.slice(0, 40)) {
    const button = document.createElement('button');
    button.type = 'button';
    button.append(makeArtwork(match), trackDetails(match));
    button.addEventListener('click', () => {
      selected = match;
      $('search').value = match.title;
      $('selected').replaceChildren(makeArtwork(match), trackDetails(match));
      $('selected').hidden = false;
      $('results').hidden = true;
      $('submit').disabled = false;
      $('submit').focus();
    });
    $('results').append(button);
  }
  if (!matches.length && query) {
    const message = document.createElement('p');
    message.textContent = 'No matching tracks in this collection and era.';
    $('results').append(message);
  }
});
$('search').addEventListener('keydown', event => {
  if (event.key === 'ArrowDown') {
    event.preventDefault();
    $('results').querySelector('button')?.focus();
  }
  if (event.key === 'Escape') $('results').hidden = true;
});
document.addEventListener('click', event => {
  if (!event.target.closest('.search-wrap')) $('results').hidden = true;
});

function finishRound(correct) {
  finished = true;
  played++;
  if (correct) { score += POINTS[attempt]; streak++; solved++; }
  else streak = 0;
  $('guess-area').hidden = true;
  $('answer').classList.toggle('won', correct);
  $('answer').classList.toggle('missed', !correct);
  $('answer').hidden = false;
  $('answer-status').textContent = correct ? `Correct! +${POINTS[attempt]} points` : 'Good try! The answer was…';
  $('answer-title').textContent = track.title;
  $('answer-meta').textContent = track.artists.join(', ');
  $('answer-year').textContent = `${track.year}${track.movie ? ` · ${track.movie}` : ''}`;
  $('year-source').hidden = !track.yearSource;
  if (track.yearSource) $('year-source').href = track.yearSource;
  $('stage-artwork').replaceChildren(makeArtwork(track));
  $('stage-artwork').classList.remove('reveal-pop');
  void $('stage-artwork').offsetWidth;
  $('stage-artwork').classList.add('reveal-pop');
  $('stage-artwork').hidden = false;
  $('record').hidden = true;
  $('answer-link').hidden = !track.sourceUrl;
  if (track.sourceUrl) {
    $('answer-link').href = track.sourceUrl;
    $('answer-link').textContent = track.source === 'itunes' ? 'Listen on Apple Music' : 'Listen on Audius';
  }
  $('stage-caption').textContent = correct ? 'Track identified' : 'Track revealed';
  $('feedback').textContent = '';
  renderStats();
  renderAttempt();
  triggerRoundFx(correct ? 'win' : 'miss', track, POINTS[attempt]);
  startRevealPlayback(track);
}

function guess(skip) {
  if (pendingSelection || finished || !track || (!skip && !selected)) return;
  resetPlayback();
  if (!skip && selected.id === track.id) return finishRound(true);
  if (attempt === CLIP_PERCENTAGES.length - 1) return finishRound(false);
  attempt++;
  clearGuess();
  renderAttempt();
  if (!skip) triggerRoundFx('wrong-step');
  $('feedback').textContent = skip ? 'More audio unlocked.' : 'Try again with a longer snippet.';
}
$('submit').addEventListener('click', () => guess(false));
$('skip').addEventListener('click', () => guess(true));
$('next').addEventListener('click', nextTrack);
$('skip-unavailable').addEventListener('click', () => {
  pool = pool.filter(candidate => candidate.id !== track?.id);
  deck = deck.filter(candidate => candidate.id !== track?.id);
  nextTrack();
});
$('how').addEventListener('click', () => $('help-dialog').showModal());
for (const button of document.querySelectorAll('.close')) button.addEventListener('click', () => button.closest('dialog').close());

updatePool();
startGame();
