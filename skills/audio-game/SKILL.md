---
name: audio-game
description: Preserves fair percentage-based clips, catalog filtering, multi-artist search and audio lifecycle in song guessing gameplay. Apply to music, scoring, and provider changes.
---
# Audio game

- Obtain the full recording duration from decoded local audio or streaming media metadata. Multiply by the attempt percentage and keep a consistent start offset per round.
- Treat Bollywood or Hollywood and the selected inclusive original-release year range as the eligible pool for answers and search suggestions. Require independent recording-year evidence for every real song before admitting it to the game; reject unverified, mismatched and alternate recordings.
- Search title, movie and each artist; identify guesses by stable ID.
- Cancel prior playback before starting a clip or changing any round state. Drive the clip timeline from the actual playback clock, including buffering and completion. Reveal cover artwork only when a round ends.
- Validate provider terms and availability before adding music. Keep source metadata and permissions explicit.
- Verify correct, wrong, skip, replay, empty pool and failed audio paths.
