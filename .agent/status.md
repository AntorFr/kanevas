# Status — kanevas

Un état, pas un journal : ce qui existe aujourd'hui, ce qui reste, les pièges encore vrais. L'historique est dans `git log`, les
versions et les Releases ; le plan et le différé dans le magasin de pilotage.

## État

- **Produit** : application web Node/Fastify + SQLite (`better-sqlite3`, migrations `src/db/migrations/` jusqu'à 0068) et
  frontend React/Vite, une image, un pod. Connexion OIDC (bouchon `KANEVAS_STUB=1`), rôles lus à chaque requête dans `membres`.
- **Doc au régime des docs** : `ARCHITECTURE.md` est la carte (vue d'ensemble, modules, quatorze sous-systèmes, invariants
  transverses) ; chaque sous-système a sa page `docs/systemes/<nom>.md` et ses sous-pages, ses ADR sont dans `docs/adr/`
  (un par `AD-n`, une ligne dans l'index `Decisions` de la page). Besoins, parcours, écrans et données sont dans les pages de
  leur sous-système (`socle`, `fiches`, `aventures`, `mediatheque`, `cartes`, `assistant`, `api`, `outils`, `systemes-jeu`,
  `carte-spatiale`, `vaisseaux`, `battlemap`, `sons`, `harnais`). Les maquettes sont `docs/maquettes/`, la charte `docs/charte.md`,
  la règle des tests d'écran et leur inventaire `docs/guides/tests-ecran/` (lots `lot-*.md` sous 60 000 octets chacun, sept lots nommés exigés par `inventaire-ecrans.test.ts`). Les lots ne sont pas des fichiers communs (`fichiers_communs`, AD-inventaire-1) : qui ajoute un test d'écran écrit sa ligne dans son commit. Plafonds : `.sdlc.yaml` (`docs.plafonds_octets`).
- **Tests** : la suite attestée et ses niveaux sont déclarés dans `.sdlc.yaml` (`tests:`) ; `attester --publier` pose
  `tests-complets` sur le commit poussé. Node ≥ 20 sur l'hôte : `npm ci && npm run build:wasm && npm run typecheck && npm test`.
  Les tests d'écran (`src/e2e/`) exigent Playwright et Chromium ; les mesures de sonie réelles exigent `ffmpeg`/`ffprobe`.
- **Outils sans système de jeu** : un outil `portee: 'tous'` (`battlemap/*`, `essai/*`) s'active et sert dans un univers sans
  système, à l'écran comme par jeton ; les outils `swn/*` (`'avec-systeme'`) demandent un système, quel qu'il soit. E-16 crée un
  système rattaché à aucun univers, que son responsable lit. Pages `outils/cadre.md`, `api/jetons.md`, `systemes-jeu/systemes.md`.
- **Rust → Wasm** : `rust/modules/` (`coeur`, `battlemap-core`, `exemple`), compilé par `npm run build:wasm` seul ; rien de Rust à l'exécution.
- **Livraison** : tag `v*` → image `ghcr.io/antorfr/kanevas` (contenu attesté) ; le déploiement est un changement de `k8s-home-lab`.
- **Epics en cours sur leur branche, doc encore à l'ancienne** : `kanevas-navigation-univers`, `kanevas-personnages`,
  `kanevas-factions` ; leur rattrapage de `main` range leur texte dans les pages de sous-système, d'après la correspondance
  « ancienne section → nouvelle page » publiée dans la discussion de `kanevas-docs-regime`.
- **Suite lente** : le jeu du socle entier a dépassé 120 min et approche la borne de 180 min du pod (`delai:` de `.sdlc.yaml`) ; un jeu coupé par
  l'échéance n'est pas un rouge, il se relance.
- **Pellicule** : bloc `+++pellicule` … `+++` lu une image à la fois (`ui/pellicule.tsx`), inséré depuis l'éditeur (bouton « Pellicule », `SelecteurFichier` en mode `multiple`) ; page `docs/systemes/mediatheque/pellicule.md`, ADR `ad-pellicule-1` à `6`, recette « Film strip recipe » du README. Hors tranche : transformer les fiches existantes, défilement automatique, vidéos, dépôt depuis l'appareil, notation apprise à l'assistant.

## Reste

- Pose des comètes (AD-comete-pose-1 à 3, `VERSION_RENDU` 6) : le jugement du rendu par Monsieur sur la planche `docs/maquettes/comete-pose.md`.
- Les commentaires du code qui citent `docs/ecrans.md`, `docs/donnees.md`, `docs/parcours.md` renvoient à des pages retirées :
  la correspondance donne la page qui les porte ; à reprendre au fil des changements de ces fichiers.
- Doc écrite en français avant la règle « anglais » de `CLAUDE.md` : non traduite, par décision (une feature de traduction à part).
- Défauts mineurs connus : l'unicité sans casse d'un nom de système ne vaut qu'en ASCII (« É » et « é » diffèrent) ; à 390 px,
  le message « créé » d'un nom de 80 caractères sans espace déborde de sa boîte ; sur E-20, le refus de dépendance reste
  affiché après l'activation de l'outil demandé, jusqu'au geste suivant sur sa carte.
- Code mort connu, non traité : `export { ErreurService }` (`droits.ts`), option `limite` de `listerFiches`,
  `blocsVisibles`/`blocsSectionVisibles` jumeaux.

## Pièges encore vrais

- **Un univers sans système a `systeme_id` à NULL, l'espace d'un système aussi** : écarter l'espace d'abord (`systemeDeCible`,
  `services/outils.ts`) ; `systeme` vaut `null` dans les vues d'outils d'un univers sans système.
- **Un seul chemin vers les données** : seuls `src/services/` lisent ou écrivent les tables ; routes et outils d'agent n'ont pas de
  SQL. Chaque sous-système nomme ses écrivains uniques (clés, historique, sections, fichiers, éléments, systèmes) ; un test
  de lecture du source échoue sur tout autre.
- **Sections** : `insererSection` et `poserContenu` écrivent seuls `contenu` ; une section gérée (`gere_par`) ne s'écrit que par
  `services/sections-gerees.ts`. Le contenu public (`contenu_public`) est calculé, jamais écrit à la main.
- **Recherche et relations** : `listerFiches({recherche})` seule (AD-63) ; ne jamais écrire dans `recherche_*`. Une relation se
  lit sous deux gardes (AD-64), sans compteur ni indication de ce qui est caché.
- **Fichiers** : le type vient de la signature des octets ; PNG, JPEG, GIF, WebP seuls sont servis en ligne ; un refus de lecture
  répond 404 comme un id inconnu. Les octets passent par `services/stockage.ts`.
- **Suivi** : les tâches de préparation prennent l'id d'une **fiche aventure**, jamais d'un univers ; la garde MJ se calcule sur
  l'univers de la fiche (AD-47) ; un refus répond 404.
- **Assistant** : `repondre` est l'unique entrée ; la disponibilité se vérifie d'abord (jamais de repli silencieux sur le bouchon) ;
  le jeton ne sort jamais (retour, journal, relais). Les outils composent des services, sans SQL.
- **Propositions** : lues, appliquées et abandonnées par leur seul demandeur, encore MJ ; tout autre compte reçoit 404.
- **Vue 3D** : un seul contexte WebGL2 par page, prêté à la vue qui s'affiche (`contexte-3d.ts`, AD-vue3d-1) ; aucun chiffre de lune ou
  d'anneau en double dans le GLSL, tout vient des constantes de `vue-3d.ts` : changer une constante, c'est refaire la planche
  (`scripts/planche-vue3d.mjs`), dont un test garde les images et les valeurs.
  Les lunes ne sont plus plafonnées à quatre (`LUNES_MAX` = 24, cartes en deux tableaux de textures, AD-vue3d-lunes-1) : un test
  compte les uniformes du shader (224 vecteurs garantis), à surveiller si on relève `LUNES_MAX`.
- **Étoiles du cœur** : les fixtures font foi, jamais régénérées à la main (AD-131) ; `hash32` travaille sur les unités UTF-16.
- **Migrations** : un numéro se prend à la fusion de sa tranche (AD-51) ; `rm -rf dist` après un renumérotage.
- **Node** : 20 est la cible (Dockerfile) ; `better-sqlite3` est épinglé en `^12` (la 13 exige Node ≥ 22). Les pods de la chaîne
  jouent sous Node 22 sans Docker ; ne lancer qu'un seul `npm ci` à la fois dans un dossier.
- **Suite attestée en pod** : lire le message d'un rouge avant de relancer. « server did not start » avec « /healthz not ready »
  veut dire un serveur resté sans CPU : ne pas allonger le délai, chercher ce qui le bloque. Les attentes d'un test d'écran se font
  sur des éléments, jamais `networkidle`.
- **Test serveur** : il monte son sous-système (`monterApp`, `poserModules`, semis de `src/bouchon/semis/`), lit le dépôt par un
  littéral. `socle-portee-lisible.test.ts` juge la portée (doute, imports globaux sans ligne, plafonds) : `portee.md`.
  Les tests des branches d'epic suivent cette règle à leur rattrapage de `main` (personnages compris, AD-sous-systeme-8).
- **Bouchon** : sur une base sans univers, `semerBouchon` pose le monde de recette (Lame d'Ébène, Landes grises, CoF Mini,
  Essai Kanka) ; `KANEVAS_SANS_SEMIS=1` le coupe. Jamais hors bouchon.
- **Production sans `/data`** : base en mémoire (avertissement) ; la clé de session vient de `SESSION_SECRET`, sinon de
  `<data>/session.key`.
- **Scripts qui jugent** : la chaîne prend ceux d'`origin/main` (`tests.outillage`, AD-outillage-1) ; les tests d'une branche qui
  change leur comportement peuvent y être rouges et verts en local : les rejouer sur les scripts de la branche avant de conclure.
- **Régime des docs** : un texte neuf s'écrit en anglais, au présent, dans la page de son sous-système, sans historique ni date ;
  le pourquoi va dans un ADR ; `.agent/status.md` reste sous 8 000 octets et ne reçoit pas de chronique.
