/* Sigil backend for Cloudflare. Serves the app and runs the D1 mark registry. */
/* Static files live in the ASSETS_KV namespace as gzip + base64 text (see upload-assets.mjs).
   The local test build fills ASSETS_PLAIN with plain text instead. Assets are read from KV on each request so updates show at once. */
const ASSETS_PLAIN = /*__ASSETS_PLAIN__*/ null;
const ASSET_KEYS = { '/': 'index.html', '/styles.css': 'styles.css', '/app.js': 'app.js', '/generator.js': 'generator.js', '/favicon.svg': 'favicon.svg' };
async function getAsset(env, path) {
  if (ASSETS_PLAIN) return ASSETS_PLAIN[path] || null;
  const key = ASSET_KEYS[path];
  if (!key) return null;
  const b64 = await env.ASSETS_KV.get(key, 'text');
  if (b64 == null) return null;
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  const text = await new Response(stream).text();
  return text;
}

const JSON_HEADERS = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' };
const HTML_HEADERS = {
  'content-type': 'text/html; charset=utf-8',
  'cache-control': 'no-cache',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'same-origin',
  'content-security-policy': "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
};

const TRADE_IDS = new Set(['plumbing', 'salon', 'cafe', 'roofing', 'law', 'gym', 'electrician', 'landscaping', 'bakery', 'auto', 'realestate', 'florist', 'pets', 'restaurant', 'photography', 'cleaning', 'barber', 'construction', 'locksmith', 'accounting', 'marketing', 'tech', 'other']);
const STYLE_IDS = new Set(['badge', 'stacked', 'emblem', 'crest', 'hex', 'wordmark']);
const PALETTE_IDS = new Set(['lime', 'terra', 'navy', 'forest', 'rose', 'cobalt', 'sand', 'plum', 'teal', 'sky', 'mono', 'berry', 'mustard']);

/* Same hash and seed as src/generator.js. Keep these two in sync. */
function hashStr(str) {
  let h1 = 0xdeadbeef ^ 0x9e3779b9, h2 = 0x41c6ce57 ^ 0x9e3779b9;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return ('0000000' + (h2 >>> 0).toString(16)).slice(-8) + ('0000000' + (h1 >>> 0).toString(16)).slice(-8);
}
function makeSeed(base, variation) { return hashStr(base + '|v' + (variation | 0)).slice(0, 10); }
function cleanName(raw) {
  return String(raw == null ? '' : raw).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40);
}

function json(data, status) {
  return new Response(JSON.stringify(data), { status: status || 200, headers: JSON_HEADERS });
}
function pub(row) {
  return { share_id: row.share_id, seed: row.seed, variation: row.variation, name: row.name, trade: row.trade, style: row.style, palette: row.palette, created_at: row.created_at, downloads: row.downloads };
}
function bump(env, key, n) {
  return env.DB.prepare('UPDATE counters SET value = value + ? WHERE key = ?').bind(n || 1, key).run();
}

const ALPHA = 'abcdefghijkmnpqrstuvwxyz23456789';
function newShareId() {
  const b = new Uint8Array(8);
  crypto.getRandomValues(b);
  let s = '';
  for (let i = 0; i < 8; i++) s += ALPHA[b[i] & 31];
  return s;
}

