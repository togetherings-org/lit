"""
Plays every lesson in Chromium on the Edugame Kit's test page (as a learning system, like Kolibri), in each
language: Page 1 -> 2 -> 3, types every sentence, and checks that

  * the lesson ends as passed, the learning system gets "passed" and no score, and the result is kept on
    the edition's own board (en-01, fr-01 ...)
  * the language changes in the kit's Options panel, with the lesson's own edition and keyboard
  * nothing is wider than a phone (390 px), and the browser shows no errors or warnings
  * every page's text can be read, and its buttons found, in the light and the dark theme (tests/contrast.js)

Then the website (edugame pages, with menu.html) and its standalone copy: the menu in the visitor's language, a passed
lesson's result on the menu, Next lesson, the header's Lessons link, and Options going to the other language's page.

    python -m tests.e2e_browser [--screenshots DIR] [--only lesson-01,website]

It types every lesson in real time, so all of it takes over 20 minutes. GitHub runs it in several jobs at once
(build.yml's browser-jobs), each with its share of the lessons: EDUGAME_PART=2/4 runs what the second of four does.

Needs Edugame Kit (pip install git+https://github.com/togetherings-org/edugame-kit) and Playwright.
"""
import argparse
import json
import os
import re
import sys
import threading
import time

from playwright.sync_api import sync_playwright

from edugame import cli, project as projects, testing

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GAME = projects.load(ROOT)


def edition(lesson, code):
    """The lesson file a language gets: its own, its base language's, or the default's."""
    for c in (code, code.split("-")[0], GAME.languages[0]):
        path = os.path.join(ROOT, "lessons", lesson, c + ".json")
        if os.path.exists(path):
            with open(path, encoding="utf-8") as f:
                return json.load(f)


# The kit's test page sandboxes the game's frame as Kolibri does ("allow-scripts allow-same-origin"), and
# Chromium warns about that pairing on every page. It's the page, not the game: every other warning still fails.
SANDBOX_WARNING = "can escape its sandboxing"


def problem(message):
    return message.type == "error" or (message.type == "warning" and SANDBOX_WARNING not in message.text)


with open(os.path.join(ROOT, "tests", "contrast.js"), encoding="utf-8") as f:
    CONTRAST = f.read()


def check_contrast(game, what):
    """The page as it is now, in both themes: text at least 4.5:1 against what's behind it, and the edges of buttons
    3:1 (tests/contrast.js). ACCESSIBILITY.md and the lessons' high contrast label in Kolibri say so."""
    before = game.locator("html").evaluate("() => EduGame.theme()")
    try:
        for theme in ("light", "dark"):
            game.locator("html").evaluate("(html, theme) => EduGame.setTheme(theme, false)", theme)
            pale = game.locator("html").evaluate(CONTRAST)
            assert not pale, "hard to see: %s, %s theme:\n  %s" % (what, theme, "\n  ".join(pale))
    finally:
        game.locator("html").evaluate("(html, theme) => EduGame.setTheme(theme, false)", before)


def check_hands(game, page, code):
    """Page 1's hands: every fingertip on its key (the key the lesson's intro says it reaches, or its home key),
    measured on the lesson's own keyboard. An intro with "reaches" has one picture for each, taking turns."""
    frames = page.get("reaches") or [{"reach": page.get("reach") or {}}]
    game.locator(".intro-keyboard svg.hands-real").first.wait_for()
    assert game.locator(".intro-keyboard svg.hands-real").count() == len(frames), code
    if len(frames) > 1:
        assert game.locator(".reach-frames button").count() == len(frames), code
        game.locator(".reach-frames button").nth(1).click()                   # a caption shows its picture
        assert game.locator(".intro-keyboard svg.hands-real").nth(1).evaluate("s => s.classList.contains('shown')"), code
    misses = game.locator(".intro-keyboard").evaluate("""holder => {
      const hb = holder.getBoundingClientRect(), out = [];
      holder.querySelectorAll("svg.hands-real [data-finger]").forEach(g => {
        const key = holder.querySelector('.key[data-key="' + CSS.escape(g.dataset.key) + '"]');
        const [x, y] = g.dataset.tip.split(",").map(Number);
        if (!key) { out.push(g.dataset.finger + ": no key " + g.dataset.key); return; }
        const r = key.getBoundingClientRect();
        if (x < r.left - hb.left || x > r.right - hb.left || y < r.top - hb.top || y > r.bottom - hb.top) {
          out.push(g.dataset.finger + " misses " + g.dataset.key + " (" + x + "," + y + ")");
        }
      });
      return out;
    }""")
    assert not misses, (code, misses)
    for n, frame in enumerate(frames):
        reach = frame.get("reach") or {}
        fingers = game.locator(".intro-keyboard svg.hands-real").nth(n).locator("[data-finger]").evaluate_all(
            "a => a.map(g => [g.dataset.finger, g.dataset.key])")
        assert len(fingers) == 8, (code, fingers)
        for finger, key in fingers:
            if finger in reach:
                assert key == reach[finger], (code, finger, key)


