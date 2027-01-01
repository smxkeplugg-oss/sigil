// Build script.
//   dist/mini/      minified front-end files (upload these to the ASSETS_KV namespace)
//   dist/site/      raw front-end files (for local preview)
//   dist/worker.js  minified Worker script (deploy this)
//   tmp/worker.mjs  Worker script with plain assets inlined (for the local test server)
// Run: npm install && node build.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { transformSync } from 'esbuild';

const root = new URL('./', import.meta.url);
const read = (p) => readFileSync(new URL('./src/' + p, root), 'utf8');
const names = ['index.html', 'styles.css', 'app.js', 'generator.js', 'favicon.svg'];

const raw = {
  '/': read('index.html'),
  '/styles.css': read('styles.css'),
  '/app.js': read('app.js'),
  '/generator.js': read('generator.js'),
  '/favicon.svg': read('favicon.svg')
};

const mini = {
  '/': raw['/'].replace(/>\s+</g, '><').replace(/\s{2,}/g, ' ').trim(),
  '/styles.css': transformSync(raw['/styles.css'], { loader: 'css', minify: true }).code,
  '/app.js': transformSync(raw['/app.js'], { loader: 'js', minify: true }).code,
  '/generator.js': transformSync(raw['/generator.js'], { loader: 'js', minify: true }).code,
  '/favicon.svg': raw['/favicon.svg']
};

const tpl = read('worker.js');
if (!tpl.includes('/*__ASSETS_PLAIN__*/ null')) throw new Error('asset marker is missing in src/worker.js');

// Deploy build: no inlined assets, minified Worker.
const prod = transformSync(tpl, { loader: 'js', minify: true, format: 'esm' }).code;
mkdirSync(new URL('./dist/mini/', root), { recursive: true });
writeFileSync(new URL('./dist/worker.js', root), prod);
// KV payloads: gzip + base64 of each minified file.
mkdirSync(new URL('./dist/kv/', root), { recursive: true });
const miniNames = { '/': 'index.html', '/styles.css': 'styles.css', '/app.js': 'app.js', '/generator.js': 'generator.js', '/favicon.svg': 'favicon.svg' };
for (const k in miniNames) {
  writeFileSync(new URL('./dist/mini/' + miniNames[k], root), mini[k]);
  writeFileSync(new URL('./dist/kv/' + miniNames[k] + '.b64', root), gzipSync(mini[k], { level: 9 }).toString('base64'));
}

// Local build: plain assets inlined.
const local = tpl.replace('/*__ASSETS_PLAIN__*/ null', JSON.stringify(raw));
mkdirSync(new URL('./tmp/', root), { recursive: true });
writeFileSync(new URL('./tmp/worker.mjs', root), local);

// Raw site files.
mkdirSync(new URL('./dist/site/', root), { recursive: true });
for (const f of names) writeFileSync(new URL('./dist/site/' + f, root), read(f));

console.log('worker ' + prod.length + ' bytes; mini: ' + Object.keys(mini).map((k) => k + '=' + mini[k].length).join(' '));
