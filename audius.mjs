import { verifyTrackYear } from './recording-years.mjs';
import { verifiedRecordings } from './verified-recordings.mjs';
import { verifiedLibrary } from './verified-library.mjs';
import { searchTracks } from './game.mjs';

const API = 'https://api.audius.co/v1';
const BOLLYWOOD_ARTISTS = [
  'Arijit Singh', 'A R Rahman', 'Shreya Ghoshal', 'Kishore Kumar', 'Kumar Sanu',
  'Udit Narayan', 'Alka Yagnik', 'Lata Mangeshkar', 'Asha Bhosle', 'Sonu Nigam',
  'Atif Aslam', 'KK', 'Shaan', 'Mohit Chauhan', 'Sunidhi Chauhan',
  'Shankar Mahadevan', 'Pritam', 'Mithoon', 'Rahat Fateh Ali Khan', 'Jubin Nautiyal',
  'Tulsi Kumar', 'Vishal Mishra', 'Armaan Malik', 'Darshan Raval', 'Neha Kakkar',
  'Badshah', 'Diljit Dosanjh', 'B Praak', 'Sachin-Jigar', 'Vishal-Shekhar',
  'Amit Trivedi', 'Salim-Sulaiman', 'Ankit Tiwari', 'Palak Muchhal', 'Neeti Mohan',
  'Jonita Gandhi', 'Sachet Tandon', 'Parampara Tandon', 'Tanishk Bagchi', 'Jasleen Royal',
  'Chinmayi Sripada', 'Saad Lamjarred', 'Shilpa Rao', 'Rekha Bhardwaj', 'Kailash Kher',
  'Sukhwinder Singh', 'Hariharan', 'S P Balasubrahmanyam', 'Kavita Krishnamurthy', 'Abhijeet',
];

const HOLLYWOOD_ARTISTS = [
  'Hans Zimmer', 'John Williams', 'Celine Dion', 'Céline Dion', 'Adele',
  'Lady Gaga', 'Bradley Cooper', 'Wiz Khalifa', 'Charlie Puth', 'Eminem',
  'Idina Menzel', 'Survivor', 'Christina Perri', 'Whitney Houston', 'Elton John',
  'Queen', 'Taylor Swift', 'Ed Sheeran', 'Bruno Mars', 'Michael Jackson',
  'Coldplay', 'The Weeknd', 'Backstreet Boys', 'Mariah Carey', 'Rihanna',
  'Beyonce', 'Beyoncé', 'Katy Perry', 'Billie Eilish', 'Dua Lipa',
  'Ariana Grande', 'Maroon 5', 'Imagine Dragons', 'Post Malone', 'Harry Styles',
  'Olivia Rodrigo', 'SZA', 'Sabrina Carpenter', 'Miley Cyrus', 'Lana Del Rey',
  'Sia', 'Sam Smith', 'Lewis Capaldi', 'Shawn Mendes', 'Hozier',
  'Shakira', 'Avicii', 'Calvin Harris', 'OneRepublic', 'Linkin Park',
  'Nirvana', 'Oasis', 'Green Day', 'Radiohead', 'Arctic Monkeys',
  'Red Hot Chili Peppers', 'Bon Jovi', 'Bryan Adams', 'Phil Collins', 'Madonna',
  'Britney Spears', 'Justin Timberlake', 'Usher', 'Akon', 'Kanye West',
  'Drake', 'Justin Bieber', 'Doja Cat', 'One Direction', 'Ellie Goulding',
];

