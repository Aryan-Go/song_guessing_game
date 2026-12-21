import { writeFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { toItunesTrack, deduplicateItunesTracks } from '../itunes.mjs';
import { itunesLibrary } from '../itunes-library.mjs';

const libraryPath = new URL('../itunes-library.mjs', import.meta.url);
const TARGET_PER_ERA = Number(process.argv[2] ?? 120);

const QUERIES = {
  Bollywood: [
    'Arijit Singh', 'Kumar Sanu', 'Sonu Nigam', 'Vishal Mishra',
    'Shreya Ghoshal', 'Udit Narayan', 'Atif Aslam', 'Diljit Dosanjh',
    'Pritam', 'Alka Yagnik', 'KK', 'B Praak',
    'A. R. Rahman', 'Lata Mangeshkar', 'Mohit Chauhan', 'Jubin Nautiyal',
    'Shaan', 'Asha Bhosle', 'Sunidhi Chauhan', 'Darshan Raval',
    'Armaan Malik', 'Abhijeet', 'Amit Trivedi', 'Sachet-Parampara',
    'Mithoon', 'Kavita Krishnamurthy', 'Rahat Fateh Ali Khan', 'Shilpa Rao',
    'Neha Kakkar', 'Nadeem-Shravan', 'Vishal-Shekhar', 'Tanishk Bagchi',
    'Badshah', 'Jatin-Lalit', 'Shankar-Ehsaan-Loy', 'Sachin-Jigar',
  ],
  Hollywood: [
    'Taylor Swift', 'Mariah Carey', 'Eminem', 'Billie Eilish',
    'The Weeknd', 'Whitney Houston', 'Coldplay', 'Dua Lipa',
    'Adele', 'Céline Dion', 'Rihanna', 'Olivia Rodrigo',
    'Ed Sheeran', 'Backstreet Boys', 'Beyoncé', 'Harry Styles',
    'Bruno Mars', 'Nirvana', 'Linkin Park', 'Sabrina Carpenter',
    'Lady Gaga', 'Oasis', 'Justin Timberlake', 'SZA',
    'Katy Perry', 'Green Day', 'Britney Spears', 'Post Malone',
    'Drake', 'Red Hot Chili Peppers', 'Maroon 5', 'Doja Cat',
    'Justin Bieber', 'Madonna', 'Usher', 'Miley Cyrus',
    'Ariana Grande', 'Michael Jackson', 'Akon', 'Imagine Dragons',
  ],
};

function eraBucket(year) {
  if (year >= 1990 && year <= 1999) return '90s';
  if (year >= 2000 && year <= 2009) return '00s';
  if (year >= 2010 && year <= 2020) return '2010-20';
  if (year >= 2021 && year <= 2026) return '2021+';
  return 'other';
}

function eraCounts(tracks) {
  const counts = { '90s': 0, '00s': 0, '2010-20': 0, '2021+': 0, other: 0 };
  for (const track of tracks) counts[eraBucket(track.year)]++;
  return counts;
}

function allErasMet(counts) {
  return counts['90s'] >= TARGET_PER_ERA
    && counts['00s'] >= TARGET_PER_ERA
    && counts['2010-20'] >= TARGET_PER_ERA
    && counts['2021+'] >= TARGET_PER_ERA;
}

async function fetchItunes(term, category) {
  const country = category === 'Bollywood' ? 'in' : 'us';
  const params = new URLSearchParams({
    term,
    country,
    media: 'music',
    entity: 'song',
    limit: '200',
  });
  const response = await fetch(`https://itunes.apple.com/search?${params}`, {
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) throw new Error(`iTunes returned ${response.status}`);
  return (await response.json()).results ?? [];
}

async function saveLibrary(tracks) {
  const sorted = [...tracks].sort((a, b) =>
    a.category.localeCompare(b.category) || a.year - b.year || a.title.localeCompare(b.title));
  await writeFile(
    libraryPath,
    `// Generated Apple Music 30-second preview catalog. Refreshed by scripts/build-itunes-catalog.mjs.\nexport const itunesLibrary = ${JSON.stringify(sorted)};\n`,
  );
}

let allTracks = [...itunesLibrary];
const selectedCategories = process.argv[3] ? [process.argv[3]] : ['Bollywood', 'Hollywood'];
const resetCategory = process.argv.includes('--reset');

for (const category of selectedCategories) {
  let categoryTracks = resetCategory ? [] : allTracks.filter(track => track.category === category);
  for (const query of QUERIES[category] ?? []) {
    const counts = eraCounts(categoryTracks);
    if (allErasMet(counts)) {
      console.log(`${category}: target ${TARGET_PER_ERA}/era reached!`, counts);
      break;
    }
    try {
      const records = await fetchItunes(query, category);
      const mapped = records.map(record => toItunesTrack(record, category)).filter(Boolean);
      categoryTracks = deduplicateItunesTracks([...categoryTracks, ...mapped]);
      allTracks = [...allTracks.filter(track => track.category !== category), ...categoryTracks];
      await saveLibrary(allTracks);
      const next = eraCounts(categoryTracks);
      console.log(`${category} [${query}]: total=${categoryTracks.length}`, next);
    } catch (error) {
      console.warn(`${category} [${query}]: ${error.message}`);
    }
    await delay(3100);
  }
  console.log(`${category} final:`, categoryTracks.length, eraCounts(categoryTracks));
}
