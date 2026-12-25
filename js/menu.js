/*
  menu.js - the menu of lessons (menu.html), on the website and in the standalone copy.

  EduGame.site() (the Edugame Kit) lists the lessons in this page's language, each with its title, description,
  address and config (config.lesson: "03"). Each lesson is one button: the whole card opens it. A passed lesson is green,
  with the badge and its best result; the first lesson not passed yet is gold, as the next one. Every lesson stays open.
  The little white keys on a card are the ones it teaches (js/lesson-keys.js). The lessons are in groups, each ending with
  its review (config.review), which names the group, has a star for its number, and takes a whole row.

  Results come from the helper (EduGame.ready().results): one board per lesson edition, named "<language>-<NN>" after
  the lesson file's language ("en-03" for en and en-GB, "es-01" for es-la). A lesson whose keys sit in other places on
  another keyboard has an edition of its own for it, listed in its package's config.editions (["en-GB"]), with its own
  board ("en-gb-18"): passing it on one keyboard doesn't pass it on the other. tests/check_lessons.js checks that rule.
*/
(function () {
  var t = EduGame.t;
  var site = EduGame.site();
  var results = {};

  function el(id) { return document.getElementById(id); }
  function make(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) { e.className = cls; }
    if (text != null) { e.textContent = text; }
    return e;
  }

  function board(pkg) {
    var code = site.language.toLowerCase();
    var own = (pkg.config.editions || []).some(function (e) { return e.toLowerCase() === code; });
    return (own ? code : code.split("-")[0]) + "-" + pkg.config.lesson;
  }

  // "Lit 3: Reaching up: E and I" -> "Reaching up: E and I" (the number is in the circle); "Lit Gallium 3: ..." too (and "LIT ...", the old name)
  function shortTitle(title) {
    var s = title.replace(/^Lit\s+(?:[A-Za-z]+\s+)?\d+\s*:\s*/i, "");
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  // The keys a lesson teaches, for its card: this keyboard's own edition, or its language's (as the board above)
  function keysOf(pkg) {
    var editions = TT.lessonKeys[pkg.config.lesson] || {}, code = site.language.toLowerCase();
    return editions[code] || editions[code.split("-")[0]] || [];
  }

  function card(pkg, isNext) {
    var review = !!pkg.config.review;
    var n = review ? null : parseInt(pkg.config.lesson.replace(/^\D+/, ""), 10);    // "03", or "g03" (Gallium)
    var best = results[board(pkg)];
    var b = make("button", "lesson" + (review ? " review" : "") + (best ? " passed" : "") + (isNext ? " next" : ""));
    b.type = "button";
    b.setAttribute("data-lesson", pkg.id);
    var text = make("span", "text");
    var name = make("span", "name", review ? pkg.title.replace(/^Lit\s+(?:Gallium\s+)?/i, "") : (best ? n + ". " : "") + shortTitle(pkg.title));
    text.appendChild(name);
    if (best) {
      text.appendChild(make("span", "best", t("menuBest", { acc: EduGame.number(best.acc), wpm: EduGame.number(best.wpm) })));
    } else {
      text.appendChild(make("span", "about", pkg.description));
      if (isNext) {
        name.appendChild(document.createTextNode(" "));
        name.appendChild(make("span", "eg-tag", t("menuNext")));
      }
    }
    var num = make("span", "num", best ? "" : (review ? "\u2605" : String(n)));
    num.setAttribute("aria-hidden", "true");
    if (best) { num.appendChild(EduGame.look.badge()); }
    b.appendChild(num);
    b.appendChild(text);
    var keys = review ? [] : keysOf(pkg);
    if (keys.length) {
      var row = make("span", "keys");
      row.setAttribute("aria-hidden", "true");        // (the title and the description say them)
      keys.forEach(function (k) { row.appendChild(make("i", null, k)); });
      b.appendChild(row);
    }
    b.addEventListener("click", function () { EduGame.goTo(pkg.url); });
    return b;
  }

  function render() {
    var list = el("lessonList");
    while (list.firstChild) { list.removeChild(list.firstChild); }
    var next = site.packages.filter(function (p) { return !results[board(p)]; })[0], groups = [[]];
    site.packages.forEach(function (pkg) {
      groups[groups.length - 1].push(pkg);
      if (pkg.config.review) { groups.push([]); }
    });
    groups.filter(function (g) { return g.length; }).forEach(function (group) {
      var box = make("div", "group"), last = group[group.length - 1], ul = make("ul", "lessons");
      if (last.config.review) {
        // "Lit Review #2: The top row" names the group: "The top row", with a key for each of its lessons and the review
        var head = make("div", "group-top"), done = group.filter(function (p) { return results[board(p)]; }).length;
        head.appendChild(make("h3", null, last.title.replace(/^[^:]*:\s*/, "")));
        head.appendChild(EduGame.look.progress(done, group.length));
        head.appendChild(make("span", "only-heard", t("menuPassed", { n: done, total: group.length })));
        box.appendChild(head);
      }
      group.forEach(function (pkg) {
        var li = make("li", pkg.config.review ? "review" : null);
        li.appendChild(card(pkg, pkg === next));
        ul.appendChild(li);
      });
      box.appendChild(ul);
      list.appendChild(box);
    });
    // Reviews aren't lessons: "3 of 16 passed" counts lessons only
    var lessons = site.packages.filter(function (p) { return !p.config.review; });
    var done = lessons.filter(function (p) { return results[board(p)]; }).length;
    el("menuSummary").textContent = t("menuPassed", { n: done, total: lessons.length });

    // Other languages with more lessons than this one. A keyboard with lessons of its own (Gallium:
    // separate_languages in edugame.json) is never suggested for another keyboard's lessons, or the other way round.
    var mine = site.languages.filter(function (l) { return l.code === site.language; })[0] || {};
    var more = site.languages.filter(function (l) {
      return l.packages > site.packages.length && !l.separate && !mine.separate;
    });
    el("moreNote").hidden = !more.length;
    el("moreNote").textContent = t("menuMore", { names: more.map(function (l) { return l.name; }).join(", ") });
  }


  if (!site) {   // opened from a lesson's zip, where there is no menu
    el("lessonList").appendChild(make("p", null, "This page is only for the website."));
    return;
  }
  EduGame.look.face(el("menuLion"), "waiting", true);
  EduGame.ready().then(function (info) {
    results = info.results || {};
    render();
  });
})();
