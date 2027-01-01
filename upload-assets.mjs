// Upload the gzip + base64 front-end files in dist/kv/ to the Worker's KV namespace.
// Needs CLOUDFLARE_API_TOKEN (Workers KV Storage: Edit) and CLOUDFLARE_ACCOUNT_ID.
// Usage: node build.mjs && node upload-assets.mjs [namespace_id]
import { readFileSync } from 'node:fs';

const account = process.env.CLOUDFLARE_ACCOUNT_ID;
const token = process.env.CLOUDFLARE_API_TOKEN;
const namespace = process.argv[2] || process.env.SIGIL_KV_NAMESPACE_ID;
if (!account || !token || !namespace) {
  console.error('Set CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN and pass the namespace id (or set SIGIL_KV_NAMESPACE_ID).');
  process.exit(1);
}

const root = new URL('./', import.meta.url);
const names = ['index.html', 'styles.css', 'app.js', 'generator.js', 'favicon.svg'];
const body = names.map((name) => ({
  key: name,
  value: readFileSync(new URL('./dist/kv/' + name + '.b64', root), 'utf8'),
  metadata: { encoding: 'gzip+base64' }
}));

const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/storage/kv/namespaces/${namespace}/bulk`, {
  method: 'PUT',
  headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
  body: JSON.stringify(body)
});
const data = await res.json();
console.log('status', res.status, 'success', data.success, 'uploaded', body.length, 'keys');
if (!res.ok || !data.success) { console.error(JSON.stringify(data.errors || data)); process.exit(1); }
