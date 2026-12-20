import { demoTracks } from './catalog.mjs';
import { loadAudiusTracks } from './audius.mjs';
import { verifyTrackYear } from './recording-years.mjs';
import { verifiedRecordings } from './verified-recordings.mjs';
import { verifiedLibraryPages } from './verified-library.mjs';
import { CLIP_PERCENTAGES, POINTS, eligibleTracks, searchTracks, clipSeconds, shuffle } from './game.mjs';
import { playClip, stopAudio, getAudioDuration } from './audio.mjs';

const $ = id => document.getElementById(id);
const imported = [];
let onlineTracks = [];
let onlineCacheKey = '';
let onlineOffset = 100;
let onlineExhausted = false;
let activeSettings;
let pendingSelection = false;
let loading = false;
let category = 'Bollywood';
let pool = [], deck = [], track, selected, attempt = 0, finished = false, playing = false;
let score = 0, streak = 0, solved = 0, played = 0;
let playVersion = 0;

function selectionSettings() {
  return {
    source: $('music-source').value,
    category,
    keyword: $('catalog-keyword').value.trim(),
    from: Number($('from').value),
    to: Number($('to').value),
    valid: $('from').checkValidity() && $('to').checkValidity()
      && Boolean($('from').value && $('to').value) && Number($('from').value) <= Number($('to').value),
  };
}

function onlineKey(settings) {
  return `${settings.category}:${settings.keyword.toLowerCase()}`;
}

function selectionPool(settings) {
  const tracks = settings.source === 'audius' ? onlineTracks
    : settings.source === 'demo' ? demoTracks : imported;
  return eligibleTracks(tracks, settings.category, settings.from, settings.to);
}

function sameSettings(a, b) {
  return a.source === b.source && a.category === b.category
    && a.from === b.from && a.to === b.to && a.keyword === b.keyword;
}

function updatePool() {
  const settings = selectionSettings();
  const live = settings.source === 'audius';
  const needsLoad = live && onlineCacheKey !== onlineKey(settings);
  const count = settings.valid && !needsLoad ? selectionPool(settings).length : 0;
  $('catalog-keyword-label').hidden = !live;
  $('pool').textContent = !settings.valid ? 'Enter a valid release year range.'
    : loading ? 'Finding tracks…'
    : needsLoad ? 'Start a game to load verified songs.'
    : `${count} ${live ? 'verified' : 'playable'} ${count === 1 ? 'track' : 'tracks'} in this selection`;
  $('new-game').disabled = loading || !settings.valid || (!live && count === 0);
  $('load-more').hidden = !live || needsLoad || onlineExhausted;
  $('load-more').disabled = loading || !settings.valid;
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
    $('feedback').textContent = track ? '' : 'No verified tracks in this selection.';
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
  $('play').setAttribute('aria-label', completed ? 'Replay clip' : 'Play clip');
  $('play-label').textContent = completed ? 'Replay the snippet' : 'Play the snippet';
  if (!completed) renderPlaybackPosition(0, track ? clipSeconds(track.duration, attempt) : 0);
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
  renderPlaybackPosition(0, track ? clipSeconds(track.duration, attempt) : 0);
}

function showMysteryRecord() {
  $('record').hidden = false;
  $('stage-artwork').hidden = true;
  $('stage-artwork').replaceChildren();
}

function nextTrack() {
  resetPlayback();
  showMysteryRecord();
  clearGuess();
  attempt = 0;
  finished = false;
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
  $('feedback').textContent = track ? '' : 'No verified tracks in this year range. Choose another range or load more.';
  renderAttempt();
}

