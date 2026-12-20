const API = 'https://api.audius.co/v1';
const COLLECTIONS = {
  Bollywood: ['bollywood', 'hindi', 'indian music', 'Arijit Singh', 'A R Rahman', 'Shreya Ghoshal', 'Kishore Kumar'],
  Hollywood: ['hollywood soundtrack', 'film score', 'movie soundtrack', 'Hans Zimmer', 'John Williams'],
  Global: ['pop', 'rock', 'dance', 'world music'],
};
const ARTIST_QUERIES = new Set(['Arijit Singh', 'A R Rahman', 'Shreya Ghoshal', 'Kishore Kumar', 'Hans Zimmer', 'John Williams']);

function compactText(value) {
  return value.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
}

export function toAudiusTrack(record, category) {
  const year = Number(record.release_date?.slice(0, 4));
  if (!record.id || !record.title || !record.is_streamable || record.is_stream_gated
      || record.is_unlisted || record.is_available === false || record.is_delete
      || record.duration <= 0 || !Number.isFinite(record.duration) || !year) return null;
  // Exclude obvious compilations and non-song clips from a single-song quiz.
  if (record.duration > 900 && /mix|songs|playlist|jukebox|collection|album|set/i.test(record.title)) return null;
  if (/\b(podcast|audiobook|ringtone|recitation|quran)\b/i.test(record.title.replaceAll('_', ' '))) return null;

  // Keep separate artist credits when the service supplies them.
  const artists = Array.isArray(record.artists)
    ? record.artists.map(artist => typeof artist === 'string' ? artist : artist?.name).filter(Boolean) : [];
  const credits = [...new Set([...artists, record.user?.name, record.cover_original_artist].filter(Boolean))];
  if (!credits.length) return null;
  return {
    id: `audius-${record.id}`,
    title: record.title,
    movie: record.album_backlink?.playlist_name ?? '',
    artists: credits,
    category,
    year,
    duration: record.duration,
    source: 'audius',
    streamUrl: `${API}/tracks/${encodeURIComponent(record.id)}/stream?app_name=NeedleDrop`,
    sourceUrl: record.permalink?.startsWith('/') && !record.permalink.startsWith('//') ? `https://audius.co${record.permalink}` : 'https://audius.co',
    playCount: record.play_count ?? 0,
    aliases: [record.cover_original_song_title, record.tags].filter(Boolean),
  };
}

export async function loadAudiusTracks(category, keyword = '', signal, offset = 0) {
  const categories = category === 'All' ? Object.keys(COLLECTIONS) : [category];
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
