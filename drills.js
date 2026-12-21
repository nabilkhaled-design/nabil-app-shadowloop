/* ShadowLoop - stress practice.
   Four drills: tap the beat, odd one out, say it with the beat, stress shifts.
   Words come from the mistakes list first, then the offline stress table.
   A word whose stress we do not know never appears here. */
(function () {
  "use strict";

  var $ = function (id) { return document.getElementById(id); };
  var KEY = "shadowloop.drills.v1";

  var FAMILIES = [
    { name: "photograph", words: ["photograph", "photography", "photographic"] },
    { name: "politics", words: ["politics", "political", "politician"] },
    { name: "history", words: ["history", "historic", "historical"] },
    { name: "economy", words: ["economy", "economic", "economist"] },
    { name: "nation", words: ["nation", "national", "nationality"] },
    { name: "medicine", words: ["medicine", "medical", "medication"] }
  ];

  // syllabified forms for the families, so the pattern is visible
  var FAMILY_MARKS = {
    photograph: "PHO-to-graph", photography: "pho-TO-gra-phy", photographic: "pho-to-GRAPH-ic",
    politics: "POL-i-tics", political: "po-LIT-i-cal", politician: "pol-i-TI-cian",
    history: "HIS-to-ry", historic: "his-TOR-ic", historical: "his-TOR-i-cal",
    economy: "e-CON-o-my", economic: "e-co-NOM-ic", economist: "e-CON-o-mist",
    nation: "NA-tion", national: "NA-tion-al", nationality: "na-tion-AL-i-ty",
    medicine: "MED-i-cine", medical: "MED-i-cal", medication: "med-i-CA-tion"
  };

  var results = readResults();
  var current = null;

  function readResults() {
    try { return JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) { return {}; }
  }
  function saveResults() {
    try { localStorage.setItem(KEY, JSON.stringify(results)); } catch (e) {}
  }
  function bump(drill, ok, word) {
    var r = results[drill] || { right: 0, wrong: 0 };
    if (ok) r.right++; else r.wrong++;
    results[drill] = r;
    saveResults();
    if (!ok && word && window.Mistakes) {
      // a word he got wrong in a stress drill joins the same mistakes list
      window.Mistakes.record([word], [0]);
    }
    paintScores();
  }

  function paintScores() {
    ["beat", "odd", "rhythm", "shift"].forEach(function (d) {
      var el = $("score-" + d);
      if (!el) return;
      var r = results[d] || { right: 0, wrong: 0 };
      var total = r.right + r.wrong;
      el.textContent = total ? r.right + " / " + total + " right" : "not started";
    });
  }

  function pool() {
    var known = window.Stress.words();
    var fromMistakes = (window.Mistakes ? window.Mistakes.list() : [])
      .map(function (e) { return String(e.w || "").toLowerCase(); })
      .filter(function (w) { return window.Stress.syllables(w) && window.Stress.syllables(w).syllables.length > 1; });
    var rest = known.filter(function (w) {
      var s = window.Stress.syllables(w);
      return s && s.syllables.length > 1;
    });
    return fromMistakes.concat(rest);
  }

  function pick(list, n) {
    var copy = list.slice();
    var out = [];
    while (copy.length && out.length < n) {
      out.push(copy.splice(Math.floor(Math.random() * copy.length), 1)[0]);
    }
    return out;
  }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }

  /* ---------------- drill 1 and 4: tap the stressed syllable ---------------- */
  function tapTheBeat(host, word, onDone) {
    host.innerHTML = "";
    var s = window.Stress.syllables(word);
    if (!s) { host.appendChild(el("p", "drill-note", "No stress mark for this word.")); return; }
    host.appendChild(el("p", "drill-ask", "Which syllable is stressed?"));
    var row = el("div", "syl-row");
    s.syllables.forEach(function (syl, i) {
      var b = el("button", "syl", syl);
      b.type = "button";
      b.addEventListener("click", function () {
        var ok = i === s.index;
        Array.prototype.forEach.call(row.children, function (c, j) {
          c.disabled = true;
          if (j === s.index) c.classList.add("right");
          else if (j === i) c.classList.add("wrong");
        });
        var pattern = el("p", "drill-pattern", s.pattern + "   " + window.Stress.of(word));
        host.appendChild(pattern);
        var next = el("button", "btn small ghost", "Next");
        next.type = "button";
        next.addEventListener("click", function () { onDone(); });
        host.appendChild(next);
        if (window.speakWord) window.speakWord(word);
      });
      row.appendChild(b);
    });
    host.appendChild(row);
    host.appendChild(el("p", "drill-note", "Tap the syllable you hear as strongest."));
    var done = { word: word, index: s.index };
    host.dataset.answer = String(s.index);
    host._check = function (i) { return i === done.index; };
  }

  function startBeat() {
    var host = $("drill-beat-body");
    var p = pool();
    var word = p[Math.floor(Math.random() * p.length)];
    tapTheBeat(host, word, function () { startBeat(); });
    // attach scoring through the click: patch by observing right/wrong classes
    var observer = new MutationObserver(function () {
      var right = host.querySelector(".syl.right");
      if (!right) return;
      observer.disconnect();
      var tapped = host.querySelector(".syl.wrong");
      bump("beat", !tapped, word);
      paintScores();
    });
    observer.observe(host, { subtree: true, attributes: true, attributeFilter: ["class"] });
  }

  /* ---------------- drill 2: odd one out ---------------- */
  function startOdd() {
    var host = $("drill-odd-body");
    host.innerHTML = "";
    var poolWords = pool();
    var base = poolWords[Math.floor(Math.random() * poolWords.length)];
    var baseIdx = window.Stress.syllables(base).index;
    var others = poolWords.filter(function (w) {
      if (w === base) return false;
      var s = window.Stress.syllables(w);
      return s && s.index !== baseIdx;
    });
    if (!others.length) { host.appendChild(el("p", "drill-note", "Not enough words for this drill.")); return; }
    var odd = others[Math.floor(Math.random() * others.length)];
    var same = poolWords.filter(function (w) {
      if (w === odd) return false;
      var s = window.Stress.syllables(w);
      return s && s.index === window.Stress.syllables(odd).index;
    });
    if (!same.length) { host.appendChild(el("p", "drill-note", "Not enough words for this drill.")); return; }
    var trio = pick([odd, same[0], base], 3);

    host.appendChild(el("p", "drill-ask", "Which word has its stress in a different place?"));
    var row = el("div", "word-row");
    trio.forEach(function (w) {
      var b = el("button", "word-btn", w);
      b.type = "button";
      b.addEventListener("click", function () {
        var ok = w === odd;
        Array.prototype.forEach.call(row.children, function (c) {
          c.disabled = true;
          if (c.textContent === odd) c.classList.add("right");
          else if (c === b) c.classList.add("wrong");
        });
        var show = el("div", "drill-reveal");
        trio.forEach(function (x) { show.appendChild(el("span", "chip-mini", window.Stress.of(x))); });
        host.appendChild(show);
        bump("odd", ok, ok ? null : w);
        var next = el("button", "btn small ghost", "Next");
        next.type = "button";
        next.addEventListener("click", startOdd);
        host.appendChild(next);
      });
      row.appendChild(b);
    });
    host.appendChild(row);
  }

  /* ---------------- drill 3: say it with the beat ---------------- */
  function startRhythm() {
    var host = $("drill-rhythm-body");
    host.innerHTML = "";
    var sentences = (window.Mistakes ? window.Mistakes.drill() : []).filter(function (s) {
      return s.split(/\s+/).length >= 3;
    });
    var fallback = ["I walk to school every morning.", "The teacher reads the sentence aloud.", "We practise English every day."];
    var sentence = sentences.length ? sentences[Math.floor(Math.random() * sentences.length)] : fallback[Math.floor(Math.random() * fallback.length)];

    host.appendChild(el("p", "drill-ask", "Say it with the beat. The strong words are in bold."));
    var line = el("p", "beat-line");
    var words = sentence.split(/\s+/);
    var strong = window.Stress.strongIndexes(words);
    var isStrong = {};
    strong.forEach(function (i) { isStrong[i] = true; });
    words.forEach(function (w, i) {
      var span = el("span", isStrong[i] ? "beat-strong" : "beat-weak", w + " ");
      line.appendChild(span);
    });
    host.appendChild(line);

    var play = el("button", "btn small primary", "Play the beat");
    play.type = "button";
    play.addEventListener("click", function () { playBeat(sentence, words, strong); });
    host.appendChild(play);
    host.appendChild(el("p", "drill-note", "A short click lands on each strong word while the sentence is read."));
    var next = el("button", "btn small ghost", "Another sentence");
    next.type = "button";
    next.addEventListener("click", startRhythm);
    host.appendChild(next);
    bump("rhythm", true, null);
  }

  function click(ctx, when, freq) {
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.frequency.value = freq || 880;
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(0.18, when + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.09);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(when);
    osc.stop(when + 0.12);
  }

  function playBeat(sentence, words, strong) {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC || !window.speechSynthesis) return;
    var ctx = new AC();
    var isStrong = {};
    strong.forEach(function (i) { isStrong[i] = true; });
    var u = new SpeechSynthesisUtterance(sentence);
    u.lang = "en-US";
    u.rate = window.SL && window.SL.state ? window.SL.state.rate : 1;
    var voice = window.SL && window.SL.getVoice ? window.SL.getVoice() : null;
    if (voice) u.voice = voice;
    var clickIdx = 0;
    u.onboundary = function (ev) {
      if (ev.name && ev.name !== "word") return;
      if (isStrong[clickIdx]) click(ctx, ctx.currentTime + 0.01);
      clickIdx++;
    };
    u.onend = function () { setTimeout(function () { try { ctx.close(); } catch (e) {} }, 400); };
    try { window.speechSynthesis.cancel(); window.speechSynthesis.speak(u); } catch (e) {}
  }

  /* ---------------- drill 4: stress shifts ---------------- */
  function startShift() {
    var host = $("drill-shift-body");
    host.innerHTML = "";
    var fam = FAMILIES[Math.floor(Math.random() * FAMILIES.length)];
    host.appendChild(el("p", "drill-ask", "Same family, moving stress. Tap the stressed syllable of each word."));
    var box = el("div", "family-box");
    fam.words.forEach(function (w) {
      var row = el("div", "family-row");
      var label = el("span", "family-word", w);
      row.appendChild(label);
      var marks = FAMILY_MARKS[w];
      var parts = marks.split("-");
      var idx = 0;
      parts.forEach(function (p, i) { if (p === p.toUpperCase() && /[A-Z]/.test(p)) idx = i; });
      var row2 = el("div", "syl-row small");
      parts.forEach(function (p, i) {
        var b = el("button", "syl", p.toLowerCase());
        b.type = "button";
        b.addEventListener("click", function () {
          var ok = i === idx;
          Array.prototype.forEach.call(row2.children, function (c, j) {
            c.disabled = true;
            if (j === idx) c.classList.add("right");
            else if (j === i) c.classList.add("wrong");
          });
          bump("shift", ok, ok ? null : w);
        });
        row2.appendChild(b);
      });
      row.appendChild(row2);
      box.appendChild(row);
    });
    host.appendChild(box);
    var next = el("button", "btn small ghost", "Another family");
    next.type = "button";
    next.addEventListener("click", startShift);
    host.appendChild(next);
  }

  function boot() {
    if ($("btnDrillBeat")) $("btnDrillBeat").addEventListener("click", startBeat);
    if ($("btnDrillOdd")) $("btnDrillOdd").addEventListener("click", startOdd);
    if ($("btnDrillRhythm")) $("btnDrillRhythm").addEventListener("click", startRhythm);
    if ($("btnDrillShift")) $("btnDrillShift").addEventListener("click", startShift);
    paintScores();
  }

  window.Drills = { boot: boot, paintScores: paintScores };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
