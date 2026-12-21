/* ShadowLoop - pitch.
   The contour of the attempt is measured on the device with plain
   autocorrelation over the recorded buffer, on the device. The buffer is
   dropped when the attempt is over. (The speech recogniser keeps its own copy
   only long enough to send it to the browser's speech service.) The target line is the shape to aim
   for (strong words up, statements down, questions up at the end); it is not a
   recording of the model voice. */
(function () {
  "use strict";

  var MIN_HZ = 60;
  var MAX_HZ = 400;

  function mixdown(buffer) {
    var chans = [];
    var n = Math.min(2, buffer.numberOfChannels);
    for (var c = 0; c < n; c++) chans.push(buffer.getChannelData(c));
    var len = buffer.length;
    var out = new Float32Array(len);
    for (var i = 0; i < len; i++) {
      var v = 0;
      for (var k = 0; k < n; k++) v += chans[k][i];
      out[i] = v / n;
    }
    return out;
  }

  function downsample(data, from, to) {
    if (to >= from) return data;
    var ratio = from / to;
    var out = new Float32Array(Math.floor(data.length / ratio));
    for (var i = 0; i < out.length; i++) {
      var start = Math.floor(i * ratio);
      var end = Math.min(data.length, Math.floor((i + 1) * ratio));
      var sum = 0;
      for (var j = start; j < end; j++) sum += data[j];
      out[i] = sum / Math.max(1, end - start);
    }
    return out;
  }

  function contour(buffer) {
    var sr = 16000;
    var data = downsample(mixdown(buffer), buffer.sampleRate, sr);
    var frame = Math.floor(sr * 0.04);
    var hop = Math.floor(sr * 0.02);
    var minLag = Math.floor(sr / MAX_HZ);
    var maxLag = Math.floor(sr / MIN_HZ);
    var times = [], hz = [];

    for (var start = 0; start + frame + maxLag < data.length; start += hop) {
      var sum = 0, mean = 0;
      for (var i = 0; i < frame; i++) mean += data[start + i];
      mean /= frame;
      for (i = 0; i < frame; i++) {
        var v = data[start + i] - mean;
        sum += v * v;
      }
      var rms = Math.sqrt(sum / frame);
      if (rms < 0.006) { times.push(start / sr); hz.push(null); continue; }

      var bestLag = 0, bestCorr = 0, prev = 0, cur = 0, next = 0;
      for (var lag = minLag; lag <= maxLag; lag++) {
        var corr = 0, e1 = 0, e2 = 0;
        for (i = 0; i < frame; i++) {
          var a = data[start + i] - mean;
          var b = data[start + i + lag] - mean;
          corr += a * b;
          e1 += a * a;
          e2 += b * b;
        }
        var norm = corr / Math.sqrt((e1 * e2) || 1);
        if (norm > bestCorr) { bestCorr = norm; bestLag = lag; prev = cur; cur = norm; next = 0; }
        else if (bestLag) { next = norm; break; }
      }

      times.push(start / sr);
      if (bestLag && bestCorr > 0.32) {
        // parabolic refinement around the best lag
        var denom = (prev - 2 * cur + next);
        var shift = denom ? 0.5 * (prev - next) / denom : 0;
        var lagF = bestLag + Math.max(-0.5, Math.min(0.5, shift));
        var f = sr / lagF;
        hz.push(f >= MIN_HZ && f <= MAX_HZ ? f : null);
      } else {
        hz.push(null);
      }
    }
    return { times: times, hz: hz };
  }

  /* Relative semitones around the speaker's own median, so the shape is
     comparable without comparing voices. */
  function normalise(hz) {
    var voiced = hz.filter(function (v) { return v; }).sort(function (a, b) { return a - b; });
    if (!voiced.length) return null;
    var median = voiced[Math.floor(voiced.length / 2)];
    return hz.map(function (v) { return v ? 12 * Math.log(v / median) / Math.LN2 : null; });
  }

  /* The shape to aim for: strong words sit higher, and the last word rises for
     a question and falls for a statement. */
  function targetShape(text, words) {
    var strong = window.Stress ? window.Stress.strongIndexes(words) : [];
    var isStrong = {};
    strong.forEach(function (i) { isStrong[i] = true; });
    var last = String(text || "").trim().slice(-1);
    var endLevel = last === "?" ? 0.86 : (last === "!" ? 0.78 : 0.3);
    var points = [];
    words.forEach(function (w, i) {
      var t = words.length === 1 ? 0.5 : i / (words.length - 1);
      var level = isStrong[i] ? 0.66 : 0.42;
      points.push({ t: t, level: level });
    });
    if (points.length) points[points.length - 1].level = endLevel;
    return points;
  }

  function draw(canvas, opts) {
    var dpr = window.devicePixelRatio || 1;
    var w = canvas.clientWidth || 320;
    var h = canvas.clientHeight || 116;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    var ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    var padL = 8, padR = 8, padT = 10, padB = 16;
    var plotW = w - padL - padR;
    var plotH = h - padT - padB;
    var mid = padT + plotH / 2;

    ctx.strokeStyle = "#e2e9e7";
    ctx.lineWidth = 1;
    [0, 0.5, 1].forEach(function (f) {
      var y = padT + plotH * f;
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(w - padR, y);
      ctx.stroke();
    });

    // target shape
    if (opts.target && opts.target.length) {
      ctx.strokeStyle = "#9fb3ad";
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      opts.target.forEach(function (p, i) {
        var x = padL + plotW * Math.max(0, Math.min(1, p.t));
        var y = padT + plotH * (1 - p.level);
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // measured contour
    var semis = normalise(opts.hz || []);
    if (semis) {
      var span = 7; // semitones either side of the middle
      ctx.strokeStyle = "#12655a";
      ctx.lineWidth = 2.4;
      ctx.lineJoin = "round";
      var started = false;
      ctx.beginPath();
      for (var i = 0; i < semis.length; i++) {
        var v = semis[i];
        var x = padL + plotW * (i / Math.max(1, semis.length - 1));
        if (v === null) { started = false; continue; }
        var y = mid - (v / span) * (plotH / 2);
        y = Math.max(padT, Math.min(padT + plotH, y));
        if (!started) { ctx.moveTo(x, y); started = true; } else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    ctx.fillStyle = "#8b9a95";
    ctx.font = "10px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText("start", padL, h - 4);
    var endText = "end";
    ctx.fillText(endText, w - padR - ctx.measureText(endText).width, h - 4);
  }

  window.Pitch = { contour: contour, draw: draw, targetShape: targetShape };
})();
