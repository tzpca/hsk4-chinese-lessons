/* Sitewide pinyin on/off toggle.
   Loaded in <head> without defer so the stored choice is applied to <html> before the
   body is parsed and before any lesson content is rendered (no flash of hidden pinyin).
   The choice is stored in localStorage under "chinese-lessons.pinyin" ("on" | "off"). */
(function () {
  "use strict";

  var KEY = "chinese-lessons.pinyin";
  var OFF_CLASS = "pinyin-off";
  var root = document.documentElement;

  function readStored() {
    try {
      return window.localStorage.getItem(KEY) === "off" ? "off" : "on";
    } catch (e) {
      return "on"; /* storage unavailable: default to on */
    }
  }

  function writeStored(value) {
    try {
      window.localStorage.setItem(KEY, value);
    } catch (e) {
      /* storage unavailable: the toggle still works for this page */
    }
  }

  var state = readStored();

  function isOn() {
    return state === "on";
  }

  function applyRootClass() {
    if (isOn()) root.classList.remove(OFF_CLASS);
    else root.classList.add(OFF_CLASS);
  }

  applyRootClass();

  /* Word-menu chips: drop the pinyin from the accessible name while pinyin is off. */
  function updateTocLabels() {
    var links = document.querySelectorAll(".toc-grid a[aria-label]");
    Array.prototype.forEach.call(links, function (a) {
      var full = a.getAttribute("data-label-pinyin");
      if (full === null) {
        full = a.getAttribute("aria-label");
        a.setAttribute("data-label-pinyin", full);
      }
      if (isOn()) {
        a.setAttribute("aria-label", full);
        return;
      }
      var pyEl = a.querySelector(".toc-py");
      var py = pyEl ? pyEl.textContent.trim() : "";
      var label = full;
      if (py) {
        var at = full.indexOf(" " + py);
        if (at !== -1) label = full.slice(0, at) + full.slice(at + py.length + 1);
      }
      a.setAttribute("aria-label", label);
    });
  }

  function updateButton(btn) {
    btn.textContent = isOn() ? "Pinyin on" : "Pinyin off";
    btn.setAttribute("aria-pressed", isOn() ? "true" : "false");
  }

  function setup() {
    var btn = document.getElementById("pinyin-toggle");
    if (btn) {
      updateButton(btn);
      btn.hidden = false;
      btn.addEventListener("click", function () {
        state = isOn() ? "off" : "on";
        writeStored(state);
        applyRootClass();
        updateButton(btn);
        updateTocLabels();
      });
    }
    updateTocLabels();

    /* Lesson content is rendered asynchronously; refresh labels when it appears. */
    if (window.MutationObserver) {
      var observer = new MutationObserver(function () {
        updateTocLabels();
      });
      observer.observe(document.body, { childList: true, subtree: true });
    }

    /* Another tab changed the choice: follow it. */
    window.addEventListener("storage", function (e) {
      if (e.key !== KEY && e.key !== null) return;
      state = readStored();
      applyRootClass();
      if (btn) updateButton(btn);
      updateTocLabels();
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", setup);
  } else {
    setup();
  }
})();
