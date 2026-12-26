# Changelog

LIT used three-digit version numbers up to 022. From 0.23.0 it uses `major.minor.patch`, like the other games made
with Edugame Kit.

## 0.26.0

- **A new look for every page** (#45), in the style of Singe, with Lit's logos as the guide: white on blue, in a light and
  a dark theme, titles in the logos' letters, and flat buttons with a gradient. It's Edugame Kit's bold look, in Lit
  Typing's colours (`"look"` in `edugame.json`).
  - **The lion is on every page**, big, and what a page says is in his speech bubble. While you type he only watches; after
    each sentence he's glad or puzzled, and he looks surprised when Caps Lock is on.
  - **The first page** has the lesson's own logo: its number and the keys it teaches (`images/logo/`).
  - **The new keys** are each drawn over the finger that types them, on the hands in the bubble, and only those fingers are
    coloured. The buttons are at the bottom left, so the keyboard is bigger.
  - **Typing:** bigger letters, in a box that keeps its height for the whole lesson, so the keyboard never moves. A word
    that doesn't fit goes down to the next line whole. A row of keys counts the sentences: gold with ! for each one done,
    blank for the rest. What to know now (Caps Lock, what to change, how the sentence went) is large, in the middle,
    over the box.
  - **Results** show the goals beside what you reached, and a badge when you pass.
  - **The menu** puts the lessons in groups, each with its review's name and a key for each lesson passed. A lesson's card
    shows the keys it teaches, and a passed lesson is dark green with a badge.
  - Everything is a step bigger on a large screen, and fits a phone.
  - Lesson ids, saves, and scoreboards are the same as before.
- **Text that was hard to read** now has the contrast ACCESSIBILITY.md promises (4.5:1), in both themes:
  - In the dark theme, the keys named on Page 1's chosen caption (like "@: right Shift and 2", lessons 15 to 20) were
    dark on dark, so they looked blank.
  - On the menu, a lesson's best result and its description were too pale on the yellow of a button pointed at.
  - The timer was a little too pale. (It's also bigger now, with the new look.)
  - The browser test now measures every page of every lesson, and the menu, in both themes (`tests/contrast.js`).
- **A wide picture for each lesson and review** (lessons 1 to 20 and Reviews #1 to #5), for its card in Kolibri: its
  number and the keys it teaches, drawn by `tools/pictures.py` (`art/wide/`). The game's own is `art/lit-wide.svg`.
  They're in each release's icons zip, not in the game's.
- **Edugame Kit 0.11.1** (was 0.8.1), for those pictures, the new look, and the fonts below.
- **Easier to read:** the words are in Atkinson Hyperlegible Next, a font made for people with low vision, and the sentences to type
  are in its version where every letter has the same width. Letters that look alike (I l 1, O 0) are easy to tell apart, and a sentence looks
  the same on every device. Titles keep the logos' letters.
- **Spreadsheets for translators** (`docs/translations/`): the French and Spanish menus, buttons, and messages, beside the English. Both languages are
  marked as drafts there and in their files, since no fluent speaker has checked them. Players don't see that.
- **A new lion**, as SVGs with five faces (`art/lion/`): smiling, surprised, excited, confused, and winking. He replaces the
  old picture of a lion on the first page.

- **Lessons 17 to 20** (en and en-GB, #37), 30 sentences each, 10 words a minute and 90% accuracy to pass:
  - **17:** the apostrophe, hyphen, question mark, and exclamation mark (' - ? !).
  - **18:** the colon, quotation marks, parentheses (brackets in the UK edition), and slash (: " ( ) /).
  - **19:** # $ % & and @, with email addresses and prices; the UK edition adds the pound sign (£) and some prices in
    pounds.
  - **20:** Tab and Enter, in two parts: new lines with Enter, and lists lined up with Tab. A new line starts in the
    sentence after each ↵.
- **Review #5** after lesson 20, the last one (#38): punctuation (3), symbols (3), and lines and lists with Tab and
  Enter (2), 20 sentences to pick from in each part; 12 words a minute, 90% accuracy, with the keyboard hidden.
- **UK editions where keys are in other places** (#39): `"` is Shift and 2 on a UK keyboard, `@` is Shift and ', `#`
  has its own key, and `£` is Shift and 3. So lessons 18 and 19 and Review #5 have a UK edition with its own pictures,
  advice and scoreboard (en-gb-18, en-gb-19, en-gb-r5): passing one on a UK keyboard doesn't pass it on a US one, or
  the other way round. Lessons 17 and 20 are the same on both keyboards. The menu finds each lesson's result from the
  edition the keyboard uses (`config.editions` in `edugame.json`); every earlier lesson keeps its scoreboard.
- **Page 1's pictures with Shift** show each key's shifted symbol (? on the / key), as they already showed capitals.

- **Edugame Kit 0.7.0:** the menu page has the kit's footer, with the page's views on the website, and the header has
  the icon beside the name and How to play (?) in place of the list of keys.

- **LIT is now Lit Typing** (togetherings-org/plans#19): "Dactylo Lit" in French and "Mecanografía Lit" in Latin
  American Spanish, the same names as Edugame Kit's. Each lesson is "Lit 3: ...", "Lit Gallium 3: ...", and About says
  that Lit stands for Lessons In Typing. Ids, saves, scoreboards, the repository, and download file names don't change,
  so nobody's progress is lost.
- **An icon** (it had none): two keyboard keys, L and T (for LIT), on Lit's navy square with a lighter edge, in the Edugame house style (Edugame Kit's docs/ICONS.md).
- **Two wide logos in `art/`**, for places outside the game, like Lit's folder in Kolibri: `lit-wide.svg`, and
  `lit-wide-typing.svg` with the word "Typing" (English only). They aren't in the downloads.
- **Reviews after lessons 4, 8 and 12**, in English (en and en-GB): no new keys, the keyboard hidden while typing, and
  a faster pass mark (10, 12 and 15 words a minute; 90% accuracy). Each has 8 sentences in two named parts: review 1
  the home row (3) and E I R U (5); reviews 2 and 3 the latest group's keys (5) and everything so far (3), 20 to pick
  from in each part. Page 2 lists the keys in the review. The results page names the lesson that teaches each key to
  practise, linked to it on the website ("D (lesson 1)").
- **The menu**: each review has a blue star on a yellow circle where the number goes, and takes a whole row, under
  the four lessons it covers. "x of y passed" counts lessons only, not reviews. Reviews are named with a # ("Review
  #1"), so they don't look like lesson numbers.
- **Lessons 15 and 16: the numbers** (en and en-GB): 1 to 5 with the left hand, 6 to 0 with the right, 30 sentences
  each, 10 words a minute to pass. Page 1's two pictures show the four fingers reaching straight up, then the index
  finger's reach in (to 5 or 6).
- **Review #4** after lesson 16, in three parts: capitals and numbers (3), **Fix it** (2: change a number or a word
  with Backspace, written `{typed>fixed}` as in lesson 14; every mistake must be fixed in this part, so it is always
  100%), and everything so far (3); 12 words a minute, 90% accuracy overall.
- **Backspace works in every lesson from 15 on** (and Review #4). Fixing is optional: a fixed mistake doesn't count
  against accuracy. A sentence list can now have `"fixAll": true` to make fixing every mistake required in that part
  only.
- **Results**: a review says "Review complete!", and the button back to Page 2 says "Back" in every lesson.
- **"Download LIT"**: the menu's download link is now its own section under the lessons, like the old front
  page: the latest release, Kolibri, Moodle, and RACHEL, the standalone zip (by its file name), and LIT's code.
  It comes from EduGame Kit 0.3.7 (`data-eg="get"`), with LIT's own wording.
- **Gallium**: English lessons 1 to 12 and reviews #1 to #3 for the [Gallium](https://github.com/GalileoBlues/Gallium)
  layout, as their own keyboard (`en-gallium`) with its own lessons, bundle (`lit-en-gallium-...zip`) and menu on the
  website. The other lessons aren't offered on it. The keys are taught in the same places as the US lessons: S T H A,
  N R E I, D O, C Y, G P, L U, V J, B and the comma, W F, Z K, M Q X, then the period (with ' and ;), with 15 to 30
  sentences each; the reviews come after lessons 4, 8 and 12, as in the US lessons (10, 12 and 15 words a minute,
  keyboard hidden). Gallium's period is under the right little finger (the US keyboard's /), so lesson 12 teaches it
  with the rest of the bottom row. There is no Page 1, and the keyboard is drawn
  split, with the keys in straight columns (new keyboard options `columnar` and `keyboardSplit`). It isn't in
  `lit-all-languages-...zip` (`separate_languages`).
- **`lit-standalone-...zip`** is the new name of the offline copy (`lit-all-lessons-...zip`): every lesson with the
  menu, to use without Kolibri or the internet.
- EduGame Kit 0.3.12.
- **Checks on EduGame Kit 0.4.0:** they run once per pull request (not twice), a newer push stops the older run, a
  pull request that changes only documents skips the slow checks, one that changes only some lessons plays those in
  Kolibri, and lesson 1 is also played on the Kolibri Games games page. The browser test waits for the kit's test
  page to settle. The keyboard picture's headings are in sentence case ("Left hand", "Right hand"), `lang/en.json`
  notes the writing style (`_style`) and names that keep their capitals (`_names`: Review), the README starts with
  links to play and download LIT, and `CLAUDE.md` has the rules for working on it.
- **EduGame Kit 0.5.1:** the header's buttons are symbols (⌨ keys, ⓘ About, ⚙ Options), with a new About panel
  (new `about` words in English, French, and Spanish) and a text size choice in Options. The download section is
  called "Download LIT" (no "in your school"), from the kit's own words.
- **Key names as people know them:** in French, the Caps Lock warning says "Verr. maj", as the drawn key does; in
  Spanish, "Bloq Mayús" and "la tecla Retroceso" (the kit's agreed names for those keys).
- **Colours that are easier to see:** a darker red for mistakes (behind white letters, and for red words and marks:
  4.5:1 or more), darker letters on the keys not taught yet (they stay grey), and a lighter swap mark (⇄) in the
  dark theme. Checked in the browser on every page of a lesson and the menu, in both themes.
- **Typing works again after the list of keys (⌨) or About has been open.** Those panels used to stay on the page,
  hidden, after closing, so LIT thought a panel was still open and ignored the keyboard. With Edugame Kit 0.6.1 they
  close properly, and LIT asks the kit whether a panel is open (`EduGame.panelOpen()`).
- Made with Edugame Kit 0.6.1 (was 0.5.1). Kolibri Games is now Edugame Hub: the links and names say so.
- Edugame Kit 0.6.5 (was 0.6.1): the kit's fixes, and its addresses after the move to togetherings-org.
- Edugame Kit 0.6.6 (its games page check now opens the game a second time for real). ACCESSIBILITY.md says what LIT does so that everyone can play it, and its known gaps. For the website: a `catalogue` section in edugame.json (a lesson) and a `subtitle` word.
- Edugame Kit 0.6.7 (was 0.6.6): each zip has a picture of the icon for RACHEL's home page, the website has a tab
  icon and an icon for phones' home screens, and each release has the icon's sizes in `<game>-<version>-icons.zip` (with a
  wide picture for Kolibri Studio). The Faya Games website now builds again by itself when the game's site is published
  (`secrets: inherit` in `pages.yml`).
- The website moved to **faya.games** (it was faya.togetherings.org, which still leads there), so links to it changed.
- **Edugame Kit 0.8.1** (was 0.7.0): each release also gets a ZIM file of the whole game, for Kiwix.
- The README starts with the icon beside the name, and links to what's next.

## 0.25.0

- **A menu of every lesson, and an address for each lesson in each language** on the website
  (togetherings.github.io/lit): `/en/` is the English menu, `/en/lesson-03/` lesson 3 with a US keyboard, `/en-gb/`
  the UK keyboard, `/fr/`, `/es-la/`. The bare address opens the menu in the visitor's language, and the old
  `/play/lesson-NN/` addresses go to the new ones. Each lesson on the menu is one oval button: a passed lesson shows a
  tick and its best result, and the first lesson not passed yet is highlighted. Only the lessons written in the chosen
  language are listed, with a note when another language has more, and a link to download LIT from the latest
  release (`downloadUrl` in `config.js`). Made with EduGame Kit 0.3.5 (`menu.html`,
  `js/menu.js`, `"pages": {"menu": ...}`); never in a lesson's zip.
- **Lessons** in each lesson's header goes back to the menu, **Next lesson** on a passed lesson's results page goes
  on, and **Options** changes language by going to the same lesson in that language (or its menu).
- **`lit-all-lessons-0.25.0.zip`** with each release: every lesson with the menu, to use on its own (unzip it and open
  `index.html`, offline). Not for Kolibri or other learning systems.
- **Latin American Spanish is now `es-la`** (it was `es-419`): `lang/es-la.json`, `keyboards/es-la.json`,
  `lessons/01/es-la.json`, the `lit-es-la-...` bundle and the `/es-la/` address. Its scoreboard is still `es-01`, so
  results kept before are kept, and a learner who chose `es-419` gets `es-la`.
- `tests/check_lessons.js` checks each lesson's board id is `<language>-NN`; the browser test plays the website and
  the offline copy.
- **Lessons 9-12 in English** (en and en-GB), from the lesson plan, with an intro picture of each reach down to the
  bottom row: V and M, B and N, C X and Z (the whole alphabet), and the comma and period (a full stop in the UK
  lesson's title). Sentences use names common in Sierra Leone from lesson 9 on, and end with a period in lesson 12.
- **Lesson 13: Shift and Caps Lock** (en and en-GB), in four parts of 2 sentences each, named above the typing ("Part 1
  of 4: ..."): Left Shift (capitals on the right side), Right Shift (capitals on the left side), both Shift keys, and
  Caps Lock (words in capitals, typed with Caps Lock or Shift). Page 1 shows two pictures that take turns: the left
  Shift with a capital I, then the right Shift with a capital E (an intro's new `reaches`); their captions are buttons.
- **Lesson 14: Backspace** (en and en-GB), with 100% accuracy needed: fix a letter (a real word typed first, then one
  letter changed at the end of a word and one at the start or in the middle), change a whole word, and fix your own
  mistakes. Sentences mark planned changes as `{typed>fixed}`; the typing box shows the sentence only up to the next
  change, with a note above it saying what to do ("Type sad, then change it to sat", "Press Backspace once", "Now type
  t"). In "fix every mistake" mode, a mistake's note says to press Backspace. The hands reach for Backspace.
- **The timer stops between sentences**: from a sentence's last key until the next sentence's first key (it used to
  stop only for the half-second pause). Speed is measured the same way. This is for every lesson.
- **Speed to pass rises through the lessons**: 8 words a minute for lessons 1-5, 10 for 6-8, 12 for 9-12, 10 for
  lesson 13 (a new kind of reach), and 8 for lesson 14 (with 100% accuracy). Accuracy stays at 90% (edugame.json, each
  package's settings).
- EduGame Kit 0.3.5.

## 0.24.0

- **Fairer accuracy.** What is typed is lined up with the sentence, the way a spell-checker does (`js/align.js`): a
  wrong key, a missed letter, an extra key or two letters swapped is one mistake each, and everything typed after
  it still counts. (Before, every key was compared with the letter in the same place, so one missed or extra letter
  made the rest of the sentence wrong: 13% for one missed letter in a 24-letter sentence, now 96%.) Accuracy is
  (letters - mistakes) / letters; speed counts the letters typed right. A sentence ends when the typing reaches its
  last letter, so a missed letter no longer needs an extra key press.
- **Each kind of mistake is marked as it is typed**, with its own look (not colour alone): a wrong key in red with a
  badge showing the key typed, a missed letter as a dashed crossed-out box, a swapped pair in orange with a two-way
  arrow, an extra key as a small red tab between letters. A mark can change with the next key ("jule" is a wrong
  letter until "jule " shows the i was missed).
- **The results page lists the mistakes by kind, and the keys to practise** (the three letters that went wrong
  most often), in English, French and Spanish.
- `tests/engine_test.js` checks the counting (also run in the Build workflow); the browser test types a sentence
  with a missed letter and a swap in every lesson.
- **Page 1's picture is the lesson's own keyboard with the hands over it**, so every layout comes out right (the UK
  keyboard's short Shift and extra key, AZERTY ...). Keys are coloured by finger, and a lesson's intro chooses which
  keys show (`keys`: letters, shift, symbols or all). **Fingers reach for the keys a lesson teaches** (`reach`): a
  finger stretches up or curls down to the bottom row, the palm lifts for the number row and turns towards a Shift
  key, and the other fingers stay on their home keys. No outline on the hands, and the right hand rests turned 8
  degrees as real hands do. `tools/import_hands.py` now also cuts the resting hand into a palm and fingers.
- **Lessons 4-8 in English** (en and en-GB), from the lesson plan, with an intro picture of each reach: R and U, G and
  H, W and O, T and Y, Q and P (the whole top row of letters). Lesson 2 now has lesson 1's introduction.
- The browser test checks every fingertip lands on its key, in every lesson and language, and draws Shift,
  number-row and bottom-row reaches on each keyboard too.
- **Releases are bundles** (kit 0.3.4, `release-bundles`): `lit-all-languages-<version>.zip` and one for each language
  (`lit-en-<version>.zip` ...), each holding the lesson zips, instead of a zip for every lesson and language.
- **Lessons 2 and 3, in English** (en and en-GB), from the lesson plan: lesson 2, the right-hand home keys and the
  semicolon; lesson 3, E and I, the first keys off the home row, with an introduction about leaving the home row.
  Each lists its languages in `edugame.json` (`"languages": ["en", "en-GB"]`), so only English zips are made for
  it, and French and Spanish learners never get an English lesson.
- **Page 1 is each lesson's own introduction** (`intro`, was `touchTyping`, which still works), for anything that
  doesn't fit on the keys page. A lesson chooses its picture: `"hands"` (as before), `"none"`, or its own picture
  file. Paragraphs on Page 1 and Page 2 can have `**bold**` and `[E]` (a key drawn as a key).
- `tests/check_lessons.js` checks each lesson in its own languages, and fails if a language would get another
  language's lesson. The browser test plays every lesson in its languages and checks the introduction's formatting.
- **Kit updates come as pull requests.** The Build and GitHub Pages workflows call EduGame Kit's own, at a kit
  release (now 0.3.2), and Dependabot opens a pull request for each new kit release (and for the GitHub actions).
  The checks are now **Kit / Build**, **Kit / Browser** and **Kit / Real Kolibri**; **Checks passed** keeps its name.
- `tests/kolibri_play.py`: play steps for the kit's real-Kolibri test (it passes lesson 1, then checks the best result
  comes back).
- **Kit 0.3.2:** lesson 1 is played in a real Kolibri on every push (Kit / Real Kolibri, with `tests/kolibri_play.py`),
  every lesson and language in a browser (Kit / Browser, `tests/e2e_browser.py`), and the zips per language are
  built by the kit's workflow (`each-language`). The Zips per language job is gone.
- `tests/e2e_browser.py` ignores Chromium's warning about the kit's test page frame ("can escape its sandboxing"):
  the page sandboxes the game as Kolibri does. Every other warning still fails it.

## 0.23.0

- **Made with EduGame Kit.** LIT is a Scored Game: the kit's helper saves each lesson's best result (accuracy, then
  speed) on the edition's own scoreboard (`en-01`, `fr-01`, `es-01`), and the Kolibri Games plugin shows scoreboards
  from it. Kolibri still gets only the status `passed`, never a score. Saves from version 022 are not carried over.
- **The header** at the top of the page is the kit's: the lesson's title and the **Options** button, in the same place
  on every page. The title and version number LIT showed there before are gone.
- **Options** is the kit's panel: Appearance, Language, and LIT's hand skin tone. A learner who hasn't chosen a language
  gets Kolibri's (on the Kolibri Games games page), then the browser's. The language and skin tone are kept with the
  learner.
- **The "what is touch typing?" page belongs to each lesson**, in each language (`touchTyping` in the lesson's file),
  like the rest of the lesson's text. A lesson without it starts at the new keys.
- **New layout:** words in `lang/<language>.json`, keyboards in `keyboards/<language>.json`, and each lesson's editions
  in `lessons/NN/<language>.json`. Language codes are standard: `es-la` is now `es-419`, `en-gb` is `en-GB`. The UK
  keyboard uses the English lesson without a file of its own.
- **Zips** are made by `edugame build` (one per lesson, with every language, and `--each-language` for one language
  each) and named like `lit-lesson-01-fr-0.23.0.zip`. `build.py` is gone.
- The GitHub Pages site is made by `edugame pages`.
- New `tests/e2e_browser.py` plays every lesson in every language through the kit's test page.
