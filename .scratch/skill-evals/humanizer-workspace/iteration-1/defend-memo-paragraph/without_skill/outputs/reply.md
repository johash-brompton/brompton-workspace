I rewrote the How to Defend section and saved it as `defend.md`. `draft-defend.md` is unchanged.

These facts stay as they were: reuse `useStoreFinder` instead of a new composable, the filter lives in `composables/useStoreFinder/helpers/index.ts`, `/find-a-store` keeps its behaviour, calling Randem Retail from the page was rejected for the three reasons given, the 300-mile radius is a hard limit, and shared callers and existing tests are protected.

Two things to check before refinement:
- I added one sentence saying what Randem Retail is, taken from `.wiki/domain/GLOSSARY.md`, because the workspace asks for that on first mention. Delete it if you only want the original facts.
- I cut "accelerate delivery", "sets the stage for future enhancements", and "simple, safe, and scalable". Nothing in the draft backs them up, and "accelerate delivery" in particular could get challenged in the room. If you have evidence for any of them, tell me and I'll put it back with that evidence.
