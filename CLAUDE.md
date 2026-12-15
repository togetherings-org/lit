# Notes for working on this repository

- LIT (Lessons In Typing) is a **Scored Game** made with Edugame Kit (github.com/togetherings-org/edugame-kit): plain
  JavaScript at the top of the repository, built as **one zip per lesson** (`packages` in `edugame.json`), with a
  scoreboard per lesson and language (`<language>-NN`, like `en-03`) and a menu page for the website (`menu.html`).
- Lessons are in `lessons/NN/<edition>.json`; keyboards in `keyboards/`. A sentence may only use keys taught so far:
  `node tests/check_lessons.js` fails the build otherwise (when a planned sentence breaks it, replace it and tell the
  owner). Gallium (`en-gallium`) is a separate language with its own lessons (`separate_languages`).
- Languages: English first (en, en-GB, en-gallium), then French; Latin American Spanish is `es-la` everywhere. No
  other language without the owner. Words players see are in `lang/*.json`: sentence case for everything, plain
  words, active voice, and the Oxford comma in English lists. Names that keep their capitals are in `_names`.
- Games run in sandboxed frames (Kolibri): no forms that submit, `alert()`, pop-ups or downloads, and no `focus()`
  without a tap. LIT saves each finished attempt.
- Every update: bump `version` in `edugame.json` (or add to the unreleased one) and the CHANGELOG, then run
  `node tests/check_lessons.js`, `node tests/engine_test.js`, `edugame check .` and `python -m tests.e2e_browser`.
  GitHub also plays lesson 1 in a real Kolibri and on the Edugame Hub games page (`tests/kolibri_play.py`).
- Changes reach `main` through pull requests only; the owner merges and publishes releases (tag `vX.Y.Z`). LIT 1.0.0
  is planned once the planned lessons are done.
