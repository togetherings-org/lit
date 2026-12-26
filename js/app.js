/*
  app.js - the pages and buttons. It connects the pieces:
    keyboards/<language>.json, lessons/NN/<language>.json (joined into one "language" by core.js and loader.js)
                -> the keyboard and fingers, and the lesson itself
    lang/<language>.json (EduGame.t) -> the wording on screen
    prefs.js    -> the hands' skin tone (an option in the kit's Options panel)
    engine.js   -> counts right/wrong keys, speed and the timer
    hands.js    -> the two hand pictures
    progress.js -> remembers the result (through the Edugame Kit's helper)
  Pages:  1 introduction  ->  2 new keys  ->  3 practice  ->  4 results
  (Page 1 is the lesson's "intro": anything that doesn't fit on Page 2; a lesson without it starts at Page 2.)
  The Options button is in the kit's header at the top of the page; its panel lays over any page.
*/
(function () {
  "use strict";

  var cfg = TT.config;
  var t = EduGame.t;          // a word in the learner's language, from lang/<language>.json

  // The CURRENT language. Everything below that depends on the language is (re)computed by setLanguage(),
  // which is also what the Options page calls, so the language can change without reloading the page.
  var lang, lesson, langCode;
  var specials, shiftMap, fingersOf, fingerOf, shiftedFingers, specialByChar, baseOfShifted;
  var altGrOn, altGrMap, altGrShiftMap, baseOfAltGr, baseOfAltGrShift;      // AltGr mode (keyboardOptions.altGr)
  var deadTable, composedFrom;                                              // dead keys (lang.deadKeys), see below

  var session = null;         // the current typing attempt (from engine.js)
  var listNames = [];         // the name of the sentence list each sentence of the attempt came from
  var listOf = [];            // ... and the list itself
  var keyMap = {};            // key name (a character, or Tab / Enter / ShiftL ...) -> its element on the keyboard

  // Pause between sentences: while "locked" the learner's typing is ignored.
  var locked = false, lockTimer = null;
  var clockTimer = null;      // refreshes the on-screen timer

  function setLanguage(joined) {
    lang = joined;
    langCode = lang.code;
    lesson = lang.lesson;
    TT.normalizeLesson(lang);   // key names in knownKeys / newKeys: any case, "space", "shift" ...

    // Special keys (Tab, Enter, Shift ...) and what Shift does
    specials = lang.specialKeys || {};
    shiftMap = lang.shiftMap || {};

    // Reverse of lang.fingerKeys: character -> every finger that can press it (e.g. "a" -> ["lp"]; the space
    // bar -> ["lt", "rt"]). fingerOf is just the first of them.
    fingersOf = {}; fingerOf = {};
    Object.keys(lang.fingerKeys).forEach(function (finger) {
      lang.fingerKeys[finger].split("").forEach(function (ch) { (fingersOf[ch] = fingersOf[ch] || []).push(finger); });
    });
    Object.keys(fingersOf).forEach(function (ch) { fingerOf[ch] = fingersOf[ch][0]; });
    // A shifted symbol that is not itself a key is typed with the same finger as its key ("!" like "1").
    // Only used for the list of new keys; keys drawn on the keyboard use fingerKeys alone (it always wins).
    shiftedFingers = {};
    Object.keys(shiftMap).forEach(function (k) { if (fingersOf[k] && !fingersOf[shiftMap[k]]) { shiftedFingers[shiftMap[k]] = fingersOf[k]; } });

    specialByChar = {};                                     // "\u21E5" -> "Tab", "\u21B5" -> "Enter"
    Object.keys(specials).forEach(function (t) { if (specials[t].char) { specialByChar[specials[t].char] = t; } });
    baseOfShifted = {};                                     // "!" -> "1"
    Object.keys(shiftMap).forEach(function (k) { baseOfShifted[shiftMap[k]] = k; });

    // AltGr mode: two more layers (AltGr, AltGr+Shift) defined by altGrMap / altGrShiftMap in the language file
    altGrOn = !!(lang.keyboardOptions && lang.keyboardOptions.altGr);
    altGrMap = altGrOn ? (lang.altGrMap || {}) : {};
    altGrShiftMap = altGrOn ? (lang.altGrShiftMap || {}) : {};
    baseOfAltGr = {}; baseOfAltGrShift = {};                // "\u20AC" -> "4"
    Object.keys(altGrMap).forEach(function (k) { baseOfAltGr[altGrMap[k]] = k; });
    Object.keys(altGrShiftMap).forEach(function (k) { baseOfAltGrShift[altGrShiftMap[k]] = k; });
    // like a shifted symbol, an AltGr character that is not a key itself is typed with the finger of its key
    [altGrMap, altGrShiftMap].forEach(function (m) {
      Object.keys(m).forEach(function (k) {
        var c = isLetter(m[k]) ? m[k].toLowerCase() : m[k];
        if (fingersOf[k] && !fingersOf[c] && !shiftedFingers[c]) { shiftedFingers[c] = fingersOf[k]; }
      });
    });

    // DEAD KEYS (lang.deadKeys). deadTable: dead character -> { typed character -> what it produces }.
    // composedFrom: a produced character that has no key of its own -> how to type it, e.g. "\u00EA" -> { dead: "^", typed: "e" }.
    // (Results that are the dead character itself, or longer than one character, are not "composed" characters.)
    deadTable = lang.deadKeys || {};
    composedFrom = {};
    Object.keys(deadTable).forEach(function (d) {
      Object.keys(deadTable[d]).forEach(function (t) {
        var out = deadTable[d][t];
        if (out.length === 1 && out !== d && !composedFrom[out]) { composedFrom[out] = { dead: d, typed: t }; }
      });
    });
    resetDead();

    applyStaticText();
    TT.checkLesson(lang);                                   // author warnings in the console
  }

  // ---------------------------------------------------------------- small helpers
  function shifted(ch) { return shiftMap[ch] || ch.toUpperCase(); }          // "a" -> "A", "1" -> "!"
  // Every finger that presses a KEY on the keyboard: a special key has one (its "finger"); the space bar has two
  // thumbs; any other key is whatever fingerKeys says (nothing if it is not listed there)
  function fingersForKey(token) { return specials[token] ? [specials[token].finger] : (fingersOf[token] || []); }
  // The same, but a shifted symbol such as "!" (not a key itself) takes the finger of its key. For the new-keys list.
  function fingersForToken(token) { var f = fingersForKey(token); return f.length ? f : (shiftedFingers[token] || []); }
  // The Shift key on the OPPOSITE hand to the key being typed (the touch-typing rule)
  function shiftKeyFor(base) { return (lang.fingerHands || {})[fingerOf[base]] === "left" ? "ShiftR" : "ShiftL"; }
  // Which keys to light up for a character that must be typed (capitals also light the opposite Shift key)
  function keysForChar(ch) {
    if (specialByChar[ch]) { return [specialByChar[ch]]; }
    // A character needing AltGr lights its key AND the AltGr key; one needing AltGr+Shift lights the Shift key too
    if (baseOfAltGr[ch]) { return [baseOfAltGr[ch], "AltGr"]; }
    if (baseOfAltGrShift[ch]) { return [baseOfAltGrShift[ch], "AltGr", shiftKeyFor(baseOfAltGrShift[ch])]; }
    if (baseOfShifted[ch]) { return [baseOfShifted[ch], shiftKeyFor(baseOfShifted[ch])]; }
    var lower = ch.toLowerCase();
    if (lower !== ch && fingerOf[lower] && !shiftMap[lower]) { return [lower, shiftKeyFor(lower)]; }
    return [ch];
  }

  // ---------------------------------------------------------------- dead keys
  // A dead key does nothing when pressed; the NEXT character typed is changed by it (^ then e gives \u00EA). The
  // language file lists them in "deadKeys" (see keyboards/fr.js). Two ways a dead key reaches us:
  //   - the learner's own keyboard layout has dead keys (a French keyboard): the system combines the two keys
  //     itself and we receive the finished character (we only notice the "Dead" key press, to move the hint on);
  //   - we receive a plain "^" (a keyboard without dead keys): we hold it in "pending" and combine it with the
  //     next character using the deadKeys table.
  var pending = null;         // a dead character we are holding, waiting for the next character
  var osDead = false;         // the system is holding a dead key for us
  var composing = false;      // the system is in the middle of combining a dead key (composition events)
  function resetDead() { pending = null; osDead = false; }

  // Can this character be typed directly (a key, a shifted or AltGr character, Tab/Enter, a capital)?
  function typable(ch) {
    return !!(fingersOf[ch] || specialByChar[ch] || baseOfShifted[ch] || baseOfAltGr[ch] || baseOfAltGrShift[ch] ||
              (ch.toLowerCase() !== ch && fingersOf[ch.toLowerCase()]));
  }
  // Which character, typed after this dead key, produces "out"?  (null if none)
  function typedFor(dead, out) {
    var table = deadTable[dead] || {}, found = null;
    Object.keys(table).forEach(function (t) { if (found === null && table[t] === out) { found = t; } });
    return found;
  }
  // The keys to highlight for the character that is expected next. A character that needs a dead key is typed in two
  // steps: first the dead key, then (once it is pressed) the key it modifies.
  function hintKeys(ch) {
    var composed = composedFrom[ch];
    if (pending) { var t = typedFor(pending, ch); if (t !== null) { return keysForChar(t); } }
    else if (osDead && composed) { return keysForChar(composed.typed); }
    if (composed && !typable(ch)) { return keysForChar(composed.dead); }
    return keysForChar(ch);
  }

  function el(id) { return document.getElementById(id); }
  function make(tag, className, text) {
    var e = document.createElement(tag);
    if (className) { e.className = className; }
    if (text !== undefined) { e.textContent = text; }
    return e;
  }
  function clear(node) { while (node.firstChild) { node.removeChild(node.firstChild); } }
  function keyLabel(ch) { return lang.keyLabels[ch] || ch.toUpperCase(); }
  function clock(ms) {            // 75000 -> "1:15"
    var s = Math.floor(ms / 1000), r = s % 60;
    return Math.floor(s / 60) + ":" + (r < 10 ? "0" : "") + r;
  }
  // Pictures are plain SVG text made by hands.js (no user input in it), so innerHTML is safe here.
  function figure(svgText) {
    var box = make("div", "figure");
    box.innerHTML = svgText;
    return box;
  }

  // The lion's faces are the kit's (edugame.json: look.mascot): waiting, right, wrong, shown (a wink), almost, won, lost
  function face(img, mood, still) { EduGame.look.face(img, mood, still); }
  document.querySelectorAll(".lion[data-face-at]").forEach(function (img) { face(img, img.getAttribute("data-face-at"), true); });

  var PAGES = ["touch", "keys", "practice", "results"];
  function showPage(name) {
    if (name !== "touch") { stopFrames(); }
    PAGES.forEach(function (p) { el("page-" + p).hidden = (p !== name); });
    window.scrollTo(0, 0);
    layout();
  }

  // Words that are not rebuilt page by page. (The kit fills in the buttons marked data-t, and the title.)
  function applyStaticText() {
    el("timer").title = t("timerLabel");
    el("timer").setAttribute("aria-label", t("timerLabel"));
    // The lesson's own logo: its number and the keys it teaches. (Gallium's lessons have none, and no Page 1 to put it on.)
    var logo = el("lessonLogo"), pkg = EduGame.config["package"];
    if (pkg && hasTouchPage() && !logo.getAttribute("src")) {
      logo.onload = function () { logo.hidden = false; layout(); };
      logo.src = "images/logo/" + (lesson.logo || pkg.id) + ".svg";     // ("logo": an edition that teaches other keys)
    }
  }

  // Page 1 belongs to the lesson: its "intro", in each edition (title, paragraphs and picture). A lesson without
  // it starts at Page 2. Lessons written before it was called "intro" call it "touchTyping", which still works.
  function intro() { return lesson.intro || lesson.touchTyping || null; }
  function hasTouchPage() { var i = intro(); return !!(i && (i.paragraphs || []).length); }

  // A paragraph of a lesson's own text, with two kinds of formatting: **bold**, and [E] for a key drawn as a key
  // ([space], [;] ...). Built from text nodes, never as HTML, so a lesson's text can't break the page.
  function keycap(name) {
    if (name.toLowerCase() === "space") { return keyLabel(" "); }
    if (specials[name] && specials[name].label) { return specials[name].label; }       // [Tab], [ShiftL] ...
    return name.length === 1 ? keyLabel(name) : name;
  }
  function rich(tag, text) {
    var box = make(tag), re = /\*\*([^*]+)\*\*|\[([^\[\]\s][^\[\]]{0,11})\]/g, last = 0, m;
    while ((m = re.exec(text))) {
      if (m.index > last) { box.appendChild(document.createTextNode(text.slice(last, m.index))); }
      if (m[1] !== undefined) { box.appendChild(make("strong", null, m[1])); }
      else {
        var key = make("kbd", "keycap", keycap(m[2])), mark = /^[.,;:!?)]+/.exec(text.slice(re.lastIndex));
        if (mark) {                                                        // "[E]." never starts a line with the period
          var both = make("span", "keep");
          both.appendChild(key);
          both.appendChild(document.createTextNode(mark[0]));
          re.lastIndex += mark[0].length;
          key = both;
        }
        box.appendChild(key);
      }
      last = re.lastIndex;
    }
    if (last < text.length) { box.appendChild(document.createTextNode(text.slice(last))); }
    return box;
  }

  // ------------------------------------------------------------ on-screen keyboard
  // Is this key one of the taught keys? "new" (this lesson), "known" (earlier lessons) or "locked".
  function stateOf(token) {
    return lesson.newKeys.indexOf(token) >= 0 ? "new" : (lesson.knownKeys.indexOf(token) >= 0 ? "known" : "locked");
  }
  function isLetter(token) { return token.toLowerCase() !== token.toUpperCase(); }

  // The rows of keys to draw, from lang.keyboardRows and lang.keyboardOptions. Each key is a small record:
  //   { token, width }   a key (width in normal-key widths; leave it out to use the key's own width)
  //   { spacer }         an invisible gap (under an L-shaped Enter)
  //   { token: "Enter", iso: true }   the L-shaped ISO Enter
  //   { spacer, split: true }   the gap between the halves of a split keyboard (keyboardSplit)
  // EXTRA KEYS: a special key that has a shortWidth (ShiftL, ShiftR, Backspace) has an "extra key" slot beside
  // it in keyboardRows - after ShiftL, before ShiftR and before Backspace. If the slot is "" nothing is drawn;
  // if it holds a character, that key is drawn and the special key switches to its shortWidth.
  // The key just before Enter (the \ key on a US keyboard, # on a UK one) is listed in the HOME ROW. For the
  // ANSI layout it is moved up to the end of the row above (1.5 wide); for ISO it stays, and Enter becomes the
  // tall L-shaped key.
  function keyboardLayout() {
    var o = lang.keyboardOptions || {};
    var rows = lang.keyboardRows.map(function (r) { return r.map(function (t) { return { token: t }; }); });

    // Extra-key slots: the entry just inside the first or last key of a row, when that key can be shortened
    function slot(r, keyIndex, slotIndex) {
      var key = specials[r[keyIndex].token];
      if (!key || !key.shortWidth) { return; }
      if (r[slotIndex].token !== "") { r[keyIndex].width = key.shortWidth; }   // defined: shown, and the key gets shorter
    }
    rows.forEach(function (r) {
      if (r.length < 2) { return; }
      slot(r, 0, 1);                          // e.g. ShiftL: the slot after it
      slot(r, r.length - 1, r.length - 2);    // e.g. ShiftR, Backspace: the slot before them
    });
    // An undefined key ("") is not displayed
    rows = rows.map(function (r) { return r.filter(function (k) { return k.token !== ""; }); });

    // The home row (the one holding Enter) and the row above it. The key just before Enter is the one that an
    // ANSI keyboard has at the end of the row above: "\\" on a US keyboard, "#" on a UK one.
    // (Not on a columnar keyboard, keyboardOptions.columnar: there every row is drawn as listed.)
    var home = -1;
    rows.forEach(function (r, i) { if (r.some(function (k) { return k.token === "Enter"; })) { home = i; } });
    if (home > 0 && !o.columnar) {
      var row = rows[home], above = rows[home - 1];
      var en = row.map(function (k) { return k.token; }).indexOf("Enter");
      var bs = en - 1;
      if (bs >= 0 && specials[row[bs].token]) { bs = -1; }       // a special key (e.g. Caps) is not the \\ key
      if (o.isoEnter) {
        if (bs >= 0) { row[bs].width = 1; }                     // that key stays in the home row, one key wide
        row[en] = { spacer: 1.25 };                             // ... and Enter's lower part is drawn from the row above
        above.push({ token: "Enter", iso: true, width: 1.5 });
      } else if (bs >= 0) {
        var moved = row.splice(bs, 1)[0];                       // ANSI: it goes to the end of the row above
        moved.width = 1.5;
        above.push(moved);
      }
    }
    // How far each row is moved to the right (key widths): from keyboardIndent in the language file
    rows.forEach(function (r, i) { r.indent = (lang.keyboardIndent && lang.keyboardIndent[i]) || 0; });

    // A split keyboard (keyboardSplit in the keyboard file): a gap after the first "after[i]" keys of row i,
    // "gap" key widths wide. {"after": [6, 6, 6, 6], "gap": 1}: six keys on the left half of each of the first four rows.
    var split = lang.keyboardSplit;
    if (split && split.after) {
      rows.forEach(function (r, i) {
        var n = split.after[i] || 0;
        if (n > 0 && n < r.length) { r.splice(n, 0, { spacer: split.gap || 1, split: true }); }
      });
    }

    // AltGr mode: a plain Alt key to the left of the space bar and an AltGr key to its right.
    // The row moves left by the width of Alt so the space bar stays where it was.
    if (altGrOn && specials.Alt && specials.AltGr) {
      rows.forEach(function (r) {
        var at = r.map(function (k) { return k.token; }).indexOf(" ");
        if (at < 0) { return; }
        r.splice(at + 1, 0, { token: "AltGr" });
        r.splice(at, 0, { token: "Alt" });
        r.indent = Math.max(0, r.indent - specials.Alt.width);
      });
    }
    return rows;
  }

  // Draws the keyboard. Keys are coloured by finger, and by state (new / known / locked).
  // Every letter and symbol key holds two labels: normal (class "lo") and shifted (class "up").
  //  - LETTER keys (class "ltr") show capitals while the keyboard has the class "letters-up".
  //    Their colour is the same either way.
  //  - SYMBOL and NUMBER keys (class "sym") show the shifted symbol while the keyboard has the class
  //    "symbols-up". Their colour depends on the symbol shown: if "1" is taught but "!" is not, the key is
  //    coloured normally and turns grey while shifted. (setShiftState() below switches all of this.)
  // Returns key name -> element (for every key, including Tab, Enter, Shift ...).
  function buildKeyboard(container) {
    var map = {}, layerKeys = [], bumps = lang.keyBumps || [];
    clear(container);

    function makeKey(desc) {
      if (desc.spacer) {
        var gap = make("span", "keyspacer");
        gap.style.setProperty("--w", desc.spacer);
        return gap;
      }
      var token = desc.token;
      var special = specials[token];
      var fingers = fingersForKey(token), finger = fingers[0] || "none";   // a key with no finger in fingerKeys gets none
      var state = stateOf(token);
      // (a letter-like key that has its own shifted character, such as French \u00E9 -> 2, counts as a symbol key)
      var letter = !special && token !== " " && isLetter(token) && !shiftMap[token];
      var symbol = !special && token !== " " && !letter;
      var width = desc.width || (special ? (special.width || 1) : ((lang.keyWidths || {})[token] || 1));
      var agChar = altGrMap[token], agsChar = altGrShiftMap[token];         // what this key types with AltGr, AltGr+Shift
      var k = make("span", "key " + state + " f-" + finger + (special && special.shift ? " shift" : "") + (special && special.caps ? " caps" : "") + (special && special.altgr ? " altgr" : "") +
                           (token === " " ? " space" : "") + (letter ? " ltr" : "") + (symbol ? " sym" : "") + (desc.iso ? " isoenter" : ""));
      if (desc.iso) { k.appendChild(make("span", "lbl", special.label)); }
      else if (special) { k.textContent = special.label; }
      else if (token === " ") { k.textContent = keyLabel(token); }
      else {
        k.appendChild(make("span", "lo", token)); k.appendChild(make("span", "up", shifted(token)));
        if (altGrOn) { k.appendChild(make("span", "ag", agChar || "")); k.appendChild(make("span", "as", agsChar || "")); }   // blank when the key has no character in that layer
      }
      if (bumps.indexOf(token) >= 0) { k.appendChild(make("span", "bump")); }          // the raised bar on F and J
      if (special && special.label.length / width >= 4) { k.classList.add("long"); }       // "Verr. maj", "Entr\u00E9e": smaller letters
      if (width !== 1) { k.style.setProperty("--w", width); }                // wider keys (Tab, Enter, Shift, space ...)
      if (state !== "locked" && fingers.length) { k.setAttribute("data-finger", fingers.join(" ")); }   // Page 2 highlights these fingers on hover
      if (letter || symbol) {
        // The key's taught-state in each layer. Letters keep their state under Shift/Caps; symbols depend on the
        // shifted symbol. In the AltGr layers it depends on the AltGr character (blank = not taught = grey).
        var layerState = function (c) { return c ? stateOf(isLetter(c) ? c.toLowerCase() : c) : "locked"; };
        layerKeys.push({ el: k, finger: fingers.join(" "),
          states: { base: state, shift: letter ? state : stateOf(shiftMap[token] || ""), ag: layerState(agChar), ags: layerState(agsChar) } });
      }
      if (token) { map[token] = k; k.setAttribute("data-key", token); }
      return k;
    }

    keyboardLayout().forEach(function (row, r) {
      var rowEl = make("div", "kb-row");
      var indent = row.indent || 0;
      if (indent) { rowEl.style.marginLeft = "calc((var(--key) + var(--gap)) * " + indent + ")"; }
      row.forEach(function (desc) { rowEl.appendChild(makeKey(desc)); });
      container.appendChild(rowEl);
    });
    container._layerKeys = layerKeys;
    return map;
  }

  // Switch a keyboard between its layers.
  //   lettersUp  letters show capitals          (Shift is down/hovered, or Caps is on/hovered)
  //   symbolsUp  numbers and symbols show their shifted form (Shift only - Caps never changes them)
  //   altLayer   "ag" (AltGr) or "ags" (AltGr+Shift) shows that layer's characters on every letter and symbol key
  //              (blank where a key has none); it replaces the two settings above. Leave it out for no AltGr layer.
  // Letter and symbol keys are also re-coloured for the layer now showing, and only taught keys react to hovering.
  function setShiftState(container, lettersUp, symbolsUp, altLayer) {
    container.classList.toggle("letters-up", !altLayer && !!lettersUp);
    container.classList.toggle("symbols-up", !altLayer && !!symbolsUp);
    container.classList.toggle("layer-ag", altLayer === "ag");
    container.classList.toggle("layer-ags", altLayer === "ags");
    (container._layerKeys || []).forEach(function (rec) {
      var state = rec.states[altLayer || (symbolsUp ? "shift" : "base")];
      rec.el.className = rec.el.className.replace(/\b(new|known|locked)\b/, state);
      if (state === "locked" || !rec.finger) { rec.el.removeAttribute("data-finger"); } else { rec.el.setAttribute("data-finger", rec.finger); }
    });
  }

  // ---------------------------------------------------------------- Page 1: the lesson's intro
  // The lesson's logo and the lion on the left; the words and the picture in the lion's bubble.
  // "picture": "hands" (the default: the hands over the lesson's keyboard), "none" (just the text), or a picture file in
  // the images folder.
  function showTouchPage() {
    stopPractice();
    var box = el("touchBody"), page = intro(), picture = page.picture || "hands";
    clear(box);
    box.appendChild(make("h2", null, page.title || ""));
    var cols = make("div", "cols"), words = make("div", "words"), beside = make("div", "beside");
    page.paragraphs.forEach(function (p) { words.appendChild(rich("p", p)); });
    cols.appendChild(words);
    box.appendChild(cols);
    if (cfg.phoneVersion) { box.appendChild(typingOn()); }
    introHolder = null;
    if (picture === "none") { cols.classList.add("only"); showPage("touch"); return; }
    cols.appendChild(beside);
    if (picture !== "hands") {
      var pic = make("img");
      pic.src = "images/" + picture;
      pic.alt = page.pictureAlt || "";
      pic.onerror = function () { cols.classList.add("only"); beside.parentNode.removeChild(beside); };   // missing file: no picture
      beside.appendChild(pic);
      showPage("touch");
      return;
    }

    // The hands picture: the lesson's own keyboard (so every layout, ANSI or ISO, comes out right), keys coloured by
    // finger (config.js colorKeysOnPage1), with the hands over it.
    beside.appendChild(introKeyboard(page));
    if (introFrames) { beside.appendChild(frameButtons()); }
    showPage("touch");                               // (which sizes the keyboard and draws the hands: layoutTouch)
    startFrames();
  }

  // "I'm typing on: Computer / Phone", at the bottom of the bubble on every lesson's first page. Its place and look are
  // ready, but it isn't shown (config.js phoneVersion: false) until there's a phone version to choose.
  var typingOnPhone = false;
  function typingOn() {
    var box = make("div", "typing-on");
    box.setAttribute("role", "group");
    box.setAttribute("aria-label", t("typingOn"));
    box.appendChild(make("b", null, t("typingOn")));
    [["onComputer", false, "M3 5h18v11H3zM1 19h22"], ["onPhone", true, "M7 2h10v20H7zM11 19h2"]].forEach(function (one) {
      var b = make("button", "eg-button");
      b.type = "button";
      b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + one[2] + '"/></svg>';      // (fixed drawings)
      b.appendChild(make("span", null, t(one[0])));
      b.setAttribute("aria-pressed", String(typingOnPhone === one[1]));
      b.addEventListener("click", function () {
        typingOnPhone = one[1];
        box.querySelectorAll("button").forEach(function (other) { other.setAttribute("aria-pressed", String(other === b)); });
      });
      box.appendChild(b);
    });
    return box;
  }

  // The keyboard for Page 1. intro.keys says which keys show (the others keep their place, empty):
  //   "letters"  the letters, ; , . and the space bar (the default)
  //   "shift"    ... and both Shift keys, Caps Lock, and the key beside a short left Shift (ISO keyboards)
  //   "symbols"  ... and the numbers and other punctuation
  //   "all"      every key
  // (config.js showShiftKeysOnPage1: true makes "shift" the default.)
  var introHolder = null, introKeys = null, introReach = null;
  function introKeyboard(page) {
    var holder = make("div", "intro-keyboard");
    var kb = make("div", "keyboard intro-kb");
    var keys = buildKeyboard(kb);
    holder.appendChild(kb);
    var show = page.keys || (cfg.showShiftKeysOnPage1 ? "shift" : "letters");
    var order = ["letters", "shift", "symbols", "all"], level = Math.max(0, order.indexOf(show));
    var besideShift = null;
    if (keys.ShiftL && specials.ShiftL && (specials.ShiftL.width || 1) < 2) {      // ISO: a key between Shift and Z
      var next = keys.ShiftL.nextElementSibling;
      while (next && !next.classList.contains("key")) { next = next.nextElementSibling; }
      besideShift = next;
    }
    Object.keys(keys).forEach(function (token) {
      var k = keys[token], group;
      k.className = k.className.replace(/\b(new|known|locked)\b/g, "");             // Page 1 colours keys by finger only
      k.removeAttribute("data-finger");
      if (!cfg.colorKeysOnPage1) { k.style.setProperty("--fc", "var(--field)"); }
      if (token === " " || (k.classList.contains("ltr") && !specials[token]) || token === ";" || token === "," || token === ".") { group = 0; }
      else if ((specials[token] && (specials[token].shift || specials[token].caps)) || k === besideShift) { group = 1; }
      else if (k.classList.contains("sym")) { group = 2; }
      else { group = 3; }
      if (group > level) { k.classList.add("off"); }
    });
    introHolder = holder; introKeys = keys; introReach = page.reach || null;
    introFrames = Array.isArray(page.reaches) && page.reaches.length ? page.reaches : null;
    frameShown = 0;
    return holder;
  }

  // "reaches" (instead of "reach"): several pictures that take turns, each with its caption, e.g. the left Shift
  // with a right-hand letter, then the right Shift with a left-hand letter. They fade from one to the next every few
  // seconds; the captions under the keyboard are buttons that show one picture and stop the turns. With
  // "reduce motion" set on the device, they only change when a caption is pressed. A picture with a Shift key in it
  // shows the keyboard's letters as capitals, and its symbols as shifted (? on the / key).
  var introFrames = null, frameShown = 0, frameTimer = null;
  function frameButtons() {
    var bar = make("div", "reach-frames");
    introFrames.forEach(function (f, i) {
      var b = rich("button", f.caption || "");
      b.className = "eg-button";
      b.type = "button";
      b.setAttribute("data-frame", i);
      b.addEventListener("click", function () { stopFrames(); showFrame(i); });
      bar.appendChild(b);
    });
    return bar;
  }
  function showFrame(i) {
    frameShown = i;
    if (!introHolder) { return; }
    introHolder.querySelectorAll("svg.hands-real").forEach(function (svg, n) { svg.classList.toggle("shown", n === i); });
    var reach = (introFrames[i] || {}).reach || {};
    var shifted = Object.keys(reach).some(function (f) { return /^Shift/.test(reach[f]); });
    var kb = introHolder.querySelector(".keyboard");
    if (kb) { kb.classList.toggle("letters-up", shifted); kb.classList.toggle("symbols-up", shifted); }   // ? on its key, not /
    document.querySelectorAll(".reach-frames button").forEach(function (b, n) {
      b.setAttribute("aria-pressed", n === i ? "true" : "false");
    });
  }
  function startFrames() {
    stopFrames();
    if (!introFrames || introFrames.length < 2) { return; }
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) { return; }
    frameTimer = setInterval(function () { showFrame((frameShown + 1) % introFrames.length); }, 3500);
  }
  function stopFrames() { clearInterval(frameTimer); frameTimer = null; }

  // Each finger's home key: the key in the home row (the row with the F and J bumps) that it presses, nearest
  // the index finger (so the left little finger's is A, not Caps Lock).
  function homeKeys() {
    var rows = keyboardLayout(), bumps = lang.keyBumps || [], home = {};
    var row = rows.filter(function (r) { return r.some(function (d) { return bumps.indexOf(d.token) >= 0; }); })[0] || [];
    row.forEach(function (d) {
      if (!d.token || specials[d.token]) { return; }
      var f = fingersForKey(d.token)[0];
      if (!f || f.charAt(1) === "t") { return; }
      if (f.charAt(0) === "l" || !home[f]) { home[f] = d.token; }    // left hand: the last one; right hand: the first
    });
    bumps.forEach(function (b) { var f = fingersForKey(b)[0]; if (f) { home[f] = b; } });
    return home;
  }

  // Draw (or draw again: the page was resized) the hands over Page 1's keyboard.
  function drawIntroHands() {
    if (!introHolder || !introHolder.isConnected || el("page-touch").hidden) { return; }
    introHolder.style.height = "";
    var home = homeKeys(), key = function (token) { return introKeys[token]; };
    if (introFrames) {
      introHolder.querySelectorAll("svg.hands-real").forEach(function (svg) { svg.parentNode.removeChild(svg); });
      introFrames.forEach(function (f) {
        var svg = TT.hands.onKeyboard(introHolder, { key: key, home: home, reach: f.reach || null, alt: t("handsRestAlt"), keep: true });
        if (svg) { svg.classList.add("reach-frame"); }
      });
      showFrame(frameShown);
      return;
    }
    TT.hands.onKeyboard(introHolder, { key: key, home: home, reach: introReach, alt: t("handsRestAlt") });
  }

  // ---------------------------------------------------------------- Page 2: new keys
  // The lion says how to press them, with the hands beside its words: each new key is over the finger that types it, and
  // only those fingers are coloured. The keyboard is under the bubble, as on Page 3. A review's keys aren't new, so it has
  // no hands.
  var lastClick = null;
  document.addEventListener("click", function (e) { lastClick = [e.clientX, e.clientY]; }, true);
  function showKeysPage() {
    stopPractice();
    var page = el("page-keys"), box = el("keysBody"), cols = make("div", "cols"), words = make("div", "words");
    clear(box);

    // 1. The lesson's advice, in its bubble
    words.appendChild(make("h2", null, t(lesson.review ? "reviewKeysHeading" : "newKeysHeading")));
    lesson.advice.forEach(function (p) { words.appendChild(rich("p", p)); });
    cols.appendChild(words);
    box.appendChild(cols);

    // 2. The hands. lesson.hideHand ("left" / "right") leaves out that hand and its keys.
    var hide = String(lesson.hideHand || "").toLowerCase();
    if (hide !== "left" && hide !== "right") { hide = ""; }
    if (lesson.review) { cols.classList.add("only"); }
    else {
      var fingers = [];                               // each new key, once for EACH finger that can press it (the space bar: both thumbs)
      lesson.newKeys.forEach(function (ch) {
        fingersForToken(ch).forEach(function (finger) {
          var side = (lang.fingerHands || {})[finger] === "right" ? "right" : "left";
          if (side !== hide) { fingers.push({ finger: finger, side: side, label: specials[ch] ? specials[ch].label : keyLabel(ch) }); }
        });
      });
      // The same in words, for screen readers: "Left hand: E (middle finger). Right hand: I (middle finger)."
      var said = [["left", "leftHeading"], ["right", "rightHeading"]].map(function (side) {
        var keys = fingers.filter(function (f) { return f.side === side[0]; });
        return keys.length ? t(side[1]) + ": " + keys.map(function (f) { return f.label + " (" + t("finger." + f.finger) + ")"; }).join(", ") + "." : "";
      }).filter(Boolean).join(" ");
      var hands = make("div", "beside new-key-hands");
      hands.innerHTML = TT.hands.newKeys(t("handsBackAlt") + " " + said, hide, fingers);       // (SVG made by hands.js)
      cols.appendChild(hands);
    }

    // 3. The keyboard, with this lesson's keys highlighted. A new key typed with Shift shows its symbol: @ on the 2 key
    var kb = el("keysKeyboard"), keys = buildKeyboard(kb);
    lesson.newKeys.forEach(function (ch) {
      var base = baseOfShifted[ch], key = base && keys[base];
      if (!key) { return; }
      key.classList.add(lesson.newKeys.indexOf(base) >= 0 ? "shows-both" : "shows-shifted");
      kb._layerKeys.forEach(function (rec) { if (rec.el === key) { rec.states.base = "new"; } });
    });
    setShiftState(kb, false, false);

    // 4. The best result so far, over the buttons
    var best = TT.progress.get(), bestLine = el("keysBest");
    clear(bestLine);
    bestLine.hidden = !best.done;
    if (best.done) {
      bestLine.appendChild(EduGame.look.badge());
      bestLine.appendChild(make("span", null, t("menuBest", { acc: EduGame.number(best.acc), wpm: EduGame.number(best.wpm) })));
    }

    // Hovering a coloured key outlines that finger's tip on the hands.
    // Hovering a Shift key (even a locked one) shows capitals AND shifted symbols; hovering CAPS shows
    // capital letters only. Keys that are not taught in the state being shown turn grey.
    // AltGr mode: hovering the AltGr key shows the AltGr layer. The layer stays for up to ONE SECOND after the
    // pointer leaves AltGr, so you can move on to Shift and see the AltGr+Shift layer (it then stays while the
    // pointer is on Shift, as if both keys were held).
    var over = { shift: false, caps: false, altgr: false }, grace = false, combo = false, graceTimer = null;
    function updateLayers() {
      if (altGrOn && (over.altgr || grace || combo)) { setShiftState(kb, false, false, over.shift ? "ags" : "ag"); }
      else { setShiftState(kb, over.shift || over.caps, over.shift, null); }
    }
    var clicked = lastClick;                          // the mouse is still where it pressed Next, maybe over a Shift key: not pointing yet
    page.onmouseover = function (e) {
      if (clicked && e.clientX === clicked[0] && e.clientY === clicked[1]) { return; }
      clicked = null;
      var inKey = function (sel) { return !!(e.target.closest && e.target.closest(sel)); };
      var now = { shift: inKey(".key.shift"), caps: inKey(".key.caps"), altgr: altGrOn && inKey(".key.altgr") };
      if (over.altgr && !now.altgr) {                                // the pointer has just left AltGr: start the grace second
        grace = true;
        clearTimeout(graceTimer);
        graceTimer = setTimeout(function () { grace = false; updateLayers(); }, 1000);
      }
      if (now.altgr) { grace = false; combo = false; clearTimeout(graceTimer); }
      if (now.shift && grace) { combo = true; }                      // reached Shift within the second: AltGr + Shift
      if (!now.shift) { combo = false; }
      over = now;
      updateLayers();
      var t = e.target.closest ? e.target.closest("[data-finger]") : null;
      TT.hands.highlightFinger(page, t ? t.getAttribute("data-finger") : null);
    };
    page.onmouseout = function (e) {
      if (!e.relatedTarget || !page.contains(e.relatedTarget)) {
        TT.hands.highlightFinger(page, null);
        over = { shift: false, caps: false, altgr: false }; grace = false; combo = false; clearTimeout(graceTimer);
        updateLayers();
      }
    };

    // "Back" only makes sense if Page 1 exists
    el("keysBack").hidden = !hasTouchPage();
    showPage("keys");
  }

  // ---------------------------------------------------------------- Page 3: practice
  function startPractice(ev) {
    stopPractice();
    var allowBack = lesson.allowBackspace !== undefined ? lesson.allowBackspace : cfg.allowBackspace;
    // "Fix every mistake" mode: Backspace is allowed AND the accuracy pass mark is 100
    var strict = !!allowBack && cfg.thresholds.accuracy >= 100;
    capsOn = false;

    // A new random selection every attempt: all picks from list 1, then list 2, and so on
    var attempt = TT.buildAttempt(lesson.sentenceLists);
    listOf = attempt.lists;
    // Several named lists: "Part 1 of 4: Left Shift ..." (the parts in the order they come)
    var parts = [];
    listOf.forEach(function (l) { if (parts.indexOf(l) < 0) { parts.push(l); } });
    var named = parts.filter(function (l) { return l.name; }).length > 1;
    listNames = listOf.map(function (l) {
      return named && l.name ? t("listPart", { n: parts.indexOf(l) + 1, total: parts.length, name: l.name }) : (l.name || "");
    });
    var kb = el("practiceKeyboard");
    kb.hidden = !cfg.showKeyboard;
    el("practiceDeck").hidden = !cfg.showKeyboard;
    keyMap = buildKeyboard(kb);
    setShiftState(kb, false, false);
    if (ev && ev.getModifierState) { showShift(ev); }      // pick up Caps Lock / Shift already on when the page opens
    el("timer").hidden = !cfg.showTimer;
    if (!attempt.sentences.length) {                    // every list is empty or has a count of 0
      session = null;
      el("progressText").textContent = ""; el("listName").hidden = true; clear(el("counter")); el("message").textContent = "";
      el("sentence").textContent = t("noSentences");
      showPage("practice");
      return;
    }
    // A list with "fixAll": true needs every mistake fixed, even when the rest of the lesson doesn't
    var fixAll = listOf.map(function (l) { return strict || !!l.fixAll; });
    session = TT.createSession(attempt.sentences, { allowBackspace: allowBack || fixAll.indexOf(true) >= 0,
                                                    requireCorrect: strict ? true : fixAll });
    TT.progress.start();                                // the helper times the attempt (for the scoreboards)

    clockTimer = setInterval(updateClock, 250);
    updateClock();

    showPage("practice");
    render();
    el("capture").focus();
  }

  // Leaving the practice page (or restarting): cancel any pause and stop the timer.
  function stopPractice() {
    if (session && !session.finished) { TT.progress.abandon(); }   // left before the end: no result
    clearTimeout(lockTimer);
    clearInterval(clockTimer);
    locked = false;
    session = null;
    resetDead();
  }

  // The timer counts typing time only. It starts at the first key, stops when a sentence ends and starts again
  // at the next sentence's first key, and stops after the last key (the same time WPM uses: engine.js).
  function updateClock() {
    if (!session) { return; }
    el("timer").textContent = clock(session.elapsedMs(Date.now()));
  }

  // Redraws a sentence: green = correct, red = wrong, yellow = next.
  // "index" lets us keep showing the sentence just finished during the pause.
  function render(index) {
    var showing = index !== undefined ? index : session.sentenceIndex;
    var isCurrent = (showing === session.sentenceIndex && !session.finished);
    var text = el("sentence");
    clear(text);
    // With planned changes (the Backspace lesson) only the sentence up to the next word to change shows
    var sentence = session.target(showing);
    // What was typed, lined up with the sentence (align.js). Each kind of mistake has its own look, not colour
    // alone: wrong = red, with a badge showing the key typed; missed = a dashed, crossed-out box; swapped = orange,
    // with a two-way arrow; extra = a small red tab between two letters, showing the key typed.
    var al = session.aligned[showing] || { at: 0, marks: [], extras: [] };
    function keyShown(c) { return c === " " ? "\u2423" : c; }
    function extras(i) {
      (al.extras[i] || []).forEach(function (c) {
        var x = make("span", "extra", keyShown(c));
        x.title = t("extraKeyTitle");
        holder.appendChild(x);
      });
    }
    var note = isCurrent ? noteFor(al) : null, holder = null;
    var deleting = isCurrent && session.currentStage().kind === "delete";    // the letters already deleted don't show
    // Each word is one piece, with the space after it, so a word that doesn't fit goes down to the next line whole
    function newWord() { holder = make("span", "word"); text.appendChild(holder); }
    newWord();
    for (var i = 0; i < sentence.length; i++) {
      if (deleting && i >= al.at) { break; }
      extras(i);
      var cls = "ch", mark = i < al.at ? al.marks[i] : null, typedKey = null;
      if (mark && mark.ok) { cls += " ok"; }
      else if (mark && mark.wrong !== undefined) { cls += " bad"; typedKey = keyShown(mark.wrong); }
      else if (mark && mark.missed) { cls += " miss"; }
      else if (mark && mark.swapped) { cls += " swap" + (mark.first ? " swap-first" : ""); }
      else if (isCurrent && i === al.at) { cls += " cur"; }
      if (sentence.charAt(i) === " ") { cls += " sp"; }
      if (specialByChar[sentence.charAt(i)]) { cls += " sym"; }         // the Tab / Enter symbols
      if (note && note.change && i >= note.change[0] && i < note.change[1]) { cls += " change"; }   // letters to delete
      var span = make("span", cls, sentence.charAt(i) === " " ? "\u00a0" : sentence.charAt(i));
      if (typedKey !== null) { span.appendChild(make("span", "typed", typedKey)); }
      holder.appendChild(span);
      if (specialByChar[sentence.charAt(i)] === "Enter") { text.appendChild(make("br")); }   // a new line after Enter, as typed
      if (i + 1 < sentence.length && (sentence.charAt(i) === " " || specialByChar[sentence.charAt(i)])) { newWord(); }
    }
    extras(sentence.length);
    if (isCurrent && session.wantsBackspace() && (deleting || al.at >= sentence.length)) { holder.appendChild(make("span", "ch cur", "\u00a0")); }
    // For the tests: the key expected next (a character, or "Backspace")
    text.setAttribute("data-next", !isCurrent ? "" : (session.wantsBackspace() ? "Backspace" : session.expectedChar()));

    el("progressText").textContent = t("sentenceOf", { n: showing + 1, total: session.sentences.length });

    // The name of the list this sentence came from, under it (nothing if it has no name)
    var name = listNames[showing] || "";
    el("listName").textContent = name;
    el("listName").hidden = !name;
    // A key for each sentence, gold when it's done. (Screen readers get "Sentence 3 of 6".)
    var done = isCurrent ? showing : showing + 1, count = el("counter");
    if (count.getAttribute("data-done") !== done + "/" + session.sentences.length || !count.firstChild) {
      clear(count);
      count.appendChild(EduGame.look.progress(done, session.sentences.length));
      count.setAttribute("data-done", done + "/" + session.sentences.length);
    }
    keepInView();
    tell(showing, isCurrent, note, al);

    // Highlight the next key(s) on the on-screen keyboard (not during the pause)
    Object.keys(keyMap).forEach(function (t) { keyMap[t].className = keyMap[t].className.replace(" next", ""); });
    if (cfg.showNextKeyHint && isCurrent) {
      var waiting = session.wantsBackspace();                             // a planned change, or a mistake to fix
      (waiting ? ["Backspace"] : hintKeys(session.expectedChar())).forEach(function (t) {
        if (keyMap[t]) { keyMap[t].className += " next"; }
      });
    }
  }

  // The box never grows. If a sentence needs more lines than it was made for (many extra keys typed, a very small window),
  // it scrolls to keep the next letter in view.
  function keepInView() {
    var box = el("sentence"), at = box.querySelector(".cur") || box.lastElementChild;
    if (!at || box.scrollHeight <= box.clientHeight + 2) { box.scrollTop = 0; return; }
    var a = at.getBoundingClientRect(), b = box.getBoundingClientRect();
    if (a.bottom > b.bottom - 4 || a.top < b.top) { box.scrollTop += a.top - b.top - (b.height - a.height) / 2; }
  }

  // The words in the middle, over the box: one thing at a time, the most pressing first. They're big and on yellow, so
  // they're hard to miss. data-about says what it is (for the CSS and the tests).
  var capsOn = false, told = null;
  function tell(showing, isCurrent, note, al) {
    if (showing !== undefined) { told = { showing: showing, isCurrent: isCurrent, note: note, al: al }; }
    if (!session || !told) { return; }
    var box = el("message"), lion = el("typingLion"), list = listOf[told.showing] || {}, about = "", words = "", mood = "waiting";
    if (document.activeElement !== capture && !optionsOpen()) { about = "click"; words = t("clickToType"); }
    else if (!told.isCurrent) {
      // How the sentence went, during the pause after it
      var n = told.al.mistakes || 0, len = session.target(told.showing).length;
      about = n ? "wrong" : "right";
      words = n ? t("mistakesLine", { list: mistakeList(told.al.count) }) : t("noMistakes");
      mood = 100 * (len - n) / len >= cfg.thresholds.accuracy ? "right" : "wrong";
    }
    // Caps Lock on: a warning, or (in a list of words in capitals) a reminder to turn it off after the word
    else if (capsOn) { about = "caps"; words = t(list.caps ? "capsWordsHint" : "capsWarning"); mood = "almost"; }
    else if (told.note) { about = "note"; }
    else if (session.isStrict(told.showing)) { about = "strict"; words = t("strictNotice"); }      // "fix every mistake": the lesson, or this list
    clear(box);
    box.className = "";
    if (about === "note") { var line = rich("span", told.note.text); while (line.firstChild) { box.appendChild(line.firstChild); } }
    else if (about === "right" || about === "wrong") { box.className = "eg-answer"; EduGame.look.answer(box, words.replace(/\.$/, ""), about); }
    else { box.textContent = words; }
    box.setAttribute("data-about", about);
    if (lion.getAttribute("data-face") !== mood) { face(lion, mood, mood === "waiting"); }
    fitMessage();
  }
  // As big as the room between the sentence's number and the counter allows, on one line or two
  function fitMessage() {
    var box = el("message"), strip = el("strip");
    box.style.fontSize = "";
    if (!box.firstChild) { return; }
    for (var size = parseFloat(getComputedStyle(box).fontSize); size > 13 &&
         (box.scrollWidth > box.clientWidth + 1 || strip.scrollWidth > strip.clientWidth + 1 ||
          box.offsetHeight > strip.clientHeight || box.offsetTop + box.offsetHeight > strip.offsetTop + strip.clientHeight + 1); size -= 1) {
      box.style.fontSize = size + "px";
    }
  }
  // The mistakes in words, by kind: "wrong keys 2, missed letters 1"
  function mistakeList(count) {
    return ["wrong", "missed", "extra", "swapped"].filter(function (k) { return count[k]; })
      .map(function (k) { return t("mistakes_" + k, { n: count[k] }); }).join(", ");
  }

  // The note above the typing: what to do next with a planned change (the Backspace lesson), or how to fix a mistake
  // in "fix every mistake" mode. change: [from, to] of the letters to delete; text: the words (with **bold** and
  // [Backspace] drawn as a key).
  function noteFor(al) {
    var k = session.sentenceIndex, typed = session.typed[k], target = session.target(k), st = session.currentStage();
    var plan = session.plans[k], stages = plan.stages, at = session.stage[k];
    if (session.isStrict() && al.mistakes > 0 && st.kind === "type") {
      return { text: t("noteFix") };
    }
    if (!plan.changes.length) { return null; }
    if (st.kind === "delete") {
      var c = st.change, left = typed.length - st.target.length;
      return { change: [c.at + c.keep, c.at + c.from.length],
               text: t(typed === st.shown ? "notePress" : "noteMore", { n: left }) };
    }
    var done = at > 0 ? stages[at - 1].change : null;      // the change just made: type the rest of the new word
    if (done && session.pos < done.at + done.to.length) {
      var rest = target.slice(Math.max(session.pos, done.at + done.keep), done.at + done.to.length);
      if (rest) { return { text: t("noteType", { word: rest }) }; }
    }
    if (st.change) {
      var w = st.change;
      return { text: t("noteChange", { from: w.from, to: w.to }) };
    }
    return null;
  }

  // A plain character from the keyboard (not already combined by the system): dead keys are handled here.
  // While one of the kit's panels is open over the page (Options, the list of keys, About), typing is for the panel,
  // not the lesson.
  function optionsOpen() { return EduGame.panelOpen(); }

  function receiveTyped(ch) {
    if (!session || session.finished || locked || optionsOpen()) { return; }
    osDead = false;
    if (pending) {
      var dead = pending, out;
      pending = null;
      out = deadTable[dead][ch];                       // e.g. ^ then e -> ê;  ^ then space -> ^
      if (out === undefined) { out = dead + ch; }      // it cannot modify this character: both are typed, as on a real keyboard
      for (var i = 0; i < out.length; i++) { handleChar(out.charAt(i)); }
    } else if (deadTable[ch]) {
      pending = ch;                                    // a dead key: nothing is typed yet, the hint moves on to the next key
      render();
    } else {
      handleChar(ch);
    }
  }

  function handleChar(ch) {
    if (!session || session.finished || locked) { return; }   // typing is ignored during the pause
    var before = session.sentenceIndex;
    session.type(ch, Date.now());
    if (session.finished || session.sentenceIndex !== before) {
      pauseThenContinue(before);
    } else {
      render();
    }
  }

  // A sentence has just been finished: leave it on screen, ignore typing for a moment, then go on.
  function pauseThenContinue(finishedIndex) {
    var ms = Math.max(0, (+cfg.sentenceDelaySeconds || 0) * 1000);
    if (ms === 0) { continueAfterPause(); return; }
    locked = true;
    render(finishedIndex);
    lockTimer = setTimeout(function () {
      locked = false;
      continueAfterPause();               // (the clock is stopped until the next sentence's first key: engine.js)
    }, ms);
  }

  function continueAfterPause() {
    if (session.finished) { showResults(); } else { render(); el("capture").focus(); }
  }

  // ---------------------------------------------------------------- Page 4: results
  function percent(n) { return t("percent", { n: EduGame.number(n) }); }
  function showResults() {
    var st = session.stats(Date.now());
    var need = cfg.thresholds;
    var passed = st.accuracy >= need.accuracy && st.wpm >= need.wpm;
    TT.progress.record(st.accuracy, st.wpm, passed);

    var box = el("resultsBody");
    clear(box);
    // The words and the figures on the left, and the badge for a goal reached on the right
    var text = make("div", "result-text"), figures = make("div", "eg-figures");
    text.appendChild(make("h2", passed ? "pass" : "notyet", passed ? t(lesson.review ? "reviewPassed" : "resultsPassed") : t("resultsNotYet")));
    [["score.accuracy", percent(st.accuracy), percent(need.accuracy), st.accuracy >= need.accuracy],
     ["score.speed", EduGame.number(st.wpm), EduGame.number(need.wpm), st.wpm >= need.wpm]].forEach(function (f, i) {
      var one = make("div"), number = make("b", null, f[1]);
      one.appendChild(make("span", "name", t(f[0])));
      if (i) { number.appendChild(make("small", null, " " + t("score.wpm_unit"))); }
      one.appendChild(number);
      one.appendChild(make("span", f[3] ? "met" : "unmet", t("goal", { goal: f[2] })));
      figures.appendChild(one);
    });
    text.appendChild(figures);
    // The mistakes, by kind, and the keys that went wrong most often
    var kinds = mistakeList(st.count);
    text.appendChild(make("p", "mistakes", kinds ? t("mistakesLine", { list: kinds }) : t("noMistakes")));
    var practise = Object.keys(st.wrongKeys).sort(function (x, y) { return st.wrongKeys[y] - st.wrongKeys[x]; }).slice(0, 3);
    if (practise.length) {
      var line = make("p", "practise", t("keysToPractise") + " ");
      // In a review, each key with the lesson that teaches it (lesson.practise), linked to it on the website
      var site = EduGame.site && EduGame.site(), teaches = lesson.practise || {};
      practise.forEach(function (k, n) {
        if (n) { line.appendChild(document.createTextNode(" ")); }
        line.appendChild(make("kbd", "keycap", keyLabel(k)));
        var from = teaches[k] || teaches[k.toLowerCase()];
        if (!from) { return; }
        var label = t("practiseLesson", { n: parseInt(from.replace(/^\D+/, ""), 10) });     // "03", or "g03" (Gallium)
        var to = site && site.packages.filter(function (p) { return p.config && p.config.lesson === from; })[0];
        var link = to ? make("a", null, label) : make("span", null, label);
        if (to) { link.href = to.url; link.addEventListener("click", function (e) { e.preventDefault(); EduGame.goTo(to.url); }); }
        line.appendChild(document.createTextNode(" ("));
        line.appendChild(link);
        line.appendChild(document.createTextNode(")"));
      });
      text.appendChild(line);
    }
    box.appendChild(text);
    if (passed) {
      var won = make("div", "goal-badge");
      won.appendChild(EduGame.look.badge(true));
      won.appendChild(make("span", null, t("goalReached")));
      box.appendChild(won);
    }
    face(el("resultsLion"), passed ? "won" : "lost");
    // On the website (and the standalone copy), a passed lesson leads on to the next one
    var site = EduGame.site && EduGame.site();
    var next = passed && site && site.next;
    el("nextLessonBtn").hidden = !next;
    el("retryBtn").className = "eg-button" + (next ? "" : " eg-next");
    if (next) { nextLessonUrl = next; }

    stopPractice();   // this attempt is over
    showPage("results");
  }

  // ---------------------------------------------------------------- typing input
  // A hidden text box receives the typing. Using it (not raw key events) means the
  // character is whatever the learner's keyboard layout really produced, and it
  // also lets tablets pop up their on-screen keyboard.
  var capture = el("capture");

  capture.addEventListener("input", function (e) {
    if (composing || e.isComposing) { return; }          // the system is combining a dead key: wait for compositionend
    var typed = capture.value;
    capture.value = "";
    for (var i = 0; i < typed.length; i++) { receiveTyped(typed.charAt(i)); }
  });
  // A dead key on the learner's own keyboard: the system combines it with the next key and gives us the finished
  // character(s) here (e.g. "\u00EA", or "^x" when it could not be combined). They are typed as they are.
  capture.addEventListener("compositionstart", function () { composing = true; });
  capture.addEventListener("compositionend", function (e) {
    composing = false;
    var text = e.data || "";
    capture.value = "";
    osDead = false;
    if (!session || session.finished || locked) { return; }
    for (var i = 0; i < text.length; i++) { handleChar(text.charAt(i)); }
    if (!text) { render(); }                             // cancelled: show the first hint again
  });

  // The Page 3 keyboard follows the real keyboard: numbers and symbols show their shifted form while Shift is
  // held; letters show capitals when Shift is held OR Caps Lock is engaged (both together give lowercase, as
  // on a real keyboard). Hovering with the mouse does nothing here. A warning shows while Caps Lock is on.
  // In AltGr mode, holding AltGr (or Ctrl+Alt, which is how Windows reports it) shows the AltGr layer, and AltGr
  // with Shift shows the AltGr+Shift layer. Caps Lock does not matter then.
  function showShift(e) {
    var shift = !!e.shiftKey, caps = !!(e.getModifierState && e.getModifierState("CapsLock"));
    var alt = altGrOn && !!((e.getModifierState && e.getModifierState("AltGraph")) || (e.ctrlKey && e.altKey));
    setShiftState(el("practiceKeyboard"), shift !== caps, shift, alt ? (shift ? "ags" : "ag") : null);
    if (caps !== capsOn) { capsOn = caps; tell(); }
  }

  capture.addEventListener("keydown", function (e) {
    showShift(e);
    if (e.key === "Dead") {                     // the system is holding a dead key: nothing typed yet, move the hint on
      if (session && !locked && !session.finished) { osDead = true; render(); }
    } else if (e.key === "Backspace" && (pending || osDead)) {
      var wasSystem = osDead;                   // Backspace cancels a waiting dead key
      resetDead();
      if (!wasSystem || !composing) { e.preventDefault(); }   // (let the browser cancel its own composition)
      if (session && !locked) { render(); }
    } else if (e.key === "Backspace") {
      e.preventDefault();                       // never edit the hidden box
      if (session && !locked && session.backspace()) { render(); }
    } else if ((e.key === "Tab" || e.key === "Enter") && practiceVisible()) {
      e.preventDefault();                       // Tab must not leave the typing box, Enter must not press a button
      var symbol = specials[e.key] && specials[e.key].char;     // the symbol used in sentences for this key
      if (symbol) { handleChar(symbol); }
    }
  });
  capture.addEventListener("keyup", showShift);

  // The message over the box says so if the typing box loses focus; clicking the page gives it back.
  function practiceVisible() { return !el("page-practice").hidden; }
  capture.addEventListener("blur", function () {
    resetDead(); composing = false; capture.value = "";
    setShiftState(el("practiceKeyboard"), false, false);
    if (practiceVisible()) { tell(); }
  });
  capture.addEventListener("focus", function () { if (practiceVisible()) { tell(); } });
  document.addEventListener("click", function () { if (practiceVisible() && !optionsOpen()) { capture.focus(); } });

  // ---------------------------------------------------------------- sizes that depend on the window and the lesson
  // Page 3 is worked out once for a lesson, not for a sentence: one letter size, and a box as tall as its longest sentence
  // needs. So the box and the keyboard under it never move or change size between sentences. The box has two lines (four on an
  // upright phone); more only in a lesson whose sentences have more lines of their own (lesson 20's lists, Review #5).
  var LINE = 1.62, PAD = 0.62, SIDE = 0.6;         // the box's line height, and the space over and beside its text (css/style.css), in letter sizes
  function linesOf(text, perLine) {                // how many lines a sentence takes, with whole words
    var lines = 0;
    (text.match(/[^\u21B5]*\u21B5|[^\u21B5]+$/g) || []).forEach(function (part) {
      var at = 0;
      lines++;
      (part.match(/[^ \u21E5]*[ \u21E5]?/g) || []).forEach(function (word) {
        var long = word.length + (/[\u21B5\u21E5]/.test(word) ? 1 : 0);       // (the Tab and Enter symbols are wider)
        if (long > perLine + 1) { lines = Infinity; }                         // (its last space may hang over the edge)
        if (at && at + long > perLine) { lines++; at = 0; }
        at += long;
      });
    });
    return lines;
  }
  function setKey(kb, size) { kb.style.setProperty("--key", Math.max(12, Math.floor(size * 10) / 10) + "px"); }
  function scale() { return parseFloat(getComputedStyle(document.documentElement).fontSize) / 16; }       // the text size (Options), or a big window
  function rows(kb) { return kb.children.length || 5; }

  function layoutPractice(room, upright, low) {
    var box = el("sentence"), page = el("page-practice");
    var longest = [], own = 1;
    lesson.sentenceLists.forEach(function (list) {
      if (!+list.count) { return; }
      list.sentences.forEach(function (s) {
        var plan = TT.parseChanges(s);
        plan.stages.forEach(function (st) { longest.push(st.target); });
        own = Math.max(own, plan.text.replace(/\u21B5$/, "").split("\u21B5").length);
      });
    });
    var probe = make("span", "ch", "m");
    probe.style.cssText = "position:absolute;visibility:hidden";
    box.appendChild(probe);
    var lines = Math.max(upright ? 4 : 2, own);
    var size = Math.min((upright || low ? 28 : 56) * scale(), room * (own > 2 ? 0.5 : 0.4) / (LINE * lines + PAD)), least = upright || low ? 16 : 20;
    function fits() {
      // (measured at this size: some computers round each letter to a whole number of pixels)
      probe.style.fontSize = size + "px";
      var letter = probe.getBoundingClientRect().width || size * 0.6;
      var perLine = Math.floor((box.clientWidth - 1 - 2 * SIDE * size) / letter);
      return longest.every(function (s) { return linesOf(s, perLine) <= lines; });
    }
    while (size > least && !fits()) { size -= 0.5; }
    box.removeChild(probe);
    box.style.fontSize = size + "px";
    box.style.height = Math.ceil(size * (LINE * lines + PAD)) + "px";
    page.style.minHeight = Math.max(0, room) + "px";
    var kb = el("practiceKeyboard");
    if (!kb.hidden) {
      var gap = parseFloat(getComputedStyle(page).rowGap) || 0;
      var left = room - el("strip").offsetHeight - page.querySelector(".say").offsetHeight - 2 * gap - 6;
      setKey(kb, Math.min(el("practiceDeck").clientWidth / 15 - 4, left / rows(kb) / 1.12 - 4, 58 * scale()));
    }
    keepInView();
    fitMessage();
  }

  function layoutTouch() {
    var kb = document.querySelector("#touchBody .intro-kb"), beside = document.querySelector("#touchBody .beside");
    if (!kb || !beside.clientWidth) { return; }
    // A row with no key showing takes no room. Without the keys at the ends, the letters are 11 keys wide, not 15
    var whole = false;
    [].forEach.call(kb.children, function (row) {
      row.style.display = row.querySelector(".key:not(.off)") ? "" : "none";
      if (row.querySelector(".key.shift:not(.off), .key.caps:not(.off)")) { whole = true; }
    });
    var across = whole ? 15 : 11, size = Math.min(beside.clientWidth / across - 3, 54 * scale());
    setKey(kb, size);
    introHolder.style.marginLeft = (beside.clientWidth - across * (size + 3)) / 2 - (whole ? 0 : 1.45 * (size + 3)) + "px";
    drawIntroHands();
  }

  function layoutKeys(room, wide) {
    var kb = el("keysKeyboard"), deck = el("keysDeck"), size = deck.clientWidth / 15 - 4;
    if (wide) {                                     // as big as the window has room for under the bubble
      setKey(kb, 12);
      size = Math.min(size, (room - document.querySelector("#page-keys .say").offsetHeight - 18) / rows(kb) / 1.12 - 4);
      size = Math.max(size, 26);
    }
    setKey(kb, Math.min(size, 58 * scale()));
  }

  function layout() {
    var shown = currentPage(), page = el("page-" + shown);
    if (page.hidden) { return; }
    var width = document.documentElement.clientWidth, height = document.documentElement.clientHeight, upright = width < 600, low = height <= 480, wide = width >= 1000;
    var top = 0;
    for (var node = page; node; node = node.offsetParent) { top += node.offsetTop; }
    var room = Math.floor(height - top - parseFloat(getComputedStyle(page.parentNode).paddingBottom));
    if (shown === "practice") { if (session) { layoutPractice(room, upright, low); } return; }
    page.style.minHeight = upright || low ? "" : Math.max(0, room) + "px";       // (in the middle of the window)
    if (shown === "touch") { layoutTouch(); }
    if (shown === "keys") { layoutKeys(room, wide); }
  }
  window.addEventListener("resize", layout);
  if (window.ResizeObserver) { new ResizeObserver(layout).observe(document.querySelector("header.eg-header") || document.body); }   // (its pictures loaded, or a long title)
  document.addEventListener("edugame:textsizechange", layout);
  if (document.fonts && document.fonts.ready) { document.fonts.ready.then(layout); }
  // The typing font's letters may be wider than the device's own: get it now, not with the first sentence, and measure again
  // once it's here, so that the box always has room for the whole sentence.
  if (document.fonts && document.fonts.load) {
    var typing = getComputedStyle(el("sentence")).fontFamily;
    Promise.all(["400 20px ", "700 20px "].map(function (f) { return document.fonts.load(f + typing, "abc"); })).then(layout, function () {});
    if (document.fonts.addEventListener) { document.fonts.addEventListener("loadingdone", layout); }
  }

  // ---------------------------------------------------------------- another language (Options)
  // The Options button and panel are the Edugame Kit's (appearance, language, and the skin tone from prefs.js).
  // A new language means another keyboard and another edition of the lesson: they are loaded, and the page the
  // learner was on is drawn again in the new language (an attempt in progress is stopped: back to Page 2).
  function currentPage() {
    var shown = "keys";
    ["touch", "keys", "practice", "results"].forEach(function (p) { if (!el("page-" + p).hidden) { shown = p; } });
    return shown;
  }
  EduGame.on("languagechange", function (e) {
    var page = currentPage();
    TT.load(e.language, function (joined) {
      if (!joined) { return; }
      setLanguage(joined);
      TT.progress.setLesson(lesson.id);              // each edition has its own scoreboard
      if (page === "touch" && hasTouchPage()) { showTouchPage(); } else { showKeysPage(); }
    });
  });
  // ---------------------------------------------------------------- buttons and start up
  el("touchNext").addEventListener("click", showKeysPage);
  el("keysBack").addEventListener("click", showTouchPage);
  el("startBtn").addEventListener("click", startPractice);
  el("practiceBack").addEventListener("click", showKeysPage);   // back to Page 2
  el("retryBtn").addEventListener("click", startPractice);
  var nextLessonUrl = null;
  el("nextLessonBtn").addEventListener("click", function () { if (nextLessonUrl) { EduGame.goTo(nextLessonUrl); } });
  el("resultsBack").addEventListener("click", showKeysPage);

  setLanguage(TT.firstLanguage);
  TT.progress.init(lesson.id).then(function () {
    if (hasTouchPage()) { showTouchPage(); } else { showKeysPage(); }
  });
})();
