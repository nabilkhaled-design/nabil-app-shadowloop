/* ShadowLoop - media mode: upload a video or audio file, cut it at the pauses. */
(function () {
  "use strict";

  var SL = window.SL;
  var $ = function (id) { return document.getElementById(id); };

  var mediaEl = $("mediaEl");
  var currentSeg = null;
  var segTimer = null;
  var objectUrl = null;
  var segments = [];

  function fmt(t) {
    t = Math.max(0, t || 0);
    var m = Math.floor(t / 60);
    var s = Math.floor(t % 60);
    return m + ":" + (s < 10 ? "0" : "") + s;
  }

  function pauseMedia() {
    try { mediaEl.pause(); } catch (e) {}
    if (segTimer) { clearInterval(segTimer); segTimer = null; }
  }

  /* ---------- silence analysis ---------- */
  function analyse(buffer) {
    var sr = buffer.sampleRate;
    var chans = [];
    for (var c = 0; c < Math.min(2, buffer.numberOfChannels); c++) chans.push(buffer.getChannelData(c));
    var frame = Math.max(256, Math.floor(sr * 0.03)); // 30 ms
    var nFrames = Math.floor(buffer.length / frame);
    var rms = new Float32Array(nFrames);
    var peak = 0;
    for (var f = 0; f < nFrames; f++) {
      var sum = 0, off = f * frame;
      for (var i = 0; i < frame; i += 2) {
        var v = 0;
        for (var k = 0; k < chans.length; k++) v += chans[k][off + i] || 0;
        v /= chans.length;
        sum += v * v;
      }
      var r = Math.sqrt(sum / (frame / 2));
      rms[f] = r;
      if (r > peak) peak = r;
    }
    if (!nFrames || peak <= 0) return [];

    var thresh = Math.max(peak * 0.07, 0.006);
    var minSilence = Math.round(0.32 / 0.03); // 0.32 s of quiet ends a segment
    var minSeg = 0.45;                          // skip fragments shorter than this
    var maxSeg = 14;                            // long unbroken speech is split

    var segs = [];
    var startFrame = -1;
    var quiet = 0;

    for (var j = 0; j < nFrames; j++) {
      var loud = rms[j] > thresh;
      if (loud) {
        if (startFrame < 0) startFrame = j;
        quiet = 0;
      } else if (startFrame >= 0) {
        quiet++;
        if (quiet >= minSilence) {
          var endF = j - quiet;
          segs.push({ start: startFrame * 0.03, end: (endF + 1) * 0.03 });
          startFrame = -1;
          quiet = 0;
        }
      }
    }
    if (startFrame >= 0) segs.push({ start: startFrame * 0.03, end: buffer.length / sr });

    // tidy: drop tiny bits, merge very short ones into the previous segment
    var out = [];
    segs.forEach(function (s) {
      var d = s.end - s.start;
      if (d < minSeg) {
        if (out.length) out[out.length - 1].end = s.end;
        return;
      }
      out.push({ start: s.start, end: s.end });
    });

    // split anything longer than maxSeg at even points
    var split = [];
    out.forEach(function (s) {
      var d = s.end - s.start;
      if (d <= maxSeg) { split.push(s); return; }
      var parts = Math.ceil(d / maxSeg);
      var step = d / parts;
      for (var p = 0; p < parts; p++) {
        split.push({ start: s.start + p * step, end: s.start + (p + 1) * step });
      }
    });

    // small lead-in and tail so words are not clipped
    return split.map(function (s) {
      return {
        start: Math.max(0, s.start - 0.12),
        end: Math.min(buffer.duration || s.end + 0.25, s.end + 0.25)
      };
    });
  }

  /* ---------- file handling ---------- */
  function handleFile(file) {
    if (!file) return;
    if (objectUrl) { URL.revokeObjectURL(objectUrl); objectUrl = null; }
    objectUrl = URL.createObjectURL(file);
    mediaEl.src = objectUrl;

    var card = $("analyseCard");
    card.classList.remove("hidden");
    card.innerHTML = '<div class="spinner"></div><span>Reading the audio…</span>';

    var isAudio = /^audio\//.test(file.type) || /\.(mp3|m4a|wav|ogg|aac|flac)$/i.test(file.name);
    $("mediaWrap").classList.toggle("audio-only", isAudio);
    $("audioCard").classList.toggle("hidden", !isAudio);
    $("audioName").textContent = file.name;

    var reader = new FileReader();
    reader.onload = function () {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return fail("This browser cannot read audio here.");
      var ctx;
      try { ctx = new AC(); } catch (e) { return fail("This browser cannot read audio here."); }
      var buf = reader.result;
      var done = function (audioBuffer) {
        try { ctx.close(); } catch (e) {}
        segments = analyse(audioBuffer);
        if (!segments.length) return fail("No sound was found in this file.");
        SL.state.segments = segments;
        showReady(file, audioBuffer.duration, segments);
      };
      try {
        var p = ctx.decodeAudioData(buf.slice(0), done, function () { fail("This file could not be decoded. Try MP3 or MP4."); });
        if (p && p.then) p.then(done, function () { fail("This file could not be decoded. Try MP3 or MP4."); });
      } catch (e) {
        fail("This file could not be decoded. Try MP3 or MP4.");
      }
    };
    reader.onerror = function () { fail("The file could not be read."); };
    reader.readAsArrayBuffer(file);
  }

  function fail(msg) {
    var card = $("analyseCard");
    card.classList.remove("hidden");
    card.innerHTML = '<span>' + msg + '</span>';
  }

  function showReady(file, duration, segs) {
    var card = $("analyseCard");
    card.classList.remove("hidden");
    var total = segs.reduce(function (a, s) { return a + (s.end - s.start); }, 0);
    card.innerHTML =
      '<div class="ready">' +
        '<strong>' + segs.length + ' segments found</strong>' +
        '<span>' + (file.name.length > 28 ? file.name.slice(0, 26) + '…' : file.name) + ' · ' + fmt(total) + ' of speech</span>' +
        '<button type="button" class="btn primary" id="btnStartMedia">Start shadowing</button>' +
      '</div>';
    $("btnStartMedia").addEventListener("click", function () { startMediaPractice(); });
  }

  /* ---------- practice ---------- */
  function startMediaPractice() {
    if (!segments.length) return;
    SL.state.mode = "media";
    SL.state.segments = segments;
    SL.state.index = 0;
    SL.state.done = 0;
    $("modeChip").textContent = "Video";
    $("mediaWrap").classList.remove("hidden");
    $("timeline").classList.remove("hidden");
    $("subtitleBox").classList.add("hidden");
    $("practiceHint").classList.add("hidden");
    $("homeView").classList.add("hidden");
    $("finishView").classList.add("hidden");
    $("practiceView").classList.remove("hidden");
    buildTimeline();
    playSegment(0, false);
  }

  function buildTimeline() {
    var track = $("timelineTrack");
    track.innerHTML = "";
    segments.forEach(function (s, i) {
      var d = document.createElement("div");
      d.className = "seg-block";
      d.style.flexGrow = String(Math.max(0.4, s.end - s.start));
      d.setAttribute("data-i", i);
      track.appendChild(d);
    });
  }

  function markTimeline() {
    Array.prototype.forEach.call(document.querySelectorAll(".seg-block"), function (b) {
      var i = Number(b.getAttribute("data-i"));
      b.classList.toggle("now", i === SL.state.index);
      b.classList.toggle("done", i < SL.state.index);
    });
    var s = segments[SL.state.index];
    if (s) {
      $("timelineInfo").textContent = "Segment " + (SL.state.index + 1) + " of " + segments.length +
        " · " + fmt(s.start) + " – " + fmt(s.end);
    }
  }

  function playSegment(i, replay) {
    if (i >= segments.length) return SL.finishPractice();
    pauseMedia();
    currentSeg = segments[i];
    SL.state.index = i;
    SL.setProgress();
    markTimeline();
    SL.setPhase("listen");

    var seg = currentSeg;
    var go = function () {
      try {
        mediaEl.currentTime = seg.start;
      } catch (e) {}
      var pr = mediaEl.play();
      if (pr && pr.catch) {
        pr.catch(function () {
          SL.setPhase("turn");
          $("stateText").textContent = "Tap Play again to hear it";
        });
      }
      if (segTimer) clearInterval(segTimer);
      segTimer = setInterval(function () {
        if (mediaEl.currentTime >= seg.end - 0.03) {
          pauseMedia();
          SL.setPhase("turn");
        }
      }, 60);
    };

    if (mediaEl.readyState >= 1) go();
    else mediaEl.addEventListener("loadedmetadata", function once() {
      mediaEl.removeEventListener("loadedmetadata", once);
      go();
    });
  }

  function nextSegment() {
    if (SL.state.index < segments.length) SL.state.done++;
    var next = SL.state.index + 1;
    if (next >= segments.length) return SL.finishPractice();
    playSegment(next, false);
  }

  window.SL.pauseMedia = pauseMedia;
  window.SL.mediaNext = nextSegment;
  window.SL.mediaReplay = function () { playSegment(SL.state.index, true); };

  /* ---------- wiring ---------- */
  var input = $("fileInput");
  if (input) input.addEventListener("change", function () { handleFile(input.files && input.files[0]); });

  var dz = $("dropzone");
  if (dz) {
    dz.addEventListener("dragover", function (e) { e.preventDefault(); });
    dz.addEventListener("drop", function (e) {
      e.preventDefault();
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) handleFile(e.dataTransfer.files[0]);
    });
  }
})();
