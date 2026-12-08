// ساخت پوشهٔ dist فقط با فایل‌های عمومی برای Cloudflare Pages
import { cpSync, rmSync, mkdirSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const dist = join(root, 'dist');
rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });

const files = readdirSync(root).filter((f) =>
  (/\.(html|js|css|webmanifest)$/.test(f) || f === '_headers') && f !== '_worker.js'
);
for (const f of files) cpSync(join(root, f), join(dist, f));
cpSync(join(root, 'icons'), join(dist, 'icons'), { recursive: true });

// بررسی اینکه همهٔ فایل‌های SW و اسکریپت‌های index.html در dist هستند
const html = readFileSync(join(dist, 'index.html'), 'utf8');
const sw = readFileSync(join(dist, 'sw.js'), 'utf8');
const refs = [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]);
refs.push(...[...sw.matchAll(/'\.\/([^']+\.(?:js|css|png|webmanifest|html))'/g)].map((m) => m[1]));
const missing = [...new Set(refs)].filter((r) => {
  try { readFileSync(join(dist, r)); return false; } catch { return true; }
});
if (missing.length) { console.error('MISSING in dist:', missing); process.exit(1); }
console.log('dist OK —', files.length, 'files + icons');