def check_new_keys(game, ed, code):
    """Page 2: every new key is over a finger of the hands in the lion's bubble, and marked on the keyboard."""
    tips = game.locator("#keysBody .new-key-hands .tip text").evaluate_all("a => a.map(t => t.textContent)")
    new = [k for k in ed["newKeys"] if k != "space"]
    assert len(set(tips)) >= len({k.replace("ShiftL", "Shift").replace("ShiftR", "Shift") for k in new}), (code, tips, new)
    assert game.locator("#keysKeyboard .key.new").count() >= 1, code
    assert game.locator("#keysKeyboard").evaluate("k => k.getBoundingClientRect().width <= k.parentElement.getBoundingClientRect().width + 1"), code


# Reaches no lesson uses yet, drawn on lesson 1's keyboard in each of its languages: every fingertip must
# still land on its key (Shift: the palm turns and slides; the number row: the palm lifts; the bottom row:
# fingers slide back under their knuckles).
REACHES = [
    {"lp": "ShiftL", "rp": "ShiftR"},
    {"lm": "3", "rr": "9"},
    {"lp": "z", "lr": "x", "lm": "c", "li": "v", "ri": "m", "rm": ",", "rr": ".", "rp": "/"},
    {"li": "b", "ri": "n"},
]


def check_more_reaches(game, code, shots, page):
    # each finger's home key, from lesson 1's own picture (where no finger reaches)
    home = dict(game.locator(".intro-keyboard svg.hands-real [data-finger]").evaluate_all("a => a.map(g => [g.dataset.finger, g.dataset.key])"))
    for n, reach in enumerate(REACHES):
        misses = game.locator(".intro-keyboard").evaluate("""(holder, [reach, home]) => {
          holder.querySelectorAll(".key.off").forEach(k => k.classList.remove("off"));
          window.dispatchEvent(new Event("resize"));               // (rows with no key showing take no room: js/app.js)
          const key = t => holder.querySelector('.key[data-key="' + CSS.escape(t) + '"]');
          const want = {};
          Object.keys(reach).forEach(f => { if (key(reach[f])) { want[f] = reach[f]; } });   // keys this layout has
          TT.hands.onKeyboard(holder, { key, home, reach: want, alt: "" });
          const hb = holder.getBoundingClientRect(), out = [];
          holder.querySelectorAll("svg.hands-real [data-finger]").forEach(g => {
            const r = key(g.dataset.key).getBoundingClientRect(), [x, y] = g.dataset.tip.split(",").map(Number);
            if (x < r.left - hb.left || x > r.right - hb.left || y < r.top - hb.top || y > r.bottom - hb.top) {
              out.push(g.dataset.finger + " misses " + g.dataset.key);
            }
          });
          return out;
        }""", [reach, home])
        assert not misses, (code, reach, misses)
        if shots:
            game.locator(".intro-keyboard").screenshot(path=os.path.join(shots, "reach-%s-%d.png" % (code, n)))


def saved(page):
    store = page.evaluate("() => JSON.parse(localStorage.getItem('edugame-test-scorm:%s') || '{}')" % GAME.id)
    return store, json.loads(store.get("cmi.suspend_data") or "{}")


KEYS = {"\u21e5": "Tab", "\u21b5": "Enter"}      # in a sentence, ⇥ is the Tab key and ↵ the Enter key


