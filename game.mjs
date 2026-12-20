export const CLIP_PERCENTAGES = [1, 2, 4, 7, 12, 20];
export const POINTS = [100, 80, 60, 40, 25, 10];

export function eligibleTracks(tracks, category, from, to) {
  return tracks.filter(track => (category === 'All' || track.category === category)
    && track.year >= from && track.year <= to);
}

function normalize(value) {
  return value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();
}

export function searchTracks(tracks, query) {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return tracks.filter(track => {
    const text = normalize([track.title, track.movie, ...track.artists, ...(track.aliases ?? [])].join(' '));
    return words.every(word => text.includes(word));
  });
}

export function clipSeconds(duration, attempt) {
  return duration * CLIP_PERCENTAGES[attempt] / 100;
}

export function shuffle(tracks) {
  const result = [...tracks];
  for (let index = result.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    [result[index], result[other]] = [result[other], result[index]];
  }
  return result;
}
