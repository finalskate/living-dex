# Living Dex

Appli (PWA, hors ligne, installable sur téléphone) pour compléter les Pokédex de
Pokémon HOME, jeu par jeu. Premier jeu : **Let's Go Évoli**.

## Lancer

**Sans terminal** : raccourci « Living Dex » sur le Bureau (ou double-clic sur
`Lancer Living Dex.vbs`). Il démarre le serveur en arrière-plan si besoin et
ouvre l'appli dans une fenêtre Chrome dédiée. Journal : `%TEMP%\living-dex-serveur.log`.
Recréer le raccourci : `powershell -ExecutionPolicy Bypass -File scripts\creer-raccourci.ps1`.

⚠️ Port **fixe 5180** : les données (IndexedDB, base `living-dex`) sont liées à
l'adresse `http://localhost:5180`. Autre adresse (autre port, GitHub Pages) =
appli vide → passer par Export / Import JSON (Réglages).

```sh
npm install        # une fois
npm run dev        # http://localhost:5180
npm test           # non-régression du moteur (comparé à la v1)
npm run build      # version de production dans dist/
```

## Organisation

| Dossier | Rôle |
|---|---|
| `src/home/` | Référentiel des 1025 espèces + formes (noms FR, types, sprites). `pokemon.gen.json` est généré par `npm run data` (PokéAPI, cache dans `scripts/.cache`). |
| `src/games/lgpe/` | Let's Go : `data.ts` (zones, taux, cadeaux, jalons — écrit à la main, vérifié), `engine.ts` (moteur porté de la v1, logique inchangée). |
| `src/core/` | Sauvegarde : un enregistrement par **spécimen** (forme, gardé ou réserve, dans le jeu ou dans HOME). IndexedDB + copie automatique par jour (14 jours) + export/import JSON (accepte l'export de la v1). |
| `src/ui/` | Écrans (Preact) : Session, Carte, Pokédex + fiche, Boîtes HOME, Pokémon GO, Réglages. |
| `src/styles/` | `tokens.css` = jetons de design (thème « pokedex » téléphone, « nuit » PC) ; `app.css` = écrans. |
| `tests/` | `engine.test.ts` compare le moteur TS à l'ancien `engine.js` (copié dans `tests/v1`). |

Sprites : artwork officiel PokéAPI (mis en cache par le service worker), icônes
de boîte Gen VII à l'échelle entière (×1 téléphone, ×2 PC).
