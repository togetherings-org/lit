"""
pictures.py - draws the pictures made of keys:

  art/wide/<package>.svg      each lesson's and review's wide (16:9) picture, for Lit Typing's cards in Kolibri ("icon_wide"
                              in edugame.json). They're never in the downloads; Edugame Kit adds them to each release's icons zip.
  images/logo/<package>.svg   the same keys with no background and nothing round them, for the lesson's first page
                              (lesson-01-fr.svg: an edition with other keys, named by its lesson file's "logo")
  images/logo/lit.svg         ... and the game's own (art/lit-wide.svg), for the menu
  art/key-done.svg, art/key-todo.svg   the keys that count sentences and lessons ("look": "progress" in edugame.json)
  js/lesson-keys.js           not a picture: the keys each lesson teaches, for the little keys on the menu's cards

    python tools/pictures.py            draw them all again
    python tools/pictures.py --check    say which are out of date, and change nothing (GitHub's checks run this)

A lesson has L, I, T on white keys, its number on a bigger white key, and the keys it teaches in gold. A review has its
number and the word Review in gold. Everything comes from edugame.json and the lesson's own file (newKeys), so a new
lesson gets its picture by running this. A picture has room for 5 keys: for a lesson that teaches more, the owner
chooses which to show (PICTURE_KEYS). The owner approved how they look: ask before changing it.

One picture serves every language of a lesson, so there are no words on them, apart from Review and the names on keys
like Shift. Gallium's lessons (separate_languages) have none of their own: they use the game's, art/lit-wide.svg.

Letters are drawn from tools/glyphs.json (DejaVu Sans Bold's outlines: ASCII, and French and Spanish letters), never as
text, so the pictures look the same everywhere. Python's standard library only.
"""
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WIDTH, HEIGHT = 640, 360                        # the drawing's own units

# For a lesson that teaches more than MOST_KEYS keys, which to show: {"lesson-21": ["*", "+", "=", "^", "["]}
PICTURE_KEYS = {}

# Lit Typing's colours, from its icon.svg
NAVY = "#1c3557"
WHITE = ("#f6f1e4", "#c9bfa6")                  # a key's top, and its edge
GOLD = ("#fbbf24", "#c98a0c")

MOST_KEYS = 5                                   # more than this in a row are too small to read
KEY_NAMES = {"ShiftL": "Shift", "ShiftR": "Shift", "space": "Space"}


class PictureError(Exception):
    pass


# ---------------------------------------------------------------- shapes

_FONT = {}


def font():
    if not _FONT:
        with open(os.path.join(ROOT, "tools", "glyphs.json"), encoding="utf-8") as f:
            _FONT.update(json.load(f))
    return _FONT


def text_width(text, size):
    return sum(glyph(ch)[0] for ch in text) * size / font()["units"]


def glyph(ch):
    try:
        return font()["glyphs"][ch]
    except KeyError:
        raise PictureError("tools/glyphs.json has no outline for %r: add DejaVu Sans Bold's." % ch)


def text(words, middle, baseline, size, colour):
    x, scale, out = middle - text_width(words, size) / 2, size / font()["units"], []
    for ch in words:
        width, path = glyph(ch)
        if path:
            out.append('<path transform="translate(%.2f %.2f) scale(%.5f %.5f)" d="%s"/>' % (x, baseline, scale, -scale, path))
        x += width * scale
    return '<g fill="%s">%s</g>' % (colour, "".join(out))


def key(x, y, w, h, label, size, colours, outlined=False):
    """A key seen from the front: its edge shows below it. outlined: with a line of the background's colour round it,
    for keys that overlap."""
    top, edge = colours
    line = ' stroke="%s" stroke-width="5"' % NAVY if outlined else ""
    rect = '<rect x="%.2f" y="%.2f" width="%.2f" height="%.2f" rx="%.2f" fill="%s"%s/>'
    return (rect % (x, y, w, h * 1.09, h * 0.17, edge, line) + rect % (x, y, w, h, h * 0.17, top, "")
            + text(label, x + w / 2, y + h / 2 + size * 0.36, size, NAVY))


def top_row(number, colours):
    """L, I, T on overlapping white keys, and the number on a bigger key."""
    lit, gap, number_width = 304, 30, 218 if len(number) > 1 else 150
    left = (WIDTH - (lit + gap + number_width)) / 2
    letters = "".join(key(left + i * 95, (24, 50, 24)[i], 114, 114, letter, 70, WHITE, outlined=True)
                      for i, letter in enumerate("LIT"))
    return letters + key(left + lit + gap, 16, number_width, 150, number, 124, colours)


