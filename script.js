/* Альбом выпускниц Б-2081 — логика. Данные лежат в data.js */
(function () {
  'use strict';

  var A = window.ALBUM || { graduates: [], groupPhotos: [], videos: [], anketaLabels: {} };
  var G = A.graduates;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  // «случайный», но постоянный наклон: зависит от номера, а не от перезагрузки
  function rnd(i, salt) {
    var x = Math.sin((i + 1) * 127.1 + (salt || 0) * 311.7) * 43758.5453;
    return x - Math.floor(x);
  }
  function tilt(i, max, salt) { return ((rnd(i, salt) * 2 - 1) * max).toFixed(2) + 'deg'; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }

  /* ---------- Звуки: Web Audio, без файлов. По умолчанию выключены ---------- */
  var sound = false, ac = null;
  try { sound = localStorage.getItem('b2081-sound') === '1'; } catch (_) {}
  function audio() {
    if (!ac) { var C = window.AudioContext || window.webkitAudioContext; if (!C) return null; ac = new C(); }
    if (ac.state === 'suspended') ac.resume();
    return ac;
  }
  function noiseSrc(c, dur) {
    var b = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate), d = b.getChannelData(0);
    for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    var n = c.createBufferSource(); n.buffer = b; return n;
  }
  // kind: 'page' — шелест страницы, 'click' — щелчок полароида, 'chime' — лёгкий звон
  function sfx(kind) {
    if (!sound) return;
    var c = audio(); if (!c || c.state !== 'running') return;
    var t = c.currentTime, g = c.createGain(), f, n, o;
    g.connect(c.destination);
    if (kind === 'page') {
      n = noiseSrc(c, .36); f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = .7;
      f.frequency.setValueAtTime(800, t); f.frequency.exponentialRampToValueAtTime(4200, t + .3);
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.14, t + .07); g.gain.exponentialRampToValueAtTime(.0001, t + .34);
      n.connect(f); f.connect(g); n.start(t);
    } else if (kind === 'click') {
      // мягкий «шорох бумаги»: тихий, без резкой атаки и низкого удара
      n = noiseSrc(c, .12); f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1600; f.Q.value = .9;
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.035, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + .11);
      n.connect(f); f.connect(g); n.start(t);
    } else {
      [1046.5, 1568, 2093, 2637].forEach(function (hz, k) {
        var og = c.createGain(), s0 = t + k * .075; o = c.createOscillator(); o.type = 'sine'; o.frequency.value = hz;
        og.gain.setValueAtTime(.0001, s0); og.gain.exponentialRampToValueAtTime(.07 / (k + 1), s0 + .012); og.gain.exponentialRampToValueAtTime(.0001, s0 + 1.3);
        o.connect(og); og.connect(c.destination); o.start(s0); o.stop(s0 + 1.35);
      });
    }
  }

  /* ---------- Подхват фото: пробуем файл, нет — остаётся заглушка ---------- */
  var EXT = ['jpg', 'jpeg', 'png', 'webp', 'JPG'];
  var photoCache = {}, ratioCache = {};

  function candidates(path) {
    // версия «одним файлом»: фото лежат внутри страницы
    if (window.INLINE_ASSETS) return window.INLINE_ASSETS[path] ? [window.INLINE_ASSETS[path]] : [];
    var m = /^(.*)\.([a-z0-9]+)$/i.exec(path);
    var base = m ? m[1] : path, first = m ? m[2] : 'jpg';
    return [first].concat(EXT.filter(function (e) { return e !== first; }))
      .map(function (e) { return base + '.' + e; });
  }
  function resolvePhoto(path, cb) {
    if (path in photoCache) { cb(photoCache[path]); return; }
    var list = candidates(path), i = 0;
    (function next() {
      if (i >= list.length) { photoCache[path] = null; cb(null); return; }
      var url = list[i++], im = new Image();
      im.onload = function () { photoCache[path] = url; ratioCache[path] = im.naturalWidth / im.naturalHeight; cb(url); };
      im.onerror = next;
      im.src = url;
    })();
  }
  function fillSlot(slot) {
    if (slot.dataset.done) return;
    slot.dataset.done = '1';
    resolvePhoto(slot.dataset.photo, function (url) {
      if (!url) return;
      // на доске полароид подстраивается под пропорции снимка
      if (slot.dataset.fit) slot.style.aspectRatio = String(Math.min(1.5, Math.max(.78, ratioCache[slot.dataset.photo] || 1.33)));
      var img = document.createElement('img');
      img.alt = slot.dataset.alt || '';
      img.loading = 'lazy';
      img.decoding = 'async';
      img.draggable = false;
      img.src = url;
      slot.appendChild(img);
      slot.classList.add('has-photo');
      slot.dataset.url = url;
    });
  }
  var lazy = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { lazy.unobserve(e.target); fillSlot(e.target); } });
  }, { rootMargin: '400px 0px' }) : null;
  function watchSlot(slot) { lazy ? lazy.observe(slot) : fillSlot(slot); }

  // Пустые слоты — светлые и разные: 0 — рамка с уголками и карандашной надписью,
  // 1 — конверт «фото скоро», 2 — силуэт-набросок, 3 — рисунок фотоаппарата, 'mini' — инициалы
  var PH = { 1: ['ph-env', 'фото скоро'], 2: ['ph-silh', 'место для портрета'], 3: ['ph-cam', 'кадр проявляется…'] };
  function slotHTML(path, alt, hint, v) {
    v = v || 0;
    var art = PH[v];
    return '<span class="slot slot--' + (v === 'mini' ? 'mini' : 'v' + v) + '" data-photo="' + esc(path) + '" data-alt="' + esc(alt) + '">' +
      '<span class="slot__empty" aria-hidden="true"></span></span>'; // без фото — просто мягкий фон, без надписей и рисунков
  }
  function phVariant(i) { return Math.floor(rnd(i, 11) * 3); }

  /* ---------- Плавное появление при прокрутке ---------- */
  var revealer = (!reduced && 'IntersectionObserver' in window) ? new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); revealer.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 }) : null;
  function reveal(el) { revealer ? revealer.observe(el) : el.classList.add('in'); }

  /* ---------- 1. Галерея группы: полароиды, которые можно двигать ---------- */
  var board = $('#board');
  var TAPES = ['a', 'b', 'c', 'd'];
  var zTop = 10;

  var SIZES = ['l', 's', 'm', 's', 'l', 'm', 's', 'l', 'm', 's'];
  var PINS = ['#d5343f', '#e3b448', '#3f8f7f', '#4a67c8', '#f2f0e6'];

  A.groupPhotos.forEach(function (p, i) {
    var el = document.createElement('figure');
    el.className = 'polaroid polaroid--drag polaroid--' + SIZES[i % SIZES.length] + ' reveal';
    el.style.setProperty('--r', tilt(i, 6.5, 1));
    el.style.setProperty('--d', (i % 4) * 60 + 'ms');
    el.tabIndex = 0;
    el.setAttribute('role', 'button');
    el.setAttribute('aria-label', p.caption || 'Фото группы № ' + (i + 1));
    // подпись от руки — из caption; если её нет, только номер-штамп
    var cap = p.caption
      ? '<figcaption class="polaroid__cap">' + esc(p.caption) + '</figcaption>'
      : '<figcaption class="polaroid__cap polaroid__cap--no"><span class="numstamp">№ ' + pad(i + 1) + '</span></figcaption>';
    el.innerHTML = (i % 3 === 1
        ? '<span class="tape tape--' + TAPES[i % 4] + '" style="--tr:' + tilt(i, 7, 2) + '" aria-hidden="true"></span>'
        : '<i class="pin" style="--pc:' + PINS[i % PINS.length] + '" aria-hidden="true"></i>') +
      slotHTML(p.src, p.caption || 'Фото группы № ' + (i + 1), 'здесь будет фото', [0, 3, 1][i % 3]) + cap;
    board.appendChild(el);
    var slot = $('.slot', el);
    slot.dataset.fit = '1';
    slot.dataset.cap = p.caption || '';
    watchSlot(slot);
    reveal(el);
    makeDraggable(el, function () { openFrom(board, el); });
  });

  // открыть лайтбокс со всеми загруженными снимками контейнера, начиная с нажатого
  function openFrom(box, el) {
    var slots = [].slice.call(box.querySelectorAll('.slot.has-photo'));
    var at = slots.indexOf($('.slot', el));
    if (at < 0) { wobble(el); return; }
    openLightbox(slots.map(function (s) {
      return { src: s.dataset.url, caption: s.dataset.cap || '', el: s };
    }), at);
  }

  /* ---------- Коллаж на обложке: 4 фото группы под гирляндой ---------- */
  (function () {
    var box = $('#collage');
    if (!box) return;
    var first = box.firstChild;
    ['01', '05', '07', '10'].forEach(function (no, k) {
      var src = 'assets/group/' + no + '.jpg', cap = '';
      A.groupPhotos.forEach(function (p) { if (p.src === src) cap = p.caption || ''; });
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'polaroid';
      b.style.setProperty('--r', [-5, 4, 3.5, -4][k] + 'deg');
      b.setAttribute('aria-label', cap || 'Фото группы № ' + (+no));
      b.innerHTML = (k % 2 ? '<span class="tape tape--' + TAPES[k] + '" style="--tr:' + tilt(k, 7, 6) + '" aria-hidden="true"></span>'
                           : '<i class="pin" style="--pc:' + PINS[k] + '" aria-hidden="true"></i>') +
        slotHTML(src, cap || 'Фото группы', '', [3, 0, 1, 0][k]);
      box.insertBefore(b, first);
      var slot = $('.slot', b);
      slot.dataset.cap = cap;
      watchSlot(slot);
      b.addEventListener('click', function () { openFrom(box, b); });
    });
  })();

  function wobble(el) {
    if (reduced) return;
    el.classList.remove('wobble'); void el.offsetWidth; el.classList.add('wobble');
  }

  // bounds — элемент-рамка: дальше его краёв предмет утащить нельзя
  function makeDraggable(el, onTap, bounds) {
    var sx, sy, ox = 0, oy = 0, tx = 0, ty = 0, moved = false, active = false, lim = null;
    el.addEventListener('pointerdown', function (e) {
      if (e.button) return;
      active = true; moved = false; sx = e.clientX; sy = e.clientY; ox = tx; oy = ty;
      el.style.zIndex = ++zTop;
      try { el.setPointerCapture(e.pointerId); } catch (_) {} // не теряем предмет при резком движении
      lim = null;
      if (bounds) {
        var r = el.getBoundingClientRect(), b = bounds.getBoundingClientRect();
        lim = { x0: Math.min(0, b.left - r.left), x1: Math.max(0, b.right - r.right), y0: Math.min(0, b.top - r.top), y1: Math.max(0, b.bottom - r.bottom) };
      }
    });
    el.addEventListener('pointermove', function (e) {
      if (!active) return;
      var dx = e.clientX - sx, dy = e.clientY - sy;
      if (!moved && Math.abs(dx) + Math.abs(dy) > 7) {
        moved = true; el.classList.add('dragging');
        try { el.setPointerCapture(e.pointerId); } catch (_) {}
      }
      if (lim) { dx = Math.min(Math.max(dx, lim.x0), lim.x1); dy = Math.min(Math.max(dy, lim.y0), lim.y1); }
      if (moved) { tx = ox + dx; ty = oy + dy; el.style.setProperty('--tx', tx + 'px'); el.style.setProperty('--ty', ty + 'px'); }
    });
    function end(e) {
      if (!active) return;
      active = false; el.classList.remove('dragging');
      if (moved) sfx('click');
      if (!moved && e.type === 'pointerup') onTap();
    }
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onTap(); }
    });
    el.addEventListener('dragstart', function (e) { e.preventDefault(); });
  }

  /* ---------- Лайтбокс ---------- */
  var lb = $('#lightbox'), lbImg = $('#lb-img'), lbCap = $('#lb-cap');
  var lbItems = [], lbAt = 0, lbFocus = null;

  var lbFig = $('#lb-fig');

  function openLightbox(items, at) {
    lbItems = items; lbAt = at; lbFocus = document.activeElement;
    lb.hidden = false; lb.classList.remove('closing'); lb.classList.toggle('single', items.length < 2);
    document.documentElement.classList.add('lock');
    showLb(true); $('#lb-close').focus();
    sfx('click');
  }
  function rectOf(el) {
    if (!el || !el.isConnected) return null;
    var r = el.getBoundingClientRect();
    return (r.width && r.bottom > 0 && r.top < window.innerHeight) ? r : null;
  }
  // кадры «полёта» между карточкой на странице и большой фотографией
  function flyKeys(from) {
    var f = lbFig.getBoundingClientRect(), k = from.width / f.width;
    var dx = from.left + from.width / 2 - (f.left + f.width / 2), dy = from.top + from.height / 2 - (f.top + f.height / 2);
    return [{ transform: 'translate(' + dx + 'px,' + dy + 'px) scale(' + k + ') rotate(0deg)', opacity: .4 },
            { transform: 'translate(0px,0px) scale(1) rotate(-.6deg)', opacity: 1 }];
  }
  function showLb(first) {
    var it = lbItems[lbAt];
    lbImg.src = it.src; lbImg.alt = it.caption || '';
    lbCap.textContent = (it.caption ? it.caption + '  ·  ' : '') + (lbItems.length > 1 ? (lbAt + 1) + ' / ' + lbItems.length : '');
    if (reduced || !lbFig.animate) return;
    var from = first === true && rectOf(it.el);
    if (from) {
      lbFig.classList.remove('pop'); lbFig.style.opacity = 0;
      var run = function () {
        lbFig.style.opacity = '';
        if (!lb.hidden) lbFig.animate(flyKeys(from), { duration: 380, easing: 'cubic-bezier(.2,.7,.2,1)' });
      };
      if (lbImg.decode) lbImg.decode().then(run, run); else run();
      return;
    }
    lbFig.classList.remove('pop'); void lbFig.offsetWidth; lbFig.classList.add('pop');
  }
  function stepLb(d) { if (lbItems.length > 1) { lbAt = (lbAt + d + lbItems.length) % lbItems.length; showLb(); sfx('click'); } }
  function closeLb() {
    if (lb.hidden || lb.classList.contains('closing')) return;
    var it = lbItems[lbAt], to = !reduced && lbFig.animate && rectOf(it && it.el);
    function done() {
      lb.classList.remove('closing'); lb.hidden = true; lbImg.removeAttribute('src');
      if ($('#spread').hidden) document.documentElement.classList.remove('lock');
      if (lbFocus && lbFocus.focus) lbFocus.focus({ preventScroll: true });
    }
    if (!to) { done(); return; }
    lb.classList.add('closing'); lbFig.classList.remove('pop');
    var an = lbFig.animate(flyKeys(to).reverse(), { duration: 300, easing: 'ease-in', fill: 'forwards' });
    an.onfinish = function () { done(); an.cancel(); };
  }
  $('#lb-close').addEventListener('click', closeLb);
  $('#lb-prev').addEventListener('click', function () { stepLb(-1); });
  $('#lb-next').addEventListener('click', function () { stepLb(1); });
  lb.addEventListener('click', function (e) { if (e.target === lb) closeLb(); });
  (function () { // свайп
    var x0 = null, y0 = 0;
    lb.addEventListener('pointerdown', function (e) { x0 = e.clientX; y0 = e.clientY; });
    lb.addEventListener('pointerup', function (e) {
      if (x0 === null) return;
      var dx = e.clientX - x0, dy = e.clientY - y0; x0 = null;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3) stepLb(dx < 0 ? 1 : -1);
    });
    lb.addEventListener('pointercancel', function () { x0 = null; });
  })();

  /* ---------- 2. Страницы альбома с карточками ---------- */
  var pagesEl = $('#pages');
  var PER_PAGE = 4;
  var cards = [];

  for (var p = 0; p * PER_PAGE < G.length; p++) {
    var page = document.createElement('div');
    page.className = 'page page--' + (p % 2 ? 'grid' : 'lined') + ' reveal';
    page.style.setProperty('--r', tilt(p, 0.7, 5));
    var html = '<div class="page__cards">';
    G.slice(p * PER_PAGE, (p + 1) * PER_PAGE).forEach(function (g, k) {
      var i = p * PER_PAGE + k;
      html += '<a class="card" href="#' + esc(g.id) + '" data-i="' + i + '" style="--r:' + tilt(i, 3.2, 3) + '">' +
        '<span class="tape tape--' + TAPES[(i + p) % 4] + '" style="--tr:' + tilt(i, 8, 4) + '" aria-hidden="true"></span>' +
        slotHTML('assets/photos/' + g.id + '.jpg', g.name + ' ' + g.surname, 'фото', phVariant(i)) +
        '<span class="card__name">' + esc(g.name) + '<br>' + esc(g.surname) + '</span>' +
        '<span class="card__no" aria-hidden="true">№ ' + pad(i + 1) + '</span></a>';
    });
    html += '</div><span class="page__no" aria-hidden="true">— ' + (p + 1) + ' —</span>';
    page.innerHTML = html;
    pagesEl.appendChild(page);
    reveal(page);
  }
  // последняя «страница» — записка на память
  (function () {
    var note = document.createElement('div');
    note.className = 'page page--kraft reveal';
    note.style.setProperty('--r', '0.6deg');
    note.innerHTML = '<svg class="clip" aria-hidden="true"><use href="#clip"/></svg>' +
      '<p class="page__memo">' + G.length + ' выпускниц —<br>' + G.length + ' историй.<br><span>Нажмите на карточку, чтобы открыть разворот.</span></p>' +
      '<span class="stamp stamp--box page__stamp" aria-hidden="true">Б-2081</span>';
    pagesEl.appendChild(note);
    reveal(note);
  })();
  [].forEach.call(pagesEl.querySelectorAll('.card'), function (c) {
    cards.push(c); watchSlot($('.slot', c));
  });

  // поиск
  function norm(s) { return s.toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim(); }
  $('#search').addEventListener('input', function () {
    var q = norm(this.value), found = 0;
    cards.forEach(function (c) {
      var g = G[+c.dataset.i];
      var hay = norm(g.name + ' ' + g.surname + ' ' + g.name);
      var ok = !q || hay.indexOf(q) >= 0;
      c.hidden = !ok; if (ok) found++;
    });
    [].forEach.call(pagesEl.querySelectorAll('.page'), function (pg) {
      var any = pg.querySelector('.card:not([hidden])');
      pg.hidden = q ? !any : false;
      if (any) pg.classList.add('in');
    });
    pagesEl.classList.toggle('filtered', !!q);
    $('#nothing').hidden = found > 0;
  });

  /* ---------- Разворот выпускницы ---------- */
  var spread = $('#spread'), book = $('#spread-book');
  var current = -1, spFocus = null;
  var ORDER = ['book', 'mbti', 'animal', 'zodiac', 'song', 'business', 'future', 'million'];

  function indexOfId(id) {
    for (var i = 0; i < G.length; i++) if (G[i].id === id) return i;
    return -1;
  }

  function renderSpread(i) {
    var g = G[i], L = A.anketaLabels || {};
    var rows = ORDER.filter(function (k) { return g.anketa && g.anketa[k]; }).map(function (k) {
      var v = g.anketa[k];
      return '<div class="form__row' + (v.length > 150 ? ' form__row--long' : '') + '"><dt>' + esc(L[k] || k) + '</dt><dd>' + esc(v) + '</dd></div>';
    }).join('');
    var body = (g.interview || []).map(function (it) {
      if (it && typeof it === 'object') return '<h4 class="iv__q">' + esc(it.q) + '</h4><p>' + esc(it.a) + '</p>';
      return '<p>' + esc(it) + '</p>';
    }).join('');
    var prev = G[(i - 1 + G.length) % G.length], next = G[(i + 1) % G.length];
    // вырезки: короткие ответы анкеты + номер
    var cuts = [['zodiac', 'знак зодиака', ''], ['mbti', 'тип личности', ' cutout--b']].map(function (c, k) {
      var v = String((g.anketa || {})[c[0]] || '').replace(/[.\s]+$/, '');
      return v && v.length <= 16 ? '<li class="cutout' + c[2] + '" style="--r:' + tilt(i + k, 4, 12) + '">' + c[1] + '<b>' + esc(v) + '</b></li>' : '';
    }).join('') + '<li class="cutout cutout--c" style="--r:' + tilt(i, 4, 13) + '">анкета<b>№ ' + pad(i + 1) + ' из ' + G.length + '</b></li>';
    var STICK = ['var(--yellow)', 'var(--pink)', 'var(--mint)'];

    book.innerHTML =
      '<article class="sheet sheet--left">' +
        '<figure class="polaroid polaroid--big" style="--r:' + tilt(i, 2.6, 7) + '" data-zoom>' +
          '<span class="tape tape--' + TAPES[i % 4] + '" style="--tr:' + tilt(i, 6, 8) + '" aria-hidden="true"></span>' +
          slotHTML('assets/photos/' + g.id + '.jpg', g.name + ' ' + g.surname, 'здесь будет фото', phVariant(i)) +
          '<figcaption class="polaroid__cap">Б-2081 · 2027</figcaption>' +
          '<span class="stamp stamp--box sheet__stamp" aria-hidden="true">Б-2081</span>' +
        '</figure>' +
        '<span class="deco deco--bow sheet__bow" style="--c:' + ['#e58aa0', '#9db4e6', '#d9566b'][i % 3] + ';--r:-18deg" aria-hidden="true"><svg><use href="#bow"/></svg></span>' +
        '<span class="deco deco--sticker deco--five sheet__five" style="--r:' + tilt(i, 12, 14) + '" aria-hidden="true">5+</span>' +
        '<h2 class="sheet__name" id="spread-name">' + esc(g.name) + ' <span>' + esc(g.surname) + '</span></h2>' +
        '<p class="sheet__meta">группа Б-2081 · филологический факультет · выпуск 2027</p>' +
        '<ul class="cutouts" aria-hidden="true">' + cuts + '</ul>' +
        '<section class="form" aria-label="Анкета">' +
          '<svg class="clip" aria-hidden="true"><use href="#clip"/></svg>' +
          '<h3 class="form__title">Анкета <span>№ ' + pad(i + 1) + '</span></h3>' +
          '<dl>' + rows + '</dl>' +
          '<span class="deco deco--heart form__heart" style="--c:#d9566b;--r:-14deg" aria-hidden="true"><svg><use href="#heart"/></svg></span>' +
        '</section>' +
      '</article>' +
      '<article class="sheet sheet--right">' +
        '<span class="ribbon" aria-hidden="true"></span>' +
        '<p class="iv__kicker">Интервью</p>' +
        (g.quote ? '<blockquote class="iv__sticker" style="--sc:' + STICK[i % 3] + ';--r:' + tilt(i, 2.2, 15) + '">' +
          '<span class="tape tape--' + TAPES[(i + 1) % 4] + '" style="--tr:' + tilt(i, 6, 16) + '" aria-hidden="true"></span>' +
          '<svg class="clip" aria-hidden="true"><use href="#clip"/></svg>' + esc(g.quote) + '</blockquote>' : '') +
        '<div class="iv' + (/^[А-ЯЁA-Z]/.test(String((g.interview || [])[0])) ? ' iv--cap' : '') + '">' + body + '</div>' +
        '<p class="iv__end" aria-hidden="true">*<svg><use href="#heart"/></svg>*</p>' +
        '<span class="stamp stamp--round iv__seal" aria-hidden="true"><b>СурГПУ</b><i>выпуск</i><b>2027</b></span>' +
        '<nav class="sheet__nav" aria-label="Соседние развороты">' +
          '<a href="#' + esc(prev.id) + '"><span aria-hidden="true">←</span> ' + esc(prev.name + ' ' + prev.surname) + '</a>' +
          '<a href="#' + esc(next.id) + '">' + esc(next.name + ' ' + next.surname) + ' <span aria-hidden="true">→</span></a>' +
        '</nav>' +
      '</article>';

    $('#sp-count').textContent = (i + 1) + ' / ' + G.length;
    var slot = $('.slot', book);
    fillSlot(slot);
    $('[data-zoom]', book).addEventListener('click', function () {
      if (slot.classList.contains('has-photo')) openLightbox([{ src: slot.dataset.url, caption: g.name + ' ' + g.surname, el: slot }], 0);
    });
    decorate(book);
    document.title = g.name + ' ' + g.surname + ' · Альбом выпускниц Б-2081';
  }

  function openSpread(i) {
    var wasOpen = !spread.hidden, was = current, ghost = null;
    if (!wasOpen) spFocus = document.activeElement;
    // перелистывание: копия уходящего разворота «переворачивается» поверх нового
    if (wasOpen && was >= 0 && was !== i && !reduced && book.animate) {
      ghost = document.createElement('div');
      ghost.className = 'flipghost';
      ghost.setAttribute('aria-hidden', 'true');
      ghost.style.top = $('.spread__bar').offsetHeight + 'px';
      var copy = book.cloneNode(true);
      copy.removeAttribute('id'); copy.classList.remove('unfold');
      [].forEach.call(copy.querySelectorAll('[id]'), function (n) { n.removeAttribute('id'); });
      copy.style.marginTop = -spread.scrollTop + 'px';
      ghost.appendChild(copy);
    }
    current = i;
    renderSpread(i);
    spread.hidden = false;
    document.documentElement.classList.add('lock');
    spread.scrollTop = 0;
    if (ghost) {
      var n = G.length, fwd = i === (was + 1) % n || (i > was && !(was === 0 && i === n - 1));
      var a = fwd ? -1 : 1, P = 'perspective(1500px) ';
      ghost.style.transformOrigin = fwd ? '0 50%' : '100% 50%';
      spread.appendChild(ghost);
      ghost.animate([
        { transform: P + 'rotateY(0deg)', opacity: 1 },
        { transform: P + 'rotateY(' + a * 68 + 'deg)', opacity: 1, offset: .72 },
        { transform: P + 'rotateY(' + a * 92 + 'deg)', opacity: 0 }
      ], { duration: 640, easing: 'cubic-bezier(.45,.05,.6,.5)' }).onfinish = function () { ghost.remove(); };
      book.classList.remove('unfold');
      book.animate([{ opacity: .5, transform: 'translateX(' + (-a * 26) + 'px)' }, { opacity: 1, transform: 'none' }], { duration: 480, easing: 'ease-out' });
    } else if (!reduced) { book.classList.remove('unfold'); void book.offsetWidth; book.classList.add('unfold'); }
    sfx('page');
    if (!wasOpen) $('#sp-close').focus();
  }
  function closeSpread() {
    if (spread.hidden) return;
    spread.hidden = true; current = -1;
    document.documentElement.classList.remove('lock');
    document.title = 'Альбом выпускниц · Б-2081 · СурГПУ · 2022–2027';
    if (spFocus && spFocus.focus) spFocus.focus({ preventScroll: true });
  }
  function go(d) { location.hash = G[(current + d + G.length) % G.length].id; }

  $('#sp-prev').addEventListener('click', function () { go(-1); });
  $('#sp-next').addEventListener('click', function () { go(1); });
  $('#sp-close').addEventListener('click', function () {
    // убираем якорь, не прыгая по странице
    history.pushState(null, '', location.pathname + location.search);
    closeSpread();
  });

  function route() {
    var id = decodeURIComponent(location.hash.slice(1));
    var i = indexOfId(id);
    if (i >= 0) openSpread(i); else closeSpread();
  }
  window.addEventListener('hashchange', route);
  window.addEventListener('popstate', route);

  document.addEventListener('keydown', function (e) {
    if (document.documentElement.classList.contains('intro-on')) { if (e.key === 'Escape') $('#intro-skip').click(); return; }
    if (!lb.hidden) {
      if (e.key === 'Escape') closeLb();
      else if (e.key === 'ArrowLeft') stepLb(-1);
      else if (e.key === 'ArrowRight') stepLb(1);
      return;
    }
    if (!spread.hidden) {
      if (e.key === 'Escape') $('#sp-close').click();
      else if (e.key === 'ArrowLeft') go(-1);
      else if (e.key === 'ArrowRight') go(1);
    }
  });

  /* ---------- 3. Видео преподавателей ---------- */
  function parseVideo(src) {
    src = (src || '').trim();
    if (!src) return null;
    var m;
    if ((m = /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{6,})/i.exec(src)))
      return { type: 'iframe', url: 'https://www.youtube-nocookie.com/embed/' + m[1] + '?autoplay=1&rel=0' };
    if ((m = /(?:vk\.com|vkvideo\.ru|vk\.ru)\/.*?(?:video|clip)(-?\d+)_(\d+)/i.exec(src)))
      return { type: 'iframe', url: 'https://vk.com/video_ext.php?oid=' + m[1] + '&id=' + m[2] + '&hd=2&autoplay=1' };
    if (/vk\.com\/video_ext\.php/i.test(src)) return { type: 'iframe', url: src };
    if ((m = /rutube\.ru\/(?:video|play\/embed|shorts)\/(?:private\/)?([a-f0-9]{16,})/i.exec(src)))
      return { type: 'iframe', url: 'https://rutube.ru/play/embed/' + m[1] + '?autoplay=1' };
    if (/\.(mp4|webm|m4v|mov|ogv)(\?.*)?$/i.test(src)) return { type: 'file', url: (window.INLINE_ASSETS && window.INLINE_ASSETS[src]) || src };
    return { type: 'link', url: src };
  }

  var tapesEl = $('#tapes');
  // цвет полосы и бумаги этикетки — у каждой кассеты свой
  var LABELS = [['#c4202e', '#fbfaf5'], ['#c98f1c', '#fff6da'], ['#2f8573', '#eef7f2'], ['#3f5cc0', '#eef1fb'], ['#cf5580', '#fdeef3'], ['#7a55b5', '#f3eefb']];
  A.videos.forEach(function (v, i) {
    var info = parseVideo(v.src);
    var el = document.createElement('div');
    el.className = 'vhs reveal' + (info ? ' vhs--ready' : ' vhs--soon');
    el.style.setProperty('--r', tilt(i, 1.6, 9));
    el.style.setProperty('--d', (i % 3) * 70 + 'ms');
    el.style.setProperty('--lc', LABELS[i % LABELS.length][0]);
    el.style.setProperty('--lb', LABELS[i % LABELS.length][1]);
    var who = v.teacher || (info ? 'Преподаватель' : 'Скоро');
    var what = v.subject || (info ? '' : 'запись появится позже');
    el.innerHTML =
      '<div class="vhs__body">' +
        '<div class="vhs__label"><span class="vhs__no">' + pad(i + 1) + '</span>' +
          '<span class="vhs__who">' + esc(who) + '</span><span class="vhs__what">' + esc(what) + '</span></div>' +
        '<div class="vhs__window"><i class="reel"></i><i class="vhs__film"></i><i class="reel"></i>' +
          (info ? '<button class="vhs__play" type="button" aria-label="Смотреть видео: ' + esc(who) + '"><span>Смотреть</span></button>' : '') +
        '</div>' +
        '<div class="vhs__foot" aria-hidden="true"><b class="vhs__reel"></b><i></i><span>Б-2081 · 2027</span><i></i><b class="vhs__reel"></b></div>' +
      '</div>';
    tapesEl.appendChild(el);
    reveal(el);
    if (!info) return;
    $('.vhs__play', el).addEventListener('click', function () {
      if (info.type === 'link') { window.open(info.url, '_blank', 'noopener'); return; }
      var win = $('.vhs__window', el), btn = this;
      if (el.classList.contains('vhs--spinning')) return;
      // кассета «заводится»: катушки раскручиваются, затем включается запись
      el.classList.add('vhs--spinning');
      btn.hidden = true;
      sfx('click');
      document.dispatchEvent(new Event('album:video')); // фоновая музыка встаёт на паузу
      setTimeout(function () {
        el.classList.add('vhs--playing');
        win.innerHTML = info.type === 'file'
          ? '<video src="' + esc(info.url) + '" controls autoplay playsinline preload="metadata"></video>'
          : '<iframe src="' + esc(info.url) + '" title="' + esc(who) + '" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen loading="lazy"></iframe>';
        var v = $('video', win);
        if (v) { // маленькие катушки крутятся, пока идёт запись
          ['pause', 'ended'].forEach(function (ev) { v.addEventListener(ev, function () { el.classList.remove('vhs--spinning'); }); });
          v.addEventListener('play', function () {
            el.classList.add('vhs--spinning');
            // играет только одно видео: остальные ставим на паузу
            [].forEach.call(document.querySelectorAll('video'), function (o) { if (o !== v && !o.paused) o.pause(); });
            document.dispatchEvent(new Event('album:video'));
          });
        }
      }, reduced ? 0 : 700);
    });
  });

  /* ---------- Декор: бантики, сердечки и наклейки можно перетаскивать ---------- */
  function decorate(root) {
    [].forEach.call(root.querySelectorAll('.deco'), function (d) {
      if (d.dataset.drag) return;
      d.dataset.drag = '1';
      // на развороте декор не уходит со своей страницы под текст интервью
      makeDraggable(d, function () { wobble(d); }, d.closest('.sheet'));
    });
  }
  decorate(document);

  /* ---------- Финал: доска со всеми выпускницами ---------- */
  (function () {
    var box = $('#minis');
    if (!box) return;
    box.innerHTML = G.map(function (g, i) {
      return '<a class="mini" href="#' + esc(g.id) + '" style="--r:' + tilt(i, 5, 17) + '" aria-label="' + esc(g.name + ' ' + g.surname) + '">' +
        '<i class="pin" style="--pc:' + PINS[i % PINS.length] + '" aria-hidden="true"></i>' +
        slotHTML('assets/photos/' + g.id + '.jpg', '', (g.name || ' ').charAt(0) + (g.surname || ' ').charAt(0), 'mini') +
        '<span class="mini__n" aria-hidden="true">' + esc(g.name) + '</span></a>';
    }).join('');
    [].forEach.call(box.querySelectorAll('.slot'), watchSlot);
  })();

  /* ---------- Пасхалка: штамп «ЗАЧТЕНО» и конфетти-сердечки в конце ---------- */
  function confetti() {
    if (reduced || !document.body.animate) return;
    var box = document.createElement('div'), COL = ['#d9566b', '#f2a3b4', '#e3b448', '#c4202e', '#fff3d6', '#a9d3c8'], N = 30, left = N;
    box.className = 'confetti';
    box.setAttribute('aria-hidden', 'true');
    document.body.appendChild(box);
    for (var i = 0; i < N; i++) {
      var h = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), w = 14 + Math.round(Math.random() * 16);
      h.setAttribute('viewBox', '0 0 40 37');
      h.setAttribute('width', w); h.setAttribute('height', w);
      h.innerHTML = '<use href="#heart-p"/>';
      h.style.left = Math.random() * 100 + '%';
      h.style.color = COL[i % COL.length];
      box.appendChild(h);
      var dx = (Math.random() * 2 - 1) * 90, rot = (Math.random() * 2 - 1) * 520;
      h.animate([
        { transform: 'translate(0,0) rotate(0deg)', opacity: 1 },
        { transform: 'translate(' + dx + 'px,' + (window.innerHeight + 80) + 'px) rotate(' + rot + 'deg)', opacity: .9 }
      ], { duration: 2400 + Math.random() * 2200, delay: Math.random() * 900, easing: 'cubic-bezier(.3,.15,.7,1)', fill: 'both' })
        .onfinish = function () { if (!--left) box.remove(); };
    }
  }
  (function () {
    var st = $('#zachet');
    if (!st) return;
    function slam() { st.classList.add('slam'); sfx('chime'); confetti(); }
    if (!('IntersectionObserver' in window)) { st.classList.add('slam'); return; }
    var io = new IntersectionObserver(function (es) {
      if (es[0].isIntersecting && spread.hidden) { io.disconnect(); slam(); }
    }, { threshold: .9 });
    io.observe(st);
  })();

  /* ---------- Кнопка звука и слот фоновой музыки ---------- */
  (function () {
    var b = $('#snd');
    function paint() { b.setAttribute('aria-pressed', String(sound)); b.title = sound ? 'Звуки: включены' : 'Звуки: выключены'; }
    paint();
    b.addEventListener('click', function () {
      sound = !sound;
      try { localStorage.setItem('b2081-sound', sound ? '1' : '0'); } catch (_) {}
      paint();
      if (sound) { var c = audio(); if (c && c.state !== 'running') c.resume().then(function () { sfx('chime'); }); else sfx('chime'); }
    });
    document.addEventListener('pointerdown', function () { if (sound) audio(); }, { passive: true });

    // музыка: кнопка появляется, только если файл assets/audio/music.mp3 существует
    var m = $('#mus'), a = new Audio();
    a.preload = 'metadata'; a.loop = true; a.volume = .18;
    a.addEventListener('loadedmetadata', function () { m.hidden = false; });
    a.addEventListener('error', function () { m.hidden = true; });
    a.addEventListener('play', function () { m.setAttribute('aria-pressed', 'true'); });
    a.addEventListener('pause', function () { m.setAttribute('aria-pressed', 'false'); });
    document.addEventListener('album:video', function () { a.pause(); });
    m.addEventListener('click', function () { if (a.paused) { var pr = a.play(); if (pr && pr.catch) pr.catch(function () {}); } else a.pause(); });
    a.src = (window.INLINE_ASSETS && window.INLINE_ASSETS['assets/audio/music.mp3']) || 'assets/audio/music.mp3';
  })();

  /* ---------- Заставка: обложка открывается при первом заходе ---------- */
  (function () {
    var root = document.documentElement, intro = $('#intro');
    if (!intro) return;
    if (!root.classList.contains('intro-on')) { intro.hidden = true; return; }
    var done = false, timer;
    function finish() { intro.hidden = true; root.classList.remove('intro-on'); }
    function open(skip) {
      if (done) return;
      done = true; clearTimeout(timer);
      try { localStorage.setItem('b2081-intro', '1'); } catch (_) {}
      if (skip) { finish(); return; }
      intro.classList.add('open'); sfx('chime');
      setTimeout(finish, 1700);
    }
    $('#intro-open').addEventListener('click', function () { open(false); });
    $('#intro-skip').addEventListener('click', function () { open(true); });
    timer = setTimeout(function () { open(false); }, 1900);
  })();

  /* ---------- Старт ---------- */
  [].forEach.call(document.querySelectorAll('.reveal'), reveal);
  route();
})();
