# Status — kanevas

Un état, pas un journal : ce qui existe, ce qui reste, les pièges encore vrais. L'historique est dans `git log` et les
Releases ; le plan et le différé, dans le magasin.

## État

- **Produit** : application web Node/Fastify + SQLite (`better-sqlite3`, migrations jusqu'à 0070, AD-51) et frontend
  React/Vite, une image, un pod. Connexion OIDC (bouchon `KANEVAS_STUB=1`), rôles lus à chaque requête dans `membres`.
- **Doc au régime des docs** : `ARCHITECTURE.md` est la carte ; chaque sous-système (`sous_systemes` de `.sdlc.yaml`) a sa
  page `docs/systemes/<nom>.md`, ses sous-pages, et ses ADR dans `docs/adr/` (un par `AD-n`, indexé dans `Decisions`).
  Maquettes : `docs/maquettes/` ; charte : `docs/charte.md` ; tests d'écran : `docs/guides/tests-ecran/` (lots `lot-*.md`
  sous 60 000 octets, sept lots nommés exigés par `inventaire-ecrans.test.ts`) ; un test d'écran neuf y écrit sa ligne
  dans son commit (AD-inventaire-1). Plafonds : `.sdlc.yaml` (`docs.plafonds_octets`).
- **Tests** : suite attestée et niveaux dans `.sdlc.yaml` (`tests:`) ; `attester --publier` pose `tests-complets` sur le
  commit poussé. Les tests d'écran (`src/e2e/`) exigent Playwright et Chromium ; les mesures de sonie, `ffmpeg`/`ffprobe`.
- **Rust → Wasm** : `rust/modules/` (`coeur`, `battlemap-core`, `exemple`), compilé par `npm run build:wasm` ; rien de Rust à l'exécution.
- **Livraison** : tag `v*` → image `ghcr.io/antorfr/kanevas` (contenu attesté) ; déploiement : un changement de `k8s-home-lab`.
- **Navigation de l'univers** (epic `kanevas-navigation-univers`, pas dans `main`) : menu E-42, cadres par nature d'écran,
  ouverture rapide E-44, annexe E-43, galaxie E-21 et système E-23 en surface ; doc : `socle/navigation.md`.
- **Gestes de l'écran et jeton** : `docs/guides/gestes-api/lot-*.md` recense chaque route d'écriture de l'écran (porte à
  jeton, exception ou manque) ; `src/routes/gestes-api.test.ts` refuse une route sans ligne. Une route neuve écrit la sienne
  dans le même commit, jamais `missing` (liste fermée `MANQUES_CONNUS`) ; une branche partie avant la garde écrit les
  siennes quand elle prend `main`. Doc : `api/gestes-ecran.md`.
- **`kanevas-factions`** : sur sa branche, doc à l'ancienne ; son rattrapage de `main` range son texte selon la
  correspondance de `kanevas-docs-regime`.
- **`kanevas-personnages`** (réunie ici avec la navigation, pas dans `main`) : fiche SWN, E-45, import, `-gerer`,
  `-jouer` (`des.ts`, `PUT /:pid/jeu` sous `version_jeu`, jets locaux à la page).
  Pièges : `/catalogue` avant `/:pid` ; personnage illisible = 404 de route inconnue ; aucun texte du livre.
  Progression des niveaux : donnée du catalogue (0071), l'importer avant les personnages, sinon aucun ne se calcule.
  Reste : `creer`, `monter`, E-46, équiper, impression, assistant. Doc : `outils/personnages*.md`.
- **Séance de jeu** (`epic/kanevas-table`, pas dans `main`) : page de préparation, écran de jeu aux six onglets
  (Notes, Personnages, Combat, Vaisseaux, Course, Carte), régie (colonne, son, ouvrir et clore), écran des joueurs,
  affichages animés (AD-seance-5), report, emporter et rapporter, accueil de l'app (`/table`), règles pures côté page.
  Bouchon : « Les Confins d'essai » (une séance prête, une à préparer).
  À vérifier : la carte sur l'iPad.
  Manque : « une fiche a changé » dans l'app. Doc : `outils/seance.md`, `outils/seance-ecrans.md`.
- **Doc de navigation en double** : `outils/navigation*.md` (copie de `kanevas-personnages`) est à retirer ; `socle/navigation*.md` fait foi.
- **Suite lente** : le socle entier dépasse 120 min (`delai:` : 180 min) ; un jeu coupé par l'échéance se relance, ce n'est pas un rouge.
- **Pellicule** : `mediatheque/pellicule.md`. Hors tranche : transformer les fiches existantes, défilement automatique,
  vidéos, dépôt depuis l'appareil, notation apprise à l'assistant.

## Reste

- Manques du recensement des gestes (`missing`) : chacun se décide à part. Les gestes sur un personnage attendent les
  outils MCP de `kanevas-personnages-assistant` (exceptions `awaited`, à passer en `door` dans cette feature).
