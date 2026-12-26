# Notes for working on this repository

- Lit Typing (LIT until 0.26.0; Lit stands for Lessons In Typing) is a **Scored Game** made with Edugame Kit (github.com/togetherings-org/edugame-kit): plain
  JavaScript at the top of the repository, built as **one zip per lesson** (`packages` in `edugame.json`), with a
  scoreboard per lesson and language (`<language>-NN`, like `en-03`) and a menu page for the website (`menu.html`).
- Lessons are in `lessons/NN/<edition>.json`; keyboards in `keyboards/`. A sentence may only use keys taught so far:
  `node tests/check_lessons.js` fails the build otherwise (when a planned sentence breaks it, replace it and tell the
  owner). Gallium (`en-gallium`) is a separate language with its own lessons (`separate_languages`).
- Languages: English first (en, en-GB, en-gallium), then French; Latin American Spanish is `es-la` everywhere. No
  other language without the owner. Words players see are in `lang/*.json`: sentence case for everything, plain
  words, active voice, and the Oxford comma in English lists. Names that keep their capitals are in `_names`.
  French and Spanish are drafts (`"_draft"`) until a fluent speaker checks them; players never see that. **Run `edugame review .` whenever words
  change** and save `docs/translations/`: GitHub's checks fail otherwise (the kit's docs/LANGUAGES.md, "The standard for every game").
- Games run in sandboxed frames (Kolibri): no forms that submit, `alert()`, pop-ups or downloads, and no `focus()`
  without a tap. Lit Typing saves each finished attempt.
- **This project's `status` issue has only its version, what's next, and what's done**, in under 2,000 characters.
  Anything still to do gets its own issue, and reference goes in `docs/` (togetherings-org/plans' README, "Current
  progress").
- **New issues** get the labels in togetherings-org/plans' README: `planned` or `idea`, `from-owner` or `from-claude`,
  and a kind when one fits (`bug`, `accessibility`, `translation`, `documentation`, `help wanted`).
- **Test pictures never go in the repository or the game's zip** (`screenshots/`, `kolibri-screenshots/`,
  `games-page-screenshots/`).
- **The version changes only in the first pull request after a release is published** (check the latest release
  first), never again before the next release: a significant update bumps the minor number, a smaller one only the
  patch; later pull requests add to that version's CHANGELOG section.
- **The look** (colours, title font, buttons, the lion's faces, badge, and counting keys) is Edugame Kit's bold look, set in
  `edugame.json`'s `look` (the kit's docs/LOOK.md). The owner chose white on blue, with no cream, no key-shaped
  buttons, and no light edge on buttons in the dark theme. `css/style.css` has the rest. The box for the sentence never
  changes height within a lesson, and the keyboard never moves: `layoutPractice()` in `js/app.js` sizes both.
- **Computer or Phone** (`phoneVersion` in `config.js`) is ready on the first page, but off until there's a phone version.
- **Wide pictures** (`art/wide/`, for Kolibri), the lessons' logos (`images/logo/`), the counting keys, and
  `js/lesson-keys.js` are made by `python tools/pictures.py` from each lesson's `newKeys`: run it for a new lesson, and never edit them by hand. The owner approved how they look: ask before changing it, and
  about which keys to show when a lesson teaches more than 5.
- Every update: add to the CHANGELOG, then run
  `node tests/check_lessons.js`, `node tests/engine_test.js`, `python tools/pictures.py --check`, `edugame check .` and `python -m tests.e2e_browser` (over 20 minutes: `--only lesson-03,website` runs a part).
  GitHub runs it in 4 jobs at once, sharing out the lessons by how long their sentences take to type.
  GitHub also plays lesson 1 in a real Kolibri and on the Edugame Hub games page (`tests/kolibri_play.py`).
- **ACCESSIBILITY.md** says what the game does for the keyboard, screen readers, colour, text size, motion, and
  touch, and its known gaps. Keep it true: when a change adds or breaks one of these, update it in the same
  pull request.
- Changes reach `main` through pull requests only; the owner merges and publishes releases (tag `vX.Y.Z`). Lit Typing 1.0.0
  is planned once the planned lessons are done.
