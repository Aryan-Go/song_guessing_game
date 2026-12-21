import { toAppleYearReference } from './recording-years.mjs';
import { normalize, searchTracks } from './game.mjs';
import { itunesLibrary } from './itunes-library.mjs';

const ITUNES_API = 'https://itunes.apple.com/search';
const EXCLUDED_VERSIONS = /\b(dialogue|dialogues|reprise|unplugged|instrumental|karaoke|tribute|remix|cover|lofi|slowed|reverb|acoustic|mashup|medley|commentary|interview|intro|outro)\b/i;
const SECONDARY_PART = /(?:,\s*|\s*[-–—]\s*|\(\s*|\[\s*)(?:(?:part|pt\.?)\s*(?:[2-9]|ii|iii|iv)|(?:ii|iii|iv)\s*(?:\)|\]|$)|version\s*[2-9]|sad(?:\s+version)?|slow(?:\s+version)?)/i;
const VARIANT_SUFFIX = /(?:\s*,\s*(?:part|pt\.?)\s*(?:\d+|[ivx]+)|\s*[-–—]\s*(?:(?:part|pt\.?)\s*(?:\d+|[ivx]+)|(?:male|female|sad|happy|duet|solo|slow|fast|original)(?:\s+(?:version|vocals?))?|version\s*\d+|[ivx]+)|\s*[\[(]\s*(?:(?:part|pt\.?)\s*(?:\d+|[ivx]+)|(?:male|female|sad|happy|duet|solo|slow|fast|original)(?:\s+(?:version|vocals?))?|version\s*\d+|[ivx]+)\s*[\])])+$/i;
const SOUTH_LANGUAGE = /\b(tamil|telugu|malayalam|kannada)\b/i;

export function cleanVariantTitle(title) {
  let cleaned = String(title ?? '').trim();
  while (VARIANT_SUFFIX.test(cleaned)) {
    const next = cleaned.replace(VARIANT_SUFFIX, '').trim();
    if (!next || next === cleaned) break;
    cleaned = next;
  }
  return cleaned;
}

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
  if (category === 'Bollywood') {
    if (record.primaryGenreName && record.primaryGenreName !== 'Bollywood') return null;
    if (SOUTH_LANGUAGE.test(`${record.trackName ?? ''} ${record.collectionName ?? ''}`)) return null;
  }
  const reference = toAppleYearReference(record, category);
  if (!reference || reference.duration < 30 || reference.duration > 900) return null;
  const rawMeta = `${record.trackName ?? ''} ${record.collectionName ?? ''}`;
  if (EXCLUDED_VERSIONS.test(rawMeta) || SECONDARY_PART.test(reference.title)) return null;
  const cleanTitle = cleanVariantTitle(reference.title);
  if (!cleanTitle) return null;
  const isVariant = cleanTitle !== reference.title;
  const [artwork = '', ...artworkMirrors] = artworkUrls(record);
  const sourceUrl = typeof record.trackViewUrl === 'string' && record.trackViewUrl.startsWith('https://')
    ? record.trackViewUrl : reference.sourceUrl;
  const primaryArtist = normalize(reference.artists[0]).replaceAll(' ', '');
  const groupKey = category === 'Bollywood' && reference.movie ? compactKey(reference.movie) : primaryArtist;
  const songKey = `${category}:${compactKey(cleanTitle)}:${groupKey}`;
  return {
    id: `itunes-${record.trackId}`,
    title: cleanTitle,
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
    isVariant,
    source: 'itunes',
    streamUrl: record.previewUrl,
    sourceUrl,
    recordingKey: songKey,
    aliases: [...new Set([record.trackName, record.collectionName, record.artistName].filter(Boolean))],
  };
}

// Keep one entry per song, preferring the main unqualified release, earliest year, and working artwork.
export function deduplicateItunesTracks(tracks) {
  const unique = new Map();
  for (const track of tracks) {
    if (!track) continue;
    const existing = unique.get(track.recordingKey);
    const preferNew = !existing
      || (existing.isVariant && !track.isVariant)
      || (Boolean(existing.isVariant) === Boolean(track.isVariant) && track.year < existing.year)
      || (Boolean(existing.isVariant) === Boolean(track.isVariant) && track.year === existing.year && !existing.artwork && track.artwork);
    if (preferNew) unique.set(track.recordingKey, track);
  }
  return [...unique.values()].map(({ isVariant, ...clean }) => clean);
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
