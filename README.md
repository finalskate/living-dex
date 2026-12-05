# Living Dex

Appli (PWA, hors ligne, installable sur téléphone) pour compléter les Pokédex de
Pokémon HOME, jeu par jeu. Jeux construits : **Let's Go Évoli**, **Rouge Feu / Vert Feuille** (Kanto + Îles Sevii), **Diamant Étincelant / Perle Scintillante**, **Épée / Bouclier** (+ Isolarmure et Couronneige), **Légendes Pokémon : Arceus**, **Écarlate / Violet** (+ Le Masque Turquoise et Le Disque Indigo), **Légendes Pokémon : Z-A** (+ Méga-Dimension) ; sur 3DS (via Pokémon Bank) **X / Y**, **Rubis Oméga / Saphir Alpha**, **Soleil / Lune** et **Ultra-Soleil / Ultra-Lune** ; et la Console virtuelle : **Rouge / Bleu / Jaune**, **Or / Argent / Cristal** (via Poké Transporter).

Liste des jeux **arrêtée** : pas de nouveau jeu (Noir / Blanc, Rubis / Saphir / Émeraude…), Pokémon Bank allant fermer. La suite = améliorer l'appli.

## En ligne

https://finalskate.github.io/living-dex/ (téléphone : ouvrir dans Chrome puis « Ajouter à l'écran d'accueil »). Republiée automatiquement à chaque envoi sur `master` (`.github/workflows/pages.yml`) ; les événements sont mis à jour chaque jour par `events.yml` → faire `git pull --rebase` avant d'envoyer. Les données restent propres à chaque appareil (Export / Import JSON pour les passer de l'un à l'autre).

## Lancer

**Sans terminal** : raccourci « Living Dex » sur le Bureau (ou double-clic sur
`Lancer Living Dex.vbs`). Il démarre en arrière-plan, si besoin, le serveur de
la **version figée** (`stable/`, `scripts/serve-stable.mjs`) et ouvre l'appli
dans une fenêtre Chrome dédiée. Cette version ne bouge pas pendant qu'on
développe : `npm run release` y publie la nouvelle (prise à la prochaine ouverture). Journal : `%TEMP%\living-dex-serveur.log`.
Recréer le raccourci : `powershell -ExecutionPolicy Bypass -File scripts\creer-raccourci.ps1`.

⚠️ Port **fixe 5180** : les données (IndexedDB, base `living-dex`) sont liées à
l'adresse `http://localhost:5180`. Autre adresse (autre port, GitHub Pages) =
appli vide → passer par Export / Import JSON (Réglages).

```sh
npm install        # une fois
npm run dev        # développement : http://localhost:5190 (données de test séparées)
npm run release    # build + publication dans stable/ (l'appli du raccourci, port 5180)
npm run stable     # serveur de la version figée, si on veut le lancer à la main
npm test           # non-régression du moteur (comparé à la v1)
npm run build      # version de production dans dist/
npm run events     # met à jour les événements (public/events.json)
```

## Organisation