async function handleApi(request, env, url) {
  const m = request.method;
  const path = url.pathname;

  if (path === '/api/health' && m === 'GET') return json({ ok: true, service: 'sigil' });

  if (path === '/api/stats' && m === 'GET') {
    const rows = await env.DB.prepare('SELECT key, value FROM counters').all();
    const counters = {};
    for (const r of (rows.results || [])) counters[r.key] = r.value;
    return json({ counters });
  }

  if (path === '/api/gallery' && m === 'GET') {
    let limit = parseInt(url.searchParams.get('limit') || '18', 10);
    if (!(limit > 0)) limit = 18;
    if (limit > 30) limit = 30;
    const rows = await env.DB.prepare('SELECT share_id, seed, variation, name, trade, style, palette, created_at, downloads FROM marks ORDER BY created_at DESC, rowid DESC LIMIT ?').bind(limit).all();
    return json({ marks: rows.results || [] });
  }

  if (path === '/api/marks' && m === 'POST') {
    let body;
    try { body = await request.json(); } catch (e) { return json({ error: 'Send JSON.' }, 400); }
    if (!body || typeof body !== 'object') return json({ error: 'Send JSON.' }, 400);
    const name = cleanName(body.name);
    if (!name) return json({ error: 'Add a business name.' }, 400);
    if (!TRADE_IDS.has(body.trade) || !STYLE_IDS.has(body.style) || !PALETTE_IDS.has(body.palette)) return json({ error: 'Unknown trade, style or palette.' }, 400);
    const start = Number.isFinite(+body.variation) ? Math.floor(+body.variation) : 0;
    const fresh = body.fresh === true;
    const base = name.toLowerCase() + '|' + body.trade + '|' + body.style + '|' + body.palette;
    let v = (start < 0 || start > 500000) ? 0 : start;
    for (let i = 0; i < 80; i++, v++) {
      const existing = await env.DB.prepare('SELECT * FROM marks WHERE base = ? AND variation = ?').bind(base, v).first();
      if (existing) {
        if (v === start && !fresh) return json({ mark: pub(existing), fresh: false });
        continue;
      }
      const seed = makeSeed(base, v);
      const clash = await env.DB.prepare('SELECT share_id FROM marks WHERE seed = ?').bind(seed).first();
      if (clash) continue;
      const now = Date.now();
      let inserted = false, shareId = '';
      for (let t = 0; t < 5 && !inserted; t++) {
        shareId = newShareId();
        try {
          await env.DB.prepare('INSERT INTO marks (share_id, seed, base, variation, name, trade, style, palette, created_at, downloads) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)').bind(shareId, seed, base, v, name, body.trade, body.style, body.palette, now).run();
          inserted = true;
        } catch (e) { /* share id clash: try another id */ }
      }
      if (!inserted) continue;
      await bump(env, 'marks', 1);
      return json({ mark: pub({ share_id: shareId, seed, variation: v, name, trade: body.trade, style: body.style, palette: body.palette, created_at: now, downloads: 0 }), fresh: true }, 201);
    }
    return json({ error: 'No free variation right now. Press New variation again.' }, 503);
  }

  const mm = /^\/api\/marks\/([a-z0-9]{4,16})(?:\/(download|share))?$/.exec(path);
  if (mm) {
    const id = mm[1];
    if (!mm[2] && m === 'GET') {
      const row = await env.DB.prepare('SELECT * FROM marks WHERE share_id = ?').bind(id).first();
      if (!row) return json({ error: 'Mark not found.' }, 404);
      return json({ mark: pub(row) });
    }
    if (mm[2] && m === 'POST') {
      const row = await env.DB.prepare('SELECT share_id FROM marks WHERE share_id = ?').bind(id).first();
      if (!row) return json({ error: 'Mark not found.' }, 404);
      if (mm[2] === 'download') {
        await env.DB.prepare('UPDATE marks SET downloads = downloads + 1 WHERE share_id = ?').bind(id).run();
        await bump(env, 'downloads', 1);
      } else {
        await bump(env, 'shares', 1);
      }
      return json({ ok: true });
    }
  }
  return json({ error: 'Not found.' }, 404);
}

const STATIC_TYPES = {
  '/': ['html', 'text/html; charset=utf-8'],
  '/styles.css': ['css', 'text/css; charset=utf-8'],
  '/app.js': ['js', 'application/javascript; charset=utf-8'],
  '/generator.js': ['js', 'application/javascript; charset=utf-8'],
  '/favicon.svg': ['svg', 'image/svg+xml']
};

async function serveAsset(request, env, ctx, url) {
  const path = url.pathname;
  const head = request.method === 'HEAD';
  const type = STATIC_TYPES[path];
  if (type) {
    const body = await getAsset(env, path);
    if (body == null) return new Response('Asset is not uploaded yet.', { status: 503, headers: { 'content-type': 'text/plain; charset=utf-8' } });
    if (type[0] === 'html') {
      try { ctx.waitUntil(bump(env, 'views', 1).catch(() => {})); } catch (e) {}
      return new Response(head ? null : body, { headers: HTML_HEADERS });
    }
    return new Response(head ? null : body, {
      headers: {
        'content-type': type[1],
        'cache-control': path === '/favicon.svg' ? 'public, max-age=3600' : 'public, max-age=300',
        'x-content-type-options': 'nosniff'
      }
    });
  }
  if (!/\.[a-z0-9]+$/i.test(path)) {
    const html = await getAsset(env, '/');
    if (html == null) return new Response('Asset is not uploaded yet.', { status: 503, headers: { 'content-type': 'text/plain; charset=utf-8' } });
    try { ctx.waitUntil(bump(env, 'views', 1).catch(() => {})); } catch (e) {}
    return new Response(head ? null : html, { headers: HTML_HEADERS });
  }
  return new Response('Not found', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) {
      try {
        return await handleApi(request, env, url);
      } catch (e) {
        return json({ error: 'Server error.' }, 500);
      }
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('Method not allowed', { status: 405, headers: { allow: 'GET, HEAD' } });
    }
    try {
      return await serveAsset(request, env, ctx, url);
    } catch (e) {
      return new Response('Asset store error.', { status: 500, headers: { 'content-type': 'text/plain; charset=utf-8' } });
    }
  }
};
