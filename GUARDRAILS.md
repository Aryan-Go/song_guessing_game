# Engineering guardrails

- Prefer readable names, flat control flow and small, focused functions. Add abstractions only when they remove actual duplication or complexity.
- Keep game logic independent of the DOM and audio engine. Keep track metadata separate from sound data.
- Use stable track IDs, only Bollywood and Hollywood collections, inclusive original release-year boundaries and all credited artists in typo-tolerant search.
- Every real playable recording must match independent original release evidence by title, credited artist and recording duration (or ISRC), with its source URL retained. Never use an upload date as a song release year. Exclude unmatched recordings and alternate covers/remixes. Recheck the stream duration and block gameplay while a changed year range is unapplied.
- Compute every clip from the actual full recording duration from decoded local audio or streaming media metadata (capping optional 30-second preview streams at their available preview length). Stop playback on changes of round, attempt or category. A playback error must never consume an attempt. Synchronize playback progress with the actual audio clock and keep answer artwork hidden until the round is revealed.
- Validate imported files and metadata. Render user-supplied metadata using textContent, never HTML interpolation.
- Keep secrets out of browser code and source control. Use audio with appropriate permission for the game. Never scrape or bypass provider restrictions.
- Keep the interface light, focused on gameplay and usable on mobile and with a keyboard. Show loading, empty and error states. Search rows contain the song title, credited artists and cover artwork when available. Preserve raw metadata for search and do not invent credits or cover images.
- Test behavior through the normal entry point. Cover percentage calculations, filtering, search and scoring with focused regression checks.
- Keep changes within the request. Avoid speculative dependencies, large rewrites and generated boilerplate.
