# Status — kanevas

Un état, pas un journal : ce qui existe, ce qui reste, les pièges encore vrais. L'historique est dans `git log` et les
Releases ; le plan et le différé dans le magasin.

## État

- **Produit** : application web Node/Fastify + SQLite (`better-sqlite3`, migrations `src/db/migrations/` jusqu'à 0069, AD-51) et
  frontend React/Vite, une image, un pod. Connexion OIDC (bouchon `KANEVAS_STUB=1`), rôles lus à chaque requête dans `membres`.
- **Doc au régime des docs** : `ARCHITECTURE.md` est la carte (vue d'ensemble, modules, quatorze sous-systèmes, invariants
  transverses) ; chaque sous-système a sa page `docs/systemes/<nom>.md` et ses sous-pages, ses ADR dans `docs/adr/`
  (un par `AD-n`, une ligne dans l'index `Decisions` de la page). Besoins, parcours, écrans et données : pages du
  sous-système (liste : `sous_systemes` de `.sdlc.yaml`). Maquettes : `docs/maquettes/` ; charte : `docs/charte.md` ;
  tests d'écran (règle, inventaire) : `docs/guides/tests-ecran/` (lots `lot-*.md` sous 60 000 octets, sept lots nommés exigés par `inventaire-ecrans.test.ts`). Lots non communs (AD-inventaire-1) : qui ajoute un test d'écran écrit sa ligne dans son commit. Plafonds : `.sdlc.yaml` (`docs.plafonds_octets`).
- **Tests** : suite attestée et niveaux déclarés dans `.sdlc.yaml` (`tests:`) ; `attester --publier` pose
  `tests-complets` sur le commit poussé. Node ≥ 20 sur l'hôte : `npm ci && npm run build:wasm && npm run typecheck && npm test`.
  Les tests d'écran (`src/e2e/`) exigent Playwright et Chromium ; les mesures de sonie réelles, `ffmpeg`/`ffprobe`.
- **Rust → Wasm** : `rust/modules/` (`coeur`, `battlemap-core`, `exemple`), compilé par `npm run build:wasm` ; rien de Rust à l'exécution.
- **Livraison** : tag `v*` → image `ghcr.io/antorfr/kanevas` (contenu attesté) ; le déploiement est un changement de `k8s-home-lab`.
- **Navigation de l'univers** (epic `kanevas-navigation-univers`, pas dans `main`) : menu E-42, cadres par nature d'écran, ouverture
  rapide E-44, annexe E-43 (AD-annexe), galaxie E-21 et système E-23 en surface (`socle/navigation-cartes-rendu.md`) ; doc : `docs/systemes/socle/navigation.md` ; `menu.ts` remplace `items.ts`.
- **`kanevas-factions`** : sur sa branche, doc à l'ancienne ; son rattrapage de `main` range son texte selon la correspondance
  de la discussion `kanevas-docs-regime`.
- **`kanevas-personnages`** (réunie ici avec la navigation, pas dans `main`) : fiche SWN, E-45, import, `-gerer`,
  `-jouer` (`des.ts`, `PUT /:pid/jeu` sous `version_jeu`, jets locaux à la page).
  Pièges : `/catalogue` avant `/:pid` ; personnage illisible = 404 de route inconnue ; aucun texte du livre.
  Reste : `creer`, `monter`, E-46, équiper, impression, assistant. Doc : `outils/personnages*.md`.
- **Doc de navigation en double** : `docs/systemes/outils/navigation*.md` (copie de `kanevas-personnages`, à retirer) ; `socle/navigation*.md` fait foi.
- **Suite lente** : le jeu du socle entier a dépassé 120 min (`delai:` de `.sdlc.yaml` : 180 min) ; un jeu coupé par
  l'échéance n'est pas un rouge, il se relance.
- **Pellicule** : page `docs/systemes/mediatheque/pellicule.md`. Hors tranche : transformer les fiches existantes, défilement automatique, vidéos, dépôt depuis l'appareil, notation apprise à l'assistant.

## Reste

- Pose des comètes (AD-comete-pose-1 à 3, `VERSION_RENDU` 6) : rendu à juger par Monsieur sur la planche `docs/maquettes/comete-pose.md`.
- Les commentaires du code qui citent `docs/ecrans.md`, `docs/donnees.md`, `docs/parcours.md` (pages retirées) : la correspondance
  donne la page qui les porte ; à reprendre au fil des changements.
- Doc française d'avant la règle « anglais » : non traduite, par décision (une feature à part).
- Code mort non traité : `export { ErreurService }` (`droits.ts`), option `limite` de `listerFiches`, `blocsVisibles` jumeaux.

## Pièges encore vrais

- Mode Joueur : recharger une fiche ouverte d'une carte perd « Retour à … » (le retour du navigateur marche).
- Son en lecture sur E-28/E-29 : à ≥ 760 px la barre couvre le zoom.
- **Un seul chemin vers les données** : seuls `src/services/` lisent ou écrivent les tables ; routes et outils d'agent n'ont pas de
  SQL. Chaque sous-système nomme ses écrivains uniques (clés, historique, sections, fichiers, éléments, systèmes) ; un test
  de lecture du source refuse tout autre.
- **Sections** : `insererSection` et `poserContenu` écrivent seuls `contenu` ; une section gérée (`gere_par`) ne s'écrit que par
  `services/sections-gerees.ts`. Le contenu public (`contenu_public`) est calculé, jamais écrit à la main.
- **Recherche et relations** : `listerFiches({recherche})` seule (AD-63) ; jamais d'écriture dans `recherche_*`. Une relation se
  lit sous deux gardes (AD-64), sans compteur ni indication de ce qui est caché.
- **Fichiers** : type lu dans la signature des octets ; PNG, JPEG, GIF, WebP seuls sont servis en ligne ; un refus de lecture
  répond 404 comme un id inconnu. Les octets passent par `services/stockage.ts`.
- **Suivi** : une tâche de préparation prend l'id d'une **fiche aventure**, jamais d'un univers ; garde MJ calculée sur
  l'univers de la fiche (AD-47) ; un refus répond 404.
- **Assistant** : `repondre` est l'unique entrée ; la disponibilité se vérifie d'abord (jamais de repli silencieux sur le bouchon) ;
  le jeton ne sort jamais (retour, journal, relais).
- **Propositions** : lues, appliquées, abandonnées par leur seul demandeur, encore MJ ; tout autre compte : 404.
- **Vue 3D** : un seul contexte WebGL2 par page, prêté à la vue qui s'affiche (`contexte-3d.ts`, AD-vue3d-1) ; aucun chiffre de lune ou
  d'anneau en double dans le GLSL, tout vient des constantes de `vue-3d.ts` : changer une constante, c'est refaire la planche
  (`scripts/planche-vue3d.mjs`), un test les garde.
  `LUNES_MAX` = 24 (deux tableaux de textures, AD-vue3d-lunes-1) : un test compte les uniformes du shader (224 vecteurs
  garantis), à surveiller si on le relève.
- **Étoiles du cœur** : les fixtures font foi, jamais régénérées à la main (AD-131) ; `hash32` travaille sur les unités UTF-16.
- **Migrations** : un numéro se prend à la fusion de sa tranche (AD-51) ; `rm -rf dist` après un renumérotage.
- **Node** : 20 est la cible (Dockerfile) ; `better-sqlite3` épinglé en `^12` (la 13 exige Node ≥ 22). Les pods de la chaîne
  jouent sous Node 22 sans Docker ; un seul `npm ci` à la fois dans un dossier.
- **Suite attestée en pod** : lire le rouge avant de relancer. « server did not start » avec « /healthz not ready »
  = serveur resté sans CPU : ne pas allonger le délai, chercher ce qui le bloque. Un test d'écran attend
  des éléments, jamais `networkidle`. Les boutons du cadre suivent d'un rendu.
- **Test serveur** : il monte son sous-système (`monterApp`, `poserModules`, semis de `src/bouchon/semis/`), lit le dépôt par un
  littéral. `socle-portee-lisible.test.ts` juge la portée (doute, imports globaux sans ligne, plafonds) : `portee.md`.
  Les tests des branches d'epic suivent cette règle à leur rattrapage de `main` (AD-sous-systeme-8).
- **Bouchon** : sur une base sans univers, `semerBouchon` pose le monde de recette (Lame d'Ébène, Landes grises, CoF Mini,
  Essai Kanka) ; `KANEVAS_SANS_SEMIS=1` le coupe. Jamais hors bouchon.
- **Production sans `/data`** : base en mémoire (avertissement) ; clé de session : `SESSION_SECRET`, sinon `<data>/session.key`.
- **Scripts qui jugent** : la chaîne prend ceux d'`origin/main` (`tests.outillage`, AD-outillage-1) ; les tests d'une branche qui
  les change peuvent y être rouges et verts en local : les rejouer sur les scripts de la branche avant de conclure.
- **Régime des docs** : un texte neuf s'écrit en anglais, au présent, dans la page de son sous-système, sans historique ni date ;
  le pourquoi va dans un ADR ; `.agent/status.md` reste sous 8 000 octets, sans chronique.
