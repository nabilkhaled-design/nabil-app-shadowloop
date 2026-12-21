/* ShadowLoop - the mistakes list.
   Every word the recogniser misses is kept on this device, between sessions.
   A word leaves the list after two correct attempts in a row. */
(function () {
  "use strict";

  var KEY = "shadowloop.mistakes.v1";

  function read() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return {};
      var o = JSON.parse(raw);
      return o && typeof o === "object" ? o : {};
    } catch (e) { return {}; }
  }

  function write(o) {
    try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {}
  }

  /* marks: array of 1 / 0.6 / 0 for each target word, words: the sentence words */
  function record(words, marks) {
    var store = read();
    var changed = false;
    words.forEach(function (w, i) {
      var mark = marks[i] === undefined ? 0 : marks[i];
      var key = String(w || "").toLowerCase();
      if (!key) return;
      var exists = !!store[key];

      if (mark >= 0.85) {
        if (!exists) return; // a word he said right is never added
        store[key].streak = (store[key].streak || 0) + 1;
        changed = true;
        if (store[key].streak >= 2) { delete store[key]; }
        return;
      }

      // grammatical words are not worth drilling on their own
      if (window.Stress && window.Stress.isWeak(key)) return;
      if (key.length < 3) return;

      var entry = store[key] || { w: w, misses: 0, streak: 0 };
      entry.misses = (entry.misses || 0) + 1;
      entry.streak = 0;
      entry.at = Date.now();
      store[key] = entry;
      changed = true;
    });
    if (changed) write(store);
    return list();
  }

  function list() {
    var store = read();
    return Object.keys(store).map(function (k) {
      return store[k];
    }).sort(function (a, b) { return (b.misses || 0) - (a.misses || 0); });
  }

  function clear() { write({}); }

  /* Build the drill: for each missed word, use a dictionary example that
     contains it, otherwise the word on its own. */
  function drill() {
    var words = list();
    var sentences = [];
    words.forEach(function (e) {
      var entry = window.lookupWord ? window.lookupWord(e.w) : null;
      var line = null;
      if (entry && entry.example && entry.example.toLowerCase().indexOf(e.w.toLowerCase()) > -1) line = entry.example;
      if (!line) line = e.w.charAt(0).toUpperCase() + e.w.slice(1) + ".";
      if (sentences.indexOf(line) === -1) sentences.push(line);
    });
    return sentences.slice(0, 12);
  }

  window.Mistakes = { record: record, list: list, clear: clear, drill: drill };
})();