- Pose des comètes (AD-comete-pose-1 à 3, `VERSION_RENDU` 6) : rendu à juger par Monsieur sur la planche `docs/maquettes/comete-pose.md`.
- Les commentaires du code qui citent `docs/ecrans.md`, `docs/donnees.md`, `docs/parcours.md` (pages retirées) : à
  reprendre au fil des changements, la correspondance donne la page.
- Doc française d'avant la règle « anglais » : non traduite, par décision (une feature à part).
- Mineurs : unicité des noms de système sans casse en ASCII seulement ; toast « créé » débordant à 390 px ; refus de dépendance d'E-20 affiché jusqu'au geste suivant.
- Code mort non traité : `export { ErreurService }` (`droits.ts`), option `limite` de `listerFiches`, `blocsVisibles` jumeaux.

## Pièges encore vrais

- Mode Joueur : recharger une fiche ouverte d'une carte perd « Retour à … » (le retour du navigateur marche).
- Son en lecture sur E-28/E-29 : à ≥ 760 px la barre couvre le zoom.
- **`systeme_id` NULL = univers sans système, ou espace d'un système** : écarter l'espace d'abord (`systemeDeCible`).
- **Un seul chemin vers les données** : seuls `src/services/` lisent ou écrivent les tables. Chaque sous-système nomme ses
  écrivains ; un test du source refuse tout autre.
- **Sections** : `insererSection` et `poserContenu` écrivent seuls `contenu` ; une section gérée (`gere_par`) ne s'écrit que
  par `services/sections-gerees.ts`. `contenu_public` est calculé, jamais écrit à la main.
- **Recherche et relations** : `listerFiches({recherche})` seule (AD-63) ; jamais d'écriture dans `recherche_*`. Une
  relation se lit sous deux gardes (AD-64), sans rien dire de ce qui est caché.
- **Fichiers** : type lu dans la signature des octets ; PNG, JPEG, GIF, WebP seuls servis en ligne ; un refus de lecture
  répond 404. Les octets passent par `services/stockage.ts`.
- **Suivi** : une tâche de préparation prend l'id d'une **fiche aventure**, jamais d'un univers ; garde MJ sur l'univers de
  la fiche (AD-47) ; un refus répond 404.
- **Assistant** : `repondre` est l'unique entrée ; la disponibilité se vérifie d'abord (jamais de repli silencieux sur le bouchon) ; le jeton ne sort jamais.
- **Propositions** : lues, appliquées, abandonnées par leur seul demandeur, encore MJ ; tout autre : 404.
- **Vue 3D** : un seul contexte WebGL2 par page, prêté à la vue qui s'affiche (`contexte-3d.ts`, AD-vue3d-1) ; les chiffres
  de lune et d'anneau du GLSL viennent des constantes de `vue-3d.ts` : en changer une refait la planche
  (`scripts/planche-vue3d.mjs`). `LUNES_MAX` = 24 : un test compte les uniformes du shader (224 vecteurs).
- **Étoiles du cœur** : les fixtures font foi, jamais régénérées à la main (AD-131) ; `hash32` lit des unités UTF-16.
- **Migrations** : un numéro se prend à la fusion de sa tranche (AD-51) ; `rm -rf dist` après un renumérotage.
- **Node** : 20 est la cible (Dockerfile) ; `better-sqlite3` épinglé en `^12` (la 13 exige Node ≥ 22). Les pods de la
  chaîne jouent sous Node 22 ; un seul `npm ci` à la fois dans un dossier.
- **Suite attestée en pod** : lire le rouge avant de relancer. « server did not start » avec « /healthz not ready » =
  serveur sans CPU : chercher ce qui le bloque, pas allonger le délai. Un test d'écran attend des éléments, jamais
  `networkidle`. Les boutons du cadre suivent d'un rendu.
- **Test serveur** : il monte son sous-système (`monterApp`, `poserModules`, semis de `bouchon/semis/`) et lit le dépôt
  par un littéral. `socle-portee-lisible.test.ts` juge la portée : `portee.md`. Les branches d'epic suivent cette règle à
  leur rattrapage de `main` (AD-sous-systeme-8).
- **Bouchon** : sur une base sans univers, `semerBouchon` pose le monde de recette ; `KANEVAS_SANS_SEMIS=1` le coupe.
  Jamais hors bouchon.
- **Production sans `/data`** : base en mémoire ; clé de session : `SESSION_SECRET`, sinon `<data>/session.key`.
- **Scripts qui jugent** : la chaîne prend ceux d'`origin/main` (`tests.outillage`, AD-outillage-1) ; une branche qui les
  change peut y être rouge et verte en local : rejouer sur ses scripts avant de conclure.
- **Régime des docs** : un texte neuf s'écrit en anglais, au présent, dans la page de son sous-système, sans historique ni
  date ; le pourquoi va dans un ADR ; ce fichier reste sous 8 000 octets, sans chronique.
