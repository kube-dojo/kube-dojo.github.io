// Fails if the built home page loses the Google Search Console verification tag.
// Run after `npm run build`: node tests/site-verification-tag.mjs [dist-dir]
// The token is a public site-ownership value, not a secret.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const TOKEN = '6k4x4JikPHSL3eiMTEwmg3ZB6lOTKvwTYMdACIenZpU';
const dist = process.argv[2] ?? 'dist';
const page = join(dist, 'index.html');

const html = readFileSync(page, 'utf8');
// Match the tag regardless of attribute order or quoting style.
const metas = html.match(/<meta\b[^>]*>/g) ?? [];
const found = metas.some(
  (tag) => /\bname="?google-site-verification"?/.test(tag) && tag.includes(`content="${TOKEN}"`),
);

if (!found) {
  console.error(`FAIL: ${page} has no <meta name="google-site-verification" content="${TOKEN}">`);
  process.exit(1);
}
console.log(`OK: ${page} carries the google-site-verification tag`);
