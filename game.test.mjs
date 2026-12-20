import { test } from 'node:test';
import assert from 'node:assert/strict';
import { eligibleTracks, searchTracks, clipSeconds, CLIP_PERCENTAGES, POINTS } from './game.mjs';
import { demoTracks } from './catalog.mjs';

test('inclusive category and year filtering', () => {
  const pool = eligibleTracks(demoTracks, 'Hollywood', 2010, 2020);
  assert.ok(pool.some(track => track.year === 2010));
  assert.ok(pool.some(track => track.year === 2020));
  assert.ok(pool.every(track => track.category === 'Hollywood' && track.year >= 2010 && track.year <= 2020));
  assert.equal(eligibleTracks(demoTracks, 'All', 2020, 2010).length, 0);
});
test('title, movie, and every credited artist are searchable', () => {
  const track = demoTracks.find(track => track.title === 'Dil Ka Safar');
  for (const query of ['dil ka', 'last train', 'Ishaan', 'naina roy', 'ishaan naina']) {
    assert.ok(searchTracks(demoTracks, query).includes(track));
  }
  assert.deepEqual(searchTracks(demoTracks, 'unknown'), []);
});
test('clip length scales proportionally with full song duration', () => {
  assert.equal(clipSeconds(120, 0), 1.2);
  assert.equal(clipSeconds(360, 0), 3.6);
  assert.equal(clipSeconds(360, 5), 72);
  assert.ok(CLIP_PERCENTAGES.every((percent, index) => !index || percent > CLIP_PERCENTAGES[index - 1]));
  assert.ok(POINTS.every((points, index) => !index || points < POINTS[index - 1]));
});

test('Audius mapping preserves real recording dates and artist aliases, excludes gated tracks', async () => {
  const { toAudiusTrack } = await import('./audius.mjs');
  const record = {
    id: 'test123', title: 'A cover song', release_date: '2015-07-20T00:00:00Z',
    duration: 240, is_streamable: true, is_available: true,
    artists: [{ name: 'Artist One' }, { name: 'Artist Two' }], user: { name: 'Uploader' },
    cover_original_artist: 'Original Singer', cover_original_song_title: 'Original Title',
    album_backlink: { playlist_name: 'Movie Soundtrack' }, permalink: '/uploader/cover',
    artwork: { '150x150': 'https://example.com/cover.jpg' },
  };
  const track = toAudiusTrack(record, 'Bollywood');
  assert.equal(track.year, 2015);
  assert.equal(track.duration, 240);
  assert.equal(track.artwork, 'https://example.com/cover.jpg');
  assert.deepEqual(track.artists, ['Artist One', 'Artist Two']);
  assert.ok(track.streamUrl.includes('/tracks/test123/stream'));
  for (const query of ['Artist Two', 'Original Singer', 'Original Title', 'Movie Soundtrack']) {
    assert.deepEqual(searchTracks([track], query), [track]);
  }
  assert.equal(toAudiusTrack({ ...record, is_stream_gated: true }, 'Bollywood'), null);
  assert.equal(toAudiusTrack({ ...record, release_date: null }, 'Bollywood'), null);
  assert.equal(toAudiusTrack({ ...record, title: 'Bollywood songs collection', duration: 4500 }, 'Bollywood'), null);
});


test('upload filename cleanup keeps real song names and explicit artist credits', async () => {
  const { cleanSongTitle, toAudiusTrack } = await import('./audius.mjs');
  assert.equal(cleanSongTitle('01. Kabhi Jo Baadal Barse-Arijit Singh (Deshimc.net)'), 'Kabhi Jo Baadal Barse');
  assert.equal(cleanSongTitle('Guli_Mata_-_Saad_Lamjarred___Shreya_Ghoshal(256k)'), 'Guli Mata');
  assert.equal(cleanSongTitle('Dhokha Arijit Singh 128 Kbps'), 'Dhokha');
  assert.equal(cleanSongTitle('Song (Official Lyric Video)'), 'Song');
  assert.equal(cleanSongTitle('Martin Garrix & Arijit Singh - Angels For Each Other [RMX]'), 'Angels For Each Other [RMX]');
  assert.equal(cleanSongTitle('Arijit Singh - Tum Hi Ho (fingerstyle cover)'), 'Tum Hi Ho (fingerstyle cover)');
  const track = toAudiusTrack({ id: 'test', title: 'Kabhi Jo Baadal Barse-Arijit Singh (Deshimc.net)', release_date: '2013-01-01',
    duration: 225, is_streamable: true, user: { name: 'Uploader' } }, 'Bollywood');
  assert.equal(track.title, 'Kabhi Jo Baadal Barse');
  assert.deepEqual(track.artists, ['Arijit Singh']);
  assert.deepEqual(searchTracks([track], 'deshimc'), [track]);
});
