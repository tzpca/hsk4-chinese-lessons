/* Global vocabulary search across all levels.
   data/search-index.json is fetched only when the learner first focuses or uses search. */
(function () {
  "use strict";

  var LIMIT = 50;
  var INDEX_URL = "data/search-index.json";
  var indexPromise = null;
  var prepared = null;
  var uid = 0;

  function el(tag, attrs) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        var v = attrs[k];
        if (v === null || v === undefined || v === false) return;
        node.setAttribute(k, v === true ? "" : String(v));
      });
    }
    for (var i = 2; i < arguments.length; i++) {
      var c = arguments[i];
      if (c === null || c === undefined || c === false) continue;
      if (c instanceof Node) node.appendChild(c);
      else node.appendChild(document.createTextNode(String(c)));
    }
    return node;
  }

  function lower(s) {
    return String(s || "").normalize("NFC").toLowerCase().trim();
  }

  function stripTones(s) {
    return lower(s).normalize("NFD").replace(/[\u0304\u0301\u030c\u0300]/g, "").normalize("NFC");
  }

  function hasToneMark(s) {
    return /[\u0304\u0301\u030c\u0300]/.test(lower(s).normalize("NFD"));
  }

  function compact(s) {
    return String(s || "").toLowerCase()
      .replace(/u:|v:/g, "v")
      .replace(/[\s'’‘\-·.…⋯]/g, "");
  }

  function variants(s) {
    var base = compact(s);
    var list = [base];
    [base.replace(/ü/g, "v"), base.replace(/ü/g, "u")].forEach(function (v) {
      if (list.indexOf(v) === -1) list.push(v);
    });
    return list;
  }

  function prepare(items) {
    return items.map(function (item) {
      return {
        item: item,
        hanzi: String(item.hanzi || ""),
        toned: variants(item.pinyin),
        plain: variants(item.plain),
        numbered: variants(item.numbered).concat(
          item.numbered.indexOf("v") !== -1 ? [item.numbered.replace(/v/g, "ü"), item.numbered.replace(/v/g, "u")] : []
        ),
        english: [lower(item.meaning), lower(item.sense || "")].filter(Boolean)
      };
    });
  }

  function escapeRegExp(s) {
    return s.replace(/[.*+?^$()|[\]\\{}]/g, "\\$&");
  }

  function any(list, fn) {
    for (var i = 0; i < list.length; i++) if (fn(list[i])) return true;
    return false;
  }

  /* Rank 1 is best; 0 means no match. */
  function rank(entry, q) {
    if (entry.hanzi === q.text) return 1;
    var py = q.pinyin ? (q.mode === "toned" ? entry.toned : q.mode === "numbered" ? entry.numbered : entry.plain) : [];
    if (any(py, function (p) { return p === q.pinyin; })) return 2;
    if (entry.hanzi.indexOf(q.text) === 0) return 3;
    if (any(py, function (p) { return p.indexOf(q.pinyin) === 0; })) return 3;
    if (any(entry.english, function (e) { return q.whole.test(e); })) return 4;
    if (entry.hanzi.indexOf(q.text) !== -1) return 5;
    if (any(py, function (p) { return p.indexOf(q.pinyin) !== -1; })) return 5;
    if (any(entry.english, function (e) { return e.indexOf(q.english) !== -1; })) return 6;
    return 0;
  }

  function makeQuery(text) {
    var t = lower(text);
    var mode = hasToneMark(t) ? "toned" : /[0-9]/.test(t) ? "numbered" : "plain";
    var pinyin = "";
    if (!/\p{Script=Han}/u.test(t)) {
      pinyin = compact(mode === "plain" ? stripTones(t) : t);
    }
    var english = t.replace(/\s+/g, " ");
    return {
      text: t,
      mode: mode,
      pinyin: pinyin,
      english: english,
      whole: new RegExp("(^|[^\\p{L}\\p{N}])" + escapeRegExp(english) + "($|[^\\p{L}\\p{N}])", "u")
    };
  }

  function compareItems(a, b) {
    return a.rank - b.rank ||
      Number(a.item.level) - Number(b.item.level) ||
      Number(a.item.chapter) - Number(b.item.chapter) ||
      Number(a.item.index) - Number(b.item.index);
  }

  function search(items, text, level) {
    var t = String(text || "").trim();
    if (!t) return [];
    var q = makeQuery(t);
    /* Accept an erhua tone written after the r (nar4) as well as before it (na4r). */
    var alt = q.mode === "numbered" && /r[1-4]/.test(q.pinyin)
      ? makeQuery(q.pinyin.replace(/r([1-4])/g, "$1r")) : null;
    var results = [];
    for (var i = 0; i < items.length; i++) {
      var e = items[i];
      if (level && level !== "all" && String(e.item.level) !== String(level)) continue;
      var r = rank(e, q);
      if (alt) {
        var r2 = rank(e, alt);
        if (r2 && (!r || r2 < r)) r = r2;
      }
      if (r) results.push({ item: e.item, rank: r });
    }
    results.sort(compareItems);
    return results;
  }

  function loadIndex() {
    if (!indexPromise) {
      indexPromise = fetch(INDEX_URL, { cache: "no-cache" }).then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      }).then(function (data) {
        if (!data || !Array.isArray(data.items)) throw new Error("Invalid search index");
        prepared = prepare(data.items);
        return prepared;
      }).catch(function (err) {
        indexPromise = null; /* allow another attempt */
        throw err;
      });
    }
    return indexPromise;
  }

  function audioReady() {
    if (window.ChineseAudio && typeof window.ChineseAudio.ready === "function") {
      return window.ChineseAudio.ready();
    }
    return Promise.resolve(null);
  }

  function activate() {
    var p = loadIndex();
    p.catch(function () { /* reported when rendering */ });
    audioReady();
    return p;
  }

  function stopAudio() {
    if (window.ChineseAudio && typeof window.ChineseAudio.stop === "function") window.ChineseAudio.stop();
  }

  function resultUrl(item) {
    return "lesson.html?level=" + encodeURIComponent(item.level) +
      "&chapter=" + encodeURIComponent(item.chapter) + "#" + encodeURIComponent(item.anchor);
  }

  /* Build the shared search controls inside a container. */
  function createSearch(container, prefix, options) {
    options = options || {};
    var id = prefix + "-" + (++uid);
    var level = "all";
    var renderToken = 0;

    var input = el("input", {
      type: "search", id: id + "-input", class: "search-input",
      placeholder: "Search hanzi, pinyin or English",
      autocomplete: "off", autocapitalize: "off", spellcheck: "false", enterkeyhint: "search"
    });
    var label = el("label", { class: "visually-hidden search-label", for: id + "-input" }, "Search vocabulary");
    var clear = el("button", { type: "button", class: "search-clear", "aria-label": "Clear search" }, "Clear");
    clear.hidden = true;
    var filters = el("div", { class: "search-filters", role: "group", "aria-label": "Filter by level" });
    var status = el("p", { class: "search-status", role: "status", "aria-live": "polite" });
    var list = el("ul", { class: "search-results" });
    var panel = el("div", { class: "search-output", hidden: true }, status, list);

    [["all", "All"], ["1", "L1"], ["2", "L2"], ["3", "L3"], ["4", "L4"]].forEach(function (f) {
      var b = el("button", {
        type: "button", class: "search-filter", "data-level": f[0],
        "aria-pressed": f[0] === "all" ? "true" : "false",
        "aria-label": f[0] === "all" ? "All levels" : "Level " + f[0]
      }, f[1]);
      b.addEventListener("click", function () {
        level = f[0];
        Array.prototype.forEach.call(filters.children, function (other) {
          other.setAttribute("aria-pressed", other === b ? "true" : "false");
        });
        render();
      });
      filters.appendChild(b);
    });

    function row(item) {
      var link = el("a", { class: "search-result-link", href: resultUrl(item) },
        el("span", { class: "search-result-head" },
          el("span", { class: "search-result-hanzi", lang: "zh-Hans" }, item.hanzi),
          el("span", { class: "search-result-pinyin" }, item.pinyin),
          el("span", { class: "search-result-badge" }, "Level " + item.level + " · Ch " + item.chapter)),
        el("span", { class: "search-result-meaning" }, item.meaning));
      link.addEventListener("click", function (e) {
        if (options.onNavigate) options.onNavigate(e, link);
      });
      var li = el("li", { class: "search-result-item", "data-level": item.level }, link);
      if (window.ChineseAudio && typeof window.ChineseAudio.createButton === "function") {
        var play = window.ChineseAudio.createButton(item.hanzi, item.pinyin);
        if (play) li.appendChild(play);
      }
      return li;
    }

    function render() {
      var token = ++renderToken;
      var text = input.value.trim();
      clear.hidden = !input.value;
      if (list.querySelector(".audio-btn.is-playing")) stopAudio();
      if (!text) {
        panel.hidden = true;
        status.textContent = "";
        list.replaceChildren();
        return;
      }
      panel.hidden = false;
      status.textContent = "Searching…";
      Promise.all([activate(), audioReady()]).then(function (loaded) {
        if (token !== renderToken) return;
        var results = search(loaded[0], text, level);
        var frag = document.createDocumentFragment();
        results.slice(0, LIMIT).forEach(function (r) { frag.appendChild(row(r.item)); });
        list.replaceChildren(frag);
        if (!results.length) status.textContent = "No matching words found";
        else if (results.length > LIMIT) status.textContent = "Showing " + LIMIT + " of " + results.length + " matches";
        else status.textContent = results.length + (results.length === 1 ? " match" : " matches");
        list.scrollTop = 0;
      }).catch(function () {
        if (token !== renderToken) return;
        list.replaceChildren();
        status.textContent = "Could not load search. Please try again.";
      });
    }

    input.addEventListener("focus", function () { activate(); });
    input.addEventListener("input", render);
    input.addEventListener("search", function () {
      if (!input.value && !panel.hidden) render();
    });
    clear.addEventListener("click", function () {
      input.value = "";
      render();
      input.focus();
    });

    container.appendChild(label);
    container.appendChild(el("div", { class: "search-bar" }, input, clear));
    container.appendChild(filters);
    container.appendChild(panel);
    return { input: input, render: render };
  }

  function isEditable(t) {
    if (!(t instanceof Element)) return false;
    return !!t.closest("input, textarea, select, [contenteditable]:not([contenteditable='false'])") || t.isContentEditable;
  }

  function initDialog(inline) {
    var toggle = document.getElementById("search-toggle");
    var overlay = null;
    var dialog = null;
    var control = null;
    var isOpen = false;
    var previousFocus = null;
    var inertNodes = [];

    function close(restore) {
      if (!isOpen) return;
      isOpen = false;
      stopAudio();
      overlay.hidden = true;
      toggle.setAttribute("aria-expanded", "false");
      document.documentElement.classList.remove("search-open");
      inertNodes.forEach(function (n) { n.removeAttribute("inert"); });
      inertNodes = [];
      if (restore !== false) {
        var target = previousFocus && document.contains(previousFocus) && previousFocus !== document.body ? previousFocus : toggle;
        try { target.focus({ preventScroll: true }); } catch (e) { target.focus(); }
      }
    }

    function navigate(e, link) {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      var url = new URL(link.href, window.location.href);
      var same = url.pathname === window.location.pathname && url.search === window.location.search;
      close(false);
      if (same) {
        e.preventDefault();
        var target = document.getElementById(decodeURIComponent(url.hash.slice(1)));
        if (window.location.hash !== url.hash) window.history.pushState(null, "", url.hash);
        if (target) {
          target.scrollIntoView();
          target.setAttribute("tabindex", "-1");
          target.focus({ preventScroll: true });
        }
      }
    }

    function build() {
      var closeBtn = el("button", { type: "button", class: "search-close", "aria-label": "Close search" }, "×");
      closeBtn.addEventListener("click", function () { close(true); });
      dialog = el("div", {
        class: "search-dialog", id: "search-dialog", role: "dialog",
        "aria-modal": "true", "aria-labelledby": "search-dialog-title"
      });
      dialog.appendChild(el("div", { class: "search-dialog-head" },
        el("h2", { id: "search-dialog-title" }, "Search vocabulary"), closeBtn));
      var body = el("div", { class: "search-dialog-body" });
      dialog.appendChild(body);
      control = createSearch(body, "search-dialog", { onNavigate: navigate });
      overlay = el("div", { class: "search-overlay", hidden: true }, dialog);
      overlay.addEventListener("click", function (e) {
        if (e.target === overlay) close(true);
      });
      document.body.appendChild(overlay);
    }

    function open() {
      if (!toggle || isOpen) return;
      if (!overlay) build();
      previousFocus = document.activeElement;
      var native = document.fullscreenElement || document.webkitFullscreenElement;
      var parent = native || document.body;
      if (overlay.parentNode !== parent) parent.appendChild(overlay);
      isOpen = true;
      overlay.hidden = false;
      toggle.setAttribute("aria-expanded", "true");
      document.documentElement.classList.add("search-open");
      Array.prototype.forEach.call(parent.children, function (n) {
        if (n !== overlay && n.tagName !== "SCRIPT" && !n.hasAttribute("inert")) {
          n.setAttribute("inert", "");
          inertNodes.push(n);
        }
      });
      activate();
      control.input.focus();
      control.input.select();
    }

    if (toggle) {
      toggle.hidden = false;
      toggle.setAttribute("aria-controls", "search-dialog");
      toggle.setAttribute("aria-label", "Search vocabulary");
      toggle.setAttribute("title", "Search vocabulary (press /)");
      toggle.addEventListener("click", open);
    }

    window.addEventListener("keydown", function (e) {
      if (isOpen) {
        if (e.key === "Escape" || e.key === "Esc") {
          if (e.isComposing) return;
          e.preventDefault();
          e.stopImmediatePropagation();
          close(true);
          return;
        }
        if (e.key === "Tab") {
          var focusable = Array.prototype.filter.call(
            dialog.querySelectorAll("a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex='-1'])"),
            function (n) { return n.getClientRects().length > 0; });
          if (!focusable.length) return;
          var first = focusable[0];
          var last = focusable[focusable.length - 1];
          if (e.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) {
            e.preventDefault();
            last.focus();
          } else if (!e.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) {
            e.preventDefault();
            first.focus();
          }
        }
        return;
      }
      if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey || e.isComposing || e.defaultPrevented) return;
      if (isEditable(e.target)) return;
      if (toggle) {
        e.preventDefault();
        open();
      } else if (inline) {
        e.preventDefault();
        inline.input.focus();
      }
    }, true);
  }

  function init() {
    var section = document.getElementById("search-section");
    var inline = section ? createSearch(section, "search") : null;
    initDialog(inline);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
