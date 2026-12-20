# Needle Drop

A dependency-free browser prototype of a music guessing game with live audio streaming from Audius. Pick Bollywood, Hollywood, Global or Mixed Bag, choose inclusive release years, and identify a mystery track in up to six attempts.

## Run locally

Requirements are Python 3 and Node.js (for tests).

```sh
npm start
```

Open http://127.0.0.1:4173. Run `npm test` for the game-rule tests.

## Gameplay

- Select a collection and an era, then start a new game.
- Play the snippet and search for a track using its title, movie or any credited artist. Search results show a cleaned title, artist names and provider cover artwork. Select a result and submit it.
- Skip or guess incorrectly to unlock a longer snippet. Earn 100, 80, 60, 40, 25 or 10 points depending on the successful attempt.
- Play shuffled rounds from the selected collection. Score, streak and completion counts last for the session.

The six clips are 1%, 2%, 4%, 7%, 12% and 20% of the actual full recording duration. A two-minute song starts at 1.2 seconds and a six-minute song starts at 3.6 seconds. Every clip starts at the beginning of the recording.

## Audio and catalog

The default **Live music • Audius** library searches the official Audius API at runtime, with multiple genre, region and iconic artist queries per collection. No API key is required for these read-only requests. Enter a catalog keyword to load a different set of tracks, then start a new game. Use **Load more tracks** to fetch additional search pages without restarting the current matching session. The game filters by the recording's listed release year and deduplicates track IDs. Actual playback uses the stream's media duration and stops at the unlocked percentage. Streaming requires an internet connection.

Audius is an open catalog of independent artists, covers, remixes and soundtrack-inspired music. It is not a complete catalog of major-label Bollywood or Hollywood originals. Metadata, including release date and album/film information, is limited to what the creator supplied. Artist and album data are searchable when available. Tracks that are gated or unavailable are excluded when the provider reports that status. If playback fails, retry or choose another track without losing points.

The **Original demo tracks** library contains 22 original synthesized instrumental themes and fictional titles, film names, artists and years. These are demo recordings for testing the game. Use **Add music** to import full audio files with the relevant permission, enter song/movie/artist/year metadata, and choose **My imported music** in the library selector. Imported audio stays in browser memory until the page reloads. Supported file formats depend on the browser's audio decoder.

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

## Development

See [AGENTS.md](AGENTS.md), [GUARDRAILS.md](GUARDRAILS.md), and the project skills under `skills/`. The frontend-design skill was sourced from [Anthropic's skills repository](https://github.com/anthropics/skills/tree/main/skills/frontend-design), with its original license included.
