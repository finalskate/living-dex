import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { VitePWA } from 'vite-plugin-pwa';
import { appendFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Plugin } from 'vite';

/**
 * Événements (codes, distributions, GO) sur le PC : le serveur local relance
 * scripts/fetch-events.mjs au démarrage si le fichier a plus de 6 h, puis
 * toutes les 6 h, et sur demande (bouton « Actualiser » de l'appli).
 */
function eventsRefresher(): Plugin {
  let root = process.cwd();
  // Exécuté DANS le serveur (import avec ?t= pour le relancer) : lancer un
  // processus enfant échoue quand le serveur tourne caché (erreur 0xC0000142).
  const run = () => import(pathToFileURL(join(root, 'scripts', 'fetch-events.mjs')).href + '?t=' + Date.now())
    .then(() => true, (err: unknown) => {
      appendFileSync(join(tmpdir(), 'living-dex-evenements.log'), `${new Date().toISOString()} ${String((err as Error)?.stack || err)}\n`);
      return false;
    });
  const stale = () => { try { return Date.now() - statSync(join(root, 'public', 'events.json')).mtimeMs > 6 * 3600e3; } catch { return true; } };
  return {
    name: 'living-dex-events',
    apply: 'serve',
    configureServer(server) {
      if (process.env.VITEST) return; // pas pendant les tests
      root = server.config.root;
      if (stale()) run();
      const t = setInterval(() => { if (stale()) run(); }, 3600e3);
      t.unref();
      server.httpServer?.on('close', () => clearInterval(t));
      server.middlewares.use('/__living-dex/events-refresh', (req, res) => {
        if (req.method !== 'POST') { res.statusCode = 405; res.end(); return; }
        run().then(ok => { res.statusCode = ok ? 200 : 502; res.end(ok ? 'ok' : 'échec'); });
      });
    }
  };
}

// base './' : l'appli marche aussi dans un sous-dossier (GitHub Pages).
export default defineConfig({
  base: './',
  // Port 5180 = l'appli du raccourci (version figée, scripts/serve-stable.mjs) :
  // tes données (IndexedDB) sont liées à cette adresse exacte. Le serveur de
  // développement tourne à côté, sur 5190 (données de test séparées), pour
  // que l'appli reste utilisable pendant qu'on code.
  server: { port: 5190, strictPort: true },
  preview: { port: 4180, strictPort: true },
  plugins: [
    preact(),
    eventsRefresher(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg'],
      manifest: {
        name: 'Living Dex',
        short_name: 'Living Dex',
        description: 'Compléter les Pokédex de Pokémon HOME, jeu par jeu.',
        lang: 'fr',
        theme_color: '#e3350d',
        background_color: '#eef1f6',
        display: 'standalone',
        start_url: './',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,webp,woff2}'],
        // Les données des jeux grossissent (Ultra-Soleil / Ultra-Lune : 2,1 Mo de JS) : tout doit rester hors ligne.
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        // Sprites PokéAPI : mis en cache à la première vue, puis hors ligne.
        runtimeCaching: [{
          urlPattern: /^https:\/\/raw\.githubusercontent\.com\/PokeAPI\/sprites\//,
          handler: 'CacheFirst',
          options: {
            cacheName: 'sprites',
            expiration: { maxEntries: 3000 },
            cacheableResponse: { statuses: [0, 200] }
          }
        }]
      }
    })
  ],
  test: { environment: 'node' }
});
