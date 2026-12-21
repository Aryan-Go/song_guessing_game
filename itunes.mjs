import { toAppleYearReference } from './recording-years.mjs';
import { normalize, searchTracks } from './game.mjs';
import { itunesLibrary } from './itunes-library.mjs';

const ITUNES_API = 'https://itunes.apple.com/search';
const EXCLUDED_VERSIONS = /\b(dialogue|dialogues|reprise|unplugged|instrumental|karaoke|tribute|remix|cover|lofi|slowed|reverb|acoustic|mashup|medley|commentary|interview|intro|outro)\b/i;

function compactKey(value) {
  return normalize(value).replace(/([aeiou])\1+/g, '$1');
}

function artworkUrls(record) {
  const small = typeof record.artworkUrl100 === 'string' && record.artworkUrl100.startsWith('https://')
    ? record.artworkUrl100 : '';
  if (!small) return [];
  const large = small.replace(/100x100bb(?=\.\w+$)/, '400x400bb');
  return large !== small ? [large, small] : [small];
}

export function toItunesTrack(record, category) {
  if (!record?.previewUrl || typeof record.previewUrl !== 'string' || !record.previewUrl.startsWith('https://')) {
    return null;
  }
  const reference = toAppleYearReference(record, category);
  if (!reference || reference.duration < 30 || reference.duration > 900) return null;
  if (EXCLUDED_VERSIONS.test(`${record.trackName ?? ''} ${record.collectionName ?? ''}`)) return null;
  const [artwork = '', ...artworkMirrors] = artworkUrls(record);
  const sourceUrl = typeof record.trackViewUrl === 'string' && record.trackViewUrl.startsWith('https://')
    ? record.trackViewUrl : reference.sourceUrl;
  const primaryArtist = normalize(reference.artists[0]).replaceAll(' ', '');
  const songKey = `${category}:${compactKey(reference.title)}:${primaryArtist}`;
  return {
    id: `itunes-${record.trackId}`,
    title: reference.title,
    artwork,
    artworkMirrors,
    movie: reference.movie,
    artists: reference.artists,
    category,
    year: reference.year,
    yearSource: reference.sourceUrl,
    duration: reference.duration,
    verifiedDuration: reference.duration,
    isPreview: true,
    previewDuration: 30,
    source: 'itunes',
    streamUrl: record.previewUrl,
    sourceUrl,
    recordingKey: songKey,
    aliases: [...new Set([record.trackName, record.collectionName, record.artistName].filter(Boolean))],
  };
}

// Keep one entry per song, preferring the earliest official release year and working artwork.
export function deduplicateItunesTracks(tracks) {
  const unique = new Map();
  for (const track of tracks) {
    if (!track) continue;
    const existing = unique.get(track.recordingKey);
    if (!existing
        || track.year < existing.year
        || (track.year === existing.year && !existing.artwork && track.artwork)) {
      unique.set(track.recordingKey, track);
    }
  }
  return [...unique.values()];
}

export async function searchItunesLive(category, keyword, signal) {
  const country = category === 'Bollywood' ? 'in' : 'us';
  const params = new URLSearchParams({
    term: keyword,
    country,
    media: 'music',
    entity: 'song',
    limit: '100',
  });
  const response = await fetch(`${ITUNES_API}?${params}`, { signal });
  if (!response.ok) throw new Error(`Apple Music search failed (${response.status})`);
  const { results } = await response.json();
  if (!Array.isArray(results)) throw new Error('Invalid Apple Music search response');
  return deduplicateItunesTracks(results.map(record => toItunesTrack(record, category)).filter(Boolean));
}

export async function loadItunesTracks(category, keyword = '', signal) {
  const cached = itunesLibrary.filter(track => track.category === category);
  if (!keyword) return cached;
  const localMatches = searchTracks(cached, keyword);
  try {
    const liveMatches = await searchItunesLive(category, keyword, signal);
    return deduplicateItunesTracks([...localMatches, ...liveMatches]);
  } catch (error) {
    if (localMatches.length) return localMatches;
    throw error;
  }
}
