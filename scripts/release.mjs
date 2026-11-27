/* ==========================================================================
 * scripts/release.mjs — Publie la version construite (dist/) dans stable/
 * --------------------------------------------------------------------------
 * `npm run release` = build + cette copie. L'appli du raccourci (serveur
 * stable, port 5180) sert alors la nouvelle version ; elle se met à jour
 * toute seule à la prochaine ouverture (service worker « autoUpdate »).
 * Le serveur tourne pendant la copie (Windows refuse de renommer le dossier) :
 * on copie d'abord les fichiers versionnés, puis index.html et le service
 * worker, et on supprime enfin ce qui n'existe plus.
 * ========================================================================== */

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'dist');
const STABLE = join(ROOT, 'stable');
const LAST = new Set(['index.html', 'sw.js', 'manifest.webmanifest']);

if (!existsSync(join(DIST, 'index.html'))) { console.error('dist/ vide : lance d’abord « npm run build ».'); process.exit(1); }

const walk = dir => readdirSync(dir).flatMap(n => {
  const p = join(dir, n);
  return statSync(p).isDirectory() ? walk(p) : [p];
});
const files = walk(DIST).map(f => relative(DIST, f));
const copy = rel => { mkdirSync(dirname(join(STABLE, rel)), { recursive: true }); cpSync(join(DIST, rel), join(STABLE, rel)); };

files.filter(f => !LAST.has(f)).forEach(copy);
files.filter(f => LAST.has(f)).forEach(copy);
const keep = new Set(files);
if (existsSync(STABLE)) walk(STABLE).map(f => relative(STABLE, f)).filter(f => !keep.has(f)).forEach(f => rmSync(join(STABLE, f)));

console.log(`Version publiée dans stable/ (${files.length} fichiers) : l’appli du raccourci la prendra à la prochaine ouverture.`);
