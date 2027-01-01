/* Sigil front end. Makes marks in the browser; uses the registry when online. */
(function () {
  'use strict';
  var S = window.Sigil;
  function $(id) { return document.getElementById(id); }
  var KEYS = { state: 'sigil.state.v1', vars: 'sigil.vars.v1' };
  var state = { name: 'Harbor Plumbing', trade: 'plumbing', style: 'badge', palette: 'lime', variation: 0, seed: '', shareId: '', view: 'light' };
  var registerTimer = null;
  var registering = false;
  var lastSvg = '';
  var galleryDirty = false;
  var galleryVisible = false;
  var sharedView = false;
  var galleryLoaded = false;

  function each(list, fn) { for (var i = 0; i < list.length; i++) fn(list[i]); }
  function find(list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return null; }

  function readJSON(key, fallback) {
    try { var v = JSON.parse(localStorage.getItem(key) || 'null'); return v && typeof v === 'object' ? v : fallback; } catch (e) { return fallback; }
  }
  function writeJSON(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {}
  }
  function getVar(base) { var m = readJSON(KEYS.vars, {}); return Math.max(0, Math.floor(+m[base] || 0)); }
  function setVar(base, v) { var m = readJSON(KEYS.vars, {}); m[base] = v; writeJSON(KEYS.vars, m); }

  function base(extra) {
    return S.baseKey({ name: state.name, trade: state.trade, style: state.style, palette: state.palette }) || '';
  }
  function displayName() { return S.normalizeName(state.name) || 'Your Business'; }
  function slug() {
    var s = (S.normalizeName(state.name) || 'sigil').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 32);
    return s || 'sigil';
  }

  function makeSvg() {
    return S.renderMark({ name: displayName(), trade: state.trade, style: state.style, palette: state.palette, seed: state.seed, variation: state.variation });
  }

  function setStatus(msg, isError) {
    var el = $('status');
    el.textContent = msg || '';
    el.classList.toggle('is-error', !!isError);
  }
  function setReg(kind) {
    var el = $('meta-reg');
    el.setAttribute('data-reg', kind);
    el.textContent = kind === 'ok' ? 'In the registry' : kind === 'local' ? 'Saved on this device only' : kind === 'saving' ? 'Saving...' : 'Not saved yet';
  }

  /* ---------- Pickers ---------- */
  function buildPickers() {
    var sel = $('trade');
    each(S.TRADES, function (t) {
      var o = document.createElement('option');
      o.value = t.id; o.textContent = t.label;
      sel.appendChild(o);
    });
    var sbox = $('styles');
    each(S.STYLES, function (st) {
      var id = 'style-' + st.id;
      var label = document.createElement('label');
      label.className = 'style-card';
      label.setAttribute('for', id);
      label.innerHTML = '<input type="radio" id="' + id + '" name="style" value="' + st.id + '"><span class="style-name">' + st.label + '</span><span class="style-hint">' + st.hint + '</span>';
      sbox.appendChild(label);
    });
    var pbox = $('palettes');
    each(S.PALETTES, function (p) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'pal'; b.setAttribute('data-palette', p.id);
      b.setAttribute('aria-pressed', 'false'); b.setAttribute('aria-label', p.name);
      b.innerHTML = '<span class="chips" aria-hidden="true"><i style="background:' + p.bg + '"></i><i style="background:' + p.ink + '"></i><i style="background:' + p.accent + '"></i></span><span class="pal-name">' + p.name + '</span>';
      pbox.appendChild(b);
    });
  }

  function syncControls() {
    $('name').value = state.name;
    $('trade').value = state.trade;
    each(document.querySelectorAll('input[name="style"]'), function (radio) { radio.checked = radio.value === state.style; });
    each(document.querySelectorAll('.pal'), function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-palette') === state.palette ? 'true' : 'false'); });
  }

  /* ---------- Render ---------- */
  function setView(view) {
    state.view = view;
    each(['light', 'dark', 'shop'], function (v) {
      $('pane-' + v).hidden = v !== view;
      var tab = $('tab-' + v);
      tab.setAttribute('aria-selected', v === view ? 'true' : 'false');
      tab.tabIndex = v === view ? 0 : -1;
    });
    $('stage').setAttribute('data-view', view);
    $('stage').setAttribute('aria-labelledby', 'tab-' + view);
  }

  function render() {
    if (!state.seed) state.seed = S.makeSeed(base(), state.variation);
    var svg = makeSvg();
    lastSvg = svg;
    $('mark-light').innerHTML = svg;
    $('mark-dark').innerHTML = svg;
    $('mark-shop').innerHTML = svg;
    $('shop-name').textContent = displayName();
    $('meta-var').textContent = 'Variation ' + (state.variation + 1);
    updateShareUI();
    if (state.shareId) setReg('ok');
  }

  function updateShareUI() {
    var show = state.shareId && !sharedView;
    $('share-url').textContent = show ? location.origin + '/m/' + state.shareId : '';
    $('share').textContent = show ? 'Copy share link' : 'Share link';
  }

  /* ---------- Registry ---------- */
  var reqSeq = 0;

  function register(fresh) {
    var name = S.normalizeName(state.name);
    if (!name) { setReg('pending'); return Promise.resolve(false); }
    var seq = ++reqSeq;
    var sentBase = base();
    var payload = { name: name, trade: state.trade, style: state.style, palette: state.palette, variation: state.variation, fresh: !!fresh };
    return fetch('/api/marks', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) })
      .then(function (r) { if (!r.ok) throw new Error('status ' + r.status); return r.json(); })
      .then(function (data) {
        if (!data || !data.mark) throw new Error('bad reply');
        if (seq !== reqSeq || sentBase !== base()) return false;
        var m = data.mark;
        var changed = m.variation !== state.variation || m.seed !== state.seed;
        state.shareId = m.share_id;
        state.variation = m.variation;
        state.seed = m.seed;
        setVar(base(), Math.max(getVar(base()), m.variation));
        setReg('ok');
        if (changed) render(); else updateShareUI();
        if (data.fresh) {
          galleryDirty = true;
          loadStats();
          if (galleryVisible) loadGallery();
        }
        if (online === false) setStatus('');
        online = true;
        return true;
      })
      .catch(function () {
        if (seq !== reqSeq) return false;
        online = false;
        setReg('local');
        setStatus('No connection. This mark works and downloads, but it is not in the registry right now.');
        return false;
      });
  }

  function scheduleRegister(delay, fresh) {
    clearTimeout(registerTimer);
    registerTimer = setTimeout(function () { register(fresh); }, delay == null ? 700 : delay);
  }

  function newVariation() {
    sharedView = false;
    var b = base();
    var prev = lastSvg;
    var v = Math.max(state.variation, getVar(b));
    for (var i = 0; i < 24; i++) {
      v++;
      var seed = S.makeSeed(b, v);
      var svg = S.renderMark({ name: displayName(), trade: state.trade, style: state.style, palette: state.palette, seed: seed, variation: v });
      if (svg !== prev) break;
    }
    state.variation = v;
    state.seed = '';
    state.shareId = '';
    setVar(b, v);
    setReg('pending');
    render();
    scheduleRegister(0, true);
  }

  /* ---------- Share ---------- */
  function legacyCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly', '');
    ta.style.position = 'fixed'; ta.style.left = '-9999px';
    document.body.appendChild(ta); ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) {}
    ta.remove();
    return ok;
  }
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return true; }).catch(function () { return legacyCopy(text); });
    }
    return Promise.resolve(legacyCopy(text));
  }
  function onShare() {
    if (!S.normalizeName(state.name)) { setStatus('Type a business name first.', true); return; }
    var ready = (state.shareId && !sharedView) ? Promise.resolve(true) : register(false);
    ready.then(function () {
      if (!state.shareId) { setStatus('Could not make a share link right now. Check your connection and try again.', true); return; }
      sharedView = false;
      var url = location.origin + '/m/' + state.shareId;
      updateShareUI();
      copyText(url).then(function (ok) {
        setStatus(ok ? 'Share link copied.' : 'Your share link is shown next to the button.');
      });
      fetch('/api/marks/' + encodeURIComponent(state.shareId) + '/share', { method: 'POST' }).catch(function () {});
    });
  }

  /* ---------- Downloads ---------- */
  function saveBlob(blob, filename) {
    var a = document.createElement('a');
    var url = URL.createObjectURL(blob);
    a.href = url; a.download = filename; a.rel = 'noopener'; a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 5000);
  }
  function raster(size) {
    var fonts = (document.fonts && document.fonts.ready) ? document.fonts.ready : Promise.resolve();
    return fonts.then(function () {
      return new Promise(function (resolve, reject) {
        var svg = makeSvg();
        var blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
        var url = URL.createObjectURL(blob);
        var img = new Image();
        img.onload = function () {
          try {
            var c = document.createElement('canvas');
            c.width = size; c.height = size;
            var ctx = c.getContext('2d');
            ctx.clearRect(0, 0, size, size);
            ctx.drawImage(img, 0, 0, size, size);
            URL.revokeObjectURL(url);
            c.toBlob(function (b) { if (b) resolve(b); else reject(new Error('toBlob failed')); }, 'image/png');
          } catch (e) { URL.revokeObjectURL(url); reject(e); }
        };
        img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('image failed')); };
        img.src = url;
      });
    });
  }
  function ensureCounted() {
    if (state.shareId) {
      fetch('/api/marks/' + encodeURIComponent(state.shareId) + '/download', { method: 'POST' }).catch(function () {});
    } else if (S.normalizeName(state.name)) {
      register(false).then(function () {
        if (state.shareId) fetch('/api/marks/' + encodeURIComponent(state.shareId) + '/download', { method: 'POST' }).catch(function () {});
      });
    }
  }
  function onSvg() {
    saveBlob(new Blob([makeSvg()], { type: 'image/svg+xml;charset=utf-8' }), slug() + '-sigil.svg');
    setStatus('SVG downloaded: ' + slug() + '-sigil.svg');
    ensureCounted();
  }
  function onPng() {
    raster(1024).then(function (blob) {
      saveBlob(blob, slug() + '-sigil-1024.png');
      setStatus('1024px PNG downloaded: ' + slug() + '-sigil-1024.png');
      ensureCounted();
    }).catch(function () { setStatus('The PNG could not be made in this browser. Download the SVG instead.', true); });
  }
  function onFav() {
    raster(64).then(function (blob) {
      saveBlob(blob, slug() + '-favicon-64.png');
      setStatus('Favicon downloaded: ' + slug() + '-favicon-64.png');
      ensureCounted();
    }).catch(function () { setStatus('The favicon could not be made in this browser. Download the PNG 1024 instead.', true); });
  }

  /* ---------- Gallery and stats ---------- */
  function tradeLabel(id) { var t = find(S.TRADES, id); return t ? t.label : id; }
  function styleLabel(id) { var t = find(S.STYLES, id); return t ? t.label : id; }

  function loadGallery() {
    return fetch('/api/gallery?limit=18').then(function (r) { if (!r.ok) throw new Error('status'); return r.json(); }).then(function (data) {
      var list = (data && data.marks) || [];
      var grid = $('gal-grid');
      grid.innerHTML = '';
      galleryDirty = false;
      if (!list.length) {
        $('gal-empty').textContent = 'No marks yet. Make one and it will show up here.';
        $('gal-empty').hidden = false;
        return;
      }
      $('gal-empty').hidden = true;
      each(list, function (m) {
        var a = document.createElement('a');
        a.className = 'gal-card';
        a.href = '/m/' + encodeURIComponent(m.share_id);
        var mark = document.createElement('span');
        mark.className = 'gal-mark';
        mark.setAttribute('aria-hidden', 'true');
        mark.innerHTML = S.renderMark({ name: m.name, trade: m.trade, style: m.style, palette: m.palette, seed: m.seed, variation: m.variation });
        var nm = document.createElement('span');
        nm.className = 'gal-name'; nm.textContent = m.name;
        var meta = document.createElement('span');
        meta.className = 'gal-meta'; meta.textContent = tradeLabel(m.trade) + ' - ' + styleLabel(m.style);
        a.appendChild(mark); a.appendChild(nm); a.appendChild(meta);
        grid.appendChild(a);
      });
    }).catch(function () {
      $('gal-empty').textContent = 'Recent marks need a connection. The generator still works offline.';
      $('gal-empty').hidden = false;
    });
  }
  function loadStats() {
    return fetch('/api/stats').then(function (r) { return r.json(); }).then(function (d) {
      if (!d || !d.counters) return;
      var c = d.counters;
      $('stats').textContent = 'Marks in the registry: ' + (c.marks || 0) + '  -  Download buttons pressed: ' + (c.downloads || 0) + '  -  Share links copied: ' + (c.shares || 0);
    }).catch(function () {});
  }

  /* ---------- Events and start ---------- */
  function saveState() { writeJSON(KEYS.state, { name: state.name, trade: state.trade, style: state.style, palette: state.palette }); }

  function afterChoice() {
    sharedView = false;
    state.shareId = ''; state.seed = '';
    state.variation = getVar(base());
    setReg('pending');
    render();
  }

  function bindEvents() {
    $('name').addEventListener('input', function () {
      state.name = this.value;
      saveState();
      afterChoice();
      if (S.normalizeName(state.name).length >= 2) scheduleRegister(900, false);
      else clearTimeout(registerTimer);
    });
    $('trade').addEventListener('change', function () {
      state.trade = this.value;
      saveState();
      afterChoice();
      if (S.normalizeName(state.name)) scheduleRegister(250, false);
    });
    $('styles').addEventListener('change', function (e) {
      if (!e.target || e.target.name !== 'style') return;
      state.style = e.target.value;
      saveState();
      afterChoice();
      if (S.normalizeName(state.name)) scheduleRegister(250, false);
    });
    $('palettes').addEventListener('click', function (e) {
      var btn = e.target && e.target.closest ? e.target.closest('.pal') : null;
      if (!btn) return;
      state.palette = btn.getAttribute('data-palette');
      saveState();
      each(document.querySelectorAll('.pal'), function (b) { b.setAttribute('aria-pressed', b === btn ? 'true' : 'false'); });
      afterChoice();
      if (S.normalizeName(state.name)) scheduleRegister(250, false);
    });
    $('variation').addEventListener('click', newVariation);
    $('share').addEventListener('click', onShare);
    $('dl-svg').addEventListener('click', onSvg);
    $('dl-png').addEventListener('click', onPng);
    $('dl-fav').addEventListener('click', onFav);
    $('gal-refresh').addEventListener('click', function () { loadGallery(); loadStats(); });
    each(document.querySelectorAll('[role="tab"]'), function (tab) {
      tab.addEventListener('click', function () { setView(tab.getAttribute('data-view')); });
      tab.addEventListener('keydown', function (e) {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        var order = ['light', 'dark', 'shop'];
        var i = order.indexOf(state.view) + (e.key === 'ArrowRight' ? 1 : -1);
        var next = order[(i + 3) % 3];
        setView(next);
        $('tab-' + next).focus();
      });
    });
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        each(entries, function (en) {
          galleryVisible = en.isIntersecting;
          if (en.isIntersecting && galleryDirty) loadGallery();
        });
      }, { rootMargin: '160px' });
      io.observe($('gallery'));
    }
  }

  function boot() {
    buildPickers();
    syncControls();
    setView('light');
    setReg('pending');
    render();
    loadGallery();
    loadStats();
    if (!sharedView && S.normalizeName(state.name).length >= 2) scheduleRegister(500, false);
  }

  function start() {
    var saved = readJSON(KEYS.state, null);
    if (saved) {
      if (typeof saved.name === 'string') state.name = saved.name;
      if (find(S.TRADES, saved.trade)) state.trade = saved.trade;
      if (find(S.STYLES, saved.style)) state.style = saved.style;
      if (find(S.PALETTES, saved.palette)) state.palette = saved.palette;
    }
    state.variation = getVar(base());
    bindEvents();
    var m = /^\/m\/([a-z0-9]{4,16})\/?$/.exec(location.pathname);
    if (!m) { boot(); return; }
    sharedView = true;
    fetch('/api/marks/' + m[1]).then(function (r) {
      if (!r.ok) throw new Error('not found');
      return r.json();
    }).then(function (data) {
      var k = data && data.mark;
      if (!k) throw new Error('not found');
      state.name = k.name; state.trade = k.trade; state.style = k.style; state.palette = k.palette;
      state.variation = k.variation; state.seed = k.seed; state.shareId = k.share_id;
      boot();
      setStatus('You opened a shared mark. Press New variation to make your own.', false);
    }).catch(function () {
      sharedView = false;
      boot();
      setStatus('That share link was not found. The generator is ready below.', true);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