def with_slips(text):
    """The sentence typed with two slips: a letter left out, and two neighbouring letters swapped."""
    plain = lambda c: c != " " and c not in KEYS
    gone = next(i for i in range(2, len(text) - 1) if plain(text[i]) and text[i] != text[i + 1])
    t = text[:gone] + text[gone + 1:]
    sw = next(i for i in range(gone + 2, len(t) - 2) if t[i] != t[i + 1] and plain(t[i]) and plain(t[i + 1]))
    return t[:sw] + t[sw + 1] + t[sw] + t[sw + 2:]


def type_text(page, text, delay=70):
    """Types a sentence as a learner would: Tab and Enter are pressed (the page shows them as ⇥ and ↵)."""
    piece = ""
    for c in text:
        if c in KEYS:
            page.keyboard.type(piece, delay=delay)
            page.keyboard.press(KEYS[c])
            piece = ""
        else:
            piece += c
    page.keyboard.type(piece, delay=delay)


def where(game):
    """Where the box with the sentence and the keyboard are, and how big: a lesson keeps both in one place, however long
    its sentences are. Also checks that no word is cut in two at the end of a line, and that the whole sentence shows."""
    found = game.locator("#sentence").evaluate("""box => {
      const at = e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round); };
      const cut = [...box.querySelectorAll(".word")].filter(w => new Set([...w.querySelectorAll(".ch")].map(c => Math.round(c.getBoundingClientRect().top))).size > 1);
      return { places: [at(box), at(document.getElementById("practiceKeyboard"))], cut: cut.map(w => w.textContent), hidden: box.scrollHeight > box.clientHeight + 2 && [box.scrollHeight, box.clientHeight, box.clientWidth, box.style.fontSize,
                 box.querySelector(".ch").getBoundingClientRect().width, box.innerText] };
    }""")
    assert not found["cut"], found["cut"]
    assert not found["hidden"], "part of the sentence is out of sight: %s" % found["hidden"]
    return json.dumps(found["places"])


def play_stepwise(page, game, ed):
    """Plays a lesson with planned changes ({typed>fixed}: the Backspace lesson) or "fix every mistake", one key
    at a time as the page asks (#sentence's data-next: a character, or "Backspace"). In the last list it makes a
    mistake on purpose where every mistake must be fixed: the note must say how, and the sentence must wait."""
    game.locator("#startBtn").click()
    sentence, slipped, notes = game.locator("#sentence"), False, set()
    for _ in range(5000):
        if game.locator("#page-results").is_visible():
            break
        nxt = sentence.get_attribute("data-next")
        if not nxt:
            page.wait_for_timeout(100)
            continue
        note = game.locator("#message[data-about=note]")
        if note.count():
            kind = note.inner_text().split()[0]
            if kind not in notes:
                check_contrast(game, "the note \"%s ...\"" % kind)
            notes.add(kind)
        if not slipped and game.locator("#message[data-about=strict]").count() and nxt not in ("q", "Backspace"):
            slipped = True
            page.keyboard.type("q")                                         # a real mistake
            assert sentence.get_attribute("data-next") == "Backspace"
            assert game.locator("#sentence .ch.bad").count() == 1
            assert "fix" in game.locator("#message[data-about=note]").inner_text()
            check_contrast(game, "a mistake to fix")
            continue
        if nxt == "Backspace":
            page.keyboard.press("Backspace")
        else:
            page.keyboard.type(nxt)
    game.locator("#resultsBody .pass").wait_for()
    assert slipped
    assert {"Type", "Press", "Now"} <= notes, notes                    # every kind of note was shown