async function startGame() {
  const settings = selectionSettings();
  if (loading || !settings.valid) return;
  resetPlayback();
  showMysteryRecord();
  const live = settings.source === 'audius';
  if (live && onlineCacheKey !== onlineKey(settings)) {
    loading = true;
    $('play').disabled = true;
    $('guess-area').hidden = true;
    $('answer').hidden = true;
    $('skip-unavailable').hidden = true;
    $('round-title').textContent = 'Finding music…';
    $('stage-caption').textContent = 'Loading verified catalog';
    $('feedback').textContent = '';
    updatePool();
    try {
      onlineTracks = await loadAudiusTracks(settings.category, settings.keyword, AbortSignal.timeout(25000));
      onlineCacheKey = onlineKey(settings);
      onlineOffset = settings.keyword ? 100 : (verifiedLibraryPages[settings.category] || 1) * 100;
      onlineExhausted = false;
    } catch (error) {
      activeSettings = settings;
      pendingSelection = false;
      pool = deck = [];
      nextTrack();
      $('feedback').textContent = 'Audius is unavailable. Retry or choose another music library.';
      console.error(error);
      return;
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
  const demoMode = settings.source === 'demo';
  $('library-label').textContent = live ? 'Release-verified music · Audius' : demoMode ? 'Original demo library' : 'Your imported music';
  $('library-heading').textContent = 'About the library';
  $('library-description').textContent = live
    ? `${pool.length} release-verified songs in this game. Original dates come from independent release metadata. Hollywood includes English hits and film music.`
    : demoMode ? 'Original instrumental tracks with fictional credits.' : `${imported.length} imported tracks available in this browser session.`;
  $('provider-link').hidden = !live;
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
$('music-source').addEventListener('change', updatePool);
$('new-game').addEventListener('click', startGame);
$('load-more').addEventListener('click', async () => {
  const settings = selectionSettings();
  if (loading || settings.source !== 'audius' || onlineCacheKey !== onlineKey(settings)) return;
  loading = true;
  updatePool();
  try {
    const tracks = await loadAudiusTracks(settings.category, settings.keyword, AbortSignal.timeout(25000), onlineOffset);
    const known = new Set(onlineTracks.map(item => item.recordingKey));
    const additional = tracks.filter(item => !known.has(item.recordingKey));
    onlineTracks.push(...additional);
    onlineOffset += 100;
    onlineExhausted = additional.length === 0;
    if (activeSettings?.source === 'audius' && onlineKey(activeSettings) === onlineKey(settings)) {
      const eligible = eligibleTracks(additional, activeSettings.category, activeSettings.from, activeSettings.to);
      pool.push(...eligible);
      deck = shuffle([...deck, ...eligible]);
      $('library-description').textContent = `${pool.length} release-verified songs. Original dates come from independent release metadata.`;
      if (!track && pool.length) nextTrack();
    }
    $('feedback').textContent = additional.length ? `Loaded ${additional.length} more catalog tracks.` : 'No additional verified songs found in this search.';
  } catch (error) {
    $('feedback').textContent = 'Could not load more tracks. Please retry.';
    console.error(error);
  } finally {
    loading = false;
    updatePool();
  }
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && playing) resetPlayback();
});

$('play').addEventListener('click', async () => {
  if (playing) return resetPlayback();
  if (!track || pendingSelection) return;
  const version = ++playVersion;
  playing = true;
  renderPlaybackPosition(0, clipSeconds(track.duration, attempt));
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
  if (song.artwork) {
    const image = document.createElement('img');
    image.alt = '';
    image.loading = 'lazy';
    image.addEventListener('error', () => image.remove(), { once: true });
    image.src = song.artwork;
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
  $('results').classList.toggle('above', window.innerHeight - searchBounds.bottom < 220 && searchBounds.top > 220);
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
  $('answer').hidden = false;
  $('answer-status').textContent = correct ? `Correct! +${POINTS[attempt]} points` : 'Good try! The answer was…';
  $('answer-title').textContent = track.title;
  $('answer-meta').textContent = track.artists.join(', ');
  $('answer-year').textContent = `${track.year}${track.movie ? ` · ${track.movie}` : ''}`;
  $('year-source').hidden = !track.yearSource;
  if (track.yearSource) $('year-source').href = track.yearSource;
  $('stage-artwork').replaceChildren(makeArtwork(track));
  $('stage-artwork').hidden = false;
  $('record').hidden = true;
  $('answer-link').hidden = !track.sourceUrl;
  if (track.sourceUrl) $('answer-link').href = track.sourceUrl;
  $('stage-caption').textContent = correct ? 'Track identified' : 'Track revealed';
  $('feedback').textContent = '';
  renderStats();
  renderAttempt();
}

function guess(skip) {
  if (pendingSelection || finished || !track || (!skip && !selected)) return;
  resetPlayback();
  if (!skip && selected.id === track.id) return finishRound(true);
  if (attempt === CLIP_PERCENTAGES.length - 1) return finishRound(false);
  attempt++;
  clearGuess();
  renderAttempt();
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
$('import-open').addEventListener('click', () => $('import-dialog').showModal());
for (const button of document.querySelectorAll('.close')) button.addEventListener('click', () => button.closest('dialog').close());

$('import-form').addEventListener('submit', async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const data = new FormData(form);
  const button = form.querySelector('button[type=submit]');
  const title = data.get('title').trim();
  const artists = data.get('artists').split(',').map(artist => artist.trim()).filter(Boolean);
  if (!title || !artists.length) { $('import-status').textContent = 'Enter a song title and at least one artist.'; return; }
  button.disabled = true;
  $('import-status').textContent = 'Checking audio…';
  try {
    const file = data.get('audio');
    const duration = await getAudioDuration(file);
    if (!Number.isFinite(duration) || duration <= 0) throw new Error('Invalid duration');
    const candidate = { id: crypto.randomUUID(), title, artists, movie: data.get('movie').trim(), category: data.get('category'),
      year: Number(data.get('year')), duration, file, source: 'imported' };
    const song = verifyTrackYear(candidate, verifiedRecordings);
    if (!song) { $('import-status').textContent = 'This song could not be matched to a verified original release.'; return; }
    if (candidate.year !== song.year) { $('import-status').textContent = `The verified release year is ${song.year}. Update the year and try again.`; return; }
    if (imported.some(item => item.recordingKey === song.recordingKey)) { $('import-status').textContent = 'This song is already in your library.'; return; }
    imported.push(song);
    const importedOption = $('music-source').querySelector('[value=imported]');
    importedOption.disabled = false;
    importedOption.textContent = `My imported music (${imported.length})`;
    updatePool();
    form.reset();
    $('import-status').textContent = `Added ${song.title}. Add more tracks or select My imported music in the library menu.`;
  } catch (error) {
    $('import-status').textContent = 'Could not read this audio file. Try a supported full recording.';
    console.error(error);
  } finally { button.disabled = false; }
});
updatePool();
startGame();
