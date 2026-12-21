# Needle Drop

A dependency-free browser prototype of a music guessing game with live audio streaming from Audius. Pick Bollywood or Hollywood, choose inclusive release years, and identify a mystery track in up to six attempts.

## Run locally

Requirements are Python 3 and Node.js (for tests).

```sh
npm start
```

Open http://127.0.0.1:4173. Run `npm test` for the game-rule tests.

## Gameplay

- Select a collection and an era, then start a new game.
- Play the snippet and search for a track using its title, movie or any credited artist. Typo-tolerant ranked search matches song, artist, film and aliases. Search results show a cleaned title, artist names and provider cover artwork. Select a result and submit it.
- Skip or guess incorrectly to unlock a longer snippet. Earn 100, 80, 60, 40, 25 or 10 points depending on the successful attempt.
- Play shuffled rounds from the selected collection. Score, streak and completion counts last for the session.

The six clips are 1%, 2%, 4%, 7%, 12% and 20% of the actual full recording duration. A two-minute song starts at 1.2 seconds and a six-minute song starts at 3.6 seconds. Every clip starts at the beginning of the recording.

## Audio and catalog

The default **Live music · Audius (full songs)** library loads a preverified catalog generated from official Audius searches, with additional live discovery available. No API key is required for these read-only requests. Enter a catalog keyword to load a different set of tracks, then start a new game. Use **Load more** to fetch additional search pages without restarting the current matching session. Every real track must match a published original release reference by title, artist and duration or ISRC before it can enter the game. The chosen year range applies to the independently verified original release year, and duplicate song versions are removed. Unverified uploads, alternate recordings and uncertain matches are omitted. The revealed answer includes the release year and a source link. Actual playback uses the stream's media duration and stops at the unlocked percentage. Streaming requires an internet connection.

The secondary **Expanded previews · Apple Music (30s)** library provides a large multi-era Bollywood and Hollywood catalog (100+ songs per decade, refreshed via `npm run catalog:itunes`) with official album artwork, release metadata, Apple Music attribution links, and 30-second audio previews. Clip lengths are calculated from the official full song duration and capped at the 30-second preview length when the unlocked percentage exceeds 30 seconds. Entering a catalog keyword searches both the local index and the live iTunes Search API.

Audius is an open catalog. The verified Bollywood collection contains film songs, and Hollywood includes English hits and film songs, as well as independently dated original album and single releases. Catalog coverage is limited because playable uploads must also match independently sourced release metadata. MusicBrainz first-release records and the official iTunes catalog supply year evidence; Apple audio and artwork are not used. Verification is metadata-based, not audio fingerprint identification. Artist and album data are searchable when available. Tracks that are gated or unavailable are excluded when the provider reports that status. If playback fails, retry or choose another track without losing points.

The **Original demo tracks** library contains 18 original synthesized instrumental themes and fictional titles, film names, artists and years. These are demo recordings for testing the game. Use **Add music** to import full audio files with the relevant permission, enter song/movie/artist/year metadata that matches an independently verified release, and choose **My imported music** in the library selector. Imported audio stays in browser memory until the page reloads. Supported file formats depend on the browser's audio decoder.

### Music providers

- [Audius API](https://docs.audius.co/api/) is the integrated live source. Audius explicitly supports third-party music and game applications under its [Open Music License](https://openaudiofoundation.org/open-music-license.pdf). The actual scope depends on the creator's settings.
- [JioSaavn terms](https://corporate.saavn.com/terms/) prohibit unofficial automated access even though community APIs exist and its Indian music coverage is extensive.

- [Spotify developer policy](https://developer.spotify.com/policy) explicitly prohibits games, including trivia. Spotify Premium does not authorize this integration.
- [Apple iTunes Search API](https://developer.apple.com/library/archive/documentation/AudioVideo/Conceptual/iTuneSearchAPI/index.html) limits previews to promotion of store content, so it is unsuitable for independent game playback.
- [Feed.fm Feed Clips](https://www.feed.fm/feed-clips-implementation-guide) offers licensed custom clips of up to 60 seconds. Ask the provider whether the specific guessing-game use, temporarily hidden metadata, desired territories, Bollywood/Hollywood coverage and longer clips can be licensed. A 60-second cap would require adapting the chosen percentage ladder for long recordings or getting a different license.
- [Jamendo](https://licensing.jamendo.com/en/legal/termsofsales) offers game licensing for its independent catalog. Confirm the specific interactive music-quiz use before integrating.
- [MusicBrainz](https://musicbrainz.org/doc/MusicBrainz_API) can enrich titles, releases and artist credits. Audio needs a separately authorized source.
- For a public Bollywood and Hollywood hits catalog, obtain appropriate recording and composition rights from rightsholders or a music licensing partner supporting this use case.

## Design research

[Songlio](https://songl.io/) offers themed quizzes and rewards faster guesses. [Heardle Decades](https://heardledecades.com/faq/) uses era-based collections and progressive clues. Needle Drop uses continuous rounds, session scores and custom year ranges with proportional clips and film/artist autocomplete.

## Verify catalog release years

`npm run catalog:verify -- 2` checks two pages per collection against Apple's official catalog and persists verified release metadata and a local playable catalog of matched Audius uploads. The game starts from this validated catalog, then streams audio from Audius. `npm run catalog:verify -- 1 Hollywood` refreshes a single collection. The script observes the documented approximately 20-request-per-minute limit, and keeps only matches supported by real release metadata. MusicBrainz references remain in the same catalog. New discovery results are eligible only when they match this verified index. The smaller resulting pool is intentional: uncertain release years are excluded.

## Development

See [AGENTS.md](AGENTS.md), [GUARDRAILS.md](GUARDRAILS.md), and the project skills under `skills/`. The frontend-design skill was sourced from [Anthropic's skills repository](https://github.com/anthropics/skills/tree/main/skills/frontend-design), with its original license included.
