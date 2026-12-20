---
name: clean-code
description: Writes and reviews small, readable, debuggable changes in the song guessing game. Apply to every implementation and refactor.
---
# Clean code

1. Read AGENTS.md and GUARDRAILS.md and inspect existing modules.
2. Choose the smallest implementation that satisfies the full user workflow.
3. Prefer explicit names and plain functions. Keep state owned by a single module. Reuse existing behavior when correct.
4. Keep data, domain rules, audio and rendering in their respective files. Avoid wrappers that only forward arguments.
5. Handle invalid inputs and asynchronous failures at the boundary. Never silently swallow errors.
6. Run npm test and exercise the changed workflow before finishing. Report remaining limitations accurately.
