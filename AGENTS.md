# Song guessing game

Read [GUARDRAILS.md](GUARDRAILS.md) before editing. Apply [clean-code](skills/clean-code/SKILL.md) to all code changes and [audio-game](skills/audio-game/SKILL.md) to playback, catalog and scoring changes. For interface changes, read the frontend-design skill when available.

## Project map

- `index.html` contains the accessible interface.
- `styles.css` contains visual styling and responsive layout.
- `game.mjs` contains pure filtering, search and scoring rules.
- `catalog.mjs` describes the original demo tracks.
- `audius.mjs` retrieves and maps the live music catalog.
- `recording-years.mjs` validates original release evidence. `verified-recordings.mjs` stores source-backed references and `verified-library.mjs` stores the validated playable catalog, refreshed with `npm run catalog:verify`.
- `audio.mjs` handles audio loading, synthesis and playback.
- `app.mjs` connects game rules to the interface.

Run `npm start` locally and `npm test` before completing changes. Use plain browser JavaScript and CSS until a dependency has a concrete benefit.
