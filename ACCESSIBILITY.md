# Accessibility

What Lit Typing does so that everyone can play it, and what it doesn't do yet. If something stops you from playing,
please [open an issue](../../issues/new/choose) and say what you use (a keyboard, a screen reader, a phone ...):
we'd like to fix it.

## From Edugame Kit

- **Light, dark, and automatic themes**, and **text size** (Normal, Larger, and Largest), in Options (⚙).
- **High contrast** on the header and panels: text 4.5:1 against its background, and 3:1 for the edges of things to
  press, in both themes.
- **How to play** (?, or the `?` key), with the game's keys.
- **Screen reader names** for the header's buttons, in the player's language, and panels that keep the keyboard
  inside while they're open (Escape closes them).
- **The player's language**, chosen in Options.

## What Lit Typing does

- **Keyboard:** typing is the whole lesson, on a real keyboard. Menus and buttons work with Tab and Enter. On a UK keyboard, the lessons whose keys are in other places (18, 19, and Review #5) have their own advice and pictures.
- **High contrast** in the lessons and the menu too: text 4.5:1 against what's behind it, and 3:1 for the edges of
  things to press, in both themes, with a mistake marked and a button pointed at as well. The browser test measures it
  on every page of every lesson (`tests/contrast.js`).
- **Colour isn't alone:** each kind of mistake has its own mark as well as its colour (a badge with the key typed, a dashed box for a missed letter, ⇄ for swapped letters, a small tab for an extra one), and the keyboard picture names its keys. The sentences and lessons done have a ! on their key, and a passed lesson has a badge and its best result.
- **Reading:** the words and the sentences to type are in Atkinson Hyperlegible, made for people with low vision: I, l, and 1, and O and 0, are easy to tell apart.
- **Text size:** text is sized in `rem`, so the Text size option makes it bigger. The sentence and the keyboard grow too, as far as the window has room.
- **Nothing jumps:** the box with the sentence and the keyboard stay in one place for the whole lesson.
- **The new keys in words:** on the page with the hands, a screen reader hears which finger types each new key. The lion, the logos, and the small keys on the menu's cards are left out, since the words beside them say the same; the menu reads how many of each group are passed.
- **Motion:** on a lesson's first page, the hands' movement and the changing pictures stop when the device asks for less
  motion.
- **Time:** the clock only runs while you type a sentence, and stops between sentences.

## Known gaps

- **Speed is part of passing:** each lesson asks for a typing speed (8 to 15 words a minute) as well as accuracy, so there's no way to pass without the time counting.
- **Screen readers:** results, mistakes, and the next sentence aren't read out (no `EduGame.say` or `EduGame.prompt` yet).
- **Letters under the hands:** on a lesson's first page, the drawn hands cover some of the keyboard's letters. The next page shows the whole keyboard without them.
- **Touch:** it needs a real keyboard; a phone's on-screen keyboard isn't supported.
- **Leaving the typing box:** while you type the sentences, Tab and Enter are keys of the lesson (lesson 20 teaches them), so the keyboard alone can't move on to the buttons until the sentences are done.

Edugame Kit's [docs/ACCESSIBILITY.md](https://github.com/togetherings-org/edugame-kit/blob/main/docs/ACCESSIBILITY.md)
explains each of these and how to check them.
