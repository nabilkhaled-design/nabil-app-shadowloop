/* ShadowLoop - screen wiring, settings, word sheet. */
(function () {
  "use strict";

  var SL = window.SL;
  var $ = function (id) { return document.getElementById(id); };

  /* ---------------- tabs ---------------- */
  Array.prototype.forEach.call(document.querySelectorAll(".tab"), function (b) {
    b.addEventListener("click", function () { SL.selectScreen(b.getAttribute("data-screen")); });
  });

  /* ---------------- speed + voice ---------------- */
  function paintSpeed() {
    Array.prototype.forEach.call(document.querySelectorAll("#speedSeg button"), function (b) {
      b.classList.toggle("on", Number(b.getAttribute("data-rate")) === SL.state.rate);
    });
  }
  Array.prototype.forEach.call(document.querySelectorAll("#speedSeg button"), function (b) {
    b.addEventListener("click", function () {
      SL.state.rate = Number(b.getAttribute("data-rate")) || 1;
      paintSpeed();
      SL.saveSettings();
    });
  });

  $("voiceSelect").addEventListener("change", function () {
    SL.state.voiceURI = this.value;
    SL.saveSettings();
    if (window.speechSynthesis) window.speechSynthesis.getVoices();
    var v = (window.speechSynthesis ? window.speechSynthesis.getVoices() : []).filter(function (x) { return x.voiceURI === SL.state.voiceURI; })[0];
    if (v && SL.setVoice) SL.setVoice(v);
  });

  /* ---------------- text mode ---------------- */
  var textInput = $("textInput");
  var countTimer = null;

  function updateCount() {
    var n = SL.splitSentences(textInput.value).length;
    $("textCount").textContent = n + (n === 1 ? " sentence" : " sentences");
    $("btnStartText").disabled = n === 0;
  }

  textInput.addEventListener("input", function () {
    if (countTimer) clearTimeout(countTimer);
    countTimer = setTimeout(function () {
      SL.state.lastText = textInput.value;
      SL.saveSettings();
    }, 500);
    updateCount();
  });

  $("btnStartText").addEventListener("click", function () {
    var list = SL.splitSentences(textInput.value);
    if (!list.length) return;
    SL.state.lastText = textInput.value;
    SL.saveSettings();
    startSentences(list, "text");
  });

  /* ---------------- youtube mode ---------------- */
  var ytInput = $("ytTranscript");
  ytInput.addEventListener("input", function () {
    SL.state.lastTranscript = ytInput.value;
    SL.saveSettings();
  });

  $("btnStartYt").addEventListener("click", function () {
    var list = SL.splitSentences(ytInput.value);
    if (!list.length) {
      ytInput.focus();
      ytInput.placeholder = "Paste the transcript first, then tap the button again.";
      return;
    }
    startSentences(list, "youtube");
  });

  function startSentences(list, mode) {
    if (window.speechSynthesis) window.speechSynthesis.getVoices();
    SL.state.sentences = list;
    SL.state.segments = [];
    SL.state.index = 0;
    SL.state.done = 0;
    SL.state.mode = mode;
    $("modeChip").textContent = mode === "youtube" ? "YouTube" : (mode === "mistakes" ? "Mistakes" : "Text");
    $("mediaWrap").classList.add("hidden");
    $("timeline").classList.add("hidden");
    $("subtitleBox").classList.remove("hidden");
    $("practiceHint").classList.remove("hidden");
    $("homeView").classList.add("hidden");
    $("finishView").classList.add("hidden");
    $("practiceView").classList.remove("hidden");
    SL.playSentence();
  }

  /* ---------------- mistakes ---------------- */
  function updateMistakeCard() {
    var card = $("mistakesCard");
    if (!card || !window.Mistakes) return;
    var words = window.Mistakes.list();
    card.classList.toggle("hidden", words.length === 0);
    $("mistakeCount").textContent = words.length + (words.length === 1 ? " word" : " words");
    $("mistakeList").textContent = words.slice(0, 12).map(function (e) { return e.w; }).join(", ") +
      (words.length > 12 ? "…" : "");
  }
  window.updateMistakeCard = updateMistakeCard;

  if ($("btnDrillMistakes")) {
    $("btnDrillMistakes").addEventListener("click", function () {
      if (!window.Mistakes) return;
      var list = window.Mistakes.drill();
      if (!list.length) return;
      startSentences(list, "mistakes");
    });
  }

  /* ---------------- practice controls ---------------- */
  $("btnMain").addEventListener("click", function () {
    if (SL.state.phase === "listen") {
      // skip straight to the user's turn
      if (SL.state.mode === "media" && window.SL.pauseMedia) window.SL.pauseMedia();
      else SL.stopSpeech();
      SL.setPhase("turn");
      return;
    }
    if (SL.state.mode === "media") window.SL.mediaNext();
    else SL.nextSentence();
  });

  $("btnReplay").addEventListener("click", function () {
    if (SL.state.mode === "media") window.SL.mediaReplay();
    else SL.playSentence();
  });

  $("btnQuit").addEventListener("click", function () {
    SL.stopSpeech();
    if (window.SL.pauseMedia) window.SL.pauseMedia();
    SL.showHome("screen-" + (SL.state.mode === "media" ? "media" : SL.state.mode === "youtube" ? "youtube" : "text"));
  });

  /* ---------------- finish ---------------- */
  $("btnAgain").addEventListener("click", function () {
    $("finishView").classList.add("hidden");
    if (SL.state.mode === "media") {
      $("homeView").classList.add("hidden");
      $("practiceView").classList.remove("hidden");
      SL.state.index = 0;
      SL.state.done = 0;
      window.SL.mediaReplay();
    } else {
      startSentences(SL.state.sentences, SL.state.mode);
    }
  });

  $("btnFinishDone").addEventListener("click", function () {
    SL.showHome("screen-" + (SL.state.mode === "media" ? "media" : SL.state.mode === "youtube" ? "youtube" : "text"));
  });

  /* ---------------- word sheet ---------------- */
  var sheet = $("wordSheet");
  var backdrop = $("sheetBackdrop");
  var currentWord = "";

  function closeSheet() {
    sheet.classList.add("hidden");
    backdrop.classList.add("hidden");
  }
  $("btnCloseSheet").addEventListener("click", closeSheet);
  backdrop.addEventListener("click", closeSheet);

  $("btnSayWord").addEventListener("click", function () {
    if (!currentWord) return;
    SL.speak(currentWord);
  });

  document.addEventListener("click", function (e) {
    var el = e.target;
    if (!el || !el.classList || !el.classList.contains("w")) return;
    var raw = el.textContent || "";
    var word = raw.toLowerCase().replace(/[^a-z'\-]/g, "");
    if (!word) return;
    currentWord = word;
    var entry = window.lookupWord ? window.lookupWord(word) : null;
    $("wordTitle").textContent = raw.replace(/[^A-Za-z'\-]/g, "");
    if (entry) {
      $("wordPos").textContent = entry.pos || "";
      $("wordMeaning").textContent = entry.meaning;
      $("wordExample").textContent = entry.example;
      $("wordExample").classList.remove("missing");
    } else {
      $("wordPos").textContent = "";
      $("wordMeaning").textContent = "This word is not in the offline dictionary.";
      $("wordExample").textContent = "The app only holds the most common English words, so it will not guess a meaning. Use a dictionary for this one.";
      $("wordExample").classList.add("missing");
    }
    sheet.classList.remove("hidden");
    backdrop.classList.remove("hidden");
  });

  /* ---------------- boot ---------------- */
  function boot() {
    if (SL.state.lastText) textInput.value = SL.state.lastText;
    if (SL.state.lastTranscript) ytInput.value = SL.state.lastTranscript;
    paintSpeed();
    updateCount();
    updateMistakeCard();
    if (window.speechSynthesis) {
      window.speechSynthesis.getVoices();
      if (window.refreshVoices) window.refreshVoices();
      setTimeout(function () { if (window.refreshVoices) window.refreshVoices(); }, 400);
      window.speechSynthesis.onvoiceschanged = function () { if (window.refreshVoices) window.refreshVoices(); };
    }
    if ("serviceWorker" in navigator) {
      window.addEventListener("load", function () {
        navigator.serviceWorker.register("sw.js").catch(function () {});
      });
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
