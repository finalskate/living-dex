/* ==========================================================================
 * scripts/serve-stable.mjs — Serveur de la version « figée » de l'appli
 * --------------------------------------------------------------------------
 * C'est lui que lance le raccourci du bureau, sur http://localhost:5180 (le
 * port qui porte tes données). Il sert le dossier stable/ : une copie de la
 * dernière version publiée avec `npm run release`. Pendant le développement
 * (`npm run dev`, port 5190), l'appli du raccourci reste donc utilisable et
 * ne bouge pas tant qu'une nouvelle version n'est pas publiée.
 *
 * Il fait aussi ce que faisait le plugin Vite des événements : events.json
 * frais au démarrage, toutes les 6 h et sur demande (bouton « Actualiser »).
 * Erreurs : %TEMP%\living-dex-evenements.log
 * ========================================================================== */

import { createServer } from 'node:http';
import { createReadStream, statSync, appendFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, extname, join, normalize, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const STABLE = join(ROOT, 'stable');
const EVENTS = join(ROOT, 'public', 'events.json');
const PORT = Number(process.env.LIVING_DEX_PORT || 5180);

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.txt': 'text/plain; charset=utf-8'
};

/* ----- Événements ------------------------------------------------------- */
const logErr = err => appendFileSync(join(tmpdir(), 'living-dex-evenements.log'),
  `${new Date().toISOString()} ${String(err?.stack || err)}\n`);
// Exécuté DANS le serveur (un processus enfant échoue quand il tourne caché).
const refresh = () => import(pathToFileURL(join(ROOT, 'scripts', 'fetch-events.mjs')).href + '?t=' + Date.now())
  .then(() => true, err => { logErr(err); return false; });
const stale = () => { try { return Date.now() - statSync(EVENTS).mtimeMs > 6 * 3600e3; } catch { return true; } };

/* ----- Fichiers --------------------------------------------------------- */
function send(res, file, noCache) {
  res.writeHead(200, {
    'Content-Type': TYPES[extname(file).toLowerCase()] || 'application/octet-stream',
    // index.html, sw.js et events.json doivent toujours être relus (mises à
    // jour) ; le reste porte un nom versionné ou ne change pas.
    'Cache-Control': noCache ? 'no-cache' : 'public, max-age=3600'
  });
  createReadStream(file).pipe(res);
}

function handler(req, res) {
  const url = new URL(req.url || '/', 'http://localhost');
  let path = decodeURIComponent(url.pathname);

  if (path === '/__living-dex/events-refresh') {
    if (req.method !== 'POST') { res.writeHead(405); res.end(); return; }
    refresh().then(ok => { res.writeHead(ok ? 200 : 502); res.end(ok ? 'ok' : 'échec'); });
    return;
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); res.end(); return; }

  if (path === '/events.json') {
    const f = existsSync(EVENTS) ? EVENTS : join(STABLE, 'events.json');
    if (existsSync(f)) { send(res, f, true); return; }
  }
  if (path.endsWith('/')) path += 'index.html';
  const file = normalize(join(STABLE, path));
  if (!file.startsWith(STABLE + sep)) { res.writeHead(403); res.end(); return; }
  let st = null;
  try { st = statSync(file); } catch { /* absent */ }
  if (st?.isFile()) {
    const base = path.split('/').pop();
    send(res, file, base === 'index.html' || base === 'sw.js' || base.startsWith('workbox-') || base.endsWith('.webmanifest'));
    return;
  }
  // Une route inconnue sans extension : l'appli (index.html).
  if (!extname(path) && existsSync(join(STABLE, 'index.html'))) { send(res, join(STABLE, 'index.html'), true); return; }
  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Introuvable');
}

if (!existsSync(join(STABLE, 'index.html'))) {
  console.error('Aucune version publiée : lance « npm run release » dans le dossier du projet.');
  process.exit(1);
}

// localhost peut être résolu en IPv4 ou IPv6 selon le navigateur : on écoute
// les deux, mais uniquement sur la machine (rien d'ouvert sur le réseau).
let listening = 0;
for (const host of ['127.0.0.1', '::1']) {
  const srv = createServer(handler);
  srv.on('error', err => {
    if (err.code === 'EADDRINUSE') { console.error(`Port ${PORT} déjà utilisé (${host}).`); process.exit(1); }
    if (host === '::1') return; // pas d'IPv6 sur ce PC : tant pis
    throw err;
  });
  srv.listen(PORT, host, () => {
    if (++listening === 1) console.log(`Living Dex (version figée) : http://localhost:${PORT}/`);
  });
}

if (stale()) refresh();
setInterval(() => { if (stale()) refresh(); }, 3600e3);
