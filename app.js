/* ShadowLoop - v1
   Three modes: paste a text, upload a media file, YouTube transcript.
   The page makes no network calls of its own. The pronunciation check uses
   the phone's speech recogniser, which sends the recorded voice to the
   browser's speech service; the app stores nothing and keeps no recording. */
(function () {
  "use strict";

  var $ = function (id) { return document.getElementById(id); };
  var LS_KEY = "shadowloop.v1";

  var state = {
    rate: 1,
    voiceURI: "",
    lastText: "",
    lastTranscript: "",
    mode: "text",
    // practice
    sentences: [],
    segments: [],
    index: 0,
    done: 0,
    playing: false,
    phase: "listen", // listen | turn
    speakToken: 0
  };

  /* ---------------- storage ---------------- */
  function loadSettings() {
    try {
      var raw = localStorage.getItem(LS_KEY);
      if (!raw) return;
      var o = JSON.parse(raw);
      if (typeof o.rate === "number") state.rate = o.rate;
      if (typeof o.voiceURI === "string") state.voiceURI = o.voiceURI;
      if (typeof o.lastText === "string") state.lastText = o.lastText;
      if (typeof o.lastTranscript === "string") state.lastTranscript = o.lastTranscript;
    } catch (e) { /* ignore */ }
  }
  function saveSettings() {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify({
        rate: state.rate,
        voiceURI: state.voiceURI,
        lastText: state.lastText,
        lastTranscript: state.lastTranscript
      }));
    } catch (e) { /* ignore */ }
  }

  /* ---------------- text splitting ---------------- */
  var ABBREV = /(?:^|\s)(mr|mrs|ms|dr|prof|st|vs|etc|e\.g|i\.e|no|fig|approx|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec)\.$/i;

  function splitSentences(text) {
    var cleaned = String(text || "")
      .replace(/\r/g, "\n")
      .replace(/[ \t]+/g, " ")
      .replace(/\n{2,}/g, "\n")
      .trim();
    if (!cleaned) return [];

    // strip transcript timestamps like 0:12 / 1:02:33 at line starts
    cleaned = cleaned.replace(/^\s*\d{1,2}:\d{2}(?::\d{2})?\s*/gm, "");
    cleaned = cleaned.replace(/\[(music|applause|laughter|inaudible|silence)\]/gi, " ");

    var out = [];
    cleaned.split("\n").forEach(function (line) {
      line = line.trim();
      if (!line) return;
      var buf = "";
      for (var i = 0; i < line.length; i++) {
        var ch = line[i];
        buf += ch;
        if (ch === "." || ch === "!" || ch === "?") {
          var rest = line.slice(i + 1);
          var isEnd = /^(\s|$)/.test(rest) || /^["')\]]/.test(rest);
          if (!isEnd) continue;
          if (ch === "." && ABBREV.test(buf.replace(/\s+/g, " "))) continue;
          var s = buf.trim();
          if (s) out.push(s);
          buf = "";
          i++; // skip the following space
        }
      }
      var tail = buf.trim();
      if (tail) out.push(tail);
    });

    return out
      .map(function (s) { return s.replace(/\s+/g, " ").trim(); })
      .filter(function (s) { return /[a-z0-9]/i.test(s); });
  }

  function wordCount(list) {
    return list.join(" ").split(/\s+/).filter(Boolean).length;
  }

  /* ---------------- speech ---------------- */
  var voices = [];
  var chosenVoice = null;

  function refreshVoices() {
    if (!("speechSynthesis" in window)) return;
    var all = window.speechSynthesis.getVoices() || [];
    voices = all.filter(function (v) { return /^en/i.test(v.lang); });
    if (!voices.length) voices = all;
    var sel = $("voiceSelect");
    if (!sel) return;
    sel.innerHTML = "";
    if (!voices.length) {
      var opt = document.createElement("option");
      opt.textContent = "No voice on this device";
      opt.value = "";
      sel.appendChild(opt);
      sel.disabled = true;
      return;
    }
    sel.disabled = false;
    voices.forEach(function (v) {
      var o = document.createElement("option");
      o.value = v.voiceURI;
      o.textContent = v.name + (v.lang ? " · " + v.lang : "");
      sel.appendChild(o);
    });
    var pick = state.voiceURI;
    if (!pick || !voices.some(function (v) { return v.voiceURI === pick; })) {
      var prefer = voices.find(function (v) { return /en[-_]US/i.test(v.lang); }) || voices[0];
      pick = prefer ? prefer.voiceURI : "";
    }
    sel.value = pick;
    state.voiceURI = pick;
    chosenVoice = voices.find(function (v) { return v.voiceURI === pick; }) || null;
  }

  window.refreshVoices = refreshVoices;

  function speechAvailable() {
    return typeof window.SpeechSynthesisUtterance === "function" && "speechSynthesis" in window;
  }

  // Speak text. Resolves when finished, or after an estimate if no voice is installed.
  function speak(text, token) {
    return new Promise(function (resolve) {
      if (!speechAvailable()) return fallbackTimer(text, resolve, token);
      try { window.speechSynthesis.cancel(); } catch (e) {}
      var u = new SpeechSynthesisUtterance(text);
      u.rate = state.rate;
      u.pitch = 1;
      u.lang = (chosenVoice && chosenVoice.lang) || "en-US";
      if (chosenVoice) u.voice = chosenVoice;
      var settled = false;
      var guard = setTimeout(function () {
        if (settled) return;
        settled = true;
        try { window.speechSynthesis.cancel(); } catch (e) {}
        fallbackTimer(text, resolve, token);
      }, Math.max(4000, text.length * 140));

      u.onend = function () {
        if (settled) return;
        settled = true;
        clearTimeout(guard);
        resolve();
      };
      u.onerror = function () {
        if (settled) return;
        settled = true;
        clearTimeout(guard);
        fallbackTimer(text, resolve, token);
      };
      try {
        window.speechSynthesis.speak(u);
      } catch (e) {
        settled = true;
        clearTimeout(guard);
        fallbackTimer(text, resolve, token);
      }
    });
  }

  function fallbackTimer(text, resolve, token) {
    var words = text.split(/\s+/).length;
    var ms = Math.max(900, (words / (2.6 * state.rate)) * 1000);
    setTimeout(function () {
      if (token !== undefined && token !== state.speakToken) return resolve();
      resolve();
    }, ms);
  }

  function stopSpeech() {
    state.speakToken++;
    if (speechAvailable()) { try { window.speechSynthesis.cancel(); } catch (e) {} }
  }

  /* ---------------- views ---------------- */
  function showHome(screen) {
    $("practiceView").classList.add("hidden");
    $("finishView").classList.add("hidden");
    $("homeView").classList.remove("hidden");
    if (screen) selectScreen(screen);
  }

  function selectScreen(id) {
    Array.prototype.forEach.call(document.querySelectorAll(".screen"), function (el) {
      el.classList.toggle("hidden", el.id !== id);
    });
    Array.prototype.forEach.call(document.querySelectorAll(".tab"), function (b) {
      b.classList.toggle("on", b.getAttribute("data-screen") === id);
    });
  }

  function renderWords(sentence) {
    var box = $("subText");
    box.innerHTML = "";
    var parts = sentence.split(/(\s+)/);
    parts.forEach(function (p) {
      if (!p.trim()) { box.appendChild(document.createTextNode(p)); return; }
      var span = document.createElement("span");
      span.className = "w";
      span.textContent = p;
      box.appendChild(span);
    });
  }

  function setPhase(phase) {
    state.phase = phase;
    document.dispatchEvent(new CustomEvent("slphase", { detail: { phase: phase, mode: state.mode } }));
    var banner = $("stateBanner");
    var label = $("stateText");
    if (phase === "listen") {
      banner.classList.remove("turn");
      label.textContent = state.mode === "media" ? "Listen to the segment" : "Listen";
      $("btnMain").textContent = "Skip to my turn";
    } else {
      banner.classList.add("turn");
      label.textContent = "Your turn: say it out loud";
      $("btnMain").textContent = "Next";
    }
  }

  function setProgress() {
    var total = state.mode === "media" ? state.segments.length : state.sentences.length;
    $("progressText").textContent = (Math.min(state.index + 1, total)) + " / " + total;
    var part = state.phase === "turn" ? 1 : 0.35;
    var shown = total ? Math.min(1, (state.index + part) / total) : 0;
    $("progressBar").style.width = (shown * 100) + "%";
  }

  /* ---------------- text / youtube practice ---------------- */
  function startSentencePractice(sentences, mode) {
    if (!sentences.length) return;
    state.mode = mode;
    state.sentences = sentences;
    state.segments = [];
    state.index = 0;
    state.done = 0;
    $("modeChip").textContent = mode === "youtube" ? "YouTube" : "Text";
    $("mediaWrap").classList.add("hidden");
    $("timeline").classList.add("hidden");
    $("subtitleBox").classList.remove("hidden");
    $("practiceHint").classList.remove("hidden");
    $("homeView").classList.add("hidden");
    $("finishView").classList.add("hidden");
    $("practiceView").classList.remove("hidden");
    playSentence();
  }

  function playSentence() {
    if (state.index >= state.sentences.length) return finishPractice();
    stopSpeech();
    var token = ++state.speakToken;
    var s = state.sentences[state.index];
    renderWords(s);
    document.dispatchEvent(new CustomEvent("slsentence", { detail: { text: s, index: state.index } }));
    setProgress();
    setPhase("listen");
    speak(s, token).then(function () {
      if (token !== state.speakToken) return;
      setPhase("turn");
    });
  }

  function nextSentence() {
    if (state.index < state.sentences.length) state.done++;
    state.index++;
    if (state.index >= state.sentences.length) return finishPractice();
    playSentence();
  }

  function replayCurrent() {
    if (state.mode === "media") return playSegment(state.index, true);
    playSentence();
  }

  function finishPractice() {
    stopSpeech();
    if (state.mode === "media" && window.SL && window.SL.pauseMedia) window.SL.pauseMedia();
    var n = state.done;
    var one = n === 1;
    var unit = state.mode === "media"
      ? (one ? "segment shadowed" : "segments shadowed")
      : (one ? "sentence shadowed" : "sentences shadowed");
    $("finishCount").textContent = n + " " + unit;
    $("finishSub").textContent = n
      ? "Your mouth knows this piece a little better now."
      : "Nothing finished this time. Try one more round.";
    $("practiceView").classList.add("hidden");
    $("finishView").classList.remove("hidden");
  }

  window.SL = {
    state: state,
    splitSentences: splitSentences,
    speak: speak,
    stopSpeech: stopSpeech,
    speechAvailable: speechAvailable,
    renderWords: renderWords,
    setPhase: setPhase,
    setProgress: setProgress,
    finishPractice: finishPractice,
    showHome: showHome,
    selectScreen: selectScreen,
    saveSettings: saveSettings,
    getVoice: function () { return chosenVoice; },
    playSentence: playSentence,
    nextSentence: nextSentence,
    setVoice: function (v) { chosenVoice = v; }
  };
})();