def bottom_row(labels):
    """The gold keys: square ones for single characters, long ones for words (Backspace, Review)."""
    y, h = 202, 130
    if all(len(label) == 1 for label in labels):
        gap = 16
        w = min(h, (600 - (len(labels) - 1) * gap) / len(labels))
        widths, size, y, h = [w] * len(labels), w * 0.58, y + (h - w) / 2, w
    else:
        gap, whole, side = 14, 580, 32                          # side: the least space beside a word
        room = whole - gap * (len(labels) - 1)
        size = 88 if len(labels) == 1 else 74
        needs = lambda s: [h if len(label) == 1 else text_width(label, s) + 2 * side for label in labels]
        while sum(needs(size)) > room and size > 30:
            size -= 2
        widths = needs(size)
        if sum(widths) > room:
            raise PictureError("These keys don't fit in a picture: %s." % " ".join(labels))
        spare = (room - sum(widths)) / sum(len(label) > 1 for label in labels)
        widths = [w if len(label) == 1 else w + spare for w, label in zip(widths, labels)]
    x, out = (WIDTH - sum(widths) - gap * (len(widths) - 1)) / 2, []
    for label, w in zip(labels, widths):
        out.append(key(x, y, w, h, label, size, GOLD))
        x += w + gap
    return "".join(out)


def lesson_svg(number, labels, review=False):
    if review:
        labels = ["Review"]
    if not labels or len(labels) > MOST_KEYS:
        raise PictureError("A picture shows 1 to %d keys, not %d." % (MOST_KEYS, len(labels)))
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d" width="%d" height="%d"><rect width="%d" height="%d" fill="%s"/>%s%s</svg>\n'
            % (WIDTH, HEIGHT, WIDTH, HEIGHT, WIDTH, HEIGHT, NAVY, top_row(str(number), GOLD if review else WHITE), bottom_row(labels)))


# ---------------------------------------------------------------- a package's picture

def key_labels(new_keys):
    """What's written on the gold keys: letters in capitals, one Shift for the left and right ones, and no space bar
    beside other keys (it would make them all small)."""
    out = []
    for name in new_keys:
        if name == "space" and len(new_keys) > 1:
            continue
        label = KEY_NAMES.get(name) or (name.upper() if len(name) == 1 else name)
        if label not in out:
            out.append(label)
    return out


def picture_of(package):
    """The SVG for a package of edugame.json."""
    config, name = package["config"], package["id"]
    if config.get("review"):
        return lesson_svg(config["review"], [], review=True)
    # The English keys, or its first language's when it isn't written in English
    languages = package.get("languages") or ["en"]
    path = "lessons/%s/%s.json" % (config["lesson"], "en" if "en" in languages else languages[0])
    with open(os.path.join(ROOT, path), encoding="utf-8") as f:
        new_keys = json.load(f).get("newKeys") or []
    chosen = PICTURE_KEYS.get(name)
    if chosen:
        unknown = [k for k in chosen if k not in new_keys]
        if unknown:
            raise PictureError("%s: PICTURE_KEYS has %s, which the lesson doesn't teach." % (name, " ".join(unknown)))
        new_keys = chosen
    labels = key_labels(new_keys)
    if not labels:
        raise PictureError("%s: %s lists no newKeys, so there's nothing to draw." % (name, path))
    if len(labels) > MOST_KEYS:
        raise PictureError("%s teaches %d keys (%s), and a picture has room for %d: the owner chooses which to show, in "
                           "PICTURE_KEYS (tools/pictures.py)." % (name, len(labels), " ".join(labels), MOST_KEYS))
    return lesson_svg(int(config["lesson"]), labels)


# ---------------------------------------------------------------- the same keys for the game's own pages

def logo(svg):
    """A wide picture with no background, cut close round its keys, so they can be bigger on the page."""
    svg = re.sub(r"<metadata>.*?</metadata>", "", svg, flags=re.S)
    svg = re.sub(r"<rect (?:x=.0. y=.0. )?width=.%d. height=.%d. fill=.%s./>" % (WIDTH, HEIGHT, NAVY), "", svg, count=1)
    rects = [[float(re.search(r"\b%s=.([-\d.]+)" % name, tag).group(1)) for name in ("x", "y", "width", "height")]
             for tag in re.findall(r"<rect [^>]*>", svg)]
    room = 3                                    # for the line round overlapping keys
    left, top = min(r[0] for r in rects) - room, min(r[1] for r in rects) - room
    right, bottom = max(r[0] + r[2] for r in rects) + room, max(r[1] + r[3] for r in rects) + room
    box = (left, top, right - left, bottom - top)
    inside = svg[svg.index(">") + 1:].strip()
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="%.1f %.1f %.1f %.1f" width="%.0f" height="%.0f">%s\n'
            % (box + (box[2], box[3], inside)))