const COLLECTIONS = {
  Bollywood: [
    'bollywood', 'hindi', '90s bollywood', '2000s bollywood', 'hindi movie song',
    'Arijit Singh', 'A R Rahman', 'Shreya Ghoshal', 'Kishore Kumar', 'Kumar Sanu',
    'Alka Yagnik', 'Lata Mangeshkar', 'Asha Bhosle', 'Atif Aslam', 'KK',
    'Shaan', 'Mohit Chauhan', 'Sunidhi Chauhan', 'Pritam', 'Mithoon',
    'Rahat Fateh Ali Khan', 'Jubin Nautiyal', 'Vishal Mishra', 'Armaan Malik', 'Darshan Raval',
    'Neha Kakkar', 'Diljit Dosanjh', 'B Praak', 'Ankit Tiwari', 'Shilpa Rao',
    'Sukhwinder Singh', 'Kailash Kher', 'Amit Trivedi', 'Shankar Mahadevan', 'Udit Narayan',
    'Sonu Nigam',
  ],
  Hollywood: [
    'hollywood soundtrack', 'film score', 'movie soundtrack', '90s pop', '2000s pop',
    'Hans Zimmer', 'John Williams', 'Celine Dion', 'Adele', 'Lady Gaga',
    'Whitney Houston', 'Eminem', 'Elton John', 'Queen', 'Taylor Swift',
    'Ed Sheeran', 'Bruno Mars', 'Michael Jackson', 'Coldplay', 'The Weeknd',
    'Backstreet Boys', 'Mariah Carey', 'Rihanna', 'Beyonce', 'Katy Perry',
    'Billie Eilish', 'Dua Lipa', 'Ariana Grande', 'Maroon 5', 'Imagine Dragons',
    'Post Malone', 'Harry Styles', 'Olivia Rodrigo', 'SZA', 'Sabrina Carpenter',
    'Miley Cyrus', 'Lana Del Rey', 'Sia', 'Sam Smith', 'Shawn Mendes',
    'Shakira', 'Avicii', 'OneRepublic', 'Green Day', 'Nirvana',
    'Oasis', 'Bryan Adams', 'Madonna', 'Akon', 'Usher',
    'My Heart Will Go On', 'Skyfall', 'Shallow', 'See You Again', 'Lose Yourself',
    'Let It Go', 'Eye of the Tiger', 'A Thousand Years', 'I Will Always Love You',
  ],
};

// Uploaded recordings often include the performer in a filename or video title.
const KNOWN_ARTISTS = [...new Set([...BOLLYWOOD_ARTISTS, ...HOLLYWOOD_ARTISTS])];
const ARTIST_QUERIES = new Set(KNOWN_ARTISTS);

function compactText(value) {
  return value.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
}

export function knownTrackArtists(track) {
  const allowed = track.category === 'Hollywood' ? HOLLYWOOD_ARTISTS : BOLLYWOOD_ARTISTS;
  return track.artists.filter(artist => allowed.some(known => compactText(artist) === compactText(known)));
}