def play(page, game, lesson, slips=False):
    """Plays the lesson. With slips, the first sentence has two (a missed letter and a swap): each must count as
    one mistake and be marked, and the sentence must end at its last letter, with no extra key."""
    game.locator("#startBtn").click()
    places = {where(game)}
    if slips:
        # The kit's list of keys, opened and closed again first: typing must still reach the lesson (before kit
        # 0.6.1 the closed list stayed on the page, hidden, and Lit Typing ignored the keyboard).
        game.locator("html").evaluate("() => { EduGame.openKeys(); EduGame.closeKeys(); }")
        assert not game.locator("html").evaluate("() => EduGame.panelOpen()"), "no panel open after closing the list"
    total = int(re.search(r"(\d+)\D*$", game.locator("#progressText").inner_text()).group(1))
    for n in range(total):
        game.locator("#progressText:has-text('%d')" % (n + 1)).wait_for()
        text = game.locator("#sentence").inner_text().replace("\u00a0", " ").replace("\n", "")   # a new line after ↵
        game.locator("#sentence").click()
        type_text(page, with_slips(text) if slips and n == 0 else text)   # about 170 words a minute
        if slips and n == 0:
            marks = game.locator("#sentence .miss, #sentence .swap-first, #sentence .bad, #sentence .extra").count()
            assert marks == 2, "two slips, two marks (%d)" % marks
            assert game.locator("#sentence .ok").count() == len(text) - 3, "everything else stays right"
            check_contrast(game, "Page 3 with mistakes")
        places.add(where(game))
        page.wait_for_timeout(700)                   # the pause between sentences
    game.locator("#resultsBody .pass").wait_for()
    assert len(places) == 1, "the box or the keyboard moved: %s" % places
    if slips:
        assert game.locator("#resultsBody .mistakes").inner_text().count("1") >= 2      # one missed, one swapped
        assert game.locator("#resultsBody .practise kbd").count() >= 1


def languages(package):
    """The languages a lesson is written in: its package's "languages", or all the game's."""
    pkg = next(p for p in GAME.packages() if p["id"] == package)
    return GAME.package_languages(pkg)


def intro(ed):
    return ed.get("intro") or ed.get("touchTyping")


def open_test_page(page, base, code, mode="scorm"):
    """The kit's test page with a fresh game in language `code` (and `mode`, unless None), once the test page has
    settled: each of its controls reopens the game, "Delete the save" only after it has closed, so a click straight
    after could land in a page on its way out (<body data-game="open">, Edugame Kit 0.4.0)."""
    page.goto(base)
    page.locator("#game").wait_for()
    page.locator("#reset").click()
    if mode:
        page.select_option("#mode", mode)
    page.select_option("#lang", code)
    page.locator("body[data-game=open]").wait_for(state="attached")
    return page.frame_locator("#game")


def check(browser, base, package, lesson, shots):
    for code in languages(package):
        ed = edition(lesson, code)
        page = browser.new_page()
        game = open_test_page(page, base, code)
        first = "#touchNext" if intro(ed) else "#startBtn"
        game.locator(first).wait_for()
        if intro(ed) and intro(ed).get("picture", "hands") == "hands":
            check_hands(game, intro(ed), code)
            if lesson == "01":
                check_more_reaches(game, code, shots, page)
                game = open_test_page(page, base, code)           # start again: the lesson's own picture
                game.locator(first).wait_for()
        assert game.locator("html").get_attribute("lang") == code, code
        if intro(ed):
            # Page 1 is the lesson's own, in its edition's language, with **bold** and [E] keys drawn as keys
            assert game.locator("#touchBody h2").inner_text() == intro(ed)["title"], code
            text = " ".join(intro(ed)["paragraphs"])
            assert game.locator("#touchBody p kbd.keycap").count() == len(re.findall(r"\[[^\[\]\s][^\[\]]{0,11}\]", text)), code
            assert game.locator("#touchBody p strong").count() == len(re.findall(r"\*\*[^*]+\*\*", text)), code
            assert "**" not in game.locator("#touchBody").inner_text(), code
            check_contrast(game, "%s, %s, Page 1" % (package, code))
            if shots and code == languages(package)[0]:
                page.screenshot(path=os.path.join(shots, "%s-intro.png" % package))
            game.locator("#touchNext").click()
        if shots and code == languages(package)[0]:
            page.screenshot(path=os.path.join(shots, "%s-keys.png" % package))
        assert game.locator("#keysBody h2").inner_text() == GAME.text("reviewKeysHeading" if ed.get("review") else "newKeysHeading", code), code
        if not ed.get("review"):
            check_new_keys(game, ed, code)
        check_contrast(game, "%s, %s, Page 2" % (package, code))
        # planned changes ({typed>fixed}) or "fix every mistake": played key by key as the page asks
        lists = [l for l in ed.get("sentenceLists", []) if l.get("count")]
        stepwise = any(l.get("fixAll") or any("{" in x for x in l.get("sentences", [])) for l in lists)
        if stepwise:
            play_stepwise(page, game, ed)
        else:
            play(page, game, lesson, slips=(code == languages(package)[0]))
        check_contrast(game, "%s, %s, the results" % (package, code))
        store, record = saved(page)
        assert store["cmi.core.lesson_status"] == "passed" and "cmi.core.score.raw" not in store, store
        slipped = code == languages(package)[0] and not stepwise   # two slips in the first sentence: 2 mistakes in all
        if ed.get("review"):
            # a review hides the keyboard while typing, and names the lesson to practise each key that went wrong
            assert game.locator("#practiceKeyboard").is_hidden()
            if slipped:
                assert "(lesson " in game.locator("#resultsBody .practise").inner_text(), package
        assert record[ed["id"]][2] == 1, record                                   # [accuracy, speed, plays]
        assert (90 <= record[ed["id"]][0] < 100) if slipped else record[ed["id"]][0] == 100, record
        if shots and code == languages(package)[0]:
            page.screenshot(path=os.path.join(shots, "%s-results.png" % package))
        # Phone width
        page.set_viewport_size({"width": 390, "height": 800})
        game.locator("#resultsBack").click()
        assert game.locator("body").evaluate("b => b.scrollWidth <= b.clientWidth + 1"), code
        page.close()