def edition_logos(package):
    """The logos for editions that teach other keys (French lesson 1 is Q S D F): {file: SVG}, for each of the lesson's
    files with a "logo"."""
    config, out = package["config"], {}
    folder = os.path.join(ROOT, "lessons", config["lesson"])
    for name in sorted(os.listdir(folder)):
        with open(os.path.join(folder, name), encoding="utf-8") as f:
            edition = json.load(f)
        if edition.get("logo"):
            out["images/logo/%s.svg" % edition["logo"]] = logo(lesson_svg(int(config["lesson"]), key_labels(edition["newKeys"])))
    return out


def counter_key(done):
    """One key of the counters: gold with ! for each one done, and blank white for each still to do."""
    top, edge = GOLD if done else WHITE
    rect = '<rect x="1" y="%s" width="46" height="%s" rx="8.5" fill="%s"/>'
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 53" width="48" height="53">%s%s%s</svg>\n'
            % (rect % (6, 46, edge), rect % (1, 45, top), text("!", 24, 34, 30, NAVY) if done else ""))


def lesson_keys(game):
    """js/lesson-keys.js: {"03": {"en": ["E", "I"]}, ...}, the keys each edition of a lesson teaches, as they're named on
    its keyboard. Reviews aren't in it: their keys aren't new."""
    out = {}
    for package in game["packages"]:
        config = package["config"]
        if config.get("review"):
            continue
        folder, editions = os.path.join(ROOT, "lessons", config["lesson"]), {}
        for name in sorted(os.listdir(folder)):
            code = name[:-len(".json")]
            with open(os.path.join(folder, name), encoding="utf-8") as f:
                new_keys = json.load(f).get("newKeys") or []
            with open(os.path.join(ROOT, "keyboards", name), encoding="utf-8") as f:
                special = json.load(f).get("specialKeys") or {}
            labels = []
            for key_name in new_keys:
                if key_name == "space" and len(new_keys) > 1:
                    continue
                label = (special.get(key_name) or {}).get("label") or (key_name.upper() if len(key_name) == 1 else key_name)
                if label not in labels:
                    labels.append(label)
            editions[code.lower()] = labels
        out[config["lesson"]] = editions
    lines = ",\n".join("  %s: %s" % (json.dumps(k), json.dumps(v, ensure_ascii=False)) for k, v in out.items())
    return ("/* GENERATED by tools/pictures.py from each lesson's newKeys: run it again instead of editing this file.\n"
            "   The keys each lesson teaches, in each of its editions, for the little keys on the menu's cards (js/menu.js). */\n"
            "TT.lessonKeys = {\n%s\n};\n" % lines)


def main():
    check = "--check" in sys.argv[1:]
    with open(os.path.join(ROOT, "edugame.json"), encoding="utf-8") as f:
        game = json.load(f)
    separate, problems, made = set(game.get("separate_languages", [])), [], {}
    for package in game["packages"]:
        if package.get("languages") and set(package["languages"]) <= separate:
            continue
        name = package["id"]
        path = "art/wide/%s.svg" % name
        if package.get("icon_wide") != path:
            problems.append('%s: add "icon_wide": "%s" to its package in edugame.json.' % (name, path))
        try:
            made[path] = picture_of(package)
        except PictureError as e:
            problems.append(str(e))
            continue
        logos = {"images/logo/%s.svg" % name: logo(made[path])}
        logos.update(edition_logos(package))
        made.update(logos)
        problems.extend('%s: add "%s" to its package\'s "files" in edugame.json.' % (name, file)
                        for file in logos if file not in package["files"])
    with open(os.path.join(ROOT, "art", "lit-wide.svg"), encoding="utf-8") as f:
        made["images/logo/lit.svg"] = logo(f.read())
    made["art/key-done.svg"], made["art/key-todo.svg"] = counter_key(True), counter_key(False)
    made["js/lesson-keys.js"] = lesson_keys(game)
    for path, content in made.items():
        full = os.path.join(ROOT, path)
        if check:
            if not os.path.isfile(full):
                problems.append("%s isn't there: run python tools/pictures.py." % path)
                continue
            with open(full, encoding="utf-8") as f:
                if f.read() != content:
                    problems.append("%s is out of date: run python tools/pictures.py." % path)
        else:
            os.makedirs(os.path.dirname(full), exist_ok=True)
            with open(full, "w", encoding="utf-8", newline="\n") as f:
                f.write(content)
    for folder in ("art/wide", "images/logo"):
        there = os.path.join(ROOT, folder)
        for extra in sorted(os.listdir(there) if os.path.isdir(there) else []):
            if "%s/%s" % (folder, extra) not in made:
                problems.append("%s/%s belongs to no lesson in edugame.json." % (folder, extra))
    if problems:
        sys.exit("\n".join(problems))
    print("%d pictures and lists %s." % (len(made), "are up to date" if check else "made"))


if __name__ == "__main__":
    main()
