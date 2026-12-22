// Builds app/www/: the original game as it ships inside the iPhone app (Capacitor copies it into ios/).
// - everything the game loads comes from the phone: sounds, icons and the two fonts (no Google Fonts request)
// - /api/* goes to the live site named in app/app.json (or $WRENCHER_SITE); empty means local saves only
// - no service worker or web manifest: the app is already installed and offline
import { readFileSync, writeFileSync, rmSync, mkdirSync, cpSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = root + 'app/www/';
const cfg = JSON.parse(readFileSync(root + 'app/app.json', 'utf8'));
const site = (process.env.WRENCHER_SITE ?? cfg.site ?? '').trim().replace(/\/$/, '');
if (site && !/^https:\/\/[^/]+$/.test(site)) throw new Error(`app site must be https://host with no path, got "${site}"`);

let html = readFileSync(root + 'public/index.html', 'utf8');
const swap = (from, to) => {
  if (!html.includes(from)) throw new Error('make-app: the game no longer has ' + JSON.stringify(from.slice(0, 80)));
  html = html.replace(from, to);
};
swap('<link rel="preconnect" href="https://fonts.googleapis.com">\n', '');
swap('<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n', '');
swap('<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Press+Start+2P&family=VT323&display=swap">',
  '<link rel="stylesheet" href="fonts/fonts.css">');
swap('<link rel="manifest" href="/manifest.webmanifest">\n', '');
swap('<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">\n', '');
swap('<title>Wrencher</title>', `<title>Wrencher</title>\n<script>window.WRENCHER_API = ${JSON.stringify(site)}; window.WRENCHER_APP = true;</script>`);
if (/["'(]https?:\/\/(?!localhost)/.test(html.replace(/<script>window\.WRENCHER_API[^<]*<\/script>/, ''))) {
  const m = html.match(/["'(]https?:\/\/[^"')\s]{0,60}/g).filter(u => !u.includes('localhost'));
  if (m.length) console.warn('make-app: the game still names outside addresses:', [...new Set(m)].slice(0, 5));
}

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
writeFileSync(out + 'index.html', html);
cpSync(root + 'public/audio', out + 'audio', { recursive: true });
cpSync(root + 'app/fonts', out + 'fonts', { recursive: true });
console.log(`app/www built (${(html.length / 1e6).toFixed(1)} MB page), cloud ${site || 'off (local saves only)'}`);
