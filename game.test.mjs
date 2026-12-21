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

test('Audius mapping keeps upload year separate from verified release dates and excludes gated tracks', async () => {
  const { toAudiusTrack } = await import('./audius.mjs');
  const record = {
    id: 'test123', title: 'A cover song', release_date: '2015-07-20T00:00:00Z',
    duration: 240, is_streamable: true, is_available: true,
    artists: [{ name: 'Artist One' }, { name: 'Artist Two' }], user: { name: 'Uploader' },
    cover_original_artist: 'Original Singer', cover_original_song_title: 'Original Title',
    album_backlink: { playlist_name: 'Movie Soundtrack' }, permalink: '/uploader/cover',
    artwork: {
      '150x150': 'https://node1.example.com/content/abc/150x150.jpg',
      '480x480': 'https://node1.example.com/content/abc/480x480.jpg',
      mirrors: ['https://node2.example.com', 'https://node3.example.com'],
    },
  };
  const track = toAudiusTrack(record, 'Bollywood');
  assert.equal(track.providerYear, 2015);
  assert.equal(track.year, undefined);
  assert.equal(track.duration, 240);
  assert.equal(track.artwork, 'https://node1.example.com/content/abc/480x480.jpg');
  assert.deepEqual(track.artworkMirrors, [
    'https://node2.example.com/content/abc/480x480.jpg',
    'https://node3.example.com/content/abc/480x480.jpg',
  ]);
  assert.deepEqual(track.artists, ['Artist One', 'Artist Two']);
  assert.ok(track.streamUrl.includes('/tracks/test123/stream'));
  for (const query of ['Artist Two', 'Original Singer', 'Original Title', 'Movie Soundtrack']) {
    assert.deepEqual(searchTracks([track], query), [track]);
  }
  assert.equal(toAudiusTrack({ ...record, is_stream_gated: true }, 'Bollywood'), null);
  assert.equal(toAudiusTrack({ ...record, release_date: null }, 'Bollywood').providerYear, null);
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


test('typo-tolerant search ranks the strongest title, artist and movie matches first', () => {
  const song = { title: 'Kabhi Jo Baadal Barse', artists: ['Arijit Singh'], movie: 'Jackpot', aliases: [] };
  const other = { title: 'Baadal', artists: ['Another Singer'], movie: 'Other Film', aliases: ['Kabhi Jo Baadal Barse'] };
  for (const query of ['kabhi jo badal barse', 'kabhi jo baadal bars', 'kabhi jo baadl brase', 'kabhi jo badl barse', 'arjit sing', 'jackpt', 'kabhi arjit']) {
    assert.equal(searchTracks([other, song], query)[0], song, query);
  }
  assert.equal(searchTracks([other, song], 'Kabhi Jo Baadal Barse')[0], song);
  assert.deepEqual(searchTracks([other, song], 'zzzzzzz'), []);
});

test('original year evidence corrects upload year and rejects unverified or alternate recordings', async () => {
  const { verifyTrackYear, toYearReference, toAppleYearReference } = await import('./recording-years.mjs');
  const reference = toYearReference({ id: 'recording-1', title: 'Kabhi Jo Baadal Barse', length: 254000,
    'first-release-date': '2013', 'artist-credit': [{ name: 'Arijit Singh' }],
    releases: [{ title: 'Jackpot', date: '2013', 'release-group': { title: 'Jackpot', 'secondary-types': ['Soundtrack'] } }] }, 'Bollywood');
  const upload = { id: 'audius-1', title: 'Kabhi Jo Baadal Barse', artists: ['Arijit Singh'], category: 'Bollywood',
    source: 'audius', year: 2022, providerYear: 2022, duration: 254, aliases: [] };
  const verified = verifyTrackYear(upload, [reference]);
  assert.equal(verified.year, 2013);
  assert.equal(verified.movie, 'Jackpot');
  assert.deepEqual(eligibleTracks([verified], 'Bollywood', 2010, 2020), [verified]);
  assert.deepEqual(eligibleTracks([verified], 'Bollywood', 2021, 2026), []);
  assert.deepEqual(eligibleTracks([upload], 'Bollywood', 2021, 2026), []);
  assert.equal(verifyTrackYear({ ...upload, title: upload.title + ' (cover)' }, [reference]), null);
  assert.equal(verifyTrackYear({ ...upload, duration: 100 }, [reference]), null);
  assert.equal(verifyTrackYear({ ...upload, sourceUrl: 'https://audius.co/user/kabhi-jo-baadal-barse-for-alto-saxophone' }, [reference]), null);
  assert.equal(verifyTrackYear({ ...upload, isAlternateRecording: true }, [reference]), null);
  assert.equal(verifyTrackYear({ ...upload, artists: ['Another Artist'] }, [reference]), null);
  assert.equal(verifyTrackYear({ ...upload, category: 'Hollywood' }, [reference]), null);
  assert.equal(verifyTrackYear(upload, []), null);
  const apple = toAppleYearReference({ trackId: 123, trackName: 'A Song', artistName: 'Artist One & Artist Two',
    collectionName: 'A Film (Original Motion Picture Soundtrack)', trackTimeMillis: 230000,
    releaseDate: '2014-03-05T12:00:00Z' }, 'Bollywood');
  assert.equal(apple.year, 2014);
  assert.equal(apple.movie, 'A Film');
  assert.deepEqual(apple.artists, ['Artist One', 'Artist Two']);
  assert.equal(toAppleYearReference({ trackId: 456, trackName: 'Song', artistName: 'Artist', collectionName: 'Compilation',
    trackTimeMillis: 200000, releaseDate: '2022-01-01' }, 'Bollywood'), null);
});


test('the saved playable catalog is fully source-backed and obeys every year filter', async () => {
  const { verifiedLibrary } = await import('./verified-library.mjs');
  const { verifiedRecordings } = await import('./verified-recordings.mjs');
  const { verifiedPool, loadAudiusTracks } = await import('./audius.mjs');
  const validated = verifiedPool(verifiedLibrary, verifiedRecordings);
  assert.equal(validated.length, verifiedLibrary.length);
  assert.ok(validated.length > 0);
  for (const category of ['Bollywood', 'Hollywood']) {
    const tracks = await loadAudiusTracks(category);
    assert.ok(tracks.length > 0);
    assert.ok(tracks.every(track => track.category === category && track.yearSource.startsWith('https://')));
    const era = eligibleTracks(tracks, category, 2010, 2020);
    assert.ok(era.length > 0);
    assert.ok(era.every(track => track.year >= 2010 && track.year <= 2020));
  }
  assert.ok(validated.some(track => track.title === 'Kabhi Jo Baadal Barse' && track.year === 2013));
});

test('iTunes preview mapping builds high-res artwork, deduplicates by earliest year and caps preview clip length', async () => {
  const { toItunesTrack, deduplicateItunesTracks } = await import('./itunes.mjs');
  const { playableClipSeconds } = await import('./game.mjs');
  const older = toItunesTrack({
    trackId: 1001,
    trackName: 'Tum Hi Ho',
    artistName: 'Arijit Singh & Mithoon',
    collectionName: 'Aashiqui 2 (Original Motion Picture Soundtrack)',
    releaseDate: '2013-04-01T00:00:00Z',
    trackTimeMillis: 262000,
    previewUrl: 'https://audio-ssl.itunes.apple.com/example.m4a',
    artworkUrl100: 'https://is1-ssl.mzstatic.com/image/thumb/100x100bb.jpg',
    trackViewUrl: 'https://music.apple.com/in/song/1001',
  }, 'Bollywood');
  const reissue = toItunesTrack({
    trackId: 1002,
    trackName: 'Tum Hi Ho',
    artistName: 'Arijit Singh',
    collectionName: 'Aashiqui 2 (Original Motion Picture Soundtrack)',
    releaseDate: '2018-01-01T00:00:00Z',
    trackTimeMillis: 262000,
    previewUrl: 'https://audio-ssl.itunes.apple.com/example2.m4a',
    artworkUrl100: 'https://is1-ssl.mzstatic.com/image/thumb/100x100bb.jpg',
  }, 'Bollywood');
  assert.equal(older.year, 2013);
  assert.equal(older.movie, 'Aashiqui 2');
  assert.equal(older.artwork, 'https://is1-ssl.mzstatic.com/image/thumb/400x400bb.jpg');
  assert.deepEqual(older.artworkMirrors, ['https://is1-ssl.mzstatic.com/image/thumb/100x100bb.jpg']);
  assert.equal(playableClipSeconds(older, 0), 2.62);
  assert.equal(playableClipSeconds(older, 5), 30);
  const deduped = deduplicateItunesTracks([reissue, older]);
  assert.equal(deduped.length, 1);
  assert.equal(deduped[0].year, 2013);
  // Reject South Indian genres from Bollywood and collapse Part 1/2/3 & version variants into one song.
  assert.equal(toItunesTrack({
    trackId: 2001, trackName: 'Azhagiye', artistName: 'A.R. Rahman', primaryGenreName: 'Tamil',
    collectionName: 'Kaatru Veliyidai (Original Motion Picture Soundtrack)',
    releaseDate: '2017-01-01T00:00:00Z', trackTimeMillis: 220000,
    previewUrl: 'https://audio-ssl.itunes.apple.com/tamil.m4a',
  }, 'Bollywood'), null);
  assert.equal(toItunesTrack({
    trackId: 2002, trackName: 'Dekha Ek Khwab, Pt. 2', artistName: 'Lata Mangeshkar', primaryGenreName: 'Bollywood',
    collectionName: 'Silsila (Original Motion Picture Soundtrack)',
    releaseDate: '1981-01-01T00:00:00Z', trackTimeMillis: 260000,
    previewUrl: 'https://audio-ssl.itunes.apple.com/pt2.m4a',
  }, 'Bollywood'), null);
  const pt1 = toItunesTrack({
    trackId: 2003, trackName: 'Dekha Ek Khwab, Pt. 1', artistName: 'Lata Mangeshkar', primaryGenreName: 'Bollywood',
    collectionName: 'Silsila (Original Motion Picture Soundtrack)',
    releaseDate: '1981-01-01T00:00:00Z', trackTimeMillis: 260000,
    previewUrl: 'https://audio-ssl.itunes.apple.com/pt1.m4a',
  }, 'Bollywood');
  const duet = toItunesTrack({
    trackId: 2004, trackName: 'Dekha Ek Khwab (Duet)', artistName: 'Kishore Kumar', primaryGenreName: 'Bollywood',
    collectionName: 'Silsila (Original Motion Picture Soundtrack)',
    releaseDate: '1981-01-01T00:00:00Z', trackTimeMillis: 260000,
    previewUrl: 'https://audio-ssl.itunes.apple.com/duet.m4a',
  }, 'Bollywood');
  assert.equal(pt1.title, 'Dekha Ek Khwab');
  assert.equal(deduplicateItunesTracks([pt1, duet]).length, 1);
});

test('the saved Apple Music preview catalog has 100+ songs per era with artwork and preview URLs', async () => {
  const { itunesLibrary } = await import('./itunes-library.mjs');
  const eras = [[1990, 1999], [2000, 2009], [2010, 2020], [2021, 2026]];
  for (const category of ['Bollywood', 'Hollywood']) {
    for (const [from, to] of eras) {
      const pool = eligibleTracks(itunesLibrary, category, from, to);
      assert.ok(pool.length >= 100, `${category} ${from}-${to} has ${pool.length}`);
      assert.ok(pool.every(track => track.artwork.startsWith('https://') && track.streamUrl.startsWith('https://')));
    }
  }
});

test('mixed catalog merges Audius and Apple Music, preferring full-length Audius and borrowing missing artwork', async () => {
  const { mergeCatalogTracks, loadMixedCatalog } = await import('./library.mjs');
  const audiusTrack = { id: 'audius-1', title: 'Tum Hi Ho', artists: ['Arijit Singh'], category: 'Bollywood', source: 'audius', year: 2013, yearSource: 'https://music.apple.com/in/song/1', artwork: '' };
  const itunesTrack = { id: 'itunes-1', title: 'Tum Hi Ho', artists: ['Arijit Singh'], category: 'Bollywood', source: 'itunes', year: 2013, yearSource: 'https://music.apple.com/in/song/1', artwork: 'https://is1-ssl.mzstatic.com/art.jpg', artworkMirrors: [] };
  const extraItunes = { id: 'itunes-2', title: 'Channa Mereya', artists: ['Arijit Singh'], category: 'Bollywood', source: 'itunes', year: 2016, yearSource: 'https://music.apple.com/in/song/2', artwork: 'https://is1-ssl.mzstatic.com/art2.jpg' };
  const merged = mergeCatalogTracks([audiusTrack], [itunesTrack, extraItunes]);
  assert.equal(merged.length, 2);
  assert.equal(merged[0].source, 'audius');
  assert.equal(merged[0].artwork, 'https://is1-ssl.mzstatic.com/art.jpg');
  const liveBollywood = await loadMixedCatalog('Bollywood');
  assert.ok(liveBollywood.length > 1500);
  assert.ok(liveBollywood.some(t => t.source === 'audius') && liveBollywood.some(t => t.source === 'itunes'));
});
