(function () {
  'use strict';

  // Palette sourced from the --color-* custom properties on .acg-hero (hero.css).
  // Gradient runs top -> bottom: accent, then white/silver mids, then secondary accents.
  var GRADIENT_STOPS = [
    { t: 0.00, hex: '#7393AF' }, // --color-electric-iris (accent)
    { t: 0.35, hex: '#ffffff' }, // --color-bone-white
    { t: 0.55, hex: '#bdbdbd' }, // --color-silver-mist
    { t: 0.75, hex: '#b0bbc4' }, // --color-saffron-spark (secondary accent)
    { t: 1.00, hex: '#3E5C76' }  // --color-deep-verdant (secondary accent)
  ];
  var GLOW_COLOR = '#7393AF'; // --color-electric-iris
  var AMBIENT_COLOR = '#9a9a9a'; // --color-ash-gray

  var GRADIENT_STEPS = 32;

  function hexToRgb(hex) {
    var v = parseInt(hex.slice(1), 16);
    return { r: (v >> 16) & 255, g: (v >> 8) & 255, b: v & 255 };
  }

  function lerpColor(a, b, t) {
    var r = Math.round(a.r + (b.r - a.r) * t);
    var g = Math.round(a.g + (b.g - a.g) * t);
    var bl = Math.round(a.b + (b.b - a.b) * t);
    return 'rgb(' + r + ',' + g + ',' + bl + ')';
  }

  function buildGradientLUT(steps) {
    var stopsRgb = GRADIENT_STOPS.map(function (s) { return { t: s.t, rgb: hexToRgb(s.hex) }; });
    var lut = new Array(steps);
    for (var i = 0; i < steps; i++) {
      var t = i / (steps - 1);
      var a = stopsRgb[0], b = stopsRgb[stopsRgb.length - 1];
      for (var j = 0; j < stopsRgb.length - 1; j++) {
        if (t >= stopsRgb[j].t && t <= stopsRgb[j + 1].t) {
          a = stopsRgb[j];
          b = stopsRgb[j + 1];
          break;
        }
      }
      var span = Math.max(1e-6, b.t - a.t);
      var localT = Math.min(1, Math.max(0, (t - a.t) / span));
      lut[i] = lerpColor(a.rgb, b.rgb, localT);
    }
    return lut;
  }

  var GRADIENT_LUT = buildGradientLUT(GRADIENT_STEPS);

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  function clamp01(v) {
    return v < 0 ? 0 : v > 1 ? 1 : v;
  }

  function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  // ---- Silhouette generation -------------------------------------------------

  function samplePixelPoints(drawFn, cx, cy, glyphSize, canvasW, canvasH, boxHalfW, boxHalfH) {
    var off = document.createElement('canvas');
    off.width = Math.max(1, Math.round(canvasW));
    off.height = Math.max(1, Math.round(canvasH));
    var octx = off.getContext('2d');
    drawFn(octx, cx, cy, glyphSize);

    var x0 = Math.max(0, Math.floor(cx - boxHalfW));
    var y0 = Math.max(0, Math.floor(cy - boxHalfH));
    var x1 = Math.min(off.width, Math.ceil(cx + boxHalfW));
    var y1 = Math.min(off.height, Math.ceil(cy + boxHalfH));
    var w = Math.max(1, x1 - x0);
    var h = Math.max(1, y1 - y0);

    var data;
    try {
      data = octx.getImageData(x0, y0, w, h).data;
    } catch (e) {
      data = null;
    }

    var pts = [];
    if (data) {
      var step = 2;
      for (var y = 0; y < h; y += step) {
        for (var x = 0; x < w; x += step) {
          var idx = (y * w + x) * 4 + 3;
          if (data[idx] > 40) pts.push({ x: x0 + x, y: y0 + y });
        }
      }
    }
    if (pts.length === 0) pts.push({ x: cx, y: cy });
    return pts;
  }

  function pickN(pts, count) {
    var result = new Array(count);
    for (var i = 0; i < count; i++) {
      result[i] = pts[(Math.random() * pts.length) | 0];
    }
    return result;
  }

  function drawLetterA(octx, cx, cy, glyphHeight) {
    octx.font = '900 ' + Math.round(glyphHeight) + 'px Arial, sans-serif';
    octx.textAlign = 'center';
    octx.textBaseline = 'middle';
    octx.fillStyle = '#fff';
    octx.fillText('A', cx, cy);
  }

  function drawBulb(octx, cx, cy, glyphHeight) {
    var bulbR = glyphHeight * 0.30;
    var bulbCx = cx;
    var bulbCy = cy - glyphHeight * 0.12;

    octx.fillStyle = '#fff';
    octx.beginPath();
    octx.arc(bulbCx, bulbCy, bulbR, 0, Math.PI * 2);
    octx.fill();

    var neckTopW = bulbR * 0.85;
    var neckBotW = bulbR * 0.42;
    var neckTopY = bulbCy + bulbR * 0.72;
    var neckBotY = cy + glyphHeight * 0.40;
    octx.beginPath();
    octx.moveTo(bulbCx - neckTopW, neckTopY);
    octx.lineTo(bulbCx + neckTopW, neckTopY);
    octx.lineTo(bulbCx + neckBotW, neckBotY);
    octx.lineTo(bulbCx - neckBotW, neckBotY);
    octx.closePath();
    octx.fill();

    // screw-thread ridges cut into the base
    octx.globalCompositeOperation = 'destination-out';
    var ridgeCount = 3;
    for (var i = 1; i <= ridgeCount; i++) {
      var ridgeY = neckTopY + (neckBotY - neckTopY) * (i / (ridgeCount + 1));
      var ridgeW = neckTopW + (neckBotW - neckTopW) * (i / (ridgeCount + 1));
      octx.lineWidth = Math.max(1, glyphHeight * 0.014);
      octx.beginPath();
      octx.moveTo(bulbCx - ridgeW, ridgeY);
      octx.lineTo(bulbCx + ridgeW, ridgeY);
      octx.stroke();
    }

    // filament zigzag cut into the glass
    var fw = bulbR * 0.5;
    octx.lineWidth = Math.max(1, glyphHeight * 0.016);
    octx.beginPath();
    octx.moveTo(bulbCx - fw, bulbCy + bulbR * 0.32);
    octx.lineTo(bulbCx - fw * 0.28, bulbCy - bulbR * 0.38);
    octx.lineTo(bulbCx + fw * 0.28, bulbCy + bulbR * 0.32);
    octx.lineTo(bulbCx + fw, bulbCy - bulbR * 0.38);
    octx.stroke();
    octx.globalCompositeOperation = 'source-over';
  }

  function generateGlobePoints(count, cx, cy, radius) {
    var pts = new Array(count);
    var spiralTurns = 0.85;
    for (var i = 0; i < count; i++) {
      var r = radius * Math.sqrt(Math.random());
      var angle = Math.random() * Math.PI * 2 + (r / radius) * spiralTurns * Math.PI * 2;
      pts[i] = { x: cx + r * Math.cos(angle), y: cy + r * Math.sin(angle) };
    }
    return pts;
  }

  function figureRegion(w, h) {
    if (w < 768) {
      return {
        cx: w * 0.5,
        cy: h * 0.30,
        size: Math.min(h * 0.24, w * 0.42)
      };
    }
    return {
      cx: w * 0.28,
      cy: h * 0.5,
      size: Math.min(h * 0.30, w * 0.30)
    };
  }

  function buildShapePoints(shapeName, count, region, canvasW, canvasH) {
    var boxHalf = region.size * 1.15;
    if (shapeName === 'bulb') {
      var pts = samplePixelPoints(drawBulb, region.cx, region.cy, region.size, canvasW, canvasH, boxHalf, boxHalf);
      return pickN(pts, count);
    }
    if (shapeName === 'letter') {
      var pts2 = samplePixelPoints(drawLetterA, region.cx, region.cy, region.size * 1.7, canvasW, canvasH, boxHalf, boxHalf);
      return pickN(pts2, count);
    }
    // globe
    return generateGlobePoints(count, region.cx, region.cy, region.size * 0.85);
  }

  // ---- Particle field ---------------------------------------------------------

  function createParticle(isFigure) {
    return {
      isFigure: isFigure,
      shapePos: [{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }],
      cloudX: 0,
      cloudY: 0,
      x: 0,
      y: 0,
      size: 2,
      rotation: rand(0, Math.PI * 2),
      rotationSpeed: rand(-0.4, 0.4),
      driftAmpX: rand(2, 4),
      driftAmpY: rand(2, 4),
      driftFreqX: rand(0.25, 0.6),
      driftFreqY: rand(0.25, 0.6),
      driftPhaseX: rand(0, Math.PI * 2),
      driftPhaseY: rand(0, Math.PI * 2),
      driftVx: rand(-6, 6),
      driftVy: rand(-6, 6),
      morphSkew: rand(-0.18, 0.18),
      baseOpacity: 0.5,
      twinklePhase: rand(0, Math.PI * 2),
      twinkleSpeed: rand(0.4, 1.1),
      opacity: 0,
      isGlow: false
    };
  }

  function initHero(section) {
    var stage = section.querySelector('.acg-hero__stage');
    var canvas = section.querySelector('.acg-hero__canvas');
    var panels = section.querySelectorAll('.acg-hero__panel');
    var cta = section.querySelector('.acg-hero__cta');
    if (!canvas || !stage) return;
    var ctx = canvas.getContext('2d');
    var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    var width = 0;
    var height = 0;
    var dpr = 1;
    var isMobile = false;
    var particles = [];
    var rafId = null;

    // Shape sequence timing, as fraction of scroll progress p (0..1).
    // Desktop: bulb -> globe -> letter. Mobile: bulb -> letter only (perf fallback).
    var desktopPhases = [
      { holdFrom: 0.00, holdTo: 0.22, shape: 0 },
      { morphFrom: 0.22, morphTo: 0.42, from: 0, to: 1 },
      { holdFrom: 0.42, holdTo: 0.58, shape: 1 },
      { morphFrom: 0.58, morphTo: 0.78, from: 1, to: 2 },
      { holdFrom: 0.78, holdTo: 1.00, shape: 2 }
    ];
    var mobilePhases = [
      { holdFrom: 0.00, holdTo: 0.35, shape: 0 },
      { morphFrom: 0.35, morphTo: 0.65, from: 0, to: 1 },
      { holdFrom: 0.65, holdTo: 1.00, shape: 1 }
    ];

    var smoothedP = 0;
    var currentPhaseText = 0;

    var ALPHA_BUCKETS = 8;
    var buckets = [];
    for (var b = 0; b < GRADIENT_STEPS * ALPHA_BUCKETS; b++) buckets.push([]);
    var ambientBuckets = [];
    for (var ab1 = 0; ab1 < ALPHA_BUCKETS; ab1++) ambientBuckets.push([]);
    var glowBucket = [];

    function particleCountFor(w) {
      return w < 768 ? 800 : 3200;
    }

    function buildParticles() {
      var total = particleCountFor(width);
      var figureCount = Math.round(total * 0.90);
      var ambientCount = total - figureCount;
      var region = figureRegion(width, height);
      var shapeNames = isMobile ? ['bulb', 'letter'] : ['bulb', 'globe', 'letter'];

      var shapePointSets = shapeNames.map(function (name) {
        return buildShapePoints(name, figureCount, region, width, height);
      });

      var list = [];
      var i, p;

      for (i = 0; i < figureCount; i++) {
        p = createParticle(true);
        for (var s = 0; s < shapePointSets.length; s++) {
          p.shapePos[s] = shapePointSets[s][i];
        }
        if (shapePointSets.length === 2) p.shapePos[2] = shapePointSets[1][i];
        p.size = isMobile ? rand(1, 2.6) : rand(1, 3);
        p.baseOpacity = rand(0.35, 0.9);
        p.isGlow = p.baseOpacity > 0.75;
        list.push(p);
      }

      for (i = 0; i < ambientCount; i++) {
        p = createParticle(false);
        p.cloudX = rand(0, width);
        p.cloudY = rand(0, height);
        p.size = isMobile ? rand(1, 2) : rand(1, 2.4);
        p.baseOpacity = rand(0.05, 0.16);
        list.push(p);
      }

      particles = list;
    }

    function resize() {
      var rect = stage.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      isMobile = width < 768;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      canvas.style.width = width + 'px';
      canvas.style.height = height + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      buildParticles();
    }

    function computeRawP() {
      var rect = section.getBoundingClientRect();
      var scrollable = section.offsetHeight - window.innerHeight;
      if (scrollable <= 0) return 0;
      return clamp01(-rect.top / scrollable);
    }

    function shapeMixFor(p) {
      var phases = isMobile ? mobilePhases : desktopPhases;
      for (var i = 0; i < phases.length; i++) {
        var ph = phases[i];
        if (ph.shape !== undefined) {
          if (p >= ph.holdFrom && p <= ph.holdTo) return { from: ph.shape, to: ph.shape, mix: 0 };
        } else {
          if (p >= ph.morphFrom && p <= ph.morphTo) {
            var t = (p - ph.morphFrom) / (ph.morphTo - ph.morphFrom);
            return { from: ph.from, to: ph.to, mix: t };
          }
        }
      }
      // fallback: clamp to nearest edge
      if (p < phases[0].holdFrom) return { from: 0, to: 0, mix: 0 };
      var last = phases[phases.length - 1];
      return { from: last.shape, to: last.shape, mix: 0 };
    }

    function addTriangleToPath(path, x, y, size, rotation) {
      var cos = Math.cos(rotation);
      var sin = Math.sin(rotation);
      var v1x = 0, v1y = -size;
      var v2x = size * 0.87, v2y = size * 0.6;
      var v3x = -size * 0.87, v3y = size * 0.6;
      var x1 = x + v1x * cos - v1y * sin, y1 = y + v1x * sin + v1y * cos;
      var x2 = x + v2x * cos - v2y * sin, y2 = y + v2x * sin + v2y * cos;
      var x3 = x + v3x * cos - v3y * sin, y3 = y + v3x * sin + v3y * cos;
      path.moveTo(x1, y1);
      path.lineTo(x2, y2);
      path.lineTo(x3, y3);
      path.closePath();
    }

    function updateTextPhase(p) {
      var phase = p < 0.36 ? 1 : (p < 0.68 ? 2 : 3);
      if (phase === currentPhaseText) return;
      currentPhaseText = phase;
      panels.forEach(function (panel) {
        var panelPhase = Number(panel.getAttribute('data-phase'));
        var active = panelPhase === phase;
        panel.classList.toggle('is-active', active);
        if (active) panel.removeAttribute('aria-hidden');
        else panel.setAttribute('aria-hidden', 'true');
      });
      if (cta) cta.classList.toggle('is-emphasized', phase === 3);
    }

    function render(time, animated, pForRender) {
      ctx.clearRect(0, 0, width, height);

      var region = figureRegion(width, height);
      var regionTop = region.cy - region.size * 1.1;
      var regionHeight = region.size * 2.2;

      var shapeState = shapeMixFor(pForRender);

      for (var i = 0; i < buckets.length; i++) buckets[i].length = 0;
      for (var i2 = 0; i2 < ambientBuckets.length; i2++) ambientBuckets[i2].length = 0;
      glowBucket.length = 0;

      for (i = 0; i < particles.length; i++) {
        var p = particles[i];
        var baseX, baseY;

        if (p.isFigure) {
          var fromPt = p.shapePos[shapeState.from];
          var toPt = p.shapePos[shapeState.to];
          var localMix = shapeState.mix;
          if (localMix > 0 && localMix < 1) {
            localMix = clamp01(localMix + p.morphSkew);
            localMix = easeInOutCubic(localMix);
          } else {
            localMix = shapeState.mix;
          }
          baseX = fromPt.x + (toPt.x - fromPt.x) * localMix;
          baseY = fromPt.y + (toPt.y - fromPt.y) * localMix;
        } else {
          if (animated) {
            p.cloudX += p.driftVx * 0.016;
            p.cloudY += p.driftVy * 0.016;
            var marginX = width * 0.1;
            var marginY = height * 0.1;
            if (p.cloudX < -marginX) p.cloudX = width + marginX;
            if (p.cloudX > width + marginX) p.cloudX = -marginX;
            if (p.cloudY < -marginY) p.cloudY = height + marginY;
            if (p.cloudY > height + marginY) p.cloudY = -marginY;
          }
          baseX = p.cloudX;
          baseY = p.cloudY;
        }

        var jx = 0, jy = 0;
        if (animated) {
          jx = Math.sin(time * 0.001 * p.driftFreqX + p.driftPhaseX) * p.driftAmpX;
          jy = Math.cos(time * 0.001 * p.driftFreqY + p.driftPhaseY) * p.driftAmpY;
        }

        p.x = baseX + jx;
        p.y = baseY + jy;

        if (animated) {
          p.rotation += p.rotationSpeed * 0.016;
          var twinkle = 0.55 + 0.45 * Math.sin(time * 0.001 * p.twinkleSpeed + p.twinklePhase);
          p.opacity = p.baseOpacity * twinkle;
        } else {
          p.opacity = p.baseOpacity;
        }

        var ny = clamp01((p.y - regionTop) / regionHeight);
        var colorIdx = p.isFigure
          ? Math.round(ny * (GRADIENT_STEPS - 1))
          : -1;

        var alphaBucket = Math.max(0, Math.min(ALPHA_BUCKETS - 1, Math.round(p.opacity * (ALPHA_BUCKETS - 1))));

        if (p.isGlow && p.isFigure) {
          glowBucket.push(p);
        }

        if (p.isFigure) {
          buckets[colorIdx * ALPHA_BUCKETS + alphaBucket].push(p);
        } else {
          ambientBuckets[alphaBucket].push(p);
        }
      }

      ctx.lineWidth = Math.max(1, 1.1 * dpr) / dpr;

      // ambient pass (ash-gray, low alpha)
      for (var ab0 = 0; ab0 < ALPHA_BUCKETS; ab0++) {
        var ambientBucket = ambientBuckets[ab0];
        if (ambientBucket.length === 0) continue;
        var ambientPath = new Path2D();
        for (var k0 = 0; k0 < ambientBucket.length; k0++) {
          var abp = ambientBucket[k0];
          addTriangleToPath(ambientPath, abp.x, abp.y, abp.size, abp.rotation);
        }
        ctx.strokeStyle = AMBIENT_COLOR;
        ctx.globalAlpha = ab0 / (ALPHA_BUCKETS - 1);
        ctx.stroke(ambientPath);
      }

      // figure pass, bucketed by gradient color + alpha
      for (var ci = 0; ci < GRADIENT_STEPS; ci++) {
        for (var ab = 0; ab < ALPHA_BUCKETS; ab++) {
          var bucket = buckets[ci * ALPHA_BUCKETS + ab];
          if (!bucket || bucket.length === 0) continue;
          var path = new Path2D();
          for (var k = 0; k < bucket.length; k++) {
            var bp = bucket[k];
            addTriangleToPath(path, bp.x, bp.y, bp.size, bp.rotation);
          }
          ctx.strokeStyle = GRADIENT_LUT[ci];
          ctx.globalAlpha = ab / (ALPHA_BUCKETS - 1);
          ctx.stroke(path);
        }
      }

      // glow pass for brightest figure particles
      if (glowBucket.length > 0) {
        var glowPath = new Path2D();
        for (var g = 0; g < glowBucket.length; g++) {
          var gp = glowBucket[g];
          addTriangleToPath(glowPath, gp.x, gp.y, gp.size * 1.3, gp.rotation);
        }
        ctx.save();
        ctx.shadowBlur = 6;
        ctx.shadowColor = GLOW_COLOR;
        ctx.strokeStyle = GLOW_COLOR;
        ctx.globalAlpha = 0.5;
        ctx.stroke(glowPath);
        ctx.restore();
      }

      ctx.globalAlpha = 1;
    }

    function step(time) {
      var rawP = computeRawP();
      smoothedP += (rawP - smoothedP) * 0.08;
      updateTextPhase(smoothedP);
      render(time, true, smoothedP);
      rafId = requestAnimationFrame(step);
    }

    resize();

    if (reducedMotion) {
      // Static fallback: shape 1 only, panels 1 & 2 both visible in normal flow
      // (panel 3 is display:none via CSS, so its aria-hidden is inert).
      panels.forEach(function (panel) {
        var panelPhase = Number(panel.getAttribute('data-phase'));
        if (panelPhase === 1 || panelPhase === 2) panel.removeAttribute('aria-hidden');
      });
      render(0, false, 0);
    } else {
      rafId = requestAnimationFrame(step);

      document.addEventListener('visibilitychange', function () {
        if (document.hidden) {
          if (rafId) cancelAnimationFrame(rafId);
          rafId = null;
        } else if (!rafId) {
          rafId = requestAnimationFrame(step);
        }
      });
    }

    var resizeTimer = null;
    window.addEventListener('resize', function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () {
        resize();
        if (reducedMotion) render(0, false, 0);
      }, 150);
    });
  }

  function init() {
    var heroes = document.querySelectorAll('.acg-hero');
    for (var i = 0; i < heroes.length; i++) {
      initHero(heroes[i]);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