def check_options(browser, base, lesson, shots):
    """The kit's Options panel: the skin tone shows at once, the language brings the other edition and keyboard.
    (For lessons written in French too.)"""
    page = browser.new_page()
    game = open_test_page(page, base, "en", mode=None)
    if intro(edition(lesson, "en")):
        game.locator("#touchNext").click()
    game.locator(".eg-options-button").click()
    card = game.locator(".eg-card")
    card.locator("input[name=eg-opt-skin][value=light]").check()
    assert game.locator("html").evaluate("h => getComputedStyle(h).getPropertyValue('--skin').trim()") == "#f3d2b9"
    card.locator("label[lang=fr]").click()
    if shots:
        page.screenshot(path=os.path.join(shots, "options.png"))
    card.locator(".eg-primary").click()
    fr = edition(lesson, "fr")
    game.locator("#keysBody:has-text('%s')" % fr["advice"][0].replace("'", "\\'")).wait_for()
    assert game.locator("#page-keys .key.caps").first.inner_text().strip() == "Verr. maj"       # the AZERTY keyboard
    page.locator("#reload").click()
    page.frame_locator("#game").locator("html[lang=fr]").wait_for()                   # kept with the learner
    page.close()


def serve_folder(folder):
    import functools
    from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

    class Quiet(SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass

    server = ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=folder))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server, "http://127.0.0.1:%d/" % server.server_address[1]


