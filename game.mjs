export const CLIP_PERCENTAGES = [1, 2, 4, 7, 12, 20];
export const POINTS = [100, 80, 60, 40, 25, 10];
export const CATEGORIES = ['Bollywood', 'Hollywood'];

export function eligibleTracks(tracks, category, from, to) {
  if (!CATEGORIES.includes(category) || !Number.isInteger(from) || !Number.isInteger(to) || from > to) return [];
  return tracks.filter(track => track.category === category && Number.isInteger(track.year)
    && track.year >= from && track.year <= to
    && (!['audius', 'itunes', 'imported'].includes(track.source) || Boolean(track.yearSource)));
}

export function normalize(value) {
  return String(value ?? '').normalize('NFD').replace(/\p{Diacritic}/gu, '')
    .toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

// Damerau-Levenshtein distance also recognizes swapped adjacent letters.
function editDistance(a, b) {
  let previous, current = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      next[j] = Math.min(current[j] + 1, next[j - 1] + 1, current[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        next[j] = Math.min(next[j], previous[j - 2] + 1);
      }
    }
    previous = current;
    current = next;
  }
  return current[b.length];
}

function wordScore(query, word) {
  if (query === word) return 1;
  if (word.startsWith(query)) return .88;
  if (query.length < 3) return 0;
  if (word.includes(query)) return .7;
  // Repeated vowels are common alternate spellings of transliterated titles.
  const compactQuery = query.replace(/([aeiou])\1+/g, '$1');
  const compactWord = word.replace(/([aeiou])\1+/g, '$1');
  const tolerance = compactQuery.length >= 6 ? 2 : 1;
  if (Math.abs(compactQuery.length - compactWord.length) > tolerance) return 0;
  const distance = editDistance(compactQuery, compactWord);
  return distance <= tolerance ? .78 - distance * .12 : 0;
}

// Rank title, artist and film matches above noisy upload aliases. Queries may
// combine fields, omit punctuation or contain small spelling errors.
export function searchTracks(tracks, query) {
  const phrase = normalize(query);
  if (!phrase) return [];
  const queryWords = phrase.split(' ');
  const ranked = [];
  for (const track of tracks) {
    const fields = [
      { text: normalize(track.title), weight: 1 },
      ...track.artists.map(artist => ({ text: normalize(artist), weight: .95 })),
      { text: normalize(track.movie), weight: .9 },
      ...(track.aliases ?? []).map(alias => ({ text: normalize(alias), weight: .72 })),
    ];
    let score = 0;
    let matched = true;
    for (const word of queryWords) {
      let best = 0;
      for (const field of fields) {
        for (const token of field.text.split(' ')) best = Math.max(best, wordScore(word, token) * field.weight);
      }
      if (!best) { matched = false; break; }
      score += best;
    }
    if (!matched) continue;
    const phraseBonus = Math.max(0, ...fields.map(field => field.text === phrase ? 2 * field.weight
      : field.text.startsWith(phrase) ? field.weight : field.text.includes(phrase) ? .5 * field.weight : 0));
    ranked.push({ track, score: score / queryWords.length + phraseBonus });
  }
  return ranked.sort((a, b) => b.score - a.score || a.track.title.localeCompare(b.track.title)).map(result => result.track);
}

export function clipSeconds(duration, attempt) {
  return duration * CLIP_PERCENTAGES[attempt] / 100;
}

export function playableClipSeconds(track, attempt) {
  const target = clipSeconds(track.duration, attempt);
  return track.isPreview ? Math.min(target, track.previewDuration || 30) : target;
}

export function shuffle(tracks) {
  const result = [...tracks];
  for (let index = result.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    [result[index], result[other]] = [result[other], result[index]];
  }
  return result;
}