| Dossier | Rôle |
|---|---|
| `src/home/` | Référentiel des 1025 espèces + formes (noms FR, types, sprites). `pokemon.gen.json` est généré par `npm run data` (PokéAPI, cache dans `scripts/.cache`). |
| `src/games/` | **Commun à tous les jeux** : `types.ts` (ce qu'un module de jeu fournit : `GameData`), `engine.ts` (moteur du plan : captures, évolutions, cadeaux, échanges, œufs à la Pension, « avec un ami »), `route.ts` (itinéraire, plusieurs cartes, bateau), `trades.ts`, `tips.ts`, `current.ts` (le jeu affiché `G` : les écrans lisent `G.D` / `G.E` / `G.R`). But du plan par jeu : `living` (un gardé par forme, Let's Go) ou `dex` (Pokédex de la partie, Rouge Feu → Celebi : une lignée = un seul Pokémon). |
| `src/games/frlg/` | Rouge Feu / Vert Feuille : `data.ts` (zones de Kanto et des Îles Sevii, jalons, cadeaux, échanges, fixes, Casino ; tables par version), `encounters.gen.json` (rencontres PokéAPI, `node scripts/fetch-frlg.mjs`). |
| `src/games/bdsp/` | Diamant Étincelant / Perle Scintillante : `data.ts` (Sinnoh, jalons, cadeaux, fixes, Parc Rosa Rugosa ; tables par version), `underground.ts` (18 cachettes des Grands Souterrains, Poképédia), `encounters.gen.json` (tables de Diamant / Perle sans la 2e fente GBA, `node scripts/fetch-bdsp.mjs`), `evolutions.gen.json` (`node scripts/fetch-evos.mjs bdsp brilliant-diamond-shining-pearl 493`). Décor des cartes : `src/ui/MapSinnoh.tsx`. |
| `src/games/swsh/` | Épée / Bouclier + DLC : `data.ts` (Galar, Terres Sauvages, Isolarmure, Couronneige ; jalons et **plafond de capture par badge** déduit du niveau des Pokémon ; dons, échanges, fixes ; DLC selon la sauvegarde ; Keldeo chromatique), `encounters.gen.json` (PokéAPI : herbes, visibles, errants, eau, pêche, arbres à baies, **météo**, Raids Dynamax par antre, Aventure Dynamax ; `node scripts/fetch-swsh.mjs`), `evolutions.gen.json` (`node scripts/fetch-evos.mjs swsh sword-shield 898`, formes de Galar corrigées dans `data.ts`). Décor des cartes : `src/ui/MapGalar.tsx`. |
| `src/games/sv/` | Écarlate / Violet + DLC : `data.ts` (Paldea, Septentria, Zone Terarium ; monde ouvert : pas de plafond de capture, l’eau après le Titan de la Nage ; jalons = badges comptés + Titans ; légendaires du Gourmet, Fléaux, Paradoxe ; Meloetta chromatique), `encounters.gen.json` (**Serebii Pokéarth**, PokéAPI n’a pas la 9e génération : Pokémon de chaque lieu, tables par case de 250 × 250 avec niveaux / biomes / heures / exclusivités, fixes, objets au sol, repères ; positions des lieux d’après les Pokémon fixes ; `node scripts/fetch-sv.mjs`, cache `scripts/.cache/serebii`), `evolutions.gen.json` (`node scripts/fetch-evos.mjs sv scarlet-violet 1025`). Fréquence affichée en mots (pas de taux publiés). Décor des cartes **tiré des cases** (terre, lacs, cratère, forêts, neige, désert) : `src/ui/MapSv.tsx`. |
| `src/games/za/` | Légendes Z-A + Méga-Dimension : `data.ts` (Illumis : 20 zones sauvages, rues et toits des 5 quartiers séparés par secteur, Égouts, Labos Lysandre ; jalons = missions principales ; dons et échanges placés au repère de leur mission secondaire ; Extra Illumis : une « dimension sauvage » par type avec ses étoiles ; Volcanion chromatique), `encounters.gen.json` (**Serebii Pokéarth Lumiose City** : tables des points d'apparition et Alphas, pages des zones, dimensions d'Extra Illumis, jour / nuit, objets ; `node scripts/fetch-za.mjs`), `evolutions.gen.json` (`node scripts/fetch-evos.mjs za legends-za 1025`). Noms français : Poképédia. Décor : `src/ui/MapIllumis.tsx`. |
| `src/games/usum/` | Ultra-Soleil / Ultra-Lune : `data.ts` (Pokédex d'Alola 403, formes d'Alola ; « en plus » : Scanner d'Îles, légendaires des Ultra-Brèches, fossiles de Konikoni, formes de Kanto de Raichu / Noadkoko / Ossatueur évoluées dans l'Ultra-Dimension ; jalons = épreuves, Grands Défis et Poké Montures ; embuscades et appels à l'aide (SOS) ; Poké Loisir), `encounters.gen.json` (**PokéAPI** ultra-sun / ultra-moon ; `node scripts/fetch-usum.mjs`), `evolutions.gen.json` (`node scripts/fetch-evos.mjs usum ultra-sun-ultra-moon 807`). Dons, échanges, brèches, jours du Scanner : Serebii. Décor : `src/ui/MapAlola.tsx` (4 îles + Ultra-Dimension). **Codes QR** (`src/ui/QrCodes.tsx`, `usum/qr.gen.json` par `python scripts/fetch-qr.py`) : Scanner des Îles, Magearna, Pokédex d'Alola, pour Soleil / Lune aussi. |
| `src/games/sm/` | Soleil / Lune : `data.ts` (mêmes cartes et zones qu'USUL sans Ultra-Dimension ; Pokédex d'Alola 302 ; Ultra-Chimères et Necrozma après la Ligue, mission de Beladonis ; Zygarde et ses cellules, Type:0, Cosmog ; fossiles par version ; pas de formes de Kanto), `encounters.gen.json` (**PokéAPI** sun / moon, pas de moments de la journée ; `node scripts/fetch-sm.mjs`). Évolutions : fichier d'USUL, corrigé pour Alola. |
| `src/games/xy/` | X / Y : `data.ts` (Kalos en étoile autour d'Illumis, Pokédex 457 = Centre + Côtes + Monts ; 13 jalons ; starters de Kalos et de Kanto, Lucario, Lokhlass, fossiles par version ; oiseau légendaire lié au starter (`choiceLinks`) ; modes horde et Safari des Amis), `encounters.gen.json` (**PokéAPI** x / y : herbe, fleurs, hordes, buissons, embuscades, poubelles, surf, cannes, Éclate-Roc, Safari des Amis ; `node scripts/fetch-xy.mjs`), `evolutions.gen.json` (`node scripts/fetch-evos.mjs xy x-y 721`). Décor : `src/ui/MapKalos.tsx`. |
| `src/games/oras/` | Rubis Oméga / Saphir Alpha : `data.ts` (Hoenn, Pokédex 211 ; 12 jalons dont l'Épisode Delta ; starters de 4 régions, Latios / Latias, Regi, Lieux Mirage et Grand Ciel, planques par version ; modes DexNav, plongée, mirage), `encounters.gen.json` (**Serebii** pages ROSA, Lieux Mirage PokéAPI ; `node scripts/fetch-oras.mjs`), `evolutions.gen.json` (`node scripts/fetch-evos.mjs oras omega-ruby-alpha-sapphire 721`). Décor : `src/ui/MapHoenn.tsx`. |
| `src/games/vc1/`, `vc2/` | Console virtuelle 3DS : **Rouge / Bleu / Jaune** (Kanto) et **Or / Argent / Cristal** (`vc2/data.ts` : Johto puis Kanto après la Ligue, rencontres **matin / jour / nuit**, Coup d'Boule, Éclate-Roc, essaims, Concours de Capture d'Insectes, Pension de la Route 34, casinos et échanges par version, légendaires par version, Celebi de Cristal ; Capsule Temps pour ce qui manque). Rencontres : PokéAPI (`node scripts/fetch-vc1.mjs`, `node scripts/fetch-vc2.mjs`), évolutions : `node scripts/fetch-evos.mjs vc2 crystal 251`. Décor de Johto : `src/ui/MapJohto.tsx`. |
| `src/games/pla/` | Légendes Arceus : `data.ts` (Hisui : 5 grandes zones, sous-lieux de Serebii avec leurs noms français PokéAPI ; jalons = missions et montures ; formes de Hisui à la place de l’espèce ; Fil de Liaison et objets « utilisés » au lieu des échanges ; Étal d’Échanges / Compagnie Ginkgo ; légendaires et fabuleux par mission ou requête ; Amovénus chromatique), `encounters.gen.json` (**Serebii Pokéarth Hisui** : tables par point d’apparition — taux par moment et météo, Alphas, arbres et gisements qui tremblent, distorsions, apparitions massives, Zarbi ; position des sous-lieux d’après leurs points ; `node scripts/fetch-pla.mjs`), `evolutions.gen.json` (`node scripts/fetch-evos.mjs pla legends-arceus 905`). Décor des cartes tiré des points : `src/ui/MapHisui.tsx`. |
| `src/games/lgpe/` | Let's Go : `data.ts` (zones, taux, cadeaux, jalons — écrit à la main, vérifié), `engine.ts` (moteur porté de la v1, logique inchangée). |
| `src/games/guides/` | **Guides pas à pas** (`src/ui/Guide.tsx`, schémas : `GuideSchemas.tsx`) : objets rares (Pierre Lune, Pierre Soleil…) et Pokémon difficiles (moins de 5 %, Parc Safari), lieu par lieu : étapes numérotées, captures d’écran **Poképédia** affichées depuis leur site (jamais copiées ici, crédit + lien), schéma dessiné seulement si le plan est sûr, « À vérifier » pour ce qu’une seule source dit. Ouverts depuis le sac, la fiche et le fil de « Ma partie ». Faits : Let’s Go, Rouge Feu / Vert Feuille. |
| `src/core/` | Sauvegarde : un enregistrement par **spécimen** (forme, gardé ou réserve, dans le jeu ou dans HOME). IndexedDB + copie automatique par jour (14 jours) + export/import JSON (accepte l'export de la v1). |
| `src/ui/` | Écrans (Preact) : Ma partie (Session.tsx : mise en page ; SessionFil.tsx : le fil, une ligne par chose à faire ; SessionPanels.tsx : progression, extrait de carte, sac, pas pressé, dernièrement, œufs ; SessionHunt.tsx : combo, Ball ; RewardBar.tsx : récompense HOME du jeu ; ZonePicker.tsx : choisir sa zone ; rankZones.ts : zones classées ; Story.tsx : toute l’histoire), Carte, Pokédex + fiche, Boîtes HOME, Pokémon GO, Réglages. |
| `src/styles/` | `tokens.css` = jetons de design (thème « pokedex » téléphone, « nuit » PC) ; `app.css` = écrans. |
| `src/core/games.ts`, `balls.ts` | Registres communs : jeux / canaux (HOME, GO) et Poké Balls. Le sélecteur de jeu, le journal et la voix les lisent. |
| `src/core/backup.ts` | Sauvegarde automatique dans un dossier choisi (OneDrive) : `living-dex.json` + `historique/` (60 jours). |
| `src/games/lgpe/route.ts` | Itinéraire « je suis ici → je veux aller là » (passages, surf, souterrains, vol après le Repaire Rocket) et tournée du jour. |
| `src/core/nav.ts` | **Registre des écrans** (onglet, jeu, libellé, synonymes) : barres d'onglets, voix (« montre-moi la carte ») et recherche le lisent. |
| `src/core/home.ts`, `src/ui/Home.tsx` | Pokémon HOME comme un « jeu » du sélecteur : Pokédex national (1043 formes) et les Pokédex de l’onglet « Jeux » de HOME (`HOME_GAME_DEXES`, comptés avec les Pokémon venus de chaque jeu), 3 écarts (à transférer / enregistré mais plus en boîte / manquant), résumé, transferts, boîtes nationales, saisie rapide. |
| `src/core/search.ts`, `src/ui/Search.tsx` | Recherche globale **Ctrl+K** (ou « / ») : Pokémon, écrans, réglages, zones, jalons, captures du journal (nom, jour, Ball…), commandes tapées comme à la voix. Classement sans IA, tolère les fautes. |
| `src/voice/` | Commandes vocales : `parse.ts` (compréhension sans IA, tolère les fautes), `commands.ts` (**registre** : ajouter une commande = elle apparaît aussi dans l'aide-mémoire), `VoiceUI.tsx` (micro, bulle, aide-mémoire, entraînement). |
| `voice/` | Service vocal local en Python (micro → mot code entraîné → Whisper → appli, WebSocket 127.0.0.1:5181 réservé à l'appli). |
| `src/core/where.ts`, `src/ui/Where.tsx` | **HOME → Où trouver** : pour chaque forme absente des boîtes HOME, ce que chaque sauvegarde peut donner (plan de la partie avec ses étapes cochées : maintenant / plus tard / avec un ami / cas particulier) et chaque jeu sans sauvegarde (partie neuve, version par version). Classement « Quel jeu lancer ? », jeux sans partie, **sauvetage 3DS** (ce qui reste sur les cartouches, ce que seule la 3DS peut donner avant la fin de Pokémon Bank). Fiche HOME : « Où le trouver ». Pokémon GO et événements non comptés. |
| `src/core/rescue.ts`, `src/ui/Rescue.tsx` | **HOME → Sauvetage 3DS** (avant la fermeture de Pokémon Bank, 26/02/2027) : cartouches déclarées d'un clic (histoire finie), étapes cochées (`save.rescue` : étape → date) — préparer, vider chaque cartouche dans Bank (Poké Transporter pour la Console virtuelle et les jeux DS), Bank → HOME et réimport, ce que seule la 3DS peut encore donner (cartouche par cartouche), dernier passage une semaine avant. |
| `src/core/dexes.ts` | Pokédex de HOME **par jeu** (Let's Go, Rouge Feu / Vert Feuille, Épée / Bouclier…, générés : `src/home/dexes.gen.json`) et **par région** (génération). Progression déduite du national : une espèce compte dès qu'une de ses formes est enregistrée. |
| `src/core/importHome.ts`, `src/ui/HomeImport.tsx` | **Import Gemini** (HOME → Import) : consignes à copier, tableau CSV collé, reconnaissance nom ↔ numéro (FR, anglais, formes régionales, petites fautes), **jeu (logo) et marque d’origine de chaque Pokémon** (`came` : Bank, GO, HOME, Évoli, Bouclier… → onglet « Jeux », sauf marque d’un autre jeu : `countsFor` ; `mark` : pentagone, trèfle, Galar, GO… → récompenses de HOME, `caughtIn`), lecture d’un **Pokédex de l’onglet « Jeux »** (captures → n° du jeu traduits en n° national, `save.homeGames`) pour vérifier le classement par logo sans rien retirer, relecture, remplacement par plage de numéros (import par morceaux, réimport sans doublon). |
| `src/core/importGames.ts` | **Import Let’s Go / GO** (même écran « Import », partagé) : boîte de Let’s Go et stockage Pokémon GO lus par Gemini, **rapprochés espèce par espèce** (ceux déjà notés gardent date, Ball, journal), sans IV. Les Pokémon de GO (`loc: 'go'`) ne sont jamais « gardés » : ils servent à dire « déjà dans ton GO » (onglet GO, HOME, fiche). |
| `src/ui/Bilan.tsx` | **Bilan Let’s Go** : Pokédex, histoire, chromatiques, HOME, ce qu’il reste (maintenant / après tel jalon / ami / Parc GO), liste « avant de passer à un autre jeu », statistiques du journal. |
| `src/ui/Report.tsx` | **Signaler une erreur** dans les données d’une zone (fiche de zone sur la carte, fiche Pokémon) : gardé dans la sauvegarde (synchro), issue GitHub pré-remplie en option ; suivi dans Réglages → Erreurs signalées. |
| `src/core/events.ts`, `src/ui/Events.tsx`, `scripts/fetch-events.mjs` | **Événements & codes** : distributions des jeux et de HOME (Serebii, pages par année) et événements GO (LeekDuck via ScrapedDuck) → `public/events.json`, gardé hors ligne, croisé avec les Pokémon manquants. Sur le PC, le serveur local relance la collecte au démarrage, toutes les 6 h et via « Actualiser » (`npm run events` à la main). `.github/workflows/events.yml` le fera chaque jour une fois le dépôt sur GitHub. |
| `src/games/lgpe/trades.ts`, `tips.ts` | Échanges internes d'Alola : combien il en faut encore (à garder + pour évoluer), quoi donner (réserve d'abord, sinon le gardé, avec alerte), où l'attraper ; astuces de la zone (échanges répétables, cadeaux déjà reçus). Voix : « échange Taupiqueur contre Taupiqueur d'Alola ». |
| `tests/` | `engine.test.ts` compare le moteur TS à l'ancien `engine.js` (copié dans `tests/v1`) ; `save`, `route`, `voice` : journal, itinéraire, commandes. |

Sprites : **embarqués** dans `public/sprites` (artwork officiel en WebP 256 px,
normal et chromatique, + icônes de boîte Gen VII ; icônes seules pour tout le
national, l'artwork des autres Pokémon vient d'internet avec repli sur l'icône) → l'appli marche entièrement
hors ligne. Nouveau jeu : ajouter ses formes dans `scripts/fetch-sprites.mjs`
puis `npm run sprites` (une fois, avec internet).

## Voix (PC)

Le raccourci démarre aussi le service vocal s'il est installé (`voice/.venv`) ;
journal : `%TEMP%\living-dex-voix.log`. Installation (une fois, avec internet) :

```sh
python -m venv voice/.venv
voice/.venv/Scripts/python -m pip install -r voice/requirements.txt
```

Au premier lancement, Whisper « small » (~460 Mo), « large-v3-turbo » (~800 Mo)
et les modèles d'openWakeWord se téléchargent, puis tout marche hors ligne.
Deux Whisper : « small » sur le processeur (toujours prêt, ~2,5 s par phrase) et
« turbo » sur la carte graphique NVIDIA (~0,3 s, 1,1 Go de mémoire graphique,
bibliothèques CUDA installées par `requirements.txt`). **Priorité à Ollama**
(Esquisse / Gemma) : turbo se charge au mot code seulement si Ollama n'a aucun
modèle chargé, et la carte est rendue dès qu'Ollama en charge un (vérifié toutes
les 2 s) ou après 5 min sans commande (`LIVING_DEX_GPU_IDLE`, en s).
`LIVING_DEX_GPU=0` : jamais la carte. Le journal dit quel Whisper a répondu.
Entraînement du mot code :
Réglages → Voix. Données : `%LOCALAPPDATA%\LivingDex\voix`.

Tester sans toucher aux vraies données : `npm run build` puis
`python -m http.server 4180 --bind 127.0.0.1 --directory dist` (autre adresse =
autre stockage). Plus simple : `npm run dev` (port 5190, données à part).
