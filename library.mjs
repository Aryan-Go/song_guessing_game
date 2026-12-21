import { verifiedLibrary } from './verified-library.mjs';
import { verifiedRecordings } from './verified-recordings.mjs';
import { verifiedPool } from './audius.mjs';
import { itunesLibrary } from './itunes-library.mjs';
import { searchItunesLive } from './itunes.mjs';
import { normalize, searchTracks } from './game.mjs';

function songSignature(track) {
  const title = normalize(track.title).replace(/([aeiou])\1+/g, '$1');
  const primaryArtist = normalize(track.artists?.[0] ?? '').replaceAll(' ', '');
  return `${track.category}:${title}:${primaryArtist}`;
}

// Merge Audius (full-length) and Apple Music (30s previews) into one seamless pool.
// Prefer full-length verified Audius tracks whenever the same song exists in both.
export function mergeCatalogTracks(audiusTracks, itunesTracks, importedTracks = []) {
  const unique = new Map();
  for (const track of [...importedTracks, ...audiusTracks, ...itunesTracks]) {
    if (!track) continue;
    const key = songSignature(track);
    const existing = unique.get(key);
    if (!existing) {
      unique.set(key, track);
    } else if (!existing.artwork && track.artwork) {
      // Borrow official cover art if a full-length Audius upload lacks one.
      unique.set(key, { ...existing, artwork: track.artwork, artworkMirrors: track.artworkMirrors ?? [] });
    }
  }
  return [...unique.values()];
}

export async function loadMixedCatalog(category, keyword = '', importedTracks = [], signal) {
  const audius = verifiedPool(
    verifiedLibrary.filter(track => track.category === category),
    verifiedRecordings,
  );
  const itunes = itunesLibrary.filter(track => track.category === category);
  const imported = importedTracks.filter(track => track.category === category);
  const combined = mergeCatalogTracks(audius, itunes, imported);
  if (!keyword) return combined;
  const localMatches = searchTracks(combined, keyword);
  try {
    const liveItunes = await searchItunesLive(category, keyword, signal);
    return mergeCatalogTracks(
      localMatches.filter(track => track.source !== 'itunes'),
      [...localMatches.filter(track => track.source === 'itunes'), ...liveItunes],
      imported.filter(track => searchTracks([track], keyword).length > 0),
    );
  } catch {
    return localMatches;
  }
}