def check_site(browser, shots):
    """The website: lessons at /<language>/lesson-NN/, the menu at /<language>/, and the standalone copy."""
    import shutil
    import tempfile
    import zipfile

    from playwright.sync_api import expect
    from edugame import pages

    work = tempfile.mkdtemp(prefix="lit-site-")
    pages.build_pages(GAME, os.path.join(work, "lit"), repo="togetherings-org/lit")
    server, base = serve_folder(work)
    try:
        context = browser.new_context(locale="en-US", viewport={"width": 1000, "height": 800})
        context.on("page", lambda pg: pg.on("pageerror", lambda e: problems.append(str(e))))
        problems = []
        page = context.new_page()
        page.goto(base + "lit/")
        page.wait_for_url("**/lit/en/")
        lessons = page.locator("button.lesson")
        lessons.first.wait_for()
        assert lessons.count() == len([p for p in GAME.packages() if "en" in languages(p["id"])]), lessons.count()
        assert page.locator("button.lesson.next").get_attribute("data-lesson") == "lesson-01"
        # Each group has its review's name, and a key for each of its lessons, gold with ! once it's passed
        groups = page.locator(".group")
        assert groups.count() == 5 and groups.first.locator("h3").inner_text() == "Home row and first reaches"
        assert groups.first.locator(".group-top img").count() == 5
        assert page.locator("button[data-lesson=lesson-03] .keys i").all_inner_texts() == ["E", "I"]
        assert page.locator("#moreNote").is_hidden()
        assert page.locator("#menuGet a").first.get_attribute("href").endswith("/lit/releases/latest")
        assert "lit-standalone-" in page.locator("#menuGet").inner_text()
        assert "Kolibri" in page.locator("#menuGet").inner_text()
        for button in ("lesson-01", "lesson-02", "review-1"):        # the next lesson, another, and a review, pointed at
            page.locator("button[data-lesson=%s]" % button).hover()
            check_contrast(page, "the menu, pointing at %s" % button)
        lessons.first.click()
        page.wait_for_url("**/lit/en/lesson-01/")
        assert page.locator(".eg-menu-link").inner_text().strip() == "Lessons"
        page.locator("#touchNext").click()
        play(page, page, "01")
        page.locator("#nextLessonBtn").click()                       # passed: on to lesson 2
        page.wait_for_url("**/lit/en/lesson-02/")
        page.locator(".eg-menu-link").click()
        page.wait_for_url("**/lit/en/")
        page.locator("button.lesson.passed").first.wait_for()
        assert page.locator("button.lesson.passed").count() == 1
        assert page.locator("button.lesson.next").get_attribute("data-lesson") == "lesson-02"
        assert "%" in page.locator("button.lesson.passed .best").inner_text()
        assert "1 of 5" in page.locator(".group-top .only-heard").first.text_content()
        page.locator("button.lesson.passed").hover()
        check_contrast(page, "the menu, pointing at a passed lesson")
        if shots:
            page.screenshot(path=os.path.join(shots, "site-menu.png"), full_page=True)
        lessons.nth(2).click()                                       # lesson 3, then British English: the same lesson
        page.wait_for_url("**/lit/en/lesson-03/")
        page.locator(".eg-options-button").click()
        page.locator("input[name=eg-language][value='en-GB']").check()
        page.locator(".eg-actions .eg-primary").click()
        page.wait_for_url("**/lit/en-gb/lesson-03/")
        page.locator(".eg-options-button").click()                   # French has no lesson 3: the French menu
        page.locator("input[name=eg-language][value=fr]").check()
        page.locator(".eg-actions .eg-primary").click()
        page.wait_for_url("**/lit/fr/")
        page.locator("button.lesson").first.wait_for()
        assert page.locator("button.lesson").count() == 1 and page.locator("#moreNote").is_visible()
        assert page.locator("button.lesson .keys i").all_inner_texts() == ["Q", "S", "D", "F"]      # the AZERTY keys
        assert "Gallium" not in page.locator("#moreNote").inner_text()     # its own lessons: never suggested
        assert page.title() == GAME.text("title", "fr")
        if shots:
            page.screenshot(path=os.path.join(shots, "site-menu-fr.png"), full_page=True)
        # Lesson 18 on a UK keyboard: its own edition and scoreboard (" is somewhere else), so passing it there
        # doesn't pass it on a US keyboard. Lesson 1 is the same on both, so it stays passed on both menus.
        page.goto(base + "lit/en-gb/lesson-18/")
        page.locator("#touchNext").click()
        assert "on a UK keyboard" in page.locator("#keysBody").inner_text()        # the UK advice: " is Shift and 2
        play(page, page, "18")
        page.goto(base + "lit/en-gb/")
        page.locator("button.lesson").first.wait_for()
        assert "passed" in page.locator("button[data-lesson=lesson-18]").get_attribute("class")
        assert "passed" in page.locator("button[data-lesson=lesson-01]").get_attribute("class")
        page.goto(base + "lit/en/")
        page.locator("button.lesson").first.wait_for()
        assert "passed" not in page.locator("button[data-lesson=lesson-18]").get_attribute("class")
        assert "passed" in page.locator("button[data-lesson=lesson-01]").get_attribute("class")
        page.goto(base + "lit/en-gallium/")                          # Gallium: its own lessons, numbered from 1
        page.locator("button.lesson").first.wait_for()
        gallium = [p for p in GAME.packages() if languages(p["id"]) == ["en-gallium"]]
        assert page.locator("button.lesson").count() == len(gallium) and page.locator("#moreNote").is_hidden()
        assert page.locator("button.lesson .num").first.inner_text() == "1"
        page.locator("button.lesson").first.click()
        page.wait_for_url("**/lit/en-gallium/gallium-01/")
        page.locator("#startBtn").wait_for()                         # no Page 1: it starts at the new keys
        page.goto(base + "lit/play/lesson-02/?lang=en")              # an old address
        page.wait_for_url("**/lit/en/lesson-02/")
        context.close()

        # The standalone copy, opened from a folder
        folder = os.path.join(work, "standalone")
        zipfile.ZipFile(pages.standalone_zip(GAME, work)).extractall(folder)
        context = browser.new_context(locale="es-MX", viewport={"width": 1000, "height": 800})
        page = context.new_page()
        page.on("pageerror", lambda e: problems.append(str(e)))
        page.goto("file://" + os.path.join(folder, "index.html"))
        page.locator("button.lesson").first.wait_for()
        assert page.url.endswith("#es-la"), page.url
        page.locator("button.lesson").first.click()
        expect(page).to_have_url(re.compile("#es-la/lesson-01$"))
        page.locator("#touchNext").wait_for()
        page.locator(".eg-menu-link").click()
        expect(page).to_have_url(re.compile("#es-la$"))
        page.locator("button.lesson").first.wait_for()
        context.close()
        assert not problems, problems
    finally:
        server.shutdown()
        shutil.rmtree(work, ignore_errors=True)


