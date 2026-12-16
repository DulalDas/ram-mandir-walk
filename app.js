/* Shri Ram Janmabhoomi Mandir - photo walk. Plain JS, no libraries. */
(function () {
  'use strict';

  var T = window.TOUR;
  var stops = T.stops;
  var LAST = stops.length - 1;

  var stage = document.getElementById('stage');
  var frame = document.getElementById('frame');
  var photo = document.getElementById('photo');
  var markersEl = document.getElementById('markers');
  var loader = document.getElementById('loader');
  var hint = document.getElementById('hint');
  var idxEl = document.getElementById('idx');
  var totalEl = document.getElementById('total');
  var nameEl = document.getElementById('stopName');
  var bnEl = document.getElementById('stopBn');
  var crEl = document.getElementById('stopCr');
  var routeEl = document.getElementById('route');
  var btnPrev = document.getElementById('btnPrev');
  var btnNext = document.getElementById('btnNext');
  var btnWalk = document.getElementById('btnWalk');
  var btnInfo = document.getElementById('btnInfo');
  var btnCredits = document.getElementById('btnCredits');
  var btnBegin = document.getElementById('btnBegin');
  var introEl = document.getElementById('intro');
  var introBg = document.getElementById('introBg');
  var panel = document.getElementById('panel');
  var credits = document.getElementById('credits');

  var idx = 0;
  var started = false;
  var walking = false;
  var walkTimer = null;
  var z = 1, px = 0, py = 0;
  var OW = 1, OH = 1;
  var markerNodes = [];
  var hintTimer = null;

  /* Marker position for the "walk on" hotspot, in fractions of the frame. */
  var HOTSPOTS = {
    s1: { x: 0.54, y: 0.64, label: 'Walk to Hanuman Garhi' },
    s2: { x: 0.50, y: 0.66, label: 'Go down to the mandir' },
    s3: { x: 0.50, y: 0.62, label: 'Walk the parikrama' },
    s4: { x: 0.33, y: 0.60, label: 'Round the corner' },
    s5: { x: 0.52, y: 0.64, label: 'Go in for darshan' },
    s6: { x: 0.50, y: 0.64, label: 'Step back outside' },
    s7: { x: 0.50, y: 0.62, label: 'Start the walk again' }
  };

  var CHEVRON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="M13 6l6 6-6 6"/></svg>';

  /* ---------- geometry ---------- */
  function stageSize() { return { w: stage.clientWidth || 1, h: stage.clientHeight || 1 }; }

  function computeFrame() {
    var s = stageSize();
    var st = stops[idx] || {};
    var iw = st.w || 1500, ih = st.h || 1000;
    var contain = isContain(st);
    var scale;
    if (contain) {
      scale = Math.min(s.w / iw, s.h / ih) * 1.0;
    } else {
      var over = Math.min(s.w, s.h) < 560 ? 1.08 : 1.15;
      scale = Math.max(s.w / iw, s.h / ih) * over;
    }
    OW = Math.max(1, Math.round(iw * scale));
    OH = Math.max(1, Math.round(ih * scale));
    frame.style.width = OW + 'px';
    frame.style.height = OH + 'px';
  }

  function isContain(st) {
    var s = stageSize();
    var stageAspect = s.w / s.h;
    return st.fit === 'contain' && stageAspect > 1.05;
  }

  function clampPan() {
    var s = stageSize();
    var maxX = Math.max(0, (OW * z - s.w) / 2);
    var maxY = Math.max(0, (OH * z - s.h) / 2);
    if (px > maxX) px = maxX;
    if (px < -maxX) px = -maxX;
    if (py > maxY) py = maxY;
    if (py < -maxY) py = -maxY;
  }

  function apply() {
    frame.style.transform = 'translate(-50%,-50%) translate(' + px.toFixed(2) + 'px,' + py.toFixed(2) + 'px) scale(' + z.toFixed(4) + ')';
    var inv = (1 / z).toFixed(4);
    for (var i = 0; i < markerNodes.length; i++) {
      markerNodes[i].style.transform = 'translate(-50%,-50%) scale(' + inv + ')';
    }
  }

  function resetView(st) {
    z = 1;
    var s = stageSize();
    var f = (st && st.focus) ? st.focus.split(' ') : ['50%', '50%'];
    var fx = parseFloat(f[0]) / 100, fy = parseFloat(f[1]) / 100;
    if (isNaN(fx)) fx = 0.5;
    if (isNaN(fy)) fy = 0.5;
    px = (0.5 - fx) * Math.max(0, OW - s.w);
    py = (0.5 - fy) * Math.max(0, OH - s.h);
    clampPan();
    apply();
  }

  /* ---------- stops ---------- */
  function buildMarkers() {
    markersEl.innerHTML = '';
    markerNodes = [];
    var st = stops[idx];
    var h = HOTSPOTS[st.id];
    if (!h) return;
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'marker';
    b.style.left = (h.x * 100) + '%';
    b.style.top = (h.y * 100) + '%';
    b.setAttribute('data-label', h.label);
    b.setAttribute('aria-label', h.label);
    b.innerHTML = CHEVRON;
    b.addEventListener('click', function (e) {
      e.stopPropagation();
      stopWalk();
      setStop(idx === LAST ? 0 : idx + 1, true);
    });
    markersEl.appendChild(b);
    markerNodes.push(b);
    apply();
  }

  function updateChrome() {
    var st = stops[idx];
    idxEl.textContent = String(idx + 1);
    nameEl.textContent = st.name;
    bnEl.textContent = st.bn || '';
    crEl.textContent = 'Photo: ' + (st.cr || st.credit.author);
    btnPrev.disabled = idx === 0;
    btnNext.disabled = idx === LAST;
    btnPrev.style.opacity = idx === 0 ? '.35' : '1';
    btnNext.style.opacity = idx === LAST ? '.35' : '1';
    var dots = routeEl.querySelectorAll('.dot');
    for (var i = 0; i < dots.length; i++) {
      dots[i].classList.toggle('on', i === idx);
      dots[i].setAttribute('aria-current', i === idx ? 'true' : 'false');
    }
    document.title = st.name + ' \u00b7 Ram Mandir photo walk';
  }

  function applyFit(st) {
    photo.style.objectFit = isContain(st) ? 'contain' : 'cover';
  }

  function preload(i) {
    if (i < 0 || i > LAST) return;
    var im = new Image();
    im.src = stops[i].img;
  }

  function setStop(n, animate) {
    if (n < 0) n = 0;
    if (n > LAST) n = LAST;
    var same = (n === idx) && photo.getAttribute('src');
    idx = n;
    var st = stops[n];

    stage.style.backgroundImage = 'url("' + st.lqip + '")';
    photo.style.objectPosition = st.focus || '50% 50%';
    applyFit(st);
    computeFrame();
    resetView(st);
    updateChrome();
    buildMarkers();
    preload(n + 1);
    preload(n - 1);

    if (same && photo.classList.contains('ready')) return;

    photo.classList.remove('ready');
    loader.classList.add('on');
    var done = function () {
      photo.classList.add('ready');
      loader.classList.remove('on');
    };
    photo.onload = done;
    photo.onerror = done;
    photo.src = st.img;
    photo.alt = st.name + '. Photograph by ' + st.credit.author + ', ' + st.credit.lic + '.';
    if (photo.complete && photo.naturalWidth) done();
  }

  /* ---------- drag, zoom ---------- */
  var pointers = new Map();
  var drag = { active: false, sx: 0, sy: 0, ox: 0, oy: 0, moved: false, lastT: 0, vx: 0, vy: 0 };
  var lastTap = { t: 0, x: 0, y: 0 };
  var pinch = null;
  var inertia = null;

  function stopInertia() { if (inertia) { cancelAnimationFrame(inertia); inertia = null; } }

  function startInertia(vx, vy) {
    stopInertia();
    var decay = 0.94;
    function step() {
      vx *= decay; vy *= decay;
      if (Math.abs(vx) < 0.05 && Math.abs(vy) < 0.05) { inertia = null; return; }
      px += vx * 16; py += vy * 16;
      clampPan(); apply();
      inertia = requestAnimationFrame(step);
    }
    inertia = requestAnimationFrame(step);
  }

  function onDown(e) {
    if (e.target.closest && e.target.closest('.marker')) return;
    if (e.target.closest && e.target.closest('button')) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    stopInertia();
    hideHint();
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) {
      drag.active = true;
      drag.moved = false;
      drag.sx = e.clientX; drag.sy = e.clientY;
      drag.ox = px; drag.oy = py;
      drag.vx = 0; drag.vy = 0; drag.lastT = performance.now();
      stage.classList.add('dragging');
    } else if (pointers.size === 2) {
      var p = Array.from(pointers.values());
      pinch = { d: Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y), z: z };
      drag.active = false;
    }
    if (e.pointerType !== 'mouse') {
      var now = performance.now();
      if (now - lastTap.t < 320 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 40) {
        toggleZoom();
        lastTap.t = 0;
      } else {
        lastTap = { t: now, x: e.clientX, y: e.clientY };
      }
    }
  }

  function onMove(e) {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && pointers.size >= 2) {
      var p = Array.from(pointers.values());
      var d = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
      z = Math.min(2.4, Math.max(1, pinch.z * (d / pinch.d)));
      clampPan(); apply();
      return;
    }
    if (!drag.active) return;
    var dx = e.clientX - drag.sx;
    var dy = e.clientY - drag.sy;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) drag.moved = true;
    px = drag.ox + dx; py = drag.oy + dy;
    clampPan(); apply();
    var t = performance.now();
    var dt = Math.max(1, t - drag.lastT);
    drag.vx = (e.clientX - drag.sx) / dt * 0.9 + drag.vx * 0.1;
    drag.vy = (e.clientY - drag.sy) / dt * 0.9 + drag.vy * 0.1;
    drag.lastT = t;
    drag.sx = e.clientX; drag.sy = e.clientY;
    drag.ox = px; drag.oy = py;
  }

  function onUp(e) {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = null;
    if (pointers.size === 0) {
      stage.classList.remove('dragging');
      if (drag.active && drag.moved) startInertia(drag.vx, drag.vy);
      drag.active = false;
    }
  }

  function toggleZoom() {
    z = z > 1.05 ? 1 : 1.8;
    clampPan(); apply();
  }

  stage.addEventListener('pointerdown', onDown);
  stage.addEventListener('pointermove', onMove);
  stage.addEventListener('pointerup', onUp);
  stage.addEventListener('pointercancel', onUp);
  stage.addEventListener('lostpointercapture', onUp);
  stage.addEventListener('wheel', function (e) {
    e.preventDefault();
    hideHint();
    z = Math.min(2.4, Math.max(1, z * Math.exp(-e.deltaY * 0.0015)));
    clampPan(); apply();
  }, { passive: false });
  stage.addEventListener('dblclick', function (e) { e.preventDefault(); toggleZoom(); });

  /* ---------- hint ---------- */
  function hideHint() {
    if (!hint || hint.classList.contains('gone')) return;
    hint.classList.add('gone');
  }
  function showHintOnce() {
    if (hintTimer) clearTimeout(hintTimer);
    hintTimer = setTimeout(hideHint, 6000);
  }

  /* ---------- walk ---------- */
  function startWalk() {
    if (idx === LAST) setStop(0);
    walking = true;
    btnWalk.classList.add('on');
    btnWalk.querySelector('.lbl').textContent = 'Pause';
    btnWalk.querySelector('.play').textContent = '\u275a\u275a';
    clearInterval(walkTimer);
    walkTimer = setInterval(function () {
      if (idx >= LAST) { stopWalk(); return; }
      setStop(idx + 1);
    }, 5200);
  }
  function stopWalk() {
    walking = false;
    clearInterval(walkTimer);
    walkTimer = null;
    btnWalk.classList.remove('on');
    btnWalk.querySelector('.lbl').textContent = 'Walk';
    btnWalk.querySelector('.play').textContent = '\u25b6';
  }
  btnWalk.addEventListener('click', function () { walking ? stopWalk() : startWalk(); });

  /* ---------- controls ---------- */
  btnPrev.addEventListener('click', function () { stopWalk(); setStop(idx - 1); });
  btnNext.addEventListener('click', function () { stopWalk(); setStop(idx + 1); });

  function openPanel(el) { el.hidden = false; }
  function closePanel(el) { el.hidden = true; }

  btnInfo.addEventListener('click', function () {
    var st = stops[idx];
    document.getElementById('panelIdx').textContent = 'Stop ' + (idx + 1) + ' of ' + stops.length;
    document.getElementById('panelTitle').textContent = st.name;
    document.getElementById('panelCap').textContent = st.cap;
    var c = st.credit;
    document.getElementById('panelCredit').innerHTML =
      'Photograph: ' + esc(c.author) + ', <a href="' + esc(c.licurl) + '" target="_blank" rel="noopener">' + esc(c.lic) + '</a>' +
      ' &middot; <a href="' + esc(c.page) + '" target="_blank" rel="noopener">source</a>' + (c.date ? ' &middot; ' + esc(c.date) : '');
    openPanel(panel);
  });
  btnCredits.addEventListener('click', function () { openPanel(credits); });
  document.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('[data-close]') : null;
    if (t) { closePanel(document.getElementById(t.getAttribute('data-close'))); return; }
    if (e.target === panel) closePanel(panel);
    if (e.target === credits) closePanel(credits);
  });

  /* ---------- keyboard ---------- */
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { closePanel(panel); closePanel(credits); return; }
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'PageDown') {
      e.preventDefault(); stopWalk(); setStop(idx + 1);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'PageUp') {
      e.preventDefault(); stopWalk(); setStop(idx - 1);
    } else if (e.key === ' ') {
      e.preventDefault(); walking ? stopWalk() : startWalk();
    } else if (e.key === '+' || e.key === '=') {
      z = Math.min(2.4, z + 0.2); clampPan(); apply();
    } else if (e.key === '-') {
      z = Math.max(1, z - 0.2); clampPan(); apply();
    }
  });

  /* ---------- intro ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function begin() {
    if (started) return;
    started = true;
    introEl.classList.add('gone');
    setStop(idx);
    showHintOnce();
  }
  btnBegin.addEventListener('click', begin);

  function buildRoute() {
    routeEl.innerHTML = '';
    for (var i = 0; i < stops.length; i++) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'dot';
      b.textContent = String(i + 1);
      b.setAttribute('aria-label', 'Stop ' + (i + 1) + ': ' + stops[i].name);
      (function (n) {
        b.addEventListener('click', function () { stopWalk(); setStop(n); });
      })(i);
      routeEl.appendChild(b);
    }
    totalEl.textContent = ' / ' + stops.length;
  }

  function buildCredits() {
    var ul = document.getElementById('creditList');
    var items = [{ st: { name: 'Opening photograph', credit: T.intro.credit }, n: 0 }];
    for (var i = 0; i < stops.length; i++) items.push({ st: stops[i], n: i + 1 });
    ul.innerHTML = items.map(function (it) {
      var c = it.st.credit;
      return '<li><span class="ct">' + (it.n ? 'Stop ' + it.n + ' \u00b7 ' : '') + esc(it.st.name) + '</span>' +
        '<span class="cm">' + esc(c.title) + ' \u00b7 ' + esc(c.author) + ' \u00b7 ' +
        '<a href="' + esc(c.licurl) + '" target="_blank" rel="noopener">' + esc(c.lic) + '</a>' +
        (c.date ? ' \u00b7 ' + esc(c.date) : '') + ' \u00b7 ' +
        '<a href="' + esc(c.page) + '" target="_blank" rel="noopener">Wikimedia Commons</a></span></li>';
    }).join('');
  }

  /* ---------- boot ---------- */
  function boot() {
    buildRoute();
    buildCredits();
    computeFrame();
    introBg.style.backgroundImage = 'url("' + T.intro.img + '")';
    var pre = new Image(); pre.src = T.intro.img;

    var q = new URLSearchParams(location.search);
    var s = parseInt(q.get('s'), 10);
    if (!isNaN(s) && s >= 1 && s <= stops.length) idx = s - 1;
    if (q.get('nointro') === '1' || q.get('s')) {
      introEl.classList.add('gone');
      started = true;
      setStop(idx);
    } else {
      setStop(idx);
    }
  }

  window.addEventListener('resize', function () {
    computeFrame(); applyFit(stops[idx]); clampPan(); apply();
  });
  window.addEventListener('orientationchange', function () {
    setTimeout(function () { computeFrame(); clampPan(); apply(); }, 120);
  });

  boot();
})();
