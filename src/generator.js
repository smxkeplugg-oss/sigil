/* Sigil mark generator. Pure, deterministic, no dependencies.
   Works in the browser (window.Sigil) and in Node (module.exports). */
(function (root) {
  'use strict';

  var TRADES = [
    ['plumbing', 'Plumbing', 'drop'],
    ['salon', 'Salon and hair', 'spark'],
    ['cafe', 'Cafe and coffee', 'cup'],
    ['roofing', 'Roofing', 'roof'],
    ['law', 'Law', 'scales'],
    ['gym', 'Gym and fitness', 'dumbbell'],
    ['electrician', 'Electrician', 'bolt'],
    ['landscaping', 'Landscaping', 'leaf'],
    ['bakery', 'Bakery', 'loaf'],
    ['auto', 'Auto repair', 'wheel'],
    ['realestate', 'Real estate', 'house'],
    ['florist', 'Florist', 'flower'],
    ['pets', 'Pet care', 'paw'],
    ['restaurant', 'Restaurant', 'cutlery'],
    ['photography', 'Photography', 'camera'],
    ['cleaning', 'Cleaning', 'bubbles'],
    ['barber', 'Barber', 'scissors'],
    ['construction', 'Construction', 'hammer'],
    ['locksmith', 'Locksmith', 'key'],
    ['accounting', 'Accounting', 'ledger'],
    ['marketing', 'Marketing', 'megaphone'],
    ['tech', 'Tech and software', 'brackets'],
    ['other', 'Something else', 'compass']
  ].map(function (t) { return { id: t[0], label: t[1], sym: t[2] }; });

  var STYLES = [
    { id: 'badge', label: 'Badge monogram', hint: 'Initials in a solid badge' },
    { id: 'stacked', label: 'Stacked letters', hint: 'Two letters, stacked' },
    { id: 'emblem', label: 'Abstract emblem', hint: 'A symbol-led mark' },
    { id: 'crest', label: 'Circle crest', hint: 'Rings and initials' },
    { id: 'hex', label: 'Hex mark', hint: 'Hexagon and initials' },
    { id: 'wordmark', label: 'Wordmark + symbol', hint: 'Your name and a symbol' }
  ];

  var PALETTES = [
    { id: 'lime', name: 'Ink and lime', bg: '#12161A', ink: '#F5F0E4', accent: '#C8F250' },
    { id: 'terra', name: 'Terracotta', bg: '#B4452B', ink: '#FFF2E0', accent: '#FFD166' },
    { id: 'navy', name: 'Navy and brass', bg: '#152C52', ink: '#F6EFDF', accent: '#E4B45C' },
    { id: 'forest', name: 'Forest', bg: '#173D2E', ink: '#F6F1E3', accent: '#EAC264' },
    { id: 'rose', name: 'Noir and rose', bg: '#2A1B26', ink: '#FBEAE6', accent: '#F28B7D' },
    { id: 'cobalt', name: 'Cobalt', bg: '#1E4FD7', ink: '#FFFFFF', accent: '#CFE0FF' },
    { id: 'sand', name: 'Sand and olive', bg: '#EFE7D6', ink: '#23281C', accent: '#72853C' },
    { id: 'plum', name: 'Plum and gold', bg: '#3D1F42', ink: '#F8EEF5', accent: '#F3BC55' },
    { id: 'teal', name: 'Teal and coral', bg: '#0E3C41', ink: '#ECFAF7', accent: '#FF7C5C' },
    { id: 'sky', name: 'Slate and sky', bg: '#25374B', ink: '#F2F6FA', accent: '#86D3F8' },
    { id: 'mono', name: 'Mono', bg: '#141414', ink: '#FAFAFA', accent: '#FAFAFA' },
    { id: 'berry', name: 'Berry', bg: '#7C1F49', ink: '#FFF1F6', accent: '#FFC5D4' },
    { id: 'mustard', name: 'Mustard', bg: '#F2B441', ink: '#1A1308', accent: '#1A1308' }
  ];

  var FONT_SANS = "Helvetica Neue, Helvetica, Arial, sans-serif";
  var FONT_SERIF = "Georgia, 'Times New Roman', serif";

  /* 64-bit string hash, same result in every JS engine. */
  function hashStr(str) {
    var h1 = 0xdeadbeef ^ 0x9e3779b9, h2 = 0x41c6ce57 ^ 0x9e3779b9;
    for (var i = 0; i < str.length; i++) {
      var ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return ('0000000' + (h2 >>> 0).toString(16)).slice(-8) + ('0000000' + (h1 >>> 0).toString(16)).slice(-8);
  }

  function normalizeName(raw) {
    return String(raw == null ? '' : raw).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40);
  }

  function baseKey(o) {
    return normalizeName(o.name).toLowerCase() + '|' + o.trade + '|' + o.style + '|' + o.palette;
  }

  function makeSeed(base, variation) {
    return hashStr(base + '|v' + (variation | 0)).slice(0, 10);
  }

  function rng(seed) {
    var a = parseInt(hashStr(String(seed)).slice(0, 8), 16) >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function text(str, x, y, size, fill, o) {
    o = o || {};
    var n = Array.from(String(str)).length;
    var out = '<text x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" font-family="' + (o.family || FONT_SANS) + '" font-size="' + size.toFixed(1) + '" font-weight="' + (o.weight || 800) + '" fill="' + fill + '" text-anchor="' + (o.anchor || 'middle') + '"';
    if (o.tracking) out += ' letter-spacing="' + o.tracking + '"';
    if (o.maxW) {
      var est = n * size * (o.factor || 0.62) + Math.max(0, n - 1) * (o.tracking || 0);
      if (est > o.maxW) out += ' textLength="' + o.maxW.toFixed(1) + '" lengthAdjust="spacingAndGlyphs"';
    }
    return out + '>' + esc(str) + '</text>';
  }

  function nameWords(name) {
    return normalizeName(name).split(' ').filter(function (w) { return w && !/^(the|and|of|&)$/i.test(w); });
  }
  function firstChar(w) { var a = Array.from(w); return (a[0] || '').toUpperCase(); }
  function getMono(name) {
    var w = nameWords(name);
    if (!w.length) return 'S';
    if (w.length === 1) return firstChar(w[0]);
    return firstChar(w[0]) + firstChar(w[1]);
  }
  function getPair(name) {
    var w = nameWords(name);
    if (!w.length) return ['S', 'S'];
    if (w.length >= 2) return [firstChar(w[0]), firstChar(w[1])];
    var a = Array.from(w[0]);
    return [(a[0] || 'S').toUpperCase(), (a[1] || a[0] || 'S').toUpperCase()];
  }

  /* Trade symbols. Each draws inside a 100 x 100 box centered on 0,0. c = main color, bg = cut-out color. */
  var SYMBOLS = {
    drop: function (c, bg) {
      return '<path d="M0-46C-12-24-32-5-32,14a32,32 0 0,0 64,0C32-5,12-24,0-46Z" fill="' + c + '"/><circle cx="0" cy="14" r="10" fill="' + bg + '"/>';
    },
    spark: function (c) {
      return '<path d="M0-48L11-11L48,0L11,11L0,48L-11,11L-48,0L-11-11Z" fill="' + c + '"/><circle cx="32" cy="-32" r="7" fill="' + c + '"/>';
    },
    cup: function (c) {
      return '<path d="M22-14h6a15,15 0 0,1 0,30h-6" fill="none" stroke="' + c + '" stroke-width="7"/><rect x="-30" y="-16" width="50" height="34" rx="9" fill="' + c + '"/><rect x="-38" y="26" width="66" height="7" rx="3.5" fill="' + c + '"/><rect x="-16" y="-42" width="6" height="16" rx="3" fill="' + c + '"/><rect x="-2" y="-46" width="6" height="16" rx="3" fill="' + c + '"/>';
    },
    roof: function (c, bg) {
      return '<path d="M0-42L50-2H35L0-28L-35-2H-50Z" fill="' + c + '"/><rect x="-24" y="8" width="48" height="34" rx="5" fill="' + c + '"/><rect x="-7" y="22" width="14" height="20" rx="3" fill="' + bg + '"/>';
    },
    scales: function (c) {
      return '<rect x="-40" y="-38" width="80" height="8" rx="4" fill="' + c + '"/><rect x="-5" y="-30" width="10" height="66" rx="4" fill="' + c + '"/><rect x="-24" y="34" width="48" height="9" rx="4" fill="' + c + '"/><path d="M-34-28L-50,2H-18Z" fill="' + c + '"/><path d="M34-28L18,2H50Z" fill="' + c + '"/><circle cx="0" cy="-42" r="7" fill="' + c + '"/>';
    },
    dumbbell: function (c) {
      return '<rect x="-20" y="-6" width="40" height="12" rx="6" fill="' + c + '"/><rect x="-34" y="-24" width="14" height="48" rx="5" fill="' + c + '"/><rect x="20" y="-24" width="14" height="48" rx="5" fill="' + c + '"/><rect x="-46" y="-16" width="10" height="32" rx="4" fill="' + c + '"/><rect x="36" y="-16" width="10" height="32" rx="4" fill="' + c + '"/>';
    },
    bolt: function (c) {
      return '<path d="M10-48L-30,2H-4L-12,48L30-6H4Z" fill="' + c + '"/>';
    },
    leaf: function (c, bg) {
      return '<path d="M-38,38C-44,-8,-12,-40,42,-42C44,12,12,44,-38,38Z" fill="' + c + '"/><path d="M-34,34C-12,10,8,-8,32,-32" fill="none" stroke="' + bg + '" stroke-width="6" stroke-linecap="round"/>';
    },
    loaf: function (c, bg) {
      return '<path d="M-40,28V-4C-40,-28,-22,-40,0,-40C22,-40,40,-28,40,-4V28Z" fill="' + c + '"/><path d="M-24,26V-18M0,26V-22M24,26V-18" fill="none" stroke="' + bg + '" stroke-width="7" stroke-linecap="round"/>';
    },
    wheel: function (c) {
      var s = '<circle r="38" fill="none" stroke="' + c + '" stroke-width="12"/><circle r="10" fill="' + c + '"/>';
      for (var k = 0; k < 5; k++) {
        var a = (-90 + k * 72) * Math.PI / 180;
        s += '<line x1="' + (12 * Math.cos(a)).toFixed(1) + '" y1="' + (12 * Math.sin(a)).toFixed(1) + '" x2="' + (32 * Math.cos(a)).toFixed(1) + '" y2="' + (32 * Math.sin(a)).toFixed(1) + '" stroke="' + c + '" stroke-width="8" stroke-linecap="round"/>';
      }
      return s;
    },
    house: function (c, bg) {
      return '<path d="M0-46L48-4H36V40H-36V-4H-48Z" fill="' + c + '"/><rect x="-9" y="14" width="18" height="26" rx="3" fill="' + bg + '"/>';
    },
    flower: function (c, bg) {
      var s = '';
      for (var k = 0; k < 5; k++) {
        var a = (-90 + k * 72) * Math.PI / 180;
        s += '<circle cx="' + (24 * Math.cos(a)).toFixed(1) + '" cy="' + (24 * Math.sin(a)).toFixed(1) + '" r="15" fill="' + c + '"/>';
      }
      return s + '<circle r="12" fill="' + bg + '"/>';
    },
    paw: function (c) {
      return '<path d="M0,0C-16,0,-29,15,-29,27C-29,38,-16,42,-6,38C-2,36,2,36,6,38C16,42,29,38,29,27C29,15,16,0,0,0Z" fill="' + c + '"/><ellipse cx="-31" cy="-6" rx="10" ry="14" transform="rotate(-22 -31 -6)" fill="' + c + '"/><ellipse cx="-11" cy="-26" rx="10" ry="14" transform="rotate(-8 -11 -26)" fill="' + c + '"/><ellipse cx="11" cy="-26" rx="10" ry="14" transform="rotate(8 11 -26)" fill="' + c + '"/><ellipse cx="31" cy="-6" rx="10" ry="14" transform="rotate(22 31 -6)" fill="' + c + '"/>';
    },
    cutlery: function (c) {
      return '<path d="M-34-44v16M-14-44v16M-34-28v4a10,10 0 0,0 20,0v-4M-24-14V44" fill="none" stroke="' + c + '" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><path d="M28-46c12,12,12,28,0,38H17V-46Z" fill="' + c + '"/><rect x="17" y="-10" width="10" height="54" rx="4" fill="' + c + '"/>';
    },
    camera: function (c, bg) {
      return '<rect x="-46" y="-24" width="92" height="64" rx="13" fill="' + c + '"/><rect x="-17" y="-38" width="34" height="18" rx="6" fill="' + c + '"/><circle cy="8" r="22" fill="' + bg + '"/><circle cy="8" r="12" fill="' + c + '"/><circle cx="32" cy="-10" r="4" fill="' + bg + '"/>';
    },
    bubbles: function (c, bg) {
      return '<circle cx="-8" cy="8" r="32" fill="' + c + '"/><circle cx="-19" cy="-2" r="8" fill="' + bg + '"/><circle cx="30" cy="-22" r="15" fill="' + c + '"/><circle cx="24" cy="-27" r="5" fill="' + bg + '"/><circle cx="-32" cy="-28" r="9" fill="' + c + '"/>';
    },
    scissors: function (c) {
      return '<g fill="none" stroke="' + c + '" stroke-width="9" stroke-linecap="round"><circle cx="-22" cy="30" r="11"/><circle cx="22" cy="30" r="11"/><path d="M-16,22L24-44M16,22L-24-44"/></g><circle r="5" fill="' + c + '"/>';
    },
    hammer: function (c) {
      return '<rect x="-6" y="-12" width="12" height="58" rx="5" fill="' + c + '"/><rect x="-34" y="-38" width="68" height="28" rx="8" fill="' + c + '"/>';
    },
    key: function (c) {
      return '<circle cy="-24" r="16" fill="none" stroke="' + c + '" stroke-width="10"/><rect x="-5" y="-10" width="10" height="54" rx="4" fill="' + c + '"/><rect x="5" y="18" width="17" height="9" rx="3" fill="' + c + '"/><rect x="5" y="32" width="13" height="9" rx="3" fill="' + c + '"/>';
    },
    ledger: function (c, bg) {
      return '<rect x="-32" y="-44" width="64" height="88" rx="11" fill="' + c + '"/><rect x="-20" y="-32" width="40" height="16" rx="4" fill="' + bg + '"/><g fill="' + bg + '"><circle cx="-17" cy="2" r="5"/><circle cy="2" r="5"/><circle cx="17" cy="2" r="5"/><circle cx="-17" cy="20" r="5"/><circle cy="20" r="5"/><circle cx="17" cy="20" r="5"/></g>';
    },
    megaphone: function (c) {
      return '<path d="M-36-18L22-38V38L-36,18Z" fill="' + c + '"/><rect x="-46" y="-20" width="12" height="40" rx="5" fill="' + c + '"/><rect x="28" y="-12" width="8" height="24" rx="4" fill="' + c + '"/>';
    },
    brackets: function (c) {
      return '<g fill="none" stroke="' + c + '" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"><path d="M-14-30L-42,0L-14,30M14-30L42,0L14,30M8-38L-8,38"/></g>';
    },
    compass: function (c) {
      return '<circle r="42" fill="none" stroke="' + c + '" stroke-width="6"/><path d="M0-34L9-9L34,0L9,9L0,34L-9,9L-34,0L-9-9Z" fill="' + c + '"/>';
    }
  };

  function symAt(ctx, c, bg, cx, cy, size) {
    return '<g transform="translate(' + cx + ' ' + cy + ') scale(' + (size / 100).toFixed(4) + ')">' + ctx.sym(c, bg) + '</g>';
  }

  /* 1. Badge monogram: initials in a solid badge, symbol in a disc. */
  function badge(ctx) {
    var p = ctx.pal, r = ctx.rnd;
    var shape = ctx.pick(['circle', 'squircle', 'shield', 'arch']);
    /* Halo marks use the palette background with an accent ring; the rest use a solid accent badge. */
    var halo = r() < 0.4;
    var fill = halo ? p.bg : p.accent;
    var fg = halo ? p.ink : p.bg;
    var disc = halo ? p.accent : p.bg;
    var topSym = r() < 0.3 && shape !== 'arch' && shape !== 'shield';
    var scaleM = 0.9 + r() * 0.2;
    var out = '<g>';
    if (shape === 'circle') {
      if (halo) out += '<circle cx="256" cy="256" r="240" fill="none" stroke="' + p.accent + '" stroke-width="8"/>';
      out += '<circle cx="256" cy="256" r="212" fill="' + fill + '" stroke="' + (halo ? p.accent : fill) + '" stroke-width="' + (halo ? 8 : 0) + '"/>';
    } else if (shape === 'squircle') {
      if (halo) out += '<rect x="20" y="20" width="472" height="472" rx="118" fill="none" stroke="' + p.accent + '" stroke-width="8"/>';
      out += '<rect x="42" y="42" width="428" height="428" rx="' + ctx.pick([96, 132, 190]) + '" fill="' + fill + '" stroke="' + (halo ? p.accent : fill) + '" stroke-width="' + (halo ? 8 : 0) + '"/>';
    }
    else if (shape === 'shield') out += '<path d="M256,36 L452,94 V268 C452,372,366,440,256,474 C146,440,60,372,60,268 V94 Z" fill="' + fill + '"/>';
    else out += '<path d="M58,470 V258 A198,198 0 0 1 454,258 V470 Z" fill="' + fill + '"/>';
    var mono = ctx.mono;
    var mSize = Math.round((mono.length > 1 ? 156 : 200) * scaleM);
    var mY = topSym ? 300 : 214;
    var sY = topSym ? 136 : 376;
    var sR = 48 + Math.round(r() * 12);
    out += text(mono, 256, mY + 0.36 * mSize, mSize, fg, { maxW: 320, tracking: mono.length > 1 ? -4 : 0 });
    out += '<circle cx="256" cy="' + sY + '" r="' + sR + '" fill="' + disc + '"/>';
    out += symAt(ctx, halo ? p.bg : p.accent, disc, 256, sY, sR * 1.2);
    return out + '</g>';
  }

  /* 2. Stacked letters: two letters on top of each other. */
  function stacked(ctx) {
    var p = ctx.pal, r = ctx.rnd, a = ctx.pair[0], b = ctx.pair[1];
    var fill = p.accent;
    var swap = r() < 0.5;
    if (swap) { var tmp = a; a = b; b = tmp; }
    var variant = ctx.pick(['pill', 'tiles', 'duo']);
    var out = '<g>';
    if (variant === 'pill') {
      out += '<rect x="150" y="26" width="212" height="460" rx="106" fill="' + fill + '"/>';
      var pSym = ctx.pick(['bottom', 'top', 'none']);
      if (pSym === 'bottom') {
        out += text(a, 256, 174 + 0.36 * 136, 136, p.bg);
        out += text(b, 256, 330 + 0.36 * 136, 136, p.bg);
        out += symAt(ctx, p.bg, fill, 256, 432, 60);
      } else if (pSym === 'top') {
        out += symAt(ctx, p.bg, fill, 256, 94, 56);
        out += text(a, 256, 206 + 0.36 * 136, 136, p.bg);
        out += text(b, 256, 360 + 0.36 * 136, 136, p.bg);
      } else {
        out += text(a, 256, 196 + 0.36 * 160, 160, p.bg);
        out += text(b, 256, 368 + 0.36 * 160, 160, p.bg);
      }
    } else if (variant === 'tiles') {
      var tRx = ctx.pick([36, 56, 96]);
      out += '<rect x="112" y="32" width="288" height="212" rx="' + tRx + '" fill="' + p.accent + '"/>';
      out += '<rect x="116" y="272" width="280" height="224" rx="' + tRx + '" fill="' + p.bg + '" stroke="' + p.accent + '" stroke-width="8"/>';
      out += text(a, 256, 138 + 0.36 * 168, 168, p.bg);
      out += text(b, 256, 374 + 0.36 * 168, 168, p.ink);
    } else {
      out += '<rect x="52" y="52" width="408" height="408" rx="96" fill="' + p.bg + '"/>';
      out += text(a, 236, 190 + 0.36 * 200, 200, p.accent);
      out += text(b, 276, 380 + 0.36 * 200, 200, p.ink);
      var dot = ctx.pick([[430, 256], [82, 256], [430, 430], [82, 430]]);
      out += '<circle cx="' + dot[0] + '" cy="' + dot[1] + '" r="16" fill="' + p.accent + '"/>';
    }
    return out + '</g>';
  }

  /* 3. Abstract emblem: a solid disc or diamond with the symbol and initials. */
  function emblem(ctx) {
    var p = ctx.pal, r = ctx.rnd;
    var v = ctx.pick(['ring', 'diamond', 'core', 'gem']);
    var out = '<g>';
    if (v === 'ring') {
      var ringC = r() < 0.6 ? p.accent : p.ink;
      var ringW = ctx.pick([10, 16, 24]);
      var inner = ctx.pick(['none', 'tint', 'double', 'dashed']);
      var sSize = ctx.pick([128, 148, 166]);
      out += '<circle cx="256" cy="256" r="212" fill="' + p.bg + '"/>';
      out += '<circle cx="256" cy="256" r="182" fill="none" stroke="' + ringC + '" stroke-width="' + ringW + '"/>';
      if (inner === 'tint') {
        out += '<circle cx="256" cy="204" r="118" fill="' + (ringC === p.accent ? p.ink : p.accent) + '"/>';
        out += symAt(ctx, p.bg, ringC, 256, 204, sSize);
      } else if (inner === 'double') {
        out += '<circle cx="256" cy="204" r="126" fill="none" stroke="' + p.ink + '" stroke-width="4" opacity="0.55"/>';
        out += symAt(ctx, p.accent, p.bg, 256, 204, sSize);
      } else if (inner === 'dashed') {
        out += '<circle cx="256" cy="204" r="132" fill="none" stroke="' + p.accent + '" stroke-width="6" stroke-dasharray="3 16" stroke-linecap="round"/>';
        out += symAt(ctx, p.ink, p.bg, 256, 204, sSize);
      } else {
        out += symAt(ctx, p.accent, p.bg, 256, 204, sSize);
      }
      var rText = ctx.mono.length > 1 ? 88 : 104;
      out += text(ctx.mono, 256, 356 + 0.36 * rText, rText, p.ink, { maxW: ctx.mono.length > 1 ? 180 : 120 });
    } else if (v === 'diamond') {
      var tone = ctx.pick([p.bg, p.accent]);
      var symC = tone === p.bg ? p.accent : p.bg;
      var tabFill = tone === p.bg ? p.accent : p.bg;
      var tabFg = tone === p.bg ? p.bg : p.accent;
      var tab = ctx.pick(['disc', 'square']);
      var dSize = ctx.pick([120, 140, 158]);
      out += '<rect x="124" y="124" width="264" height="264" rx="46" transform="rotate(45 256 256)" fill="' + tone + '" stroke="' + (tone === p.bg ? p.accent : p.bg) + '" stroke-width="10"/>';
      out += symAt(ctx, symC, tone, 256, 250, dSize);
      if (tab === 'disc') out += '<circle cx="256" cy="418" r="66" fill="' + tabFill + '"/>';
      else out += '<rect x="190" y="352" width="132" height="132" rx="34" fill="' + tabFill + '"/>';
      var tSize = ctx.mono.length > 1 ? 62 : 82;
      out += text(ctx.mono, 256, 418 + 0.36 * tSize, tSize, tabFg, { maxW: 100 });
    } else if (v === 'gem') {
      var gTone = ctx.pick([p.accent, p.ink]);
      var gSym = ctx.pick([124, 144]);
      out += '<rect x="44" y="44" width="424" height="424" rx="' + ctx.pick([72, 104, 136]) + '" fill="' + p.bg + '" stroke="' + p.accent + '" stroke-width="14"/>';
      if (r() < 0.5) out += '<circle cx="104" cy="104" r="12" fill="' + p.accent + '"/><circle cx="408" cy="104" r="12" fill="' + p.accent + '"/>';
      out += symAt(ctx, gTone, p.bg, 256, 196, gSym);
      var gSize = Math.round((ctx.mono.length > 1 ? 140 : 170) * (0.9 + r() * 0.15));
      out += text(ctx.mono, 256, 356 + 0.36 * gSize, gSize, p.ink, { maxW: 280 });
    } else {
      var core = r() < 0.5 ? p.accent : p.ink;
      var outer = ctx.pick(['none', 'thin', 'dashed', 'double']);
      var symPos = ctx.pick(['bottom', 'top']);
      out += '<circle cx="256" cy="256" r="212" fill="' + p.bg + '"/>';
      if (outer === 'thin') out += '<circle cx="256" cy="256" r="198" fill="none" stroke="' + p.ink + '" stroke-width="4" opacity="0.6"/>';
      else if (outer === 'dashed') out += '<circle cx="256" cy="256" r="196" fill="none" stroke="' + p.accent + '" stroke-width="7" stroke-dasharray="4 18" stroke-linecap="round"/>';
      else if (outer === 'double') out += '<circle cx="256" cy="256" r="200" fill="none" stroke="' + p.accent + '" stroke-width="5"/><circle cx="256" cy="256" r="190" fill="none" stroke="' + p.ink + '" stroke-width="3" opacity="0.5"/>';
      var cY = symPos === 'top' ? 296 : 222;
      out += '<circle cx="256" cy="' + cY + '" r="140" fill="' + core + '"/>';
      var cSize = Math.round((ctx.mono.length > 1 ? 136 : 160) * (0.9 + r() * 0.15));
      out += text(ctx.mono, 256, cY + 0.36 * cSize, cSize, p.bg, { maxW: 204 });
      out += symAt(ctx, p.accent, p.bg, 256, symPos === 'top' ? 118 : 406, 62);
    }
    return out + '</g>';
  }

  /* 4. Circle crest: solid disc, rings, initials and symbol. */
  function crest(ctx) {
    var p = ctx.pal, r = ctx.rnd;
    var swap = r() < 0.35;
    var top = r() < 0.35;
    var doubleRing = r() < 0.5;
    var scaleC = 0.92 + r() * 0.12;
    var ringA = swap ? p.accent : p.ink;
    var ringB = swap ? p.ink : p.accent;
    var out = '<g>';
    out += '<circle cx="256" cy="256" r="214" fill="' + p.bg + '"/>';
    out += '<circle cx="256" cy="256" r="208" fill="none" stroke="' + ringB + '" stroke-width="10"/>';
    out += '<circle cx="256" cy="256" r="182" fill="none" stroke="' + ringA + '" stroke-width="7"/>';
    if (doubleRing) {
      out += '<circle cx="256" cy="256" r="168" fill="none" stroke="' + p.ink + '" stroke-width="3" opacity="0.5"/>';
      out += '<circle cx="92" cy="256" r="8" fill="' + p.accent + '"/><circle cx="420" cy="256" r="8" fill="' + p.accent + '"/>';
    } else {
      out += '<circle cx="256" cy="256" r="196" fill="none" stroke="' + p.ink + '" stroke-width="4" stroke-dasharray="4 14" stroke-linecap="round" opacity="0.75"/>';
    }
    var mSize = Math.round((ctx.mono.length > 1 ? 150 : 190) * scaleC);
    var mY = top ? 300 : 232;
    var sY = top ? 148 : 366;
    out += text(ctx.mono, 256, mY + 0.36 * mSize, mSize, p.ink, { maxW: 270 });
    out += symAt(ctx, p.accent, p.bg, 256, sY, 84);
    return out + '</g>';
  }

  /* 5. Hex mark: hexagon with initials and symbol. */
  function hex(ctx) {
    var p = ctx.pal, r = ctx.rnd;
    var flat = r() < 0.4;
    var pts = flat
      ? [[28, 256], [142, 58], [370, 58], [484, 256], [370, 454], [142, 454]]
      : [[256, 26], [454, 141], [454, 371], [256, 486], [58, 371], [58, 141]];
    function poly(list, k) { return list.map(function (q) { return (256 + (q[0] - 256) * k).toFixed(1) + ',' + (256 + (q[1] - 256) * k).toFixed(1); }).join(' '); }
    var v = ctx.pick(['solid', 'outline', 'symtop', 'double']);
    var out = '<g>';
    if (v === 'outline') {
      var innerK = ctx.pick([0.8, 0.87]);
      var oSym = ctx.pick([120, 138]);
      out += '<polygon points="' + poly(pts, 1) + '" fill="' + p.bg + '" stroke="' + p.ink + '" stroke-width="14" stroke-linejoin="round"/>';
      out += '<polygon points="' + poly(pts, innerK) + '" fill="none" stroke="' + p.accent + '" stroke-width="4" opacity="0.85"/>';
      out += symAt(ctx, p.accent, p.bg, 256, 192, oSym);
      out += text(ctx.mono, 256, 362 + 0.36 * 108, 108, p.ink, { maxW: 210 });
    } else if (v === 'double') {
      out += '<polygon points="' + poly(pts, 1) + '" fill="' + p.bg + '" stroke="' + p.accent + '" stroke-width="14" stroke-linejoin="round"/>';
      out += '<polygon points="' + poly(pts, 0.82) + '" fill="' + p.ink + '"/>';
      out += symAt(ctx, p.bg, p.ink, 256, 172, 92);
      out += text(ctx.mono, 256, 322 + 0.36 * 118, 118, p.bg, { maxW: 190 });
    } else {
      var useAccent = r() < 0.66;
      var fill = useAccent ? p.accent : p.bg;
      var hfg = useAccent ? p.bg : p.ink;
      out += '<polygon points="' + poly(pts, 1) + '" fill="' + fill + '" stroke="' + (useAccent ? fill : p.ink) + '" stroke-width="' + (useAccent ? 18 : 12) + '" stroke-linejoin="round"/>';
      var mSize = Math.round((ctx.mono.length > 1 ? 140 : 176) * (0.88 + r() * 0.22));
      if (v === 'solid') {
        out += text(ctx.mono, 256, 212 + 0.36 * mSize, mSize, hfg, { maxW: 250 });
        out += symAt(ctx, hfg, fill, 256, 372, ctx.pick([64, 74, 84]));
      } else {
        out += symAt(ctx, hfg, fill, 256, 156, ctx.pick([76, 88, 100]));
        out += text(ctx.mono, 256, 330 + 0.36 * mSize, mSize, hfg, { maxW: 250 });
      }
    }
    return out + '</g>';
  }

  /* 6. Wordmark with a symbol: name on a solid plate with the symbol disc. */
  function wordmark(ctx) {
    var p = ctx.pal, r = ctx.rnd;
    var serif = r() < 0.4;
    var fam = serif ? FONT_SERIF : FONT_SANS;
    var weight = serif ? 700 : 800;
    var name = ctx.name;
    var factor = serif ? 0.54 : 0.62;
    var horizontal = r() < 0.5 && name.length <= 16;
    var sq = r() < 0.4;
    var ring = r() < 0.5;
    var frame = r() < 0.65;
    var out = '<g>';
    if (horizontal) {
      out += '<rect x="18" y="142" width="476" height="228" rx="' + ctx.pick([28, 42, 64]) + '" fill="' + p.bg + '"/>';
      if (frame) out += '<rect x="30" y="154" width="452" height="204" rx="32" fill="none" stroke="' + p.accent + '" stroke-width="4" opacity="0.9"/>';
      if (sq) out += '<rect x="52" y="194" width="124" height="124" rx="30" fill="' + p.accent + '"/>';
      else out += '<circle cx="114" cy="256" r="62" fill="' + p.accent + '"/>';
      if (ring) {
        if (sq) out += '<rect x="40" y="182" width="148" height="148" rx="40" fill="none" stroke="' + p.accent + '" stroke-width="5"/>';
        else out += '<circle cx="114" cy="256" r="74" fill="none" stroke="' + p.accent + '" stroke-width="5"/>';
      }
      out += symAt(ctx, p.bg, p.accent, 114, 256, 76);
      var words = name.split(' ');
      var lines = [name];
      var maxW = 272;
      if (name.length > 13 && words.length > 1) {
        var best = 1, diff = 1e9;
        for (var i = 1; i < words.length; i++) {
          var l1 = words.slice(0, i).join(' '), l2 = words.slice(i).join(' ');
          var d = Math.abs(l1.length - l2.length);
          if (l2.length && d < diff) { diff = d; best = i; }
        }
        lines = [words.slice(0, best).join(' '), words.slice(best).join(' ')];
      }
      if (lines.length === 1) {
        var s1 = Math.min(76, maxW / (Math.max(1, name.length) * factor));
        out += text(name, 196, 256 + 0.34 * s1, s1, p.ink, { anchor: 'start', family: fam, weight: weight, maxW: maxW, factor: factor });
      } else {
        var longest = Math.max(lines[0].length, lines[1].length);
        var s2 = Math.min(58, maxW / (Math.max(1, longest) * factor));
        out += text(lines[0], 196, 224 + 0.34 * s2, s2, p.ink, { anchor: 'start', family: fam, weight: weight, maxW: maxW, factor: factor });
        out += text(lines[1], 196, 224 + 0.34 * s2 + s2 * 1.14, s2, p.ink, { anchor: 'start', family: fam, weight: weight, maxW: maxW, factor: factor });
      }
    } else {
      out += '<rect x="36" y="26" width="440" height="460" rx="' + ctx.pick([40, 56, 80]) + '" fill="' + p.bg + '"/>';
      if (frame) out += '<rect x="50" y="40" width="412" height="432" rx="44" fill="none" stroke="' + p.accent + '" stroke-width="4" opacity="0.9"/>';
      if (sq) out += '<rect x="174" y="68" width="164" height="164" rx="40" fill="' + p.accent + '"/>';
      else out += '<circle cx="256" cy="150" r="78" fill="' + p.accent + '"/>';
      if (ring) {
        if (sq) out += '<rect x="160" y="54" width="192" height="192" rx="48" fill="none" stroke="' + p.accent + '" stroke-width="5"/>';
        else out += '<circle cx="256" cy="150" r="92" fill="none" stroke="' + p.accent + '" stroke-width="5"/>';
      }
      out += symAt(ctx, p.bg, p.accent, 256, 150, 96);
      var w2 = name.split(' ');
      var ln = [name];
      var maxW2 = 344;
      if (name.length > 13 && w2.length > 1) {
        var b2 = 1, df = 1e9;
        for (var j = 1; j < w2.length; j++) {
          var a1 = w2.slice(0, j).join(' '), a2 = w2.slice(j).join(' ');
          var dd = Math.abs(a1.length - a2.length);
          if (a2.length && dd < df) { df = dd; b2 = j; }
        }
        ln = [w2.slice(0, b2).join(' '), w2.slice(b2).join(' ')];
      }
      if (ln.length === 1) {
        var t1 = Math.min(86, maxW2 / (Math.max(1, name.length) * factor));
        out += text(name, 256, 330 + 0.34 * t1, t1, p.ink, { family: fam, weight: weight, maxW: maxW2, factor: factor });
        out += '<rect x="196" y="398" width="120" height="10" rx="5" fill="' + p.accent + '"/>';
      } else {
        var lg = Math.max(ln[0].length, ln[1].length);
        var t2 = Math.min(66, maxW2 / (Math.max(1, lg) * factor));
        out += text(ln[0], 256, 288 + 0.34 * t2, t2, p.ink, { family: fam, weight: weight, maxW: maxW2, factor: factor });
        out += text(ln[1], 256, 288 + 0.34 * t2 + t2 * 1.14, t2, p.ink, { family: fam, weight: weight, maxW: maxW2, factor: factor });
        out += '<rect x="196" y="418" width="120" height="10" rx="5" fill="' + p.accent + '"/>';
      }
    }
    return out + '</g>';
  }

  var RENDER = { badge: badge, stacked: stacked, emblem: emblem, crest: crest, hex: hex, wordmark: wordmark };

  function renderMark(opts) {
    opts = opts || {};
    var name = normalizeName(opts.name) || 'Your Business';
    var trade = null, style = null, pal = null, i;
    for (i = 0; i < TRADES.length; i++) if (TRADES[i].id === opts.trade) trade = TRADES[i];
    for (i = 0; i < STYLES.length; i++) if (STYLES[i].id === opts.style) style = STYLES[i];
    for (i = 0; i < PALETTES.length; i++) if (PALETTES[i].id === opts.palette) pal = PALETTES[i];
    trade = trade || TRADES[TRADES.length - 1];
    style = style || STYLES[0];
    pal = pal || PALETTES[0];
    var seed = opts.seed || makeSeed(baseKey({ name: name, trade: trade.id, style: style.id, palette: pal.id }), opts.variation || 0);
    var r = rng(seed);
    var ctx = {
      name: name, pal: pal, rnd: r, trade: trade,
      pick: function (arr) { return arr[Math.floor(r() * arr.length)]; },
      mono: getMono(name), pair: getPair(name), sym: SYMBOLS[trade.sym] || SYMBOLS.compass
    };
    var body = RENDER[style.id](ctx);
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512" role="img" aria-label="' + esc(name + ' ' + trade.label + ' logo mark') + '">' + body + '</svg>';
  }

  root.Sigil = {
    TRADES: TRADES, STYLES: STYLES, PALETTES: PALETTES, SYMBOLS: SYMBOLS,
    hashStr: hashStr, normalizeName: normalizeName, baseKey: baseKey, makeSeed: makeSeed,
    getMono: getMono, getPair: getPair, renderMark: renderMark
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.Sigil;
})(typeof window !== 'undefined' ? window : globalThis);
