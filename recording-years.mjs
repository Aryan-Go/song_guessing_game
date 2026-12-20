import { normalize } from './game.mjs';

const filmCredit = /\s*\((?:(?:love )?theme\s+)?from\s+["“']?([^"”')]+)["”']?\)\s*$/i;

function displayTitle(title) {
  return String(title ?? '').replace(filmCredit, '').replace(/\s*\((?:feat\.?\s+[^)]+|title track)\)\s*$/i, '').trim();
}

function referenceMovie(reference) {
  return reference.movie || reference.title.match(filmCredit)?.[1]?.trim() || '';
}

function titleKey(title) {
  return normalize(displayTitle(title).replace(/\bost\b/gi, ' ')).replace(/([aeiou])\1+/g, '$1');
}

function artistKey(artist) {
  return normalize(artist).replaceAll(' ', '');
}

function isrcKey(isrc) {
  return String(isrc ?? '').replace(/[^a-z0-9]/gi, '').toUpperCase();
}

const alternateRecording = /\b(cover|remix|mashup|mashword|mash up|edit|slowed|reverb|fingerstyle|bootleg|rework|tribute|karaoke|8d|flip|lofi|live|instrumental|saxophone)\b|\bfor (?:piano|guitar|violin)\b/i;

export function toYearReference(record, category) {
  const year = Number(record['first-release-date']?.slice(0, 4));
  const artists = (record['artist-credit'] ?? []).map(credit => credit.name || credit.artist?.name).filter(Boolean);
  const soundtracks = (record.releases ?? []).filter(release => release['release-group']?.['secondary-types']?.includes('Soundtrack'));
  soundtracks.sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999'));
  if (!record.id || !record.title || !Number.isInteger(year) || year < 1900 || year > 2100
      || !record.length || !artists.length || !soundtracks.length || alternateRecording.test(record.title)) return null;
  return {
    id: record.id, source: 'musicbrainz', sourceUrl: `https://musicbrainz.org/recording/${record.id}`, category, title: record.title, artists, year, duration: record.length / 1000,
    movie: soundtracks[0]['release-group']?.title || soundtracks[0].title,
    isrcs: record.isrcs ?? [],
  };
}

// Apple supplies label release metadata. Bollywood must be from a film album
// or film single; Hollywood additionally includes original English popular music.
export function toAppleYearReference(record, category) {
  const year = Number(record.releaseDate?.slice(0, 4));
  const rawTitle = record.trackName ?? '';
  const album = record.collectionName ?? '';
  const film = rawTitle.match(filmCredit);
  const soundtrack = /soundtrack|music from(?: and inspired by)? (?:the )?(?:motion picture|film)|original score/i.test(album);
  const originalFilm = soundtrack || (film && /- single$/i.test(album));
  const originalAlbum = category === 'Hollywood' && album && !/best of|greatest hits|compilation|collection|anthology|remaster|anniversary|karaoke|tribute|deluxe|live in|re-recorded/i.test(album);
  if (!record.trackId || !rawTitle || !record.artistName || !Number.isInteger(year) || year < 1900 || year > 2100
      || !record.trackTimeMillis || alternateRecording.test(rawTitle) || (!originalFilm && !originalAlbum)) return null;
  const title = film ? rawTitle.slice(0, film.index).trim() : rawTitle;
  const movie = film?.[1].trim() || (soundtrack ? album.replace(/\s*[\[(].*$/g, '').replace(/\s*-\s*(?:original )?(?:motion picture )?soundtrack.*$/i, '').trim() : '');
  const artists = record.artistName.split(/\s*,\s*|\s+&\s+|\s+feat\.?\s+/i).filter(Boolean);
  const country = category === 'Bollywood' ? 'in' : 'us';
  return {
    id: `apple-${record.trackId}`, source: 'apple', sourceUrl: `https://music.apple.com/${country}/song/${record.trackId}`,
    category, title, artists, year, duration: record.trackTimeMillis / 1000, movie, isrcs: [],
  };
}

export function canVerifyTrack(track) {
  if (!track.title || !Array.isArray(track.artists) || !track.artists.length || !Number.isFinite(track.duration)) return false;
  const slug = track.sourceUrl?.split('/').at(-1) ?? '';
  return track.duration >= 30 && track.duration <= 900 && !track.isAlternateRecording
    && !alternateRecording.test(normalize([track.title, track.aliases?.[0], slug].filter(Boolean).join(' ')));
}

export function verifyTrackYear(track, references) {
  if (!canVerifyTrack(track)) return null;
  const title = titleKey(track.title);
  const artists = new Set(track.artists.map(artistKey));
  const isrc = isrcKey(track.isrc);
  const matches = references.filter(reference => {
    if (reference.category !== track.category || !reference.sourceUrl || !Number.isInteger(reference.year)
        || Math.abs(reference.duration - track.duration) > 4) return false;
    if (isrc && reference.isrcs?.some(code => isrcKey(code) === isrc)) return true;
    const referenceTitle = titleKey(reference.title);
    const movie = titleKey(referenceMovie(reference));
    const exactTitle = title === referenceTitle || (movie && (title === `${referenceTitle} ${movie}` || title === `${referenceTitle} from ${movie}` || title === `${movie} ${referenceTitle}`));
    return exactTitle && reference.artists.some(artist => artists.has(artistKey(artist)));
  });
  if (!matches.length) return null;
  // Prefer an identifier match. Otherwise use the earliest documented release of
  // the same title, credited artist and closely matching recording duration.
  const exactIsrc = matches.filter(reference => isrc && reference.isrcs?.some(code => isrcKey(code) === isrc));
  const reference = (exactIsrc.length ? exactIsrc : matches).sort((a, b) => a.year - b.year
    || Number(Boolean(b.movie)) - Number(Boolean(a.movie))
    || Math.abs(a.duration - track.duration) - Math.abs(b.duration - track.duration))[0];
  return {
    ...track,
    title: displayTitle(reference.title),
    artists: reference.artists,
    movie: referenceMovie(reference),
    year: reference.year,
    yearSource: reference.sourceUrl,
    verifiedDuration: reference.duration,
    recordingKey: [reference.category, titleKey(reference.title), referenceMovie(reference) ? titleKey(referenceMovie(reference)) : reference.artists.map(artistKey).sort().join(','), reference.year].join(':'),
    aliases: [...new Set([...(track.aliases ?? []), track.title, ...track.artists, track.movie].filter(Boolean))],
  };
}