def seconds(package, lesson):
    """About how long a lesson takes here, worked out from its sentences (type_text's speed, and the pause after each),
    so that the jobs come out even without anyone timing a new lesson."""
    total = 0
    for code in languages(package):
        total += 3                                       # opening it, Page 1, and the results
        for one in edition(lesson, code).get("sentenceLists", []):
            texts = one.get("sentences", [])
            if one.get("count") and texts:
                total += one["count"] * (0.07 * sum(len(t) for t in texts) / len(texts) + 0.75)
    return round(total)


WEBSITE = "website"


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--screenshots")
    parser.add_argument("--only", help="run only these parts (package ids, and website), separated by commas")
    args = parser.parse_args()
    parts = [(p["id"], seconds(p["id"], p["config"]["lesson"])) for p in GAME.packages()] + [(WEBSITE, 60)]
    mine = testing.part(parts)
    if args.only:
        mine = args.only.split(",")
        unknown = set(mine) - {name for name, _ in parts}
        if unknown:
            sys.exit("No such part: %s" % ", ".join(sorted(unknown)))
    print("%d of %d parts, about %d minutes" % (len(mine), len(parts), sum(s for n, s in parts if n in mine) // 60 + 1), flush=True)
    if args.screenshots:
        os.makedirs(args.screenshots, exist_ok=True)
    errors = []
    with sync_playwright() as p:
        browser = p.chromium.launch()
        context = browser.new_context(viewport={"width": 1100, "height": 900})
        context.on("page", lambda pg: (pg.on("pageerror", lambda e: errors.append(str(e))),
                                       pg.on("console", lambda m: problem(m) and errors.append(m.text))))
        for pkg in GAME.packages():
            if pkg["id"] not in mine:
                continue
            started = time.time()
            server = cli.make_preview_server(ROOT, 0, package=pkg["id"])
            threading.Thread(target=server.serve_forever, daemon=True).start()
            base = "http://127.0.0.1:%d/" % server.server_address[1]
            try:
                check(context, base, pkg["id"], pkg["config"]["lesson"], args.screenshots)
                if "fr" in languages(pkg["id"]):
                    check_options(context, base, pkg["config"]["lesson"], args.screenshots)
                print("%s: OK (%d s)" % (pkg["id"], time.time() - started), flush=True)
            finally:
                server.shutdown()
        if WEBSITE in mine:
            started = time.time()
            check_site(browser, args.screenshots)
            print("website and standalone copy: OK (%d s)" % (time.time() - started), flush=True)
        browser.close()
    if errors:
        print("\n".join(errors))
        sys.exit("Browser errors (see above).")
    print("Lit Typing browser test passed.")


if __name__ == "__main__":
    main()