function readableText(value) {
  let text = value;
  try { text = decodeURIComponent(text); } catch { /* Keep malformed percent escapes. */ }
  return text.replace(/&amp;/gi, '&').replace(/&#39;|&apos;/gi, "'")
    .replace(/&quot;/gi, '"').replace(/_+/g, ' ').replace(/\s+/g, ' ').trim();
}

function artistNamesInTitle(title) {
  const text = compactText(title);
  return KNOWN_ARTISTS.filter(artist => text.includes(compactText(artist)));
}

// Keep version names (e.g. a cover or remix) that identify different recordings.
export function cleanSongTitle(rawTitle, credits = []) {
  const title = readableText(rawTitle)
    .replace(/^(?:\d{1,2}\.\s*|0\d\s+)/, '')
    .replace(/\.(mp3|m4a|wav|mp4)$/i, '')
    .replace(/\s*[\[(][^\])]*(?:\b(?:mp3|kbps|\d{2,4}k|\d{3,4}p)\b|\.(?:com|net|in|cc|se)\b)[^\])]*[\])]/gi, '')
    .replace(/(?:\s*[-–—])?\s*\d{2,4}\s*(?:kbps|k)\s*$/i, '')
    .replace(/\s*[\[(](?:official (?:music |lyric(?:al)? )?video|official audio|lyric(?:al)? video|full video|hd audio)[\])]\s*$/i, '')
    .replace(/\s*\(\d+\)\s*$/, '');
  let cleaned = title.split(/\s*\|\s*/)[0].trim();
  const knownArtists = [...new Set([...credits, ...KNOWN_ARTISTS])].filter(Boolean);
  const dashParts = cleaned.split(/\s+[-–—]\s+/);
  if (dashParts.length > 1 && /[&,]|\b(?:feat|ft|x)\b/i.test(dashParts[0])
      && artistNamesInTitle(dashParts[0]).length) {
    cleaned = dashParts.slice(1).join(' – ');
  }
  // Remove an explicitly named artist at the start before a dash or a song name.
  for (const artist of knownArtists) {
    const escaped = artist.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const prefix = new RegExp(`^${escaped}\\s*(?:version\\s*)?[-–—:]?\\s+`, 'i');
    const remainder = cleaned.replace(prefix, '');
    if (remainder && !/^(?:mashup|mix|special|live|cover|remix)\b/i.test(remainder)) cleaned = remainder;
  }
  // Upload descriptions commonly append full-video wording after the actual name.
  cleaned = cleaned.replace(/^(?:full (?:audio |video )?song|official (?:music )?video)\s*:?\s*/i, '')
    .split(/\s+(?:[\[(]\s*)?(?:full (?:video |audio )?song|title track full video|official (?:music |lyric(?:al)? )?video|official audio|lyric(?:al)?s?)\b/i)[0].trim();
  // Trim trailing artist credits, including titles with no space before the dash.
  for (const artist of knownArtists) {
    const escaped = artist.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const suffix = new RegExp(`(?:\\s+|\\s*[-–—(]\\s*)${escaped}(?:\\b|$)`, 'i');
    const match = suffix.exec(cleaned);
    if (match && match.index > 0) {
      const beforeArtist = cleaned.slice(0, match.index).trim();
      if (beforeArtist) cleaned = beforeArtist;
    }
  }
  cleaned = cleaned.replace(/[\s,;|:–—-]+$/, '').trim() || title.trim() || rawTitle;
  if (cleaned === cleaned.toUpperCase() || cleaned === cleaned.toLowerCase()) {
    cleaned = cleaned.toLowerCase().replace(/\b[a-z]/g, letter => letter.toUpperCase());
  }
  return cleaned;
}

function trackArtworkUrls(record) {
  const raw = record.artwork?.['480x480'] || record.artwork?.['150x150'];
  if (typeof raw !== 'string') return [];
  const primaryList = raw.split(',').map(url => url.trim()).filter(url => url.startsWith('https://'));
  if (!primaryList.length) return [];
  const urls = [...primaryList];
  try {
    const { pathname } = new URL(primaryList[0]);
    for (const mirror of record.artwork?.mirrors ?? []) {
      if (typeof mirror === 'string' && mirror.startsWith('https://')) {
        urls.push(`${mirror.replace(/\/$/, '')}${pathname}`);
      }
    }
  } catch { /* Keep validated primary URLs only. */ }
  return [...new Set(urls)];
}

export function toAudiusTrack(record, category) {
  const year = Number(record.release_date?.slice(0, 4));
  if (!record.id || !record.title || !record.is_streamable || record.is_stream_gated
      || record.is_unlisted || record.is_available === false || record.is_delete
      || record.duration <= 0 || !Number.isFinite(record.duration)) return null;
  // Exclude obvious compilations and non-song clips from a single-song quiz.
  if (record.duration > 900 && /mix|songs|playlist|jukebox|collection|album|set/i.test(record.title)) return null;
  if (/\b(podcast|audiobook|ringtone|recitation|quran)\b/i.test(record.title.replaceAll('_', ' '))) return null;

  // Keep separate artist credits when the service supplies them.
  const artists = Array.isArray(record.artists)
    ? record.artists.map(artist => typeof artist === 'string' ? artist : artist?.name).filter(Boolean) : [];
  const titleCredits = /\b(cover|remix|mashup|instrumental|fingerstyle|slowed|reverb)\b/i.test(readableText(record.title))
    ? [] : artistNamesInTitle(record.title);
  const uploader = KNOWN_ARTISTS.find(artist => compactText(artist) === compactText(record.user?.name ?? '')) ?? record.user?.name;
  const credits = [...new Set((artists.length ? artists : titleCredits.length ? titleCredits : [uploader]).filter(Boolean))];
  if (!credits.length) return null;
  const [artwork = '', ...artworkMirrors] = trackArtworkUrls(record);
  return {
    id: `audius-${record.id}`,
    title: cleanSongTitle(record.title, credits),
    artwork,
    artworkMirrors,
    movie: record.album_backlink?.playlist_name ?? '',
    artists: credits,
    category,
    providerYear: Number.isInteger(year) && year > 0 ? year : null,
    isrc: record.isrc ?? '',
    isAlternateRecording: Boolean(record.cover_original_song_title || record.cover_original_artist || record.remix_of?.tracks?.length),
    duration: record.duration,
    source: 'audius',
    streamUrl: `${API}/tracks/${encodeURIComponent(record.id)}/stream?app_name=NeedleDrop`,
    sourceUrl: record.permalink?.startsWith('/') && !record.permalink.startsWith('//') ? `https://audius.co${record.permalink}` : 'https://audius.co',
    playCount: record.play_count ?? 0,
    aliases: [record.title, record.user?.name, record.cover_original_song_title, record.cover_original_artist, record.tags].filter(Boolean),
  };
}

export async function loadAudiusCandidates(category, keyword = '', signal, offset = 0) {
  if (!COLLECTIONS[category]) return [];
  const categories = [category];
  const requests = categories.flatMap(collection => {
    const queries = keyword ? [`${COLLECTIONS[collection][0]} ${keyword}`, keyword] : COLLECTIONS[collection];
    return queries.map(async query => {
      const params = new URLSearchParams({ query, limit: '100', offset: String(offset), app_name: 'NeedleDrop' });
      const response = await fetch(`${API}/tracks/search?${params}`, { signal });
      if (!response.ok) throw new Error(`Audius search failed (${response.status})`);
      const { data } = await response.json();
      if (!Array.isArray(data)) throw new Error('Invalid Audius search response');
      const tracks = data.map(record => toAudiusTrack(record, collection)).filter(Boolean);
      if (!ARTIST_QUERIES.has(query)) return tracks;
      // Broad provider search can match an unrelated artist with a similar name.
      return tracks.filter(track => compactText([track.title, ...track.artists, ...track.aliases].join(' ')).includes(compactText(query)));
    });
  });
  const results = await Promise.allSettled(requests);
  const successful = results.filter(result => result.status === 'fulfilled');
  if (!successful.length) throw new Error('Could not load the Audius catalog. Please retry.');
  if (successful.length !== results.length) console.warn('Some Audius catalog searches failed.');
  const tracks = new Map();
  for (const result of successful) {
    for (const track of result.value) tracks.set(track.id, track);
  }
  return [...tracks.values()].sort((a, b) => b.playCount - a.playCount);
}

export function verifiedPool(candidates, references) {
  const unique = new Map();
  for (const candidate of candidates) {
    const track = verifyTrackYear(candidate, references);
    if (!track) continue;
    const existing = unique.get(track.recordingKey);
    // Prefer a verified upload that includes cover artwork over one without.
    if (!existing || (!existing.artwork && track.artwork)) unique.set(track.recordingKey, track);
  }
  return [...unique.values()];
}

export async function loadAudiusTracks(category, keyword = '', signal, offset = 0) {
  if (offset === 0) {
    const cached = verifiedPool(verifiedLibrary.filter(track => track.category === category), verifiedRecordings);
    const matches = keyword ? searchTracks(cached, keyword) : cached;
    if (matches.length) return matches;
  }
  const candidates = await loadAudiusCandidates(category, keyword, signal, offset);
  return verifiedPool(candidates, verifiedRecordings);
}
