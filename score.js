/* ShadowLoop - pronunciation check.
   Records the attempt with MediaRecorder (for the mic level only), runs the
   phone's own speech recogniser on the same attempt, then compares the words
   it heard with the target sentence. The app itself keeps no recording and
   stores nothing, but the recogniser does send the voice to the browser's
   speech service to turn it into words. The number measures whether the
   recogniser understood each word, not how native the speaker sounds. */
(function () {
  "use strict";

  var SL = window.SL;
  var $ = function (id) { return document.getElementById(id); };

  var SR = window.SpeechRecognition || window.webkitSpeechRecognition || null;

  var block = null;
  var mode = "text";
  var target = "";
  var state = "idle"; // idle | ready | recording | result | nocatch | unsupported
  var last = null;

  var recog = null;
  var recorder = null;
  var stream = null;
  var audioCtx = null;
  var analyser = null;
  var rafId = 0;
  var chunks = [];
  var stopTimer = 0;
  var finishing = false;

  /* ---------------- text helpers ---------------- */
  function normalizeWords(text) {
    return String(text || "")
      .toLowerCase()
      .replace(/[\u2019']/g, "")
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter(Boolean);
  }

  var HOMOPHONES = {};
  ("to:too:two their:there:theyre for:four one:won see:sea be:bee hear:here " +
   "right:write by:buy:bye know:no knew:new our:hour its:it weather:whether " +
   "meat:meet piece:peace plain:plane sale:sail son:sun week:weak wood:would " +
   "whole:hole tail:tale night:knight threw:through flour:flower wear:where " +
   "are:or then:than of:off live:leave ship:sheep full:fool think:sink " +
   "three:tree this:these walk:work word:world first:fist woman:women")
    .split(" ").forEach(function (group) {
      var parts = group.split(":");
      parts.forEach(function (p) {
        HOMOPHONES[p] = group;
      });
    });

  function charDistance(a, b) {
    if (a === b) return 0;
    var m = a.length, n = b.length;
    if (!m) return n;
    if (!n) return m;
    var prev = new Array(n + 1), cur = new Array(n + 1);
    for (var j = 0; j <= n; j++) prev[j] = j;
    for (var i = 1; i <= m; i++) {
      cur[0] = i;
      for (var k = 1; k <= n; k++) {
        var cost = a.charAt(i - 1) === b.charAt(k - 1) ? 0 : 1;
        cur[k] = Math.min(prev[k] + 1, cur[k - 1] + 1, prev[k - 1] + cost);
      }
      for (var q = 0; q <= n; q++) prev[q] = cur[q];
    }
    return prev[n];
  }

  function stem(w) {
    if (w.length > 4 && /(ing|ed|es|s)$/.test(w)) return w.replace(/(ing|ed|es|s)$/, "");
    return w;
  }

  // 1 = same word, 0.6 = close enough that the meaning survives, 0 = miss
  function wordScore(targetWord, saidWord) {
    if (targetWord === saidWord) return 1;
    if (HOMOPHONES[targetWord] && HOMOPHONES[targetWord] === HOMOPHONES[saidWord]) return 0.6;
    if (stem(targetWord) === stem(saidWord)) return 0.85;
    var d = charDistance(targetWord, saidWord);
    var len = Math.max(targetWord.length, saidWord.length);
    if (len >= 7 && d <= 2) return 0.6;
    if (len >= 4 && d <= 1) return 0.6;
    return 0;
  }

  /* Align the target words to the words the recogniser heard.
     Returns {marks: [1 | 0.6 | 0], score: 0-100, matched: n} */
  function alignSentence(targetText, saidText) {
    var t = normalizeWords(targetText);
    var s = normalizeWords(saidText);
    if (!t.length) return { marks: [], score: 0, matched: 0 };
    if (!s.length) return { marks: t.map(function () { return 0; }), score: 0, matched: 0 };

    var n = t.length, m = s.length;
    var cost = [], back = [];
    for (var i = 0; i <= n; i++) { cost.push(new Array(m + 1).fill(0)); back.push(new Array(m + 1).fill("")); }
    for (i = 0; i <= n; i++) { cost[i][0] = i; back[i][0] = "up"; }
    for (var j = 0; j <= m; j++) { cost[0][j] = j; back[0][j] = "left"; }

    for (i = 1; i <= n; i++) {
      for (j = 1; j <= m; j++) {
        var sub = cost[i - 1][j - 1] + (1 - wordScore(t[i - 1], s[j - 1]));
        var del = cost[i - 1][j] + 1;
        var ins = cost[i][j - 1] + 1;
        var best = Math.min(sub, del, ins);
        cost[i][j] = best;
        back[i][j] = best === sub ? "diag" : (best === del ? "up" : "left");
      }
    }

    var marks = new Array(n).fill(0);
    i = n; j = m;
    while (i > 0 || j > 0) {
      var step = back[i][j];
      if (step === "diag") {
        marks[i - 1] = wordScore(t[i - 1], s[j - 1]);
        i--; j--;
      } else if (step === "up") {
        marks[i - 1] = 0;
        i--;
      } else {
        j--;
      }
    }

    var total = 0, matched = 0;
    marks.forEach(function (v) { total += v; if (v >= 0.6) matched++; });
    return { marks: marks, score: Math.round((total / n) * 100), matched: matched, count: n };
  }

  /* ---------------- rendering ---------------- */
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }

  var MIC_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>';
  var STOP_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="7" width="10" height="10" rx="2.2" fill="currentColor"/></svg>';

  function paintWords(marks) {
    var spans = document.querySelectorAll("#subText .w");
    var t = normalizeWords(target);
    var k = 0;
    Array.prototype.forEach.call(spans, function (span) {
      span.classList.remove("ok", "near", "miss");
      var toks = normalizeWords(span.textContent);
      if (!toks.length) return;
      var sum = 0;
      for (var i = 0; i < toks.length; i++) {
        sum += (k < marks.length ? marks[k] : 0);
        k++;
      }
      var avg = sum / toks.length;
      span.classList.add(avg >= 0.85 ? "ok" : avg >= 0.5 ? "near" : "miss");
    });
  }

  function clearWords() {
    Array.prototype.forEach.call(document.querySelectorAll("#subText .w"), function (s) {
      s.classList.remove("ok", "near", "miss");
    });
  }

  function buildBeatLine(text) {
    if (!window.Stress) return null;
    var words = String(text || "").split(/\s+/).filter(Boolean);
    if (!words.length) return null;
    var known = 0;
    var p = el("p", "beat-line");
    words.forEach(function (w) {
      var clean = w.toLowerCase().replace(/[^a-z']/g, "");
      var syl = window.Stress.syllables(clean);
      var span = el("span", window.Stress.isWeak(clean) ? "beat-weak" : "beat-strong");
      if (syl) {
        known++;
        var parts = window.Stress.of(clean).split("-");
        parts.forEach(function (part, i) {
          if (i) span.appendChild(document.createTextNode("-"));
          if (/[A-Z]/.test(part) && part === part.toUpperCase()) {
            var b = document.createElement("b");
            b.textContent = part.toLowerCase();
            span.appendChild(b);
          } else {
            span.appendChild(document.createTextNode(part.toLowerCase()));
          }
        });
        span.appendChild(document.createTextNode(w.match(/[.,!?;:]$/) ? w.slice(-1) : ""));
      } else {
        span.textContent = w;
      }
      p.appendChild(span);
      p.appendChild(document.createTextNode(" "));
    });
    return known ? p : null;
  }

  function drawPitch() {
    var canvas = $("pitchCanvas");
    if (!canvas || !window.Pitch) return;
    var words = String(target || "").split(/\s+/).filter(Boolean);
    window.Pitch.draw(canvas, {
      hz: last && last.pitch ? last.pitch.hz : [],
      target: window.Pitch.targetShape(target, words)
    });
  }

  function decodeAndDraw(blob) {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC || !window.Pitch || !blob) return;
    var finish = function (audioBuffer, ctx) {
      try { last.pitch = window.Pitch.contour(audioBuffer); } catch (e) {}
      try { ctx.close(); } catch (e) {}
      drawPitch();
    };
    if (blob.arrayBuffer) {
      blob.arrayBuffer().then(function (buf) {
        var ctx = new AC();
        ctx.decodeAudioData(buf, function (ab) { finish(ab, ctx); }, function () { try { ctx.close(); } catch (e) {} });
      }).catch(function () {});
    }
  }

  function render() {
    if (!block) return;
    block.innerHTML = "";
    if (state === "idle") { block.classList.add("hidden"); return; }
    block.classList.remove("hidden");

    if (state === "unsupported") {
      block.appendChild(el("p", "score-note", "Scoring needs the phone's speech recogniser. Chrome on Android has it; this browser does not, so you can still practise without a score."));
      return;
    }

    if (state === "ready") {
      var b = el("button", "mic-btn");
      b.type = "button";
      b.id = "btnMic";
      b.innerHTML = MIC_SVG + '<span>Say it</span>';
      b.addEventListener("click", startRecording);
      block.appendChild(b);
      block.appendChild(el("p", "score-hint", "Tap, then say the sentence"));
      block.appendChild(el("p", "score-note voice-note", "Your voice goes to the browser's speech service to be turned into words. This app stores nothing and keeps no recording."));
      return;
    }

    if (state === "recording") {
      var r = el("button", "mic-btn rec");
      r.type = "button";
      r.id = "btnMicStop";
      r.innerHTML = STOP_SVG + '<span>Stop</span>';
      r.addEventListener("click", stopRecording);
      block.appendChild(r);
      var levels = el("div", "levels");
      levels.id = "levels";
      for (var i = 0; i < 9; i++) levels.appendChild(el("i"));
      block.appendChild(levels);
      block.appendChild(el("p", "score-hint", "Listening… say the sentence, then tap Stop"));
      block.appendChild(el("p", "score-note voice-note", "Your voice goes to the browser's speech service to be turned into words. This app stores nothing and keeps no recording."));
      return;
    }

    if (state === "nocatch") {
      block.appendChild(el("p", "score-nocatch", "I did not catch that, try again."));
      var again = el("button", "btn small ghost", "Try again");
      again.type = "button";
      again.addEventListener("click", startRecording);
      block.appendChild(again);
      block.appendChild(el("p", "score-note voice-note", "Your voice goes to the browser's speech service to be turned into words. This app stores nothing and keeps no recording."));
      return;
    }

    if (state === "result" && last) {
      var num = el("div", "score-num", last.score + "%");
      block.appendChild(num);
      var legend = el("p", "score-legend");
      legend.appendChild(el("span", "lg ok", "clear"));
      legend.appendChild(el("span", "lg near", "close"));
      legend.appendChild(el("span", "lg miss", "missed"));
      block.appendChild(legend);
      block.appendChild(el("p", "score-sub", last.matched + " of " + last.count + " words understood"));
      if (last.said) block.appendChild(el("p", "score-said", 'Heard: "' + last.said + '"'));

      var beat = buildBeatLine(target);
      if (beat) block.appendChild(beat);

      var canvas = el("canvas", "pitch-canvas");
      canvas.id = "pitchCanvas";
      block.appendChild(canvas);
      var pl = el("p", "pitch-legend");
      pl.appendChild(el("span", "lg-user", "your pitch"));
      pl.appendChild(el("span", "lg-target", "the shape to aim for"));
      block.appendChild(pl);
      block.appendChild(el("p", "score-note", "The pitch line is a rough picture from the phone's microphone, not a lab measurement. The dashed line is the shape to aim for, not a recording of the model voice."));

      var row = el("div", "score-row");
      var retry = el("button", "btn small ghost", "Try again");
      retry.type = "button";
      retry.addEventListener("click", startRecording);
      row.appendChild(retry);
      block.appendChild(row);
      block.appendChild(el("p", "score-note", "The number is how much of the sentence the phone understood, not how native you sound."));
      block.appendChild(el("p", "score-note voice-note", "Your voice goes to the browser's speech service to be turned into words. This app stores nothing and keeps no recording."));
      return;
    }
  }

  /* ---------------- recording ---------------- */
  function stopMeter() {
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
    if (audioCtx) { try { audioCtx.close(); } catch (e) {} audioCtx = null; }
    analyser = null;
  }

  function stopTracks() {
    if (stream) {
      stream.getTracks().forEach(function (t) { try { t.stop(); } catch (e) {} });
      stream = null;
    }
  }

  function cleanup() {
    stopTimer && clearTimeout(stopTimer);
    stopTimer = 0;
    finishing = false;
    if (recorder && recorder.state !== "inactive") { try { recorder.stop(); } catch (e) {} }
    recorder = null;
    chunks = [];
    if (recog) { try { recog.onend = null; recog.stop(); } catch (e) {} recog = null; }
    stopMeter();
    stopTracks();
  }

  function startMeter() {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC || !stream) return;
    try {
      audioCtx = new AC();
      var src = audioCtx.createMediaStreamSource(stream);
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 512;
      src.connect(analyser);
    } catch (e) { return; }

    var data = new Uint8Array(analyser.fftSize);
    function tick() {
      if (!analyser) return;
      analyser.getByteTimeDomainData(data);
      var sum = 0;
      for (var i = 0; i < data.length; i++) {
        var v = (data[i] - 128) / 128;
        sum += v * v;
      }
      var rms = Math.sqrt(sum / data.length);
      var bars = document.querySelectorAll("#levels i");
      var level = Math.min(bars.length, Math.round(rms * 40));
      Array.prototype.forEach.call(bars, function (b, i) {
        b.classList.toggle("on", i < level);
      });
      rafId = requestAnimationFrame(tick);
    }
    tick();
  }

  function startRecording() {
    if (!SR) { state = "unsupported"; render(); return; }
    if (state === "recording") return;
    target = currentSentence();
    if (!target) return;

    cleanup();
    state = "recording";
    render();
    finishing = false;

    // microphone + level meter; the recording itself is never kept
    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      navigator.mediaDevices.getUserMedia({ audio: true }).then(function (s) {
        stream = s;
        startMeter();
        try {
          if (window.MediaRecorder) {
            recorder = new MediaRecorder(s);
            recorder.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
            recorder.start();
          }
        } catch (e) { recorder = null; }
      }).catch(function () {
        // the recogniser may still work without our own stream
      });
    }

    recog = new SR();
    recog.lang = "en-US";
    recog.interimResults = true;
    recog.continuous = false;
    recog.maxAlternatives = 3;

    var best = "";
    recog.onresult = function (event) {
      var text = "";
      for (var i = event.resultIndex; i < event.results.length; i++) {
        var res = event.results[i];
        for (var a = 0; a < res.length; a++) {
          var alt = res[a];
          if (res.isFinal && (!best || alt.transcript.length > best.length)) best = alt.transcript;
          else if (!res.isFinal) text += alt.transcript;
        }
      }
      if (text) {
        var hint = block.querySelector(".score-hint");
        if (hint) hint.textContent = text;
      }
    };

    recog.onerror = function (event) {
      var code = event && event.error;
      if (code === "no-speech" || code === "aborted") return;
      if (code === "not-allowed" || code === "service-not-allowed") {
        cleanup();
        state = "unsupported";
        block.innerHTML = "";
        block.classList.remove("hidden");
        block.appendChild(el("p", "score-note", "The microphone is blocked for this page. Allow the microphone in the browser settings, then try again."));
        return;
      }
      if (code === "network") {
        cleanup();
        state = "nocatch";
        render();
        return;
      }
    };

    recog.onend = function () { finishRecording(best); };

    try {
      recog.start();
    } catch (e) {
      cleanup();
      state = "nocatch";
      render();
      return;
    }

    stopTimer = setTimeout(function () { if (state === "recording") stopRecording(); }, 20000);
  }

  function stopRecording() {
    if (state !== "recording") return;
    try { if (recog) recog.stop(); } catch (e) {}
    if (!recog) finishRecording("");
  }

  function finishRecording(heard) {
    if (finishing) return;
    finishing = true;
    var said = String(heard || "").trim();
    var blob = null;
    if (chunks && chunks.length) {
      try { blob = new Blob(chunks, { type: (recorder && recorder.mimeType) || "audio/webm" }); } catch (e) { blob = null; }
    }
    cleanup();

    if (!said) {
      state = "nocatch";
      clearWords();
      render();
      return;
    }

    var result = alignSentence(target, said);
    last = { score: result.score, marks: result.marks, matched: result.matched, count: result.count || normalizeWords(target).length, said: said, pitch: null };
    state = "result";
    paintWords(result.marks);
    if (window.Mistakes) {
      window.Mistakes.record(normalizeWords(target), result.marks);
      if (window.updateMistakeCard) window.updateMistakeCard();
    }
    render();
    if (blob) decodeAndDraw(blob);
    else drawPitch();
  }

  function currentSentence() {
    if (SL.state.mode === "media") return "";
    var s = SL.state.sentences[SL.state.index];
    return s || "";
  }

  /* ---------------- wiring ---------------- */
  function setPhase(phase) {
    if (!block) return;
    if (SL.state.mode === "media") {
      state = "idle";
      clearWords();
      render();
      return;
    }
    if (phase === "listen") {
      state = "idle";
      clearWords();
      last = null;
      render();
      return;
    }
    if (phase === "turn") {
      target = currentSentence();
      state = SR ? "ready" : "unsupported";
      render();
    }
  }

  function boot() {
    block = $("scoreBlock");
    document.addEventListener("slphase", function (e) { setPhase(e.detail.phase); });
    document.addEventListener("slsentence", function () {
      clearWords();
      last = null;
      if (state === "result" || state === "nocatch") { state = "idle"; render(); }
    });
    document.addEventListener("click", function (e) {
      var t = e.target;
      if (t && t.id === "btnQuit") { cleanup(); }
    });
  }

  // used by the test harness: score a sentence against text the recogniser might return
  window.speakWord = function (w) {
    if (!SL || !SL.speak) return;
    try { SL.speak(String(w)); } catch (e) {}
  };

  window.SLScore = {
    align: alignSentence,
    simulate: function (targetText, saidText) {
      target = targetText;
      SL.state.sentences = [targetText];
      SL.state.index = 0;
      SL.state.mode = "text";
      var r = alignSentence(targetText, saidText);
      last = { score: r.score, marks: r.marks, matched: r.matched, count: r.count, said: saidText };
      state = "result";
      paintWords(r.marks);
      if (window.Mistakes) {
        window.Mistakes.record(normalizeWords(targetText), r.marks);
        if (window.updateMistakeCard) window.updateMistakeCard();
      }
      render();
      drawPitch();
      return r;
    },
    state: function () { return state; }
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
