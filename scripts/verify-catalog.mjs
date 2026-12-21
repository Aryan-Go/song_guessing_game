import { writeFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { loadAudiusCandidates, knownTrackArtists, verifiedPool } from '../audius.mjs';
import { canVerifyTrack, toAppleYearReference, verifyTrackYear } from '../recording-years.mjs';
import { CATEGORIES } from '../game.mjs';
import { verifiedRecordings } from '../verified-recordings.mjs';
import { verifiedLibrary, verifiedLibraryPages } from '../verified-library.mjs';

const catalogPath = new URL('../verified-recordings.mjs', import.meta.url);
const libraryPath = new URL('../verified-library.mjs', import.meta.url);
let library = [...verifiedLibrary];
const libraryPages = { ...verifiedLibraryPages };
const pages = Number(process.argv[2] ?? 1);
if (!Number.isInteger(pages) || pages < 1 || pages > 10) throw new Error('Choose 1–10 catalog pages.');
const references = new Map(verifiedRecordings.map(record => [`${record.category}:${record.id}`, record]));

async function lookupArtist(artist, category) {
  const params = new URLSearchParams({ term: artist, country: category === 'Bollywood' ? 'in' : 'us',
    media: 'music', entity: 'song', attribute: 'artistTerm', limit: '200' });
  const response = await fetch(`https://itunes.apple.com/search?${params}`, { signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw new Error(`Apple catalog returned ${response.status}`);
  return (await response.json()).results ?? [];
}

async function saveCatalog() {
  const data = [...references.values()].sort((a, b) => a.category.localeCompare(b.category) || a.title.localeCompare(b.title) || a.year - b.year);
  await writeFile(catalogPath, `// Independently verified soundtrack metadata, refreshed by scripts/verify-catalog.mjs.\nexport const verifiedRecordings = ${JSON.stringify(data, null, 2)};\n`);
}

async function preferWorkingArtwork(track) {
  const candidates = [track.artwork, ...(track.artworkMirrors ?? [])].filter(Boolean);
  if (!candidates.length) return track;
  for (const url of candidates) {
    try {
      const response = await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(5000) });
      if (response.ok) {
        return { ...track, artwork: url, artworkMirrors: candidates.filter(mirror => mirror !== url) };
      }
    } catch { /* Try next mirror. */ }
  }
  return track;
}

const selectedCategories = process.argv[3] ? CATEGORIES.filter(category => category === process.argv[3]) : CATEGORIES;
if (!selectedCategories.length) throw new Error('Choose Bollywood or Hollywood.');
for (const category of selectedCategories) {
  const candidates = [];
  for (let page = 0; page < pages; page++) {
    candidates.push(...await loadAudiusCandidates(category, '', AbortSignal.timeout(40000), page * 100));
  }
  const tracks = candidates.filter(canVerifyTrack);
  const artists = new Map();
  for (const track of tracks) {
    for (const artist of knownTrackArtists(track)) artists.set(artist, (artists.get(artist) || 0) + 1);
  }
  const rankedArtists = [...artists].sort((a, b) => b[1] - a[1]).map(([artist]) => artist);
  console.log(`${category}: ${candidates.length} discovered; checking ${rankedArtists.length} credited artists.`);
  for (const artist of rankedArtists) {
    try {
      const records = await lookupArtist(artist, category);
      for (const record of records) {
        const reference = toAppleYearReference(record, category);
        if (reference && tracks.some(track => verifyTrackYear(track, [reference]))) {
          references.set(`${category}:${reference.id}`, reference);
        }
      }
      await saveCatalog();
      console.log(`${category}: ${artist} checked; ${references.size} reference records.`);
    } catch (error) {
      console.warn(`${artist}: ${error.message}`);
    }
    // Apple documents an approximate 20-call/minute limit for this API.
    await delay(3200);
  }
  const existingCategory = library.filter(track => track.category === category);
  const mergedVerified = verifiedPool([...candidates, ...existingCategory], [...references.values()]);
  const verified = await Promise.all(mergedVerified.map(preferWorkingArtwork));
  library = [...library.filter(track => track.category !== category), ...verified];
  libraryPages[category] = Math.max(libraryPages[category] || 0, pages);
  await writeFile(libraryPath, `// Generated verified playable catalog. Audio is streamed through Audius.\nexport const verifiedLibrary = ${JSON.stringify(library, null, 2)};\nexport const verifiedLibraryPages = ${JSON.stringify(libraryPages)};\n`);
  console.log(`${category}: ${verified.length} distinct independently matched recordings.`);
}
