import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { VitePWA } from 'vite-plugin-pwa';

// base './' : l'appli marche aussi dans un sous-dossier (GitHub Pages).
export default defineConfig({
  base: './',
  // Port FIXE : les données (IndexedDB) sont liées à l'adresse exacte
  // http://localhost:5180. Changer de port = repartir d'une appli vide.
  server: { port: 5180, strictPort: true },
  preview: { port: 5180, strictPort: true },
  plugins: [
    preact(),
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
