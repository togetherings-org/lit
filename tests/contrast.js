/*
  contrast.js - finds text that's hard to read, and buttons that are hard to see, on the page as it is now.
  tests/e2e_browser.py runs it on every page of every lesson and on the menu, in the light and the dark theme.

  It's a function: () => ["#timer \"0:00\": #a5adb7 on #fffdf7, 2.2:1", ...], empty when everything is fine:

  * text (and marks drawn with CSS, like ✓) at least 4.5:1 against what's behind it
  * buttons, links drawn as buttons, and boxes to choose in: their edge or their fill at least 3:1 against the page

  Unlike "edugame check", which reads the CSS files, it sees what the learner sees: a colour a word gets from the
  thing it's in, and what "opacity" does to it. It leaves out disabled buttons, and it can't see pictures: the hands
  drawn over Page 1's keyboard cover some of its keys.
*/
() => {
  const TEXT = 4.5, EDGE = 3;

  function colour(css) {                                       // "rgba(1, 2, 3, .5)" -> [1, 2, 3, .5]
    const n = (css.match(/[\d.]+/g) || [0, 0, 0, 0]).map(Number);
    return n.length < 4 ? n.concat(1) : n;
  }
  const over = (top, under, alpha) => [0, 1, 2].map(i => top[i] * alpha + under[i] * (1 - alpha));
  function luminance(c) {
    const [r, g, b] = c.map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  function ratio(a, b) {
    const x = luminance(a), y = luminance(b);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  }
  const hex = c => "#" + c.map(v => Math.round(v).toString(16).padStart(2, "0")).join("");
  const drawn = style => style.content !== "none" && style.content !== "normal";
  const words = style => drawn(style) ? style.content.replace(/^"|"$/g, "").trim() : "";

  // Buttons and cards have a gradient from top to bottom. The page is checked twice: with each one's first colour, and
  // with its last.
  let pick = "first";
  // The fills an element puts behind its words: its own, and any layer it draws with ::before and ::after (the tall Enter key)
  function fills(el) {
    const layers = [getComputedStyle(el)];
    ["::before", "::after"].forEach(p => {
      const s = getComputedStyle(el, p);
      if (drawn(s) && !words(s) && s.position === "absolute") { layers.push(s); }
    });
    return layers.map(s => {
      const stops = (s.backgroundImage.match(/gradient\(.*\)/) || [""])[0].match(/rgba?\([^)]*\)/g);
      return stops ? colour(stops[pick === "first" ? 0 : stops.length - 1]) : colour(s.backgroundColor);
    });
  }
  // [the words' colour, the colour behind them], with every see-through layer between them and the page
  function seen(el, ink) {
    const chain = [];
    for (let e = el; e; e = e.parentElement) { chain.unshift(e); }
    const canvas = getComputedStyle(document.documentElement).colorScheme.includes("dark") ? [18, 18, 18] : [255, 255, 255];
    return (function layer(i, under) {
      if (i === chain.length) { return [over(ink, under, ink[3]), under]; }
      const behind = fills(chain[i]).reduce((c, fill) => over(fill, c, fill[3]), under);
      const solid = +getComputedStyle(chain[i]).opacity;
      return layer(i + 1, behind).map(c => over(c, under, solid));
    })(0, canvas);
  }
  function shown(el) {
    const box = el.getBoundingClientRect(), style = getComputedStyle(el);
    if (box.width < 2 || box.height < 2 || style.visibility !== "visible") { return false; }
    for (let e = el; e; e = e.parentElement) { if (+getComputedStyle(e).opacity === 0) { return false; } }
    return !el.closest(":disabled");
  }
  function name(el) {
    const part = e => e.tagName.toLowerCase() + (e.id ? "#" + e.id : "") +
      String(e.getAttribute("class") || "").trim().split(/\s+/).filter(Boolean).map(c => "." + c).join("");
    return (el.parentElement && !el.id ? part(el.parentElement) + " > " : "") + part(el);
  }

  const notes = new Set();
  function check(what, text, pair, needed) {
    const r = ratio(pair[0], pair[1]);
    if (r < needed) { notes.add(what + ' "' + text.slice(0, 30) + '": ' + hex(pair[0]) + " on " + hex(pair[1]) + ", " + r.toFixed(2) + ":1"); }
  }

  const look = () => document.body.querySelectorAll("*").forEach(el => {
    if (/^(SCRIPT|STYLE|NOSCRIPT|OPTION)$/.test(el.tagName) || !shown(el)) { return; }
    const style = getComputedStyle(el), inPicture = el instanceof SVGElement;
    const text = [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.data).join(" ").trim();
    if (text && (!inPicture || el instanceof SVGTextContentElement)) {
      const key = inPicture && el.parentElement.querySelector(".top");         // a new key drawn over a finger, on Page 2
      check(name(el), text, key ? [colour(style.fill), colour(getComputedStyle(key).fill)].map(c => c.slice(0, 3))
        : seen(el, colour(inPicture ? style.fill : style.color)), TEXT);
    }
    if (inPicture) { return; }
    ["::before", "::after"].forEach(p => {
      const s = getComputedStyle(el, p), mark = words(s);
      // (a mark that's placed outside its element, like ⇄ between two swapped letters, is on what's behind the element)
      if (mark) { check(name(el) + p, mark, seen(s.position === "absolute" ? el.parentElement : el, colour(s.color)), TEXT); }
    });
    if (el.matches("button, select, textarea, input:not([type=radio]):not([type=checkbox]):not([type=hidden])") && el.parentElement) {
      const edge = colour(parseFloat(style.borderTopWidth) ? style.borderTopColor : "rgba(0, 0, 0, 0)");
      const page = seen(el.parentElement, edge), fill = seen(el, [0, 0, 0, 0])[1];
      const best = ratio(page[0], page[1]) > ratio(fill, page[1]) ? page[0] : fill;
      check(name(el) + " (its edge)", el.textContent.trim() || el.id, [best, page[1]], EDGE);
    }
  });
  look();
  pick = "last";
  look();
  return [...notes];
}
