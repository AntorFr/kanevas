# Allocation de la doc au régime des docs (kanevas-docs-regime)

Contrat de travail (AD-docs-regime-5), pas une doc : fichier français, lu par les tâches de sous-système et par la bascule, retiré par la bascule après publication de sa correspondance dans la discussion. Source : `main` au commit `e234ce7b`. Les quatorze sous-systèmes sont ceux de `.sdlc.yaml` (`sous_systemes`).

Lecture :

- Partie 1 : une ligne par titre `##`/`###` des sept fichiers : `fichier › titre → <sous-système>[/sous-page]` ou `→ retiré (historique|plan|différé|cible non construite)`. Un titre qui revient plusieurs fois dans un fichier n'a qu'une ligne : la première occurrence donne la cible, les autres sont listées entre parenthèses. « ventilé par élément » : la section mêle plusieurs sous-systèmes ; la ligne donne la cible par défaut, chaque identifiant, ligne de table et route va au sous-système que dit la partie 2 (ou, pour une ligne de table sans identifiant, à celui dont elle relève ; le reste au socle). Une sous-page absente de la cible (`→ cartes`) veut dire la page du sous-système elle-même.
- Partie 2 : une ligne par identifiant : `id → sous-système[/sous-page]`, et pour un `AD-n` le fichier de son ADR (nom déduit de l'id, AD-docs-regime-1 : `docs/adr/ad-<id sans AD->-<titre>.md`, à écrire tel quel). Un identifiant défini plusieurs fois (numéros réutilisés par des tranches différentes) va au sous-système de sa première définition ; l'autre sens est dit sur la ligne. Un identifiant qui ne nomme plus rien de vivant reste, avec sa ligne `retired` dans la page (AD-docs-regime-2).
- Partie 3 : les sous-pages prévues par sous-système, `docs/systemes/<nom>/<sujet>.md`, et ce que chacune couvre ; la taille de source (octets des sections de l'ancienne doc qui lui sont allouées, hors retirées) sert à vérifier qu'aucune ne dépassera 60 000 octets une fois réécrite au présent (la réécriture réduit : historique, tranches et doublons disparaissent).
- Le texte « cible » d'une ancienne section n'est rangé que s'il est construit (le code fait foi).


## 1. Titres

ARCHITECTURE.md › Map → socle (ventilé par élément (partie 2))
ARCHITECTURE.md › Routes `/api` → socle (ventilé par élément (partie 2))
ARCHITECTURE.md › Invariants → socle (ventilé par élément (partie 2))
ARCHITECTURE.md › Decisions and rejected options → socle (ventilé par élément (partie 2))
ARCHITECTURE.md › Components, and who talks to whom → socle (ventilé par élément (partie 2))
ARCHITECTURE.md › Decisions → socle (ventilé par élément (partie 2) ; occurrences : L250 socle ; L883 outils/cadre ; L1863 carte-spatiale/systeme)
ARCHITECTURE.md › Import API (`kanevas-import`, target) → api/import
ARCHITECTURE.md › Detail of `kanevas-synchro-ecriture` (2026-11-05) → fiches/cles-historique
ARCHITECTURE.md › Deployment and operations → socle/exploitation (ventilé par élément (partie 2) ; occurrences : L515 socle/exploitation ; L1221 outils/cadre)
ARCHITECTURE.md › Stubs → socle/exploitation (ventilé par élément (partie 2) ; occurrences : L546 socle/exploitation ; L1448 outils/cadre)
ARCHITECTURE.md › Detail of `kanevas-outils-format-vaisseaux-fiches` (B-82) → vaisseaux/format-catalogue
ARCHITECTURE.md › Detail of `kanevas-outils-format-vaisseaux-effets` (B-83) → vaisseaux/format-catalogue
ARCHITECTURE.md › Detail of `kanevas-outils-format-vaisseaux-ecarts` (B-85) → vaisseaux/format-catalogue
ARCHITECTURE.md › Detail of `kanevas-outils-format-vaisseaux-suite` (B-86) → vaisseaux/format-catalogue
ARCHITECTURE.md › Detail of `kanevas-outils-format-vaisseaux-regles-livre` (B-87) → vaisseaux/format-catalogue
ARCHITECTURE.md › Detail of `kanevas-concepteur-vaisseaux` (the complete ship designer) → vaisseaux/concepteur
ARCHITECTURE.md › Security → socle/exploitation (ventilé par élément (partie 2) ; occurrences : L826 socle/exploitation ; L1443 outils/cadre)
ARCHITECTURE.md › Deferred → retiré (différé) (3 occurrences)
ARCHITECTURE.md › Target repositories → retiré (cible non construite) (2 occurrences)
ARCHITECTURE.md › Components and state → retiré (cible non construite) (2 occurrences)
ARCHITECTURE.md › Detail of `kanevas-outils-retrait` (guarding and erasing a tool's data) → outils/retrait
ARCHITECTURE.md › Detail of `kanevas-outils-cadre` (the framework slice) → outils/cadre
ARCHITECTURE.md › Interfaces → outils/cadre (ventilé par élément (partie 2))
ARCHITECTURE.md › Detail of `kanevas-outils-catalogue` (the catalogue slice) → outils/catalogue
ARCHITECTURE.md › Detail of `kanevas-outils-sections-gerees` (managed sections) → outils/sections-gerees
ARCHITECTURE.md › Detail of `kanevas-outils-galaxie-lire` (the galaxy map, read side) → carte-spatiale/galaxie
ARCHITECTURE.md › Detail of `kanevas-outils-galaxie-tenir` (the galaxy map, write side) → carte-spatiale/galaxie-ecriture
ARCHITECTURE.md › Detail of `kanevas-outils-vaisseaux` (the ship designer, first version) → vaisseaux/concepteur
ARCHITECTURE.md › Detail of `kanevas-outils-vaisseaux-regles` → vaisseaux/format-catalogue
ARCHITECTURE.md › Scope of `kanevas-scenarios` (2026-10-25) → aventures/scenarios
ARCHITECTURE.md › Detail of `kanevas-scenarios-import-assistant` (2026-10-25) → aventures/scenarios
ARCHITECTURE.md › Cadrage `kanevas-fiches-liees` (2026-10-25) → fiches/relations
ARCHITECTURE.md › Slice `kanevas-fiches-liees-bloc` — design notes (2026-10-26) → fiches/relations
ARCHITECTURE.md › Slice `kanevas-fiches-liees-disparu` — design notes (2026-10-25) → fiches/relations
ARCHITECTURE.md › Slice `kanevas-fiches-liees-recherche` — design notes (2026-10-25) → fiches/relations
ARCHITECTURE.md › Slice `kanevas-fiches-liees-natures` — design notes (2026-10-25) → fiches/relations
ARCHITECTURE.md › Detail of `kanevas-carte-spatiale-systeme` (the interior of a system, read) → carte-spatiale/systeme
ARCHITECTURE.md › Detail of `kanevas-carte-spatiale-carte` (the map of a system, drawn) → carte-spatiale/systeme
ARCHITECTURE.md › Detail of `kanevas-carte-spatiale-edition` (the GM anchors, moves, names and completes) → carte-spatiale/edition
ARCHITECTURE.md › Detail of `kanevas-carte-spatiale-reglages` (the GM tunes the generator and the catalogue of aspects) → carte-spatiale/reglages
ARCHITECTURE.md › Detail of `kanevas-carte-spatiale-liens` (a body or a zone links to its sheet, the sheet shows it) → carte-spatiale/liens
ARCHITECTURE.md › Interfaces, deployment, security, stubs → carte-spatiale/systeme (ventilé par élément (partie 2))
ARCHITECTURE.md › Detail of `kanevas-carte-spatiale-outils` (the map tended through the catalogue) → carte-spatiale/edition
ARCHITECTURE.md › Detail of `kanevas-carte-spatiale-atlas` (the atlas of a system, imported) → carte-spatiale/atlas
ARCHITECTURE.md › Detail of `kanevas-carte-spatiale-etoiles` (the stars of the galaxy, drawn by the Rust core) → carte-spatiale/galaxie
ARCHITECTURE.md › Detail of `kanevas-carte-rendu` (the two maps drawn at the level of the reference, then above) → carte-spatiale/rendu
ARCHITECTURE.md › Detail of `kanevas-carte-rendu-modes` (2026-11-23) → carte-spatiale/rendu-modes
ARCHITECTURE.md › `kanevas-carte-rendu-zones-routes` (zones and routes of the galaxy, E-21) → carte-spatiale/rendu-formations
ARCHITECTURE.md › `kanevas-carte-rendu-habillage-sorties` (jump points and the transition halo of E-23) → carte-spatiale/rendu-formations
ARCHITECTURE.md › `kanevas-taille-images` → mediatheque/images
ARCHITECTURE.md › `kanevas-socle-rust` → socle/rust
ARCHITECTURE.md › Shape → socle/rust
ARCHITECTURE.md › Adding a module → socle/rust
ARCHITECTURE.md › Proof and its limits → socle/rust
ARCHITECTURE.md › Cadrage `kanevas-battlemap` (2026-11-11) → battlemap/cadre
ARCHITECTURE.md › `kanevas-harnais-preuve` → harnais/preuve
ARCHITECTURE.md › Scope of `kanevas-synchro` (framing, 2026-11-01) → api/synchro
ARCHITECTURE.md › Detail of `kanevas-synchro-mcp` → api/synchro
ARCHITECTURE.md › `kanevas-niveau-fiche` → harnais/niveaux
ARCHITECTURE.md › `kanevas-avancement-tests` → harnais/niveaux
ARCHITECTURE.md › `kanevas-ecrans-touches-precis` → harnais/ecrans
ARCHITECTURE.md › `kanevas-ecrans-liste` → harnais/ecrans
ARCHITECTURE.md › Detail of `kanevas-ecrans-ui` (screens chosen for a change of the interface library) → harnais/ecrans
ARCHITECTURE.md › `kanevas-carte-rendu-habillage-ciel` (the sky of a system on E-23: starfield, belts, gas clouds, hour marks) → carte-spatiale/rendu-ciel
ARCHITECTURE.md › `kanevas-carte-rendu-cometes` (the tail and the trajectory of a comet on E-23) → carte-spatiale/rendu-ciel
ARCHITECTURE.md › Decisions of `kanevas-cr-aventure` → aventures/suivi
ARCHITECTURE.md › `kanevas-systemes-jeu` (2026-11-22) → systemes-jeu/systemes
ARCHITECTURE.md › `kanevas-systemes-jeu-recherche` (2026-11-22) → systemes-jeu/recherche
ARCHITECTURE.md › Detail of `kanevas-systemes-jeu-mcp-assistant` (the agent doors) → systemes-jeu/api
ARCHITECTURE.md › `kanevas-systemes-jeu-surcharge` — customising an element, and what happens when the original goes (2026-11-22) → systemes-jeu/surcharge
ARCHITECTURE.md › Detail of `kanevas-web-publie` (the built web page, published with each version) → socle/exploitation
ARCHITECTURE.md › `kanevas-agentique` — the library of agentic elements (framing, 2026-11-28) → assistant/agentique
ARCHITECTURE.md › `kanevas-agentique-systeme` — the slice's own decisions (2026-11-29) → assistant/agentique
ARCHITECTURE.md › Slice `agents` — the nested turn → assistant/agentique
ARCHITECTURE.md › `kanevas-agentique-ajout` — the slice's own decisions (2026-11-29) → assistant/agentique
ARCHITECTURE.md › Detail of `kanevas-suggestion-comptes` (suggesting accounts in the three add forms, B-156, P-42) → socle/acces
ARCHITECTURE.md › `kanevas-espace-systeme` (2026-11-29, reopened 2026-12-02) → systemes-jeu/espace-systeme
ARCHITECTURE.md › Detail of `kanevas-connexion-codex` (connecting the image engine from administration) → mediatheque/moteur-image
ARCHITECTURE.md › Detail of `kanevas-battlemap-api` (the battle map by token) → battlemap/api
ARCHITECTURE.md › Decision AD-modules-production-1 (one module list) → outils/cadre
ARCHITECTURE.md › `kanevas-tests-par-impact` → harnais/niveaux
docs/parcours.md › Audience → socle
docs/parcours.md › Needs → socle/acces (ventilé par élément (partie 2) ; occurrences : L36 socle/acces ; L1847 sons/bibliotheque)
docs/parcours.md › Accounts, universes, members → socle/acces
docs/parcours.md › Lore and visibility → fiches/contenu
docs/parcours.md › Write, link, organize (`kanevas-import`) → fiches/fiche
docs/parcours.md › Import and API access (`kanevas-import`) → api/import
docs/parcours.md › Media library (`kanevas-import`, Monsieur's decisions of 2026-10-11) → mediatheque/fichiers
docs/parcours.md › Assistant: its token set from administration (`kanevas-import`) → assistant/jeton
docs/parcours.md › Kanevas as the main source (`kanevas-synchro`, 2026-11-01) → api/synchro
docs/parcours.md › Game system → systemes-jeu/systemes
docs/parcours.md › Campaigns, scenarios, preparation → aventures/scenarios
docs/parcours.md › Session reports and world updates → aventures/suivi
docs/parcours.md › Maps → cartes
docs/parcours.md › Attachments and images → mediatheque/images
docs/parcours.md › Assistant → assistant/membre
docs/parcours.md › Specialized tools (`kanevas-outils`) → outils/cadre
docs/parcours.md › Ship designer rules (`kanevas-concepteur-vaisseaux`) → vaisseaux/concepteur
docs/parcours.md › Spatial map (`kanevas-carte-spatiale`, Monsieur's decisions of 2026-11-11) → carte-spatiale/galaxie
docs/parcours.md › Spatial map rendering (`kanevas-carte-rendu`, Monsieur's request of 2026-11-22) → carte-spatiale/rendu
docs/parcours.md › Cross-cutting → socle/interface
docs/parcours.md › Journeys → socle/acces (ventilé par élément (partie 2))
docs/parcours.md › P-1 — Get started (any new account, first visit) → socle/acces
docs/parcours.md › P-2 — Gather the table (GM; admin as last resort) → socle/acces
docs/parcours.md › P-3 — Prepare Saturday's session (GM, Sunday evening, at a desk) → aventures/scenarios
docs/parcours.md › P-4 — Write the session report (player or GM, the day after the game) → aventures/suivi
docs/parcours.md › P-5 — Update the world after the game (GM) → assistant/propositions
docs/parcours.md › P-6 — Catch up before the session (player, Wednesday evening, phone) → fiches/fiche
docs/parcours.md › P-7 — Maintain a character's story (player) → fiches/fiche
docs/parcours.md › P-8 — Build a universe on a shared system (GM) → systemes-jeu/systemes
docs/parcours.md › P-9 — See who is connected to whom (GM, then the table) → cartes
docs/parcours.md › P-10 — Prepare then replay the Kanka collection import (Monsieur, GM, Saturday, Mac and browser) → api/import
docs/parcours.md › P-11 — Create and revoke an API token (GM) → api/jetons
docs/parcours.md › P-12 — Read the imported collection (Antor, GM, then Léa, Player, on a phone) → fiches/fiche
docs/parcours.md › P-13 — Choose a system's and universe's types (GM) → fiches/types
docs/parcours.md › P-14 — Maintain the collection after import (Antor, GM, at a desk) → fiches/hierarchie
docs/parcours.md › P-15 — Set the assistant's token (Admin, instance admin) (B-51) → assistant/jeton
docs/parcours.md › P-16 — Organize and share files (Antor, GM, then Léa, Player) → mediatheque/fichiers
docs/parcours.md › P-17 — Enable and configure a system's tools (Antor, GM owning the « SWN » system, then the « Éneria » universe) → outils/cadre
docs/parcours.md › P-18 — Explore the galaxy, then maintain it (Léa, Player, on a phone; Antor, GM, at a desk) → carte-spatiale/galaxie
docs/parcours.md › P-19 — Design a ship (Antor, GM; Léa, Player, section author) → vaisseaux/concepteur
docs/parcours.md › P-20 — Migrate Éneria's current tools (Monsieur, Saturday, Mac and private repository) → outils/catalogue
docs/parcours.md › P-21 — Remove a tool (Antor, GM, at a desk) → outils/retrait
docs/parcours.md › P-22 — Put Éneria's ships through the complete designer (Antor, GM, after the build) → vaisseaux/concepteur
docs/parcours.md › From properties to sheets and links (`kanevas-fiches-liees`) → fiches/relations
docs/parcours.md › P-17 — Prepare a scene in a district (Antor, GM, Friday evening, office) → fiches/relations
docs/parcours.md › P-22 — Read and tend a star system (Antor, GM, at a desk; Léa, Player, on a phone) → carte-spatiale/systeme
docs/parcours.md › P-23 — Tune the generator (Antor, GM) → carte-spatiale/reglages
docs/parcours.md › P-24 — An external agent completes a system (agent with a token, GM watching) → carte-spatiale/systeme
docs/parcours.md › P-25 — Take over Éneria's map (Monsieur, Saturday, Mac and private repository) → carte-spatiale/atlas
docs/parcours.md › P-jeton-unique-1 — One key for the galaxy and the sheets (Monsieur, GM, Éneria's import) → api/jetons
docs/parcours.md › P-22 — Bring Kanevas up to date from the Éneria base (Monsieur, GM, a Saturday, Mac) → api/synchro
docs/parcours.md › P-23 — Tidy a map (Antor, GM; the admin for the limit) → cartes
docs/parcours.md › P-24 — Work the lore with an agent (Monsieur, with his agent, a session on the Mac) → assistant/mcp
docs/parcours.md › P-25 — Manage one's tokens (Léa, player; Antor, GM) → api/jetons
docs/parcours.md › P-26 — See who changed what, and undo a mistake (Antor, GM, the day after) → fiches/cles-historique
docs/parcours.md › P-27 — Read a system as a map (Antor, GM; Léa, Player — `kanevas-carte-rendu`) → carte-spatiale/rendu
docs/parcours.md › P-28 — Cross the galaxy (Antor, GM; Léa, Player — `kanevas-carte-rendu`) → carte-spatiale/rendu
docs/parcours.md › P-29 — Share a place (Léa, Player; Antor, GM — `kanevas-carte-rendu`) → carte-spatiale/rendu
docs/parcours.md › P-30 — Prepare and correct the map (Antor, GM; his script) → carte-spatiale/atlas
docs/parcours.md › The battle map (`kanevas-battlemap`) → battlemap/assets
docs/parcours.md › P-26 — Fill a library in the universe's style (Antor, GM, Sunday evening, office) → battlemap/assets
docs/parcours.md › P-27 — Compose a map (Antor, GM; the assistant) → battlemap/editeur
docs/parcours.md › P-28 — Play at the table (Antor, GM; the table display; Léa and Roxane at the table) → battlemap/jeu
docs/parcours.md › P-29 — Play remotely (Antor, GM; Léa and Roxane, each at home) → battlemap/jeu
docs/parcours.md › Out of scope → socle/acces (ventilé par élément (partie 2))
docs/parcours.md › P-26 — Hide a system and its elements (Antor, GM; Léa, Player) → carte-spatiale/galaxie-ecriture
docs/parcours.md › Out of scope of `kanevas-carte-spatiale` → retiré (différé)
docs/parcours.md › Out of scope of `kanevas-carte-rendu` → retiré (différé)
docs/parcours.md › Decided by Monsieur (2026-11-23, review of the framing) → retiré (historique)
docs/parcours.md › Cross-check of the `kanevas-import` scoping → api/import
docs/parcours.md › Cross-check of the `kanevas-outils` scoping → outils/cadre
docs/parcours.md › The battle map by token (`kanevas-battlemap-api`) → battlemap/api
docs/parcours.md › Cross-check of the `kanevas-battlemap` framing → battlemap/cadre
docs/parcours.md › Cross-check of the `kanevas-carte-spatiale` scoping → carte-spatiale/galaxie
docs/parcours.md › Framing of `kanevas-systemes-jeu` (2026-11-22) → systemes-jeu/systemes
docs/parcours.md › `kanevas-suggestion-comptes` — suggesting accounts where one is added by identifier → socle/acces
docs/parcours.md › P-27 — One pistol, four universes (Antor, GM of four universes on Stars Without Number; the admin once) → systemes-jeu/surcharge
docs/parcours.md › P-28 — A key reads and writes a system (Monsieur, with his agent) → systemes-jeu/api
docs/parcours.md › Framing of `kanevas-sons` (2026-11-27) → sons/bibliotheque
docs/parcours.md › P-30 — The GM builds and classifies a library (GM, system's GM) → sons/bibliotheque
docs/parcours.md › P-31 — The GM imports from the global library (GM) → sons/bibliotheque
docs/parcours.md › P-32 — The GM prepares a scene (GM, agent) → sons/sections
docs/parcours.md › P-33 — The GM plays the session (GM) → sons/table
docs/parcours.md › P-34 — A player hears what is opened to him (player) → sons/table
docs/parcours.md › P-35 — The admin keeps tags and purges (instance admin) → sons/administration
docs/parcours.md › P-36 — An agent or a script deposits and places sounds (token, MCP) → sons/bibliotheque
docs/parcours.md › Out of scope of `kanevas-sons` → retiré (différé)
docs/parcours.md › `kanevas-systemes-jeu-surcharge` — the steps of P-27 it builds (2026-11-22) → systemes-jeu/surcharge
docs/parcours.md › `kanevas-agentique` — the library of agentic elements (framing, 2026-11-28) → assistant/agentique
docs/parcours.md › P-37 — Add a skill from eneria and open it to two universes (administrator, on a laptop, with Claude Code and the MCP door) → assistant/agentique
docs/parcours.md › P-38 — The assistant uses what is active (GM, Friday evening, at a desk) → assistant/agentique
docs/parcours.md › P-39 — Read the library and meet a delivered element (administrator) → assistant/agentique
docs/parcours.md › `kanevas-agentique` — out of scope → retiré (différé)
docs/parcours.md › P-42 — Add someone without remembering their identifier (Antor, GM; the admin; the system's GM) → socle/acces
docs/parcours.md › Framing of `kanevas-espace-systeme` (2026-11-29, reopened 2026-12-02) → systemes-jeu/espace-systeme
docs/parcours.md › P-40 — Walk a game system (GM of the system, reader, admin) → systemes-jeu/espace-systeme
docs/parcours.md › P-41 — Follow what scripts wrote on a system (GM of the system) → systemes-jeu/espace-systeme
docs/parcours.md › Out of scope of `kanevas-espace-systeme` → retiré (différé)
docs/ecrans.md › Format → socle/interface
docs/ecrans.md › Navigation → socle/interface
docs/ecrans.md › Inventory → socle/interface (ventilé par élément (partie 2))
docs/ecrans.md › Roles × screens × actions → socle/interface (ventilé par élément (partie 2))
docs/ecrans.md › States → socle/interface (ventilé par élément (partie 2))
docs/ecrans.md › Screen details for `kanevas-premiere-fiche` → fiches/fiche
docs/ecrans.md › Session and sign-in → socle/acces
docs/ecrans.md › Sidebar → socle/interface
docs/ecrans.md › E-1 Home → socle/acces
docs/ecrans.md › E-2 Create a universe → socle/acces
docs/ecrans.md › E-3 Universe overview → fiches/fiche
docs/ecrans.md › E-4 Members (GM) → socle/acces
docs/ecrans.md › E-8 Sheet list → fiches/fiche
docs/ecrans.md › E-9 Sheet → fiches/fiche
docs/ecrans.md › Slice completion → retiré (historique)
docs/ecrans.md › Screen details for `kanevas-recours-admin` → socle/acces
docs/ecrans.md › Sidebar: the « Administration » entry → socle/acces
docs/ecrans.md › E-5 Administration → socle/acces
docs/ecrans.md › Completion of `kanevas-recours-admin` → retiré (historique)
docs/ecrans.md › Screen details for `kanevas-systemes` → systemes-jeu/systemes
docs/ecrans.md › E-14 Universe settings (GM) → socle/acces
docs/ecrans.md › E-15 Game system → systemes-jeu/systemes
docs/ecrans.md › E-3's « Système de jeu » block → systemes-jeu/systemes
docs/ecrans.md › Completion of `kanevas-systemes` → retiré (historique)
docs/ecrans.md › Screen details for `kanevas-relier-chercher` → fiches/relations (2 occurrences)
docs/ecrans.md › E-8 — search within a type → fiches/relations
docs/ecrans.md › E-9 — the « Relations » block → fiches/relations
docs/ecrans.md › Completion of `kanevas-relier-chercher` → retiré (historique)
docs/ecrans.md › Screen details for `kanevas-suivi` → aventures/suivi
docs/ecrans.md › E-13 Session reports → aventures/suivi
docs/ecrans.md › E-3 blocks (`kanevas-suivi`) → aventures/suivi
docs/ecrans.md › Screen details for `kanevas-fichiers` → mediatheque/fichiers
docs/ecrans.md › E-9 — the « Pièces jointes » block → mediatheque/fichiers
docs/ecrans.md › Closure of `kanevas-fichiers` → retiré (historique)
docs/ecrans.md › Closure of `kanevas-relier-chercher` → retiré (historique)
docs/ecrans.md › Screen details for `kanevas-assistant-membre` → assistant/membre
docs/ecrans.md › E-12 Assistant → assistant/membre
docs/ecrans.md › Closure of `kanevas-assistant-membre` → retiré (historique)
docs/ecrans.md › Screen details for `kanevas-images` → mediatheque/images
docs/ecrans.md › « Image attachée » block (E-12) → mediatheque/images
docs/ecrans.md › Closure of `kanevas-images` → retiré (historique)
docs/ecrans.md › Details for `kanevas-refonte-visuelle` → socle/interface
docs/ecrans.md › Screen details for `kanevas-illustrations` (illustrations; game systems outside universes) → mediatheque/illustrations
docs/ecrans.md › E-8 — the card grid → mediatheque/illustrations
docs/ecrans.md › E-9 — the illustration in the header → mediatheque/illustrations
docs/ecrans.md › Who sees what → mediatheque/illustrations
docs/ecrans.md › Criteria → mediatheque/illustrations (occurrences : L1420 mediatheque/illustrations ; L4101 outils/sections-gerees ; L5688 carte-spatiale/rendu)
docs/ecrans.md › Game systems, outside universes → systemes-jeu/systemes
docs/ecrans.md › E-1 as cards → mediatheque/illustrations
docs/ecrans.md › Stub seed data → socle/exploitation
docs/ecrans.md › Closure of `kanevas-illustrations` → retiré (historique)
docs/ecrans.md › Screen details for `kanevas-monde` → assistant/propositions
docs/ecrans.md › « Mise à jour proposée » block → assistant/propositions
docs/ecrans.md › Closure of `kanevas-monde` → retiré (historique)
docs/ecrans.md › Mockups → socle/interface (occurrences : L1811 socle/interface ; L4564 fiches/relations)
docs/ecrans.md › Screen details for `kanevas-cartes-graphes` → cartes
docs/ecrans.md › E-10 Maps → cartes
docs/ecrans.md › E-11 Map → cartes
docs/ecrans.md › E-3 — the « Cartes visibles » block → cartes
docs/ecrans.md › Closure of `kanevas-cartes-graphes` → retiré (historique)
docs/ecrans.md › Screen details for `kanevas-import` (scope) → api/import
docs/ecrans.md › Markdown, wherever long text is written → fiches/contenu
docs/ecrans.md › Image size and placement in a text (`kanevas-taille-images`, B-taille-1, AD-taille-1, E-taille-1) → mediatheque/images
docs/ecrans.md › Markdown — what `kanevas-import-markdown` builds (E-9, E-7, E-15, E-12) → fiches/contenu
docs/ecrans.md › `[[…]]` links — what `kanevas-import-liens` builds → fiches/contenu
docs/ecrans.md › E-9 Sheet — what `kanevas-import` changes → fiches/fiche
docs/ecrans.md › What `kanevas-import-tenir` builds (E-9 title and deletion, E-14 « Supprimer l'univers ») → fiches/fiche
docs/ecrans.md › The GM block — what `kanevas-import-secrets` builds (E-9, E-12, import) → fiches/contenu
docs/ecrans.md › E-19 Media library → mediatheque/fichiers
docs/ecrans.md › E-8 Sheet list — the tree → fiches/hierarchie
docs/ecrans.md › What `kanevas-import-arbre` builds (E-8 tree, E-9 breadcrumb, « Contient », « Déplacer sous… ») → fiches/hierarchie
docs/ecrans.md › Ce que `kanevas-deplacer-arborescence` construit (« Déplacer sous… » of E-9) → fiches/hierarchie
docs/ecrans.md › E-17 Search → fiches/recherche
docs/ecrans.md › Search — what `kanevas-import-recherche` builds → fiches/recherche
docs/ecrans.md › E-18 API access (GM) → api/jetons
docs/ecrans.md › E-14 and E-15 — « Types de fiche » → fiches/types
docs/ecrans.md › E-7, E-13, E-5 → aventures/suivi
docs/ecrans.md › Closure of `kanevas-import` (scope) → retiré (historique)
docs/ecrans.md › Screen details for `kanevas-import-jeton-assistant` → assistant/jeton
docs/ecrans.md › Screen details for `kanevas-connexion-codex` → mediatheque/moteur-image
docs/ecrans.md › Screen details for `kanevas-outils` (scope) → outils/cadre
docs/ecrans.md › What a tool brings to the interface → outils/cadre
docs/ecrans.md › E-20 — Tools (E-14 and E-15 tab) → outils/cadre
docs/ecrans.md › E-21 — Galaxy map → carte-spatiale/galaxie
docs/ecrans.md › E-22 — Ship designer → vaisseaux/atelier
docs/ecrans.md › What `kanevas-outils-retrait` builds (E-20 deletion dialog) → outils/retrait
docs/ecrans.md › « Supprimer les données de l'outil… » (structuring screen: a dialog from the card's foot) → outils/retrait
docs/ecrans.md › What `kanevas-outils-catalogue` builds (E-20 catalogue block, E-18 scope) → outils/catalogue
docs/ecrans.md › The catalogue block of a tool's card (E-20, both tabs) → outils/catalogue
docs/ecrans.md › The import dialog (structuring screen) → outils/catalogue
docs/ecrans.md › « Voir les éléments » (structuring screen: a panel under the card) → outils/catalogue
docs/ecrans.md › E-18 — the scope of a token and tool batches → outils/catalogue
docs/ecrans.md › Roles, made explicit for the catalogue → outils/catalogue
docs/ecrans.md › Journey → outils/catalogue
docs/ecrans.md › Screen details for `kanevas-outils-sections-gerees` → outils/sections-gerees
docs/ecrans.md › E-9 — a managed section → outils/sections-gerees
docs/ecrans.md › E-12 — a proposal that recalculates → outils/sections-gerees
docs/ecrans.md › Screen details for `kanevas-scenarios` → aventures/scenarios
docs/ecrans.md › E-8 — the « Aventures » list → aventures/scenarios
docs/ecrans.md › E-9 — an adventure's sheet → aventures/scenarios
docs/ecrans.md › E-3, E-13, E-12 and E-17 → aventures/scenarios
docs/ecrans.md › Mockup → aventures/scenarios
docs/ecrans.md › Closure → retiré (historique) (3 occurrences)
docs/ecrans.md › Screen details for `kanevas-fiches-liees` → fiches/relations
docs/ecrans.md › The natures (AD-136) → fiches/relations
docs/ecrans.md › E-9 — « Relier à une fiche », with a nature → fiches/relations
docs/ecrans.md › E-9 — the block « Fiches liées » (B-64, AD-131) → fiches/relations
docs/ecrans.md › E-17 — the advanced search (B-65, AD-130) → fiches/relations
docs/ecrans.md › E-8, E-9, E-17 — the « gone » mark (B-67, AD-132) → fiches/relations
docs/ecrans.md › E-11 and « Mentionnée dans » (B-69) → fiches/relations
docs/ecrans.md › Screen details for `kanevas-battlemap` (scope) → battlemap/assets
docs/ecrans.md › E-25 — Asset library → battlemap/assets
docs/ecrans.md › E-26 — Art direction → battlemap/assets
docs/ecrans.md › E-25 / E-26 — detail of `kanevas-battlemap-assets` (owner of both screens) → battlemap/assets
docs/ecrans.md › E-27 — Asset generation → battlemap/generation
docs/ecrans.md › E-27 — detail of `kanevas-battlemap-generation` (owner of the screen) → battlemap/generation
docs/ecrans.md › E-28 — Map editor → battlemap/editeur
docs/ecrans.md › E-28 — detail of `kanevas-battlemap-editeur` (owner) → battlemap/editeur
docs/ecrans.md › E-29 — Play → battlemap/jeu
docs/ecrans.md › E-30 — Table display → battlemap/jeu
docs/ecrans.md › E-29 / E-30 — detail of `kanevas-battlemap-table` (owner of E-29 and E-30) → battlemap/jeu
docs/ecrans.md › E-29 player / E-20 — detail of `kanevas-battlemap-distance` (adds to E-29; E-20 morceau) → battlemap/jeu
docs/ecrans.md › E-12, E-26, E-27, E-28 — detail of `kanevas-battlemap-assistant` → battlemap/editeur
docs/ecrans.md › Screen details for `kanevas-carte-spatiale` (scope) → carte-spatiale/systeme
docs/ecrans.md › Information architecture → carte-spatiale/systeme (occurrences : L4782 carte-spatiale/systeme ; L5479 carte-spatiale/rendu)
docs/ecrans.md › Roles × screens → carte-spatiale/systeme (occurrences : L4828 carte-spatiale/systeme ; L5667 carte-spatiale/rendu)
docs/ecrans.md › E-23 — System map → carte-spatiale/systeme
docs/ecrans.md › E-23 — elements (`kanevas-carte-spatiale-elements`, B-96, P-22.4, P-22.5, P-26) → carte-spatiale/elements
docs/ecrans.md › E-24 — Generator settings → carte-spatiale/reglages
docs/ecrans.md › E-9 — what changes → carte-spatiale/liens
docs/ecrans.md › E-21 — what changes → carte-spatiale/galaxie
docs/ecrans.md › E-21 — hiding a system (`kanevas-carte-spatiale-masquer`, B-97, P-26) → carte-spatiale/galaxie-ecriture
docs/ecrans.md › Closing → retiré (historique)
docs/ecrans.md › Screens of `kanevas-synchro` (framing, 2026-11-01) → api/synchro
docs/ecrans.md › E-11 Carte — text and attached sheet → cartes
docs/ecrans.md › E-9 Fiche — the block « Cartes » → cartes
docs/ecrans.md › E-5 Administration — the panel « Limites » → socle/acces
docs/ecrans.md › E-18 Accès par API — the batch report → api/import
docs/ecrans.md › Components of the maps slice (`kanevas-synchro-cartes`, verdict of the design-system keeper) → cartes
docs/ecrans.md › Cross-check → retiré (historique)
docs/ecrans.md › E-23 Mes jetons d'API (every account) — `kanevas-synchro` → api/jetons
docs/ecrans.md › E-18 Accès par API — batches only (`kanevas-synchro`) → api/jetons
docs/ecrans.md › E-5 Administration — the panel « Jetons d'API » (`kanevas-synchro`) → api/jetons
docs/ecrans.md › E-24 Historique de l'univers (GM) — `kanevas-synchro` → fiches/cles-historique
docs/ecrans.md › E-9 Fiche — key and history (`kanevas-synchro`) → fiches/cles-historique
docs/ecrans.md › E-14 Paramètres de l'univers — its identifier (`kanevas-synchro`) → fiches/cles-historique
docs/ecrans.md › Cross-check (extension) → retiré (historique)
docs/ecrans.md › What `kanevas-synchro-cles` builds (E-9 key, E-14 identifier, addresses) → fiches/cles-historique
docs/ecrans.md › Screen details for `kanevas-carte-rendu` → carte-spatiale/rendu
docs/ecrans.md › Modes (B-121) → carte-spatiale/rendu-modes
docs/ecrans.md › The modes in detail (`kanevas-carte-rendu-modes`, B-121, P-28, P-30; AD-modes-1 to 4) → carte-spatiale/rendu-modes
docs/ecrans.md › What the atlas format adds to the drawing of E-23 (`kanevas-carte-rendu-atlas-format`, B-122, B-115) → carte-spatiale/rendu
docs/ecrans.md › The sky of a system (`kanevas-carte-rendu-habillage-ciel`, B-115, P-27; E-23) → carte-spatiale/rendu-ciel
docs/ecrans.md › Previews and navigation (B-119) → carte-spatiale/rendu-formations
docs/ecrans.md › Illustration of a formation (`kanevas-carte-rendu-zones-illustrations`, B-119, P-27, E-23; AD-zones-illustrations-1) → carte-spatiale/rendu-formations
docs/ecrans.md › States (E-21 and E-23) → carte-spatiale/rendu
docs/ecrans.md › Full screen and floating controls (`kanevas-carte-rendu-plein-ecran`, B-120, P-27, P-28, P-29 of `kanevas-carte-rendu` — « Read a system as a map », « Cross the galaxy », « Share a place »; the battlemap's parcours reuse those numbers; AD-pleinecran-1, AD-pleinecran-2) → carte-spatiale/rendu-formations
docs/ecrans.md › `kanevas-systemes-jeu` — the system's elements as sheets (2026-11-22) → systemes-jeu/systemes
docs/ecrans.md › `kanevas-systemes-jeu-recherche` — pictogram and filter of the system's elements (2026-11-22) → systemes-jeu/recherche
docs/ecrans.md › E-23 (My API tokens) — the « Systèmes de jeu » block (`kanevas-systemes-jeu-api`, B-118, P-28, AD-155, AD-systemes-api-1 to 4) → systemes-jeu/api
docs/ecrans.md › E-9 — the adventure of a session report (`kanevas-cr-aventure`, B-cr-aventure-1 and 4) → aventures/suivi
docs/ecrans.md › Screen details for `kanevas-sons` (2026-11-27) → sons/bibliotheque
docs/ecrans.md › E-31 and E-32 on a system — detail (`kanevas-sons-systeme`, 2026-11-28) → sons/bibliotheque
docs/ecrans.md › E-36 Section sounds — detail (`kanevas-sons-sections`, 2026-11-28) → sons/sections
docs/ecrans.md › `kanevas-systemes-jeu-surcharge` — customise, go back, and the confirmations of a disappearing original (2026-11-22) → systemes-jeu/surcharge
docs/ecrans.md › Screen details for `kanevas-agentique` (framing, 2026-11-28) → assistant/agentique
docs/ecrans.md › E-23 and E-5 — the « Administrateur » token level (`kanevas-sons-administration`, not this epic) → api/jetons
docs/ecrans.md › E-39 Library of agentic elements (administrator) → assistant/agentique
docs/ecrans.md › `kanevas-espace-systeme` — E-15 walked like a universe (2026-11-29, reopened 2026-12-02) → systemes-jeu/espace-systeme
docs/ecrans.md › E-41 — « Vos univers » of a system (any account with a role in an attached universe) → systemes-jeu/espace-systeme
docs/ecrans.md › E-40 — « Accès par API » of a system (GM of the system) → systemes-jeu/espace-systeme
docs/ecrans.md › Matrix (role × entry) of a system → systemes-jeu/espace-systeme
docs/ecrans.md › `kanevas-espace-systeme-barre` — detail of the slice (E-15 walked like a universe) → systemes-jeu/espace-systeme
docs/ecrans.md › E-5 Administration — the panels « Tags de sons » (E-37) and « Purge des sons » (E-38) (`kanevas-sons-administration`) → sons/administration
docs/ecrans.md › What `kanevas-sons-table` builds of E-35 (and the table half of E-34) → sons/table
docs/donnees.md › Entities → socle/donnees (ventilé par élément (partie 2))
docs/donnees.md › Assistant (`kanevas-assistant-membre`) → assistant/membre
docs/donnees.md › Update proposals (`kanevas-monde`) → assistant/propositions
docs/donnees.md › Migration 0001 (`kanevas-premiere-fiche`) → fiches/fiche
docs/donnees.md › `kanevas-recours-admin`: no migration → socle/acces
docs/donnees.md › Migration `kanevas-systemes` → systemes-jeu/systemes
docs/donnees.md › Migration `kanevas-suivi` (number assigned at merge, AD-51: the next after 0002) → aventures/suivi
docs/donnees.md › `kanevas-images`: no migration → mediatheque/images
docs/donnees.md › Permission rules, one sentence each → socle/donnees (ventilé par élément (partie 2))
docs/donnees.md › Migration `kanevas-relier-chercher` (`0005-relier-chercher.sql`, reassigned at merge after 0004, AD-51) → fiches/relations
docs/donnees.md › Evolution → retiré (historique)
docs/donnees.md › Migration `kanevas-fichiers` (number assigned at merge, AD-51: the next after 0003) → mediatheque/fichiers
docs/donnees.md › Migration `kanevas-cartes-graphes` (`0007-cartes.sql`, final number, AD-51) → cartes
docs/donnees.md › Migration `kanevas-illustrations` (number assigned at merge, AD-51) → mediatheque/illustrations
docs/donnees.md › `kanevas-import` scope: the model → api/import
docs/donnees.md › Conceptual → api/import (occurrences : L376 api/import ; L666 outils/cadre ; L1193 assistant/agentique)
docs/donnees.md › Logical → api/import (occurrences : L427 api/import ; L702 outils/cadre ; L1197 assistant/agentique)
docs/donnees.md › Physical → api/import (occurrences : L512 api/import ; L757 outils/cadre ; L1210 assistant/agentique)
docs/donnees.md › Migration plan → retiré (plan) (2 occurrences)
docs/donnees.md › `kanevas-scenarios` scope: the model → aventures/scenarios
docs/donnees.md › `kanevas-fiches-liees` scope: the model → fiches/relations
docs/donnees.md › `kanevas-outils` scope: the model → outils/cadre
docs/donnees.md › `kanevas-battlemap` — data → battlemap/cadre
docs/donnees.md › Framing of `kanevas-synchro` (2026-11-01): the model → fiches/cles-historique
docs/donnees.md › Extension of `kanevas-synchro` (2026-11-01): tokens, keys, history → api/jetons
docs/donnees.md › `kanevas-carte-rendu` scope: the model → carte-spatiale/rendu
docs/donnees.md › `kanevas-systemes-jeu` scope: the model (2026-11-22) → systemes-jeu/systemes
docs/donnees.md › `jetons_systemes` (`kanevas-systemes-jeu-api`, AD-155, AD-systemes-api-3 and 4) → systemes-jeu/api
docs/donnees.md › `kanevas-cr-aventure` scope: the model → aventures/suivi
docs/donnees.md › `kanevas-sons` scope: the sound library (2026-11-27; migration 0060 for the first slice, the following ones numbered when each slice merges, AD-51) → sons/bibliotheque
docs/donnees.md › Migration `kanevas-sons-administration` → sons/administration
docs/donnees.md › `kanevas-systemes-jeu-surcharge`: the customisation (2026-11-22) → systemes-jeu/surcharge
docs/donnees.md › `kanevas-agentique` scope: the model (framing, 2026-11-28) → assistant/agentique
docs/donnees.md › `kanevas-espace-systeme` (2026-11-29, reopened 2026-12-02) → systemes-jeu/espace-systeme
docs/mcp.md › Address, transport, guard → assistant/mcp
docs/mcp.md › Tools → assistant/mcp
docs/mcp.md › The agentic library (administrator token) → assistant/mcp
docs/mcp.md › Fingerprints (precondition of a write) → assistant/mcp
docs/mcp.md › Refusals → assistant/mcp
docs/mcp.md › History → assistant/mcp
docs/mcp.md › Try it in stub mode → assistant/mcp
docs/mcp.md › The map tools, by hand (stub server) → assistant/mcp
docs/mcp.md › The system's elements, by hand (stub server) → assistant/mcp
docs/vaisseaux-regles.md › 1. Hulls → vaisseaux/regles
docs/vaisseaux-regles.md › 2. Fittings (aménagements) — the generic rules → vaisseaux/regles
docs/vaisseaux-regles.md › 2.1 Fittings with numbers that the book computes from the design → vaisseaux/regles
docs/vaisseaux-regles.md › 3. Defences → vaisseaux/regles
docs/vaisseaux-regles.md › 4. Weapons → vaisseaux/regles
docs/vaisseaux-regles.md › 5. Crew, running costs, build time → vaisseaux/regles
docs/vaisseaux-regles.md › 6. Modifications (« mods ») → vaisseaux/regles
docs/vaisseaux-regles.md › 7. What the designer does not carry, and why → vaisseaux/regles
docs/vaisseaux-regles.md › 8. The revised model, in one view → vaisseaux/regles
docs/vaisseaux-regles.md › 9. The gaps of the first conversion: why each escaped, and what covers it now → retiré (historique)
docs/vaisseaux-regles.md › 10. The inventory, component by component (104 components) → vaisseaux/inventaire
docs/vaisseaux-regles.md › 10.1 Hulls (12) → vaisseaux/inventaire
docs/vaisseaux-regles.md › 10.2 Drives (6) → vaisseaux/inventaire
docs/vaisseaux-regles.md › 10.3 Fittings (40) → vaisseaux/inventaire
docs/vaisseaux-regles.md › 10.4 Defences (9) → vaisseaux/inventaire
docs/vaisseaux-regles.md › 10.5 Weapons (19) → vaisseaux/inventaire
docs/vaisseaux-regles.md › 10.6 Modifications (18) → vaisseaux/inventaire
docs/vaisseaux-regles.md › 10.7 What the walk found beyond the ledger of §§ 1 to 6 → vaisseaux/inventaire
docs/vaisseaux-regles.md › 11. Method of the inventory → retiré (historique)
docs/vaisseaux-regles.md › 12. The fields of the real data, table by table → vaisseaux/inventaire
docs/vaisseaux-regles.md › 12.1 Hulls (12 rows) → `swn_catalogue_coques` → vaisseaux/inventaire
docs/vaisseaux-regles.md › 12.2 Drives (6 rows) → `swn_catalogue_moteurs` → vaisseaux/inventaire
docs/vaisseaux-regles.md › 12.3 Fittings (40 rows) → `swn_catalogue_amenagements` → vaisseaux/inventaire
docs/vaisseaux-regles.md › 12.4 Defences (9 rows) → `swn_catalogue_defenses` → vaisseaux/inventaire
docs/vaisseaux-regles.md › 12.5 Weapons (19 rows) → `swn_catalogue_armes` → vaisseaux/inventaire
docs/vaisseaux-regles.md › 12.6 Mods (18 rows) → `swn_catalogue_modifications` → vaisseaux/inventaire
docs/vaisseaux-regles.md › 12.7 Examples (10 rows) and campaign ships (4 rows) → `swn_catalogue_exemples` and the sheets → vaisseaux/inventaire
docs/vaisseaux-regles.md › 13. Replay of the ten examples (step 5) → retiré (historique)
docs/vaisseaux-regles.md › 13.1 Replay of the four campaign ships → retiré (historique)
docs/vaisseaux-regles.md › 13.2 Zones and galaxy → retiré (historique)
docs/battlemap-moteur-image.md › Result → battlemap/generation
docs/battlemap-moteur-image.md › Consequences → battlemap/generation

## 2. Identifiants

AD-1 → socle — ADR : docs/adr/ad-1-nothing-from-adestia-s-engine-to-store.md
AD-2 → socle — ADR : docs/adr/ad-2-a-single-path-to-data.md
AD-3 → socle — ADR : docs/adr/ad-3-everything-in-typescript-on-node.md
AD-4 → socle — ADR : docs/adr/ad-4-every-http-route-in-the-single-fastify.md
AD-5 → socle — ADR : docs/adr/ad-5-all-structured-data-in-the-single-sqlite.md
AD-6 → fiches — ADR : docs/adr/ad-6-a-sheet-type-is-a-versioned-payload.md
AD-7 → mediatheque — ADR : docs/adr/ad-7-attachments.md
AD-8 → fiches — ADR : docs/adr/ad-8-full-text-search.md
AD-9 → socle — ADR : docs/adr/ad-9-authelia-says-who.md
AD-10 → socle — ADR : docs/adr/ad-10-new-repository.md
AD-11 → systemes-jeu — ADR : docs/adr/ad-11-game-system.md
AD-12 → fiches — ADR : docs/adr/ad-12-replaced-by-ad-18-and-ad-19.md
AD-13 → socle — ADR : docs/adr/ad-13-account-created-on-first-authentication.md
AD-14 → socle — ADR : docs/adr/ad-14-migrations.md
AD-15 → socle — ADR : docs/adr/ad-15-every-route-guarded-by-the-session.md
AD-16 → socle — ADR : docs/adr/ad-16-a-single-frontend-router-react-router.md
AD-17 → fiches — ADR : docs/adr/ad-17-empty-v1-payload-for-all-types-except.md
AD-18 → fiches — ADR : docs/adr/ad-18-the-gm-reads-and-writes-every-section.md
AD-19 → fiches — ADR : docs/adr/ad-19-section-audience.md
AD-20 → fiches — ADR : docs/adr/ad-20-a-relation-is-carried-by-a-section.md
AD-21 → fiches — ADR : docs/adr/ad-21-the-search-index-is-maintained-by-sqlite.md
AD-22 → fiches — ADR : docs/adr/ad-22-a-sheet-with-no-readable-section-returns.md
AD-23 → systemes-jeu — ADR : docs/adr/ad-23-systeme-jeu-without-a-universe.md
AD-24 → systemes-jeu — ADR : docs/adr/ad-24-templates.md
AD-25 → systemes-jeu — ADR : docs/adr/ad-25-reference-data.md
AD-26 → assistant — ADR : docs/adr/ad-26-the-agent-s-tool-catalogue-is-selected.md
AD-27 → assistant — ADR : docs/adr/ad-27-agent-tools-compose-service-functions-in-process.md
AD-28 → assistant — ADR : docs/adr/ad-28-no-conversation-stored.md
AD-29 → aventures — ADR : docs/adr/ad-29-campaigns-and-scenarios.md
AD-30 → aventures — ADR : docs/adr/ad-30-the-campaign-list-never-carries-scenarios.md
AD-31 → aventures — ADR : docs/adr/ad-31-creating-a-campaign-or-scenario-through-the.md
AD-32 → fiches — ADR : docs/adr/ad-32-withdrawn-replaced-by-ad-52.md
AD-33 → aventures — ADR : docs/adr/ad-33-a-session-report-is-created-through-a.md
AD-34 → aventures — ADR : docs/adr/ad-34-a-campaign-s-report-list-rechecks-each.md
AD-35 → mediatheque — ADR : docs/adr/ad-35-filename-on-disk.md
AD-36 → mediatheque — ADR : docs/adr/ad-36-attachment-guard.md
AD-37 → mediatheque — ADR : docs/adr/ad-37-streamed-attachments.md
AD-38 → cartes — ADR : docs/adr/ad-38-a-map-element-is-returned-only-if.md
AD-39 → socle — ADR : docs/adr/ad-39-a-gm-s-player-mode-can-only.md
AD-40 → cartes — ADR : docs/adr/ad-40-a-map-background-is-an-image-uploaded.md
AD-41 → cartes — ADR : docs/adr/ad-41-graph-links-are-derived-from-relations-on.md
AD-42 → cartes — ADR : docs/adr/ad-42-graph-layout-is-computed-in-the-browser.md
AD-43 → cartes — ADR : docs/adr/ad-43-token-and-node.md
AD-44 → mediatheque — ADR : docs/adr/ad-44-the-image-tool-checks-write-permission-before.md
AD-45 → mediatheque — ADR : docs/adr/ad-45-image-generation-behind-a-port.md
AD-46 → aventures — ADR : docs/adr/ad-46-preparation-tasks.md
AD-47 → aventures — ADR : docs/adr/ad-47-tasks-gm-guard-evaluated-on-the-campaign.md
AD-48 → assistant — ADR : docs/adr/ad-48-the-agent-proposes-an-update-never-writes.md
AD-49 → assistant — ADR : docs/adr/ad-49-a-proposal-belongs-to-its-requester-is.md
AD-50 → mediatheque — ADR : docs/adr/ad-50-codex-adapter.md
AD-51 → socle — ADR : docs/adr/ad-51-a-migration-gets-its-number-when-its.md
AD-52 → fiches — ADR : docs/adr/ad-52-the-sheets-table-knows-its-seven-types.md
AD-53 → socle — ADR : docs/adr/ad-53-every-action-a-human-initiates-has-a.md
AD-54 → assistant — ADR : docs/adr/ad-54-the-assistant-accesses-the-model-through-monsieur.md
AD-55 → socle — ADR : docs/adr/ad-55-stub-mode.md
AD-56 → socle — ADR : docs/adr/ad-56-session.md
AD-57 → socle — ADR : docs/adr/ad-57-frontend.md
AD-58 → fiches — ADR : docs/adr/ad-58-section-content-as-plain-text.md
AD-59 → fiches — ADR : docs/adr/ad-59-concurrent-section-writes.md
AD-60 → aventures — ADR : docs/adr/ad-60-several-campaigns-in-the-same-universe-may.md
AD-61 → aventures — ADR : docs/adr/ad-61-creating-a-session-report.md
AD-62 → aventures — ADR : docs/adr/ad-62-concurrent-scenario-writes.md
AD-63 → fiches — ADR : docs/adr/ad-63-search-is-the-list-plus-a-condition.md
AD-64 → fiches — ADR : docs/adr/ad-64-a-relation-is-read-under-two-guards.md
AD-65 → mediatheque — ADR : docs/adr/ad-65-file-storage-and-upload.md
AD-66 → mediatheque — ADR : docs/adr/ad-66-what-is-served-and-how.md
AD-67 → mediatheque — ADR : docs/adr/ad-67-no-attachment-list-route.md
AD-68 → cartes — ADR : docs/adr/ad-68-a-map-is-read-through-a-single.md
AD-69 → cartes — ADR : docs/adr/ad-69-a-map-background.md
AD-70 → cartes — ADR : docs/adr/ad-70-token-position.md
AD-71 → cartes — ADR : docs/adr/ad-71-graph-layout.md
AD-72 → cartes — ADR : docs/adr/ad-72-limits.md
AD-73 → assistant — ADR : docs/adr/ad-73-the-agent-is-an-agenttransport-port-separate.md
AD-74 → assistant — ADR : docs/adr/ad-74-two-catalogues-selected-by-the-server.md
AD-75 → assistant — ADR : docs/adr/ad-75-one-request-one-response.md
AD-76 → assistant — ADR : docs/adr/ad-76-what-the-agent-wrote-is-stated.md
AD-77 → assistant — ADR : docs/adr/ad-77-without-a-token-the-assistant-is-unavailable.md
AD-78 → assistant — ADR : docs/adr/ad-78-the-assistant-stub-is-an-ordered-keyword.md
AD-79 → assistant — ADR : docs/adr/ad-79-a-proposal-is-one-row-belonging-only.md
AD-80 → assistant — ADR : docs/adr/ad-80-proposer-mise-a-jour-is-a-tool.md
AD-81 → assistant — ADR : docs/adr/ad-81-applying-is-a-route-a-gm-action.md
AD-82 → assistant — ADR : docs/adr/ad-82-the-block-rereads-from-the-server.md
AD-83 → systemes-jeu — ADR : docs/adr/ad-83-game-system-and-attachment.md
AD-84 → systemes-jeu — ADR : docs/adr/ad-84-a-system-reveals-nothing-about-neighbouring-universes.md
AD-85 → systemes-jeu — ADR : docs/adr/ad-85-templates.md
AD-86 → socle — ADR : docs/adr/ad-86-instance-admin.md
AD-87 → socle — ADR : docs/adr/ad-87-instance-routes.md
AD-88 → mediatheque — ADR : docs/adr/ad-88-generateurimage-port.md
AD-89 → mediatheque — ADR : docs/adr/ad-89-the-generer-image-tool.md
AD-90 → mediatheque — ADR : docs/adr/ad-90-codex-adapter.md
AD-91 → fiches — ADR : docs/adr/ad-91-server-side-section-content-ceiling.md
AD-92 → socle — ADR : docs/adr/ad-92-bundled-fonts-and-icons.md
AD-93 → mediatheque — ADR : docs/adr/ad-93-a-sheet-s-illustration.md
AD-94 → systemes-jeu — ADR : docs/adr/ad-94-the-game-system-a-separate-dimension.md
AD-95 → fiches — ADR : docs/adr/ad-95-content-is-markdown-rendered-on-the-server.md
AD-96 → fiches — ADR : docs/adr/ad-96-a-content-view-per-reader.md
AD-97 → fiches — ADR : docs/adr/ad-97-double-bracket-links.md
AD-98 → fiches — ADR : docs/adr/ad-98-the-gm-block-in-text.md
AD-99 → fiches — ADR : docs/adr/ad-99-sheet-hierarchy.md
AD-100 → fiches — ADR : docs/adr/ad-100-incoming-links.md
AD-101 → fiches — ADR : docs/adr/ad-101-search-across-all-types-aliases-and-labels.md
AD-102 → fiches — ADR : docs/adr/ad-102-sheet-types.md
AD-103 → api — ADR : docs/adr/ad-103-the-export-and-mcp.md
AD-104 → api — ADR : docs/adr/ad-104-the-import-api-generic-and-idempotent.md
AD-105 → fiches — ADR : docs/adr/ad-105-deleting-a-sheet-deleting-a-universe.md
AD-106 → fiches — ADR : docs/adr/ad-106-ceiling-for-all-markdown-text.md
AD-107 → aventures — ADR : docs/adr/ad-107-the-original-date.md
AD-108 → mediatheque — ADR : docs/adr/ad-108-an-image-within-text-is-an-attachment.md
AD-109 → assistant — ADR : docs/adr/ad-109-the-assistant-token-set-through-administration.md
AD-110 → fiches — ADR : docs/adr/ad-110-subtype-free-text-and-specific-to-the.md
AD-111 → mediatheque — ADR : docs/adr/ad-111-the-media-library.md
AD-112 → assistant — ADR : docs/adr/ad-112-the-assistant-token.md
AD-113 → fiches — ADR : docs/adr/ad-113-markdown-rendering-preview-and-reading.md
AD-114 → fiches — ADR : docs/adr/ad-114-the-gm-block-clarified.md
AD-115 → fiches — ADR : docs/adr/ad-115-the-tree-in-practice.md
AD-116 → fiches — ADR : docs/adr/ad-116-links-grammar-rendering-by-target.md
AD-117 → mediatheque — ADR : docs/adr/ad-117-the-media-library.md
AD-118 → fiches — ADR : docs/adr/ad-118-the-contract-for-all-types-search-aliases.md
AD-119 → fiches — ADR : docs/adr/ad-119-deletion-in-practice.md
AD-120 → fiches — ADR : docs/adr/ad-120-types-in-practice.md
AD-121 → api — ADR : docs/adr/ad-121-campaigns-scenarios-session-reports-and-relations-through.md — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « A module registers through a single declaration » → outils (ARCHITECTURE.md L885)
AD-122 → aventures — ADR : docs/adr/ad-122-an-adventure-is-a-sheet.md — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « One interface contract per tool type » → outils (ARCHITECTURE.md L893)
AD-123 → aventures — ADR : docs/adr/ad-123-the-play-status-is-a-charge-of.md — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « Tool data lives in the database, in its module's tables, at two levels » → outils (ARCHITECTURE.md L900)
AD-124 → aventures — ADR : docs/adr/ad-124-blocks-of-the-sheet-by-type.md — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « A common API framework, routes specific to each module » → outils (ARCHITECTURE.md L912)
AD-125 → api — ADR : docs/adr/ad-125-the-import-pushes-adventures-through-the-sheets.md — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « Activation, visibility and settings resolve system → universe » → outils (ARCHITECTURE.md L920)
AD-126 → aventures — ADR : docs/adr/ad-126-the-assistant-creates-a-sheet-not-a.md — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « Tool permissions have two levels, enforced in services » → outils (ARCHITECTURE.md L927)
AD-127 → aventures — ADR : docs/adr/ad-127-one-migration-converts-the-suivi-then-drops.md — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « A section “managed by a tool” is a content lock, separate from the aut » → outils (ARCHITECTURE.md L933)
AD-128 → fiches — ADR : docs/adr/ad-128-a-sheet-is-created-whole.md — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « A source change rewrites nothing silently » → outils (ARCHITECTURE.md L941)
AD-129 → fiches — ADR : docs/adr/ad-129-deplacer-sous-walks-the-hierarchy.md — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « Editable tool data is protected like a section » → outils (ARCHITECTURE.md L946)
AD-130 → fiches — ADR : docs/adr/ad-130-the-search-knows-the-links-and-the.md — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « A catalogue is a transport JSON file; the database stores it » → outils (ARCHITECTURE.md L951)
AD-131 → fiches — ADR : docs/adr/ad-131-fiches-liees-is-a-block-of-the.md — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « Nothing from Éneria enters the public repository, including tests » → outils (ARCHITECTURE.md L957)
AD-132 → fiches — ADR : docs/adr/ad-132-gone-is-a-charge-of-the-sheet.md — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « The map is infinite: anonymous systems are computed server-side, in bl » → outils (ARCHITECTURE.md L963)
AD-133 → fiches — ADR : docs/adr/ad-133-famille-is-a-type-of-the-list.md — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « Tool code loads when used » → outils (ARCHITECTURE.md L970)
AD-134 → fiches — ADR : docs/adr/ad-134-the-import-carries-natures-qualifiers-families-and.md — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « A shareable link leads to a stored resource » → outils (ARCHITECTURE.md L975)
AD-135 → socle — ADR : docs/adr/ad-135-the-brand-files-are-public-static-files.md — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « Disabling hides; deleting is a separate action » → outils (ARCHITECTURE.md L980)
AD-136 → fiches — ADR : docs/adr/ad-136-a-relation-has-a-nature-from-the.md — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « A tool's capabilities for the assistant are neutral module tools » → outils (ARCHITECTURE.md L986)
AD-137 → outils — ADR : docs/adr/ad-137-two-modules-talk-through-their-functions-on.md
AD-138 → api — ADR : docs/adr/ad-138-kanevas-is-the-source-of-truth.md — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « Éneria's generator is the reference, ported, and proven on fixtures » → carte-spatiale (ARCHITECTURE.md L1865)
AD-139 → api — ADR : docs/adr/ad-139-the-fingerprint.md — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « One core, one binary, in the browser and on the server » → carte-spatiale (ARCHITECTURE.md L1868)
AD-140 → api — ADR : docs/adr/ad-140-the-precondition.md — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « The generator decides, the renderer draws » → carte-spatiale (ARCHITECTURE.md L1871)
AD-141 → api — ADR : docs/adr/ad-141-targeted-import-writes.md — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « A drawn interior is never stored; what is stored wins » → carte-spatiale (ARCHITECTURE.md L1874)
AD-142 → cartes — ADR : docs/adr/ad-142-maps-in-the-import-attached-to-a.md — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « Illustrations are a derived cache, served under the element's guard » → carte-spatiale (ARCHITECTURE.md L1877)
AD-143 → socle — ADR : docs/adr/ad-143-instance-settings.md — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « Two coordinate systems, converted in the core » → carte-spatiale (ARCHITECTURE.md L1880)
AD-144 → api — ADR : docs/adr/ad-144-a-token-per-account-reaching-chosen-universes.md — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « A link to a sheet is read under both guards » → carte-spatiale (ARCHITECTURE.md L1883)
AD-145 → assistant — ADR : docs/adr/ad-145-the-mcp-server.md — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « The atlas is the import format of a system » → carte-spatiale (ARCHITECTURE.md L1886)
AD-146 → fiches — ADR : docs/adr/ad-146-readable-keys-and-addresses.md — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « The agents tend the map through the catalogue, as the GM » → carte-spatiale (ARCHITECTURE.md L1889)
AD-147 → fiches — ADR : docs/adr/ad-147-change-date-and-history-by-triggers.md — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « Settings and aspects are the galaxy's, with the core's defaults » → carte-spatiale (ARCHITECTURE.md L1892)
AD-148 → api — ADR : docs/adr/ad-148-the-export.md — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « The algorithm is frozen per version; a galaxy keeps its own » → carte-spatiale (ARCHITECTURE.md L1895)
AD-149 → api — ADR : docs/adr/ad-149-the-token-api.md — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « (renderer) — The renderer redraws Éneria's families of bodies, more be » → carte-spatiale (ARCHITECTURE.md L1898)
AD-150 → carte-spatiale — ADR : docs/adr/ad-150-hiding-is-for-a-whole-system-or.md — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « One module, three tools » → battlemap (ARCHITECTURE.md L2332)
AD-151 → battlemap — ADR : docs/adr/ad-151-an-asset-is-a-library-file-plus.md — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « A game system's elements are sheets of a system space (a hidden univer » → systemes-jeu (ARCHITECTURE.md L2699)
AD-152 → battlemap — ADR : docs/adr/ad-152-the-art-direction-is-a-plain-text.md — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « Rights on a space: the system's GMs are the membres of its space, gran » → systemes-jeu (ARCHITECTURE.md L2700)
AD-153 → battlemap — ADR : docs/adr/ad-153-the-core-owns-the-map-model.md — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « Customising = copy-on-write: a universe's own sheet with surcharge_de; » → systemes-jeu (ARCHITECTURE.md L2701)
AD-154 → battlemap — ADR : docs/adr/ad-154-a-map-is-one-versioned-json-document.md — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « Search: listerFiches gains origine (tous default, univers) and every r » → systemes-jeu (ARCHITECTURE.md L2702)
AD-155 → battlemap — ADR : docs/adr/ad-155-a-composed-map-is-a-tool-map.md — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « API: a system is addressed at /api/v1/systemes/<id> (by id only: a sys » → systemes-jeu (ARCHITECTURE.md L2703)
AD-156 → battlemap — ADR : docs/adr/ad-156-the-server-filters.md — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « gabarits is dropped and its screens rewritten; stub seed recreated as  » → systemes-jeu (ARCHITECTURE.md L2705)
AD-157 → battlemap — ADR : docs/adr/ad-157-batch-generation-is-a-sequential-server-job.md — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « Routes, all in the guarded scope and mirrored under /api/v1 (AD-155) u » → systemes-jeu (ARCHITECTURE.md L2706)
AD-158 → battlemap — ADR : docs/adr/ad-158-transparent-assets.md — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « Disappearance of an original: supprimerFiche on an element of a space, » → systemes-jeu (ARCHITECTURE.md L2704)
AD-159 → battlemap — ADR : docs/adr/ad-159-live-play-through-an-event-stream.md — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « MCP door and assistant: catalogueDe (the one door, AD-26/27) adds, for » → systemes-jeu (ARCHITECTURE.md L2707)
AD-160 → battlemap — ADR : docs/adr/ad-160-the-table-display-is-a-member-s.md
AD-161 → battlemap — ADR : docs/adr/ad-161-assistant-tools-and-skills.md
AD-162 → battlemap — ADR : docs/adr/ad-162-stub.md
AD-163 → battlemap — ADR : docs/adr/ad-163-limits.md
AD-164 → battlemap — ADR : docs/adr/ad-164-security.md
AD-165 → battlemap — ADR : docs/adr/ad-165-testing.md
AD-agentique-1 → assistant/agentique — ADR : docs/adr/ad-agentique-1-one-library-one-active-rule-one-function.md
AD-agentique-2 → assistant/agentique — ADR : docs/adr/ad-agentique-2-delivered-elements-are-code-not-rows.md
AD-agentique-3 → assistant/agentique — ADR : docs/adr/ad-agentique-3-the-prompt-composed-once-per-request.md
AD-agentique-4 → assistant/agentique — ADR : docs/adr/ad-agentique-4-two-tools-the-assistant-door-only.md
AD-agentique-5 → assistant/agentique — ADR : docs/adr/ad-agentique-5-an-agent-is-a-bounded-nested-turn.md
AD-agentique-6 → assistant/agentique — ADR : docs/adr/ad-agentique-6-the-administrator-is-one-access.md
AD-agentique-7 → assistant/agentique — ADR : docs/adr/ad-agentique-7-the-routes-and-the-mcp-tools-one.md
AD-agentique-8 → assistant/agentique — ADR : docs/adr/ad-agentique-8-a-skill-is-one-markdown-text.md
AD-agentique-9 → assistant/agentique — ADR : docs/adr/ad-agentique-9-security.md
AD-agents-1 → assistant/agentique — ADR : docs/adr/ad-agents-1-the-agents-block-of-the-prompt.md
AD-agents-2 → assistant/agentique — ADR : docs/adr/ad-agents-2-one-nested-turn-function-injected-into-the.md
AD-agents-3 → assistant/agentique — ADR : docs/adr/ad-agents-3-what-the-nested-turn-is-made-of.md
AD-agents-4 → assistant/agentique — ADR : docs/adr/ad-agents-4-deadline-events-failure.md
AD-agents-5 → assistant/agentique — ADR : docs/adr/ad-agents-5-stub.md
AD-ajout-1 → assistant/agentique — ADR : docs/adr/ad-ajout-1-one-service-file-one-pure-parser.md
AD-ajout-2 → assistant/agentique — ADR : docs/adr/ad-ajout-2-the-frontmatter-exactly.md
AD-ajout-3 → assistant/agentique — ADR : docs/adr/ad-ajout-3-the-writes.md
AD-ajout-4 → assistant/agentique — ADR : docs/adr/ad-ajout-4-the-imports.md
AD-ajout-5 → assistant/agentique — ADR : docs/adr/ad-ajout-5-what-a-read-gives.md
AD-ajout-6 → assistant/agentique — ADR : docs/adr/ad-ajout-6-stub-data.md
AD-apercus-1 → carte-spatiale/rendu — ADR : docs/adr/ad-apercus-1-the-portrait-is-a-pure-layout-over.md
AD-aspects-reliefs-1 → carte-spatiale/rendu-formations — ADR : docs/adr/ad-aspects-reliefs-1-a-key-is-drawn-on-the-kinds.md
AD-aspects-reliefs-2 → carte-spatiale/rendu-formations — ADR : docs/adr/ad-aspects-reliefs-2-the-meaning-of-each-key-is-the.md
AD-aspects-reliefs-3 → carte-spatiale/rendu-formations — ADR : docs/adr/ad-aspects-reliefs-3-the-slice-proves-the-screen-on-a.md
AD-aspects-socle-1 → carte-spatiale/rendu — ADR : docs/adr/ad-aspects-socle-1-the-lit-side-and-the-light-are.md
AD-aspects-socle-2 → carte-spatiale/rendu — ADR : docs/adr/ad-aspects-socle-2-the-core-sorts-an-aspect-into-what.md
AD-atlas-1 → carte-spatiale/atlas — ADR : docs/adr/ad-atlas-1-one-route-the-galaxy-tool-s-one.md
AD-atlas-2 → carte-spatiale/atlas — ADR : docs/adr/ad-atlas-2-the-format.md
AD-atlas-3 → carte-spatiale/atlas — ADR : docs/adr/ad-atlas-3-all-or-nothing-the-report-names-every.md
AD-atlas-4 → carte-spatiale/atlas — ADR : docs/adr/ad-atlas-4-the-test-atlas-is-invented.md
AD-atlas-format-1 → carte-spatiale/rendu — ADR : docs/adr/ad-atlas-format-1-the-core-owns-the-keys-the-format.md
AD-avancement-1 → harnais/niveaux — ADR : docs/adr/ad-avancement-1-tests-avancement-report-declared.md
AD-avancement-2 → harnais/niveaux — ADR : docs/adr/ad-avancement-2-one-unit-is-one-test-file-written.md
AD-avancement-3 → harnais/niveaux — ADR : docs/adr/ad-avancement-3-one-node-test-per-file-and-a.md
AD-avancement-4 → harnais/niveaux — ADR : docs/adr/ad-avancement-4-faits-is-a-path-to-a-list.md
AD-avancement-5 → harnais/niveaux — ADR : docs/adr/ad-avancement-5-the-slice-declares-nothing-about-socle-liste.md
AD-battlemap-api-1 → battlemap/api — ADR : docs/adr/ad-battlemap-api-1-one-registration-of-the-routes-two-doors.md
AD-battlemap-api-2 → battlemap/api — ADR : docs/adr/ad-battlemap-api-2-the-guard.md
AD-battlemap-api-3 → battlemap/api — ADR : docs/adr/ad-battlemap-api-3-the-three-tools-are-offered-on-the.md
AD-battlemap-api-4 → battlemap/api — ADR : docs/adr/ad-battlemap-api-4-what-a-token-door-returns-is-what.md
AD-battlemap-api-5 → battlemap/api — ADR : docs/adr/ad-battlemap-api-5-uploads.md
AD-battlemap-api-6 → battlemap/api — ADR : docs/adr/ad-battlemap-api-6-not-carried.md
AD-battlemap-api-7 → battlemap/api — ADR : docs/adr/ad-battlemap-api-7-listing-the-maps-is-the-one-route.md
AD-battlemap-assets-1 → battlemap/assets — ADR : docs/adr/ad-battlemap-assets-1-module-layout.md
AD-battlemap-assets-2 → battlemap/assets — ADR : docs/adr/ad-battlemap-assets-2-two-new-add-origins.md
AD-battlemap-assets-3 → battlemap/assets — ADR : docs/adr/ad-battlemap-assets-3-reads-and-counts.md
AD-battlemap-assets-4 → battlemap/assets — ADR : docs/adr/ad-battlemap-assets-4-stub-seed.md
AD-battlemap-assets-5 → battlemap/assets — ADR : docs/adr/ad-battlemap-assets-5-refusal-codes.md
AD-battlemap-assistant-1 → battlemap/editeur — ADR : docs/adr/ad-battlemap-assistant-1-where-the-tools-live.md
AD-battlemap-assistant-2 → battlemap/editeur — ADR : docs/adr/ad-battlemap-assistant-2-tools-only-compose-services.md
AD-battlemap-assistant-3 → battlemap/editeur — ADR : docs/adr/ad-battlemap-assistant-3-art-direction.md
AD-battlemap-assistant-4 → battlemap/editeur — ADR : docs/adr/ad-battlemap-assistant-4-a-map-is-built-from-assets-that.md
AD-battlemap-assistant-5 → battlemap/editeur — ADR : docs/adr/ad-battlemap-assistant-5-skills.md
AD-battlemap-assistant-6 → battlemap/editeur — ADR : docs/adr/ad-battlemap-assistant-6-events-and-blocks.md
AD-battlemap-assistant-7 → battlemap/editeur — ADR : docs/adr/ad-battlemap-assistant-7-demander-a-l-assistant.md
AD-battlemap-assistant-8 → battlemap/editeur — ADR : docs/adr/ad-battlemap-assistant-8-stub.md
AD-battlemap-assistant-9 → battlemap/editeur — ADR : docs/adr/ad-battlemap-assistant-9-tests.md
AD-battlemap-distance-1 → battlemap/jeu — ADR : docs/adr/ad-battlemap-distance-1-a-player-s-move.md
AD-battlemap-distance-2 → battlemap/jeu — ADR : docs/adr/ad-battlemap-distance-2-jeu-a-distance-is-read-at-each.md
AD-battlemap-distance-3 → battlemap/jeu — ADR : docs/adr/ad-battlemap-distance-3-what-the-player-s-read-says-about.md
AD-battlemap-distance-4 → battlemap/jeu — ADR : docs/adr/ad-battlemap-distance-4-writing-a-move-from-the-player-s.md
AD-battlemap-distance-5 → battlemap/jeu — ADR : docs/adr/ad-battlemap-distance-5-tests.md
AD-battlemap-editeur-1 → battlemap/editeur — ADR : docs/adr/ad-battlemap-editeur-1-layout.md
AD-battlemap-editeur-2 → battlemap/editeur — ADR : docs/adr/ad-battlemap-editeur-2-routes.md
AD-battlemap-editeur-3 → battlemap/editeur — ADR : docs/adr/ad-battlemap-editeur-3-commands-and-undo.md
AD-battlemap-editeur-4 → battlemap/editeur — ADR : docs/adr/ad-battlemap-editeur-4-autosave.md
AD-battlemap-editeur-5 → battlemap/editeur — ADR : docs/adr/ad-battlemap-editeur-5-reads-filter-and-usage.md
AD-battlemap-editeur-6 → battlemap/editeur — ADR : docs/adr/ad-battlemap-editeur-6-links-to-sheets.md
AD-battlemap-editeur-7 → battlemap/editeur — ADR : docs/adr/ad-battlemap-editeur-7-transparent-assets-in-the-core.md
AD-battlemap-editeur-8 → battlemap/editeur — ADR : docs/adr/ad-battlemap-editeur-8-stub-seed.md
AD-battlemap-editeur-9 → battlemap/editeur — ADR : docs/adr/ad-battlemap-editeur-9-tests.md
AD-battlemap-generation-1 → battlemap/generation — ADR : docs/adr/ad-battlemap-generation-1-layout.md
AD-battlemap-generation-2 → battlemap/generation — ADR : docs/adr/ad-battlemap-generation-2-state-machine.md
AD-battlemap-generation-3 → battlemap/generation — ADR : docs/adr/ad-battlemap-generation-3-the-runner.md
AD-battlemap-generation-4 → battlemap/generation — ADR : docs/adr/ad-battlemap-generation-4-transparency-in-the-batch.md
AD-battlemap-generation-5 → battlemap/generation — ADR : docs/adr/ad-battlemap-generation-5-spike-page.md
AD-battlemap-generation-6 → battlemap/generation — ADR : docs/adr/ad-battlemap-generation-6-accept-and-visibility.md
AD-battlemap-generation-7 → battlemap/generation — ADR : docs/adr/ad-battlemap-generation-7-restart.md
AD-battlemap-generation-8 → battlemap/generation — ADR : docs/adr/ad-battlemap-generation-8-prepared-batches.md
AD-battlemap-generation-9 → battlemap/generation — ADR : docs/adr/ad-battlemap-generation-9-stub.md
AD-battlemap-table-1 → battlemap/jeu — ADR : docs/adr/ad-battlemap-table-1-layout.md
AD-battlemap-table-2 → battlemap/jeu — ADR : docs/adr/ad-battlemap-table-2-the-state.md
AD-battlemap-table-3 → battlemap/jeu — ADR : docs/adr/ad-battlemap-table-3-commands.md
AD-battlemap-table-4 → battlemap/jeu — ADR : docs/adr/ad-battlemap-table-4-fog-applies-to-content.md
AD-battlemap-table-5 → battlemap/jeu — ADR : docs/adr/ad-battlemap-table-5-routes.md
AD-battlemap-table-6 → battlemap/jeu — ADR : docs/adr/ad-battlemap-table-6-the-stream.md
AD-battlemap-table-7 → battlemap/jeu — ADR : docs/adr/ad-battlemap-table-7-resize-deletion-visibility.md
AD-battlemap-table-8 → battlemap/jeu — ADR : docs/adr/ad-battlemap-table-8-stub-seed.md
AD-battlemap-table-9 → battlemap/jeu — ADR : docs/adr/ad-battlemap-table-9-tests.md
AD-blindage-1 → vaisseaux/format-catalogue — ADR : docs/adr/ad-blindage-1-the-reinforced-armour-s-cost-is-the.md
AD-carte-1 → carte-spatiale/systeme — ADR : docs/adr/ad-carte-1-rendu-is-a-module-of-the-one.md
AD-carte-2 → carte-spatiale/systeme — ADR : docs/adr/ad-carte-2-the-illustration-route-is-one-read-under.md
AD-carte-3 → carte-spatiale/systeme — ADR : docs/adr/ad-carte-3-the-map-is-the-core-s.md
AD-carte-4 → carte-spatiale/systeme — ADR : docs/adr/ad-carte-4-labels-never-overlap.md
AD-carte-5 → carte-spatiale/systeme — ADR : docs/adr/ad-carte-5-the-panel-the-dialog-and-the-states.md
AD-ciel-1 → carte-spatiale/rendu-ciel — ADR : docs/adr/ad-ciel-1-the-starfield-of-a-system-is-a.md
AD-ciel-2 → carte-spatiale/rendu-ciel — ADR : docs/adr/ad-ciel-2-a-belt-is-thousands-of-grains-along.md
AD-ciel-3 → carte-spatiale/rendu-ciel — ADR : docs/adr/ad-ciel-3-the-hours-are-marks-on-the-rim.md
AD-ciel-4 → carte-spatiale/rendu-ciel — ADR : docs/adr/ad-ciel-4-the-voile-rides-with-lireinterieur-under-the.md
AD-codex-1 → mediatheque/moteur-image — ADR : docs/adr/ad-codex-1-one-session-class-connexioncodex.md
AD-codex-2 → mediatheque/moteur-image — ADR : docs/adr/ad-codex-2-what-leaves-the-program.md
AD-codex-3 → mediatheque/moteur-image — ADR : docs/adr/ad-codex-3-routes-instance-admin-only-in-the-guarded.md
AD-codex-4 → mediatheque/moteur-image — ADR : docs/adr/ad-codex-4-disconnecting.md
AD-codex-5 → mediatheque/moteur-image — ADR : docs/adr/ad-codex-5-the-stub.md
AD-codex-6 → mediatheque/moteur-image — ADR : docs/adr/ad-codex-6-rejected.md
AD-cometes-1 → carte-spatiale/rendu-ciel — ADR : docs/adr/ad-cometes-1-the-tail-is-the-core-s-picture.md
AD-cometes-2 → carte-spatiale/rendu-ciel — ADR : docs/adr/ad-cometes-2-the-trajectory-is-a-conic-with-a.md
AD-cometes-3 → carte-spatiale/rendu-ciel — ADR : docs/adr/ad-cometes-3-trajectories-are-drawn-on-the-map-s.md
AD-cr-aventure-1 → aventures/suivi — ADR : docs/adr/ad-cr-aventure-1-one-writer-for-a-report-s-adventure.md
AD-cr-aventure-2 → aventures/suivi — ADR : docs/adr/ad-cr-aventure-2-the-import-compares-and-writes-the-adventure.md
AD-cr-aventure-3 → aventures/suivi — ADR : docs/adr/ad-cr-aventure-3-the-page-of-an-adventure-widens-the.md
AD-cr-aventure-4 → aventures/suivi — ADR : docs/adr/ad-cr-aventure-4-no-move-to-another-universe-no-assistant.md
AD-cr-aventure-5 → aventures/suivi — ADR : docs/adr/ad-cr-aventure-5-contract-of-the-route-and-of-the.md
AD-echelle-1 → carte-spatiale/rendu — ADR : docs/adr/ad-echelle-1-detail-built-by-kanevas-carte-rendu-echelle.md
AD-ecrans-liste-1 → harnais/ecrans — ADR : docs/adr/ad-ecrans-liste-1-screen-list-tests.md
AD-ecrans-liste-2 → harnais/ecrans — ADR : docs/adr/ad-ecrans-liste-2-it-needs-no-build-no-playwright-and.md
AD-ecrans-ui-1 → harnais/ecrans — ADR : docs/adr/ad-ecrans-ui-1-the-choice-may-read-the-base-version.md
AD-ecrans-ui-2 → harnais/ecrans — ADR : docs/adr/ad-ecrans-ui-2-package.md
AD-ecrans-ui-3 → harnais/ecrans — ADR : docs/adr/ad-ecrans-ui-3-a-barrel-is-read-by-its-export.md
AD-ecrans-ui-4 → harnais/ecrans — ADR : docs/adr/ad-ecrans-ui-4-a-module-is-read-by-its-top.md
AD-ecrans-ui-5 → harnais/ecrans — ADR : docs/adr/ad-ecrans-ui-5-ui.md
AD-ecrans-ui-6 → harnais/ecrans — ADR : docs/adr/ad-ecrans-ui-6-the-traps-are-tests-of-the-script.md
AD-ecrans-ui-7 → harnais/ecrans — ADR : docs/adr/ad-ecrans-ui-7-measured-on-real-changes-said-in-the.md
AD-ecriture-1 → fiches/cles-historique — ADR : docs/adr/ad-ecriture-1-the-write-contract.md
AD-edition-1 → carte-spatiale/edition — ADR : docs/adr/ad-edition-1-one-writer-one-transaction-anchoring-included.md
AD-edition-2 → carte-spatiale/edition — ADR : docs/adr/ad-edition-2-the-token-of-what-the-reader-saw.md
AD-edition-3 → carte-spatiale/edition — ADR : docs/adr/ad-edition-3-what-a-body-is-and-what-is.md
AD-edition-4 → carte-spatiale/edition — ADR : docs/adr/ad-edition-4-two-coordinate-systems-accepted-as-input-stored.md
AD-edition-5 → carte-spatiale/edition — ADR : docs/adr/ad-edition-5-routes-and-refusal-codes.md
AD-elements-1 → carte-spatiale/systeme — ADR : docs/adr/ad-elements-1-an-element-is-read-and-written-through.md
AD-espace-systeme-1 → systemes-jeu/espace-systeme — ADR : docs/adr/ad-espace-systeme-1-the-sidebar-knows-two-spaces.md
AD-espace-systeme-2 → systemes-jeu/espace-systeme — ADR : docs/adr/ad-espace-systeme-2-one-screen-file-per-address-in-frontend.md
AD-espace-systeme-3 → systemes-jeu/espace-systeme — ADR : docs/adr/ad-espace-systeme-3-the-script-activity-of-a-system-is.md
AD-espace-systeme-4 → systemes-jeu/espace-systeme — ADR : docs/adr/ad-espace-systeme-4-what-a-role-does-not-carry-is.md
AD-espace-systeme-5 → systemes-jeu/espace-systeme — ADR : docs/adr/ad-espace-systeme-5-one-read-of-the-system-for-the.md
AD-etoiles-1 → carte-spatiale/galaxie — ADR : docs/adr/ad-etoiles-1-the-draw-is-one-star-at-most.md
AD-etoiles-2 → carte-spatiale/galaxie — ADR : docs/adr/ad-etoiles-2-the-inputs-are-given-to-the-core.md
AD-etoiles-3 → carte-spatiale/galaxie — ADR : docs/adr/ad-etoiles-3-one-crate-coeur.md
AD-etoiles-4 → carte-spatiale/galaxie — ADR : docs/adr/ad-etoiles-4-coordinates.md
AD-etoiles-5 → carte-spatiale/galaxie — ADR : docs/adr/ad-etoiles-5-the-fixtures-are-drawn-by-eneria-s.md
AD-etoiles-6 → carte-spatiale/galaxie — ADR : docs/adr/ad-etoiles-6-the-service-reads-the-draw-through-the.md
AD-etoiles-7 → carte-spatiale/galaxie — ADR : docs/adr/ad-etoiles-7-the-density-keeps-its-field-and-changes.md
AD-export-1 → api/import — ADR : docs/adr/ad-export-1-the-shape-of-the-export-and-its.md
AD-fichiers-suppr-1 → mediatheque — ADR : docs/adr/ad-fichiers-suppr-1-a-key-deletes-a-media-library-file.md
AD-fond-1 → carte-spatiale/rendu — ADR : docs/adr/ad-fond-1-the-galaxy-s-background-is-a-canvas.md
AD-galaxie-systemes-1 → carte-spatiale/rendu — ADR : docs/adr/ad-galaxie-systemes-1-the-core-owns-the-classes-their-colours.md
AD-galaxie-systemes-2 → carte-spatiale/rendu — ADR : docs/adr/ad-galaxie-systemes-2-get-blocs-carries-the-drawn-star-as.md
AD-galaxie-systemes-3 → carte-spatiale/rendu — ADR : docs/adr/ad-galaxie-systemes-3-the-opening-view-fits-the-known-zone.md
AD-galaxie-systemes-4 → carte-spatiale/rendu — ADR : docs/adr/ad-galaxie-systemes-4-names-collapse-by-priority-in-one-pure.md
AD-harnais-1 → harnais/preuve — ADR : docs/adr/ad-harnais-1-attendre.md
AD-harnais-2 → harnais/preuve — ADR : docs/adr/ad-harnais-2-where-an-action-has-its-own-visible.md
AD-harnais-3 → harnais/preuve — ADR : docs/adr/ad-harnais-3-no-waitfortimeout-remains-in-src-and-frontend.md
AD-harnais-4 → harnais/preuve — ADR : docs/adr/ad-harnais-4-without-playwright-the-suite-fails.md
AD-harnais-5 → harnais/preuve — ADR : docs/adr/ad-harnais-5-dist-is-rebuilt-before-the-screen-tests.md
AD-installation-1 → harnais/niveaux — ADR : docs/adr/ad-installation-1-tests-installation-declared.md
AD-installation-2 → harnais/niveaux — ADR : docs/adr/ad-installation-2-ecrans-installed-key.md
AD-installation-3 → harnais/niveaux — ADR : docs/adr/ad-installation-3-rejouer-installed-key.md
AD-installation-4 → harnais/niveaux — ADR : docs/adr/ad-installation-4-tests-installed-key.md
AD-jeton-admin-1 → api/jetons — ADR : docs/adr/ad-jeton-admin-1-the-level-administrateur-of-a-token-and.md
AD-jeton-permissions-1 → api/jetons — ADR : docs/adr/ad-jeton-permissions-1-permissions-edited-on-the-token-value-untouched.md
AD-jeton-unique-1 → api/jetons — ADR : docs/adr/ad-jeton-unique-1-one-token-cumulable-permissions.md
AD-jetons-1 → api/jetons — ADR : docs/adr/ad-jetons-1-the-token-guard.md
AD-liens-1 → carte-spatiale/liens — ADR : docs/adr/ad-liens-1-the-link-is-written-by-the-one.md
AD-liens-2 → carte-spatiale/liens — ADR : docs/adr/ad-liens-2-the-reading-returns-the-link-only-under.md
AD-liens-3 → carte-spatiale/liens — ADR : docs/adr/ad-liens-3-sur-la-carte-spatiale-is-a-block.md
AD-liens-4 → carte-spatiale/liens — ADR : docs/adr/ad-liens-4-illustrer-la-fiche-renders-on-the-server.md
AD-masquer-1 → carte-spatiale/systeme — ADR : docs/adr/ad-masquer-1-one-predicate-decides-if-a-system-is.md
AD-mcp-1 → assistant/mcp — ADR : docs/adr/ad-mcp-1-the-address-the-transport-the-guard.md
AD-mcp-2 → assistant/mcp — ADR : docs/adr/ad-mcp-2-two-doors-one-catalogue.md
AD-mcp-3 → assistant/mcp — ADR : docs/adr/ad-mcp-3-pages.md
AD-mcp-4 → assistant/mcp — ADR : docs/adr/ad-mcp-4-the-passages.md
AD-mcp-5 → assistant/mcp — ADR : docs/adr/ad-mcp-5-writes.md
AD-mcp-6 → assistant/mcp — ADR : docs/adr/ad-mcp-6-the-history-tool.md
AD-mcp-sj-1 → systemes-jeu/api — ADR : docs/adr/ad-mcp-sj-1-one-option-systeme-and-the-catalogue-decides.md
AD-mcp-sj-2 → systemes-jeu/api — ADR : docs/adr/ad-mcp-sj-2-the-ten-tools-their-words.md
AD-mcp-sj-3 → systemes-jeu/api — ADR : docs/adr/ad-mcp-sj-3-origin-events-one-source-of-truth-for.md
AD-mcp-sj-4 → systemes-jeu/api — ADR : docs/adr/ad-mcp-sj-4-proof.md
AD-modes-1 → carte-spatiale/rendu-modes — ADR : docs/adr/ad-modes-1-one-pure-module-decides-the-modes.md
AD-modes-2 → carte-spatiale/rendu-modes — ADR : docs/adr/ad-modes-2-consult-is-the-controls-of-the-page.md
AD-modes-3 → carte-spatiale/rendu-modes — ADR : docs/adr/ad-modes-3-travel-composes-the-trip-calculation.md
AD-modes-4 → carte-spatiale/rendu-modes — ADR : docs/adr/ad-modes-4-create-edit-gates-the-writes-by-mode.md
AD-modules-production-1 → outils/cadre — ADR : docs/adr/ad-modules-production-1-one-module-list.md
AD-niveau-1 → harnais/niveaux — ADR : docs/adr/ad-niveau-1-a-screen-is-a-file-frontend-src.md
AD-niveau-2 → harnais/niveaux — ADR : docs/adr/ad-niveau-2-the-files-base.md
AD-niveau-3 → harnais/niveaux — ADR : docs/adr/ad-niveau-3-a-touched-file-that-no-page-reaches.md
AD-niveau-4 → harnais/niveaux — ADR : docs/adr/ad-niveau-4-a-screen-test-names-its-screens-in.md
AD-niveau-5 → harnais/niveaux — ADR : docs/adr/ad-niveau-5-ecrans.md
AD-niveau-6 → harnais/niveaux — ADR : docs/adr/ad-niveau-6-rejouer.md
AD-niveau-7 → harnais/niveaux — ADR : docs/adr/ad-niveau-7-the-tag-s-build-asks-for-the.md
AD-nuit-1 → carte-spatiale/rendu-formations — ADR : docs/adr/ad-nuit-1-the-night-side-is-drawn-from-three.md
AD-outillage-1 → harnais/niveaux — ADR : docs/adr/ad-outillage-1-tests-tooling-from-main.md
AD-outils-1 → carte-spatiale/edition — ADR : docs/adr/ad-outils-1-two-files-of-tools-the-tools-only.md
AD-outils-2 → carte-spatiale/edition — ADR : docs/adr/ad-outils-2-names-and-coordinates-in-data-out.md
AD-outils-3 → carte-spatiale/edition — ADR : docs/adr/ad-outils-3-the-agent-sees-what-a-gm-sees.md
AD-outils-4 → carte-spatiale/edition — ADR : docs/adr/ad-outils-4-the-anchoring-is-a-gesture-of-its.md
AD-outils-5 → carte-spatiale/edition — ADR : docs/adr/ad-outils-5-the-mcp-exposure-is-that-of-kanevas.md
AD-pleinecran-1 → carte-spatiale/rendu — ADR : docs/adr/ad-pleinecran-1-detail-built-by-kanevas-carte-rendu-plein.md
AD-pleinecran-2 → carte-spatiale/rendu — ADR : docs/adr/ad-pleinecran-2-commandescarte-is-a-frame-of-floating-places.md
AD-portes-1 → assistant/agentique — ADR : docs/adr/ad-portes-1-the-administrator-s-mcp-tools.md
AD-portes-2 → assistant/agentique — ADR : docs/adr/ad-portes-2-the-twin-routes.md
AD-portes-3 → assistant/agentique — ADR : docs/adr/ad-portes-3-the-stub-token-of-level-administrateur.md
AD-portes-4 → assistant/agentique — ADR : docs/adr/ad-portes-4-tool-contract.md
AD-recherche-1 → systemes-jeu/recherche — ADR : docs/adr/ad-recherche-1-origine-is-read-from-the-resolution-of.md
AD-recherche-2 → systemes-jeu/recherche — ADR : docs/adr/ad-recherche-2-the-filter-is-an-address-not-a.md
AD-recherche-3 → systemes-jeu/recherche — ADR : docs/adr/ad-recherche-3-the-pictogram-is-a-pastille-said-by.md
AD-reglages-1 → carte-spatiale/reglages — ADR : docs/adr/ad-reglages-1-the-settings-object-is-the-core-s.md
AD-reglages-2 → carte-spatiale/reglages — ADR : docs/adr/ad-reglages-2-the-generator-version.md
AD-reglages-3 → carte-spatiale/reglages — ADR : docs/adr/ad-reglages-3-what-can-move-a-star-and-what.md
AD-reglages-4 → carte-spatiale/reglages — ADR : docs/adr/ad-reglages-4-the-count-before-appliquer-is-one-core.md
AD-reglages-5 → carte-spatiale/reglages — ADR : docs/adr/ad-reglages-5-writes.md
AD-reglages-6 → carte-spatiale/reglages — ADR : docs/adr/ad-reglages-6-the-catalogue-of-aspects.md
AD-reglages-7 → carte-spatiale/reglages — ADR : docs/adr/ad-reglages-7-the-sample-systems.md
AD-reglages-8 → carte-spatiale/reglages — ADR : docs/adr/ad-reglages-8-routes-codes-migration-the-entry.md
AD-rendu-1 → carte-spatiale/rendu — ADR : docs/adr/ad-rendu-1-geometry-of-the-drawing-is-pure-functions.md
AD-rendu-2 → carte-spatiale/rendu — ADR : docs/adr/ad-rendu-2-one-migration-and-nothing-else-is-stored.md
AD-rendu-3 → carte-spatiale/rendu — ADR : docs/adr/ad-rendu-3-the-core-draws-the-vocabulary-of-the.md
AD-rendu-4 → carte-spatiale/rendu — ADR : docs/adr/ad-rendu-4-a-portrait-is-the-reference-s-painted.md
AD-rendu-5 → carte-spatiale/rendu — ADR : docs/adr/ad-rendu-5-the-background-is-deterministic-and-derived-drawn.md
AD-rendu-6 → carte-spatiale/rendu — ADR : docs/adr/ad-rendu-6-colours-of-the-drawing.md
AD-rendu-7 → carte-spatiale/rendu — ADR : docs/adr/ad-rendu-7-modes-address-and-full-screen-are-one.md
AD-rendu-8 → carte-spatiale/rendu — ADR : docs/adr/ad-rendu-8-the-format-of-the-atlas-grows-by.md
AD-rendu-9 → carte-spatiale/rendu — ADR : docs/adr/ad-rendu-9-the-galaxy-draws-stars-by-their-class.md
AD-rust-1 → socle/rust — ADR : docs/adr/ad-rust-1-one-cargo-workspace-in-rust-one-crate.md
AD-rust-2 → socle/rust — ADR : docs/adr/ad-rust-2-wasm-bindgen-target-web-one.md
AD-rust-3 → socle/rust — ADR : docs/adr/ad-rust-3-npm-run-build.md
AD-rust-4 → socle/rust — ADR : docs/adr/ad-rust-4-the-server-loads-a-module-through-src.md
AD-rust-5 → socle/rust — ADR : docs/adr/ad-rust-5-nothing-of-rust-at-runtime.md
AD-rust-6 → socle/rust — ADR : docs/adr/ad-rust-6-three-layers-of-test-all-in-the.md
AD-rust-7 → socle/rust — ADR : docs/adr/ad-rust-7-the-browser-proof-page-is-not-a.md
AD-rust-8 → socle/rust — ADR : docs/adr/ad-rust-8-the-example-module.md
AD-rust-9 → socle/rust — ADR : docs/adr/ad-rust-9-no-global-browser-policy-to-extend.md
AD-rust-10 → socle/rust — ADR : docs/adr/ad-rust-10-the-chain-s-pods-carry-the-toolchain.md
AD-socle-1 → harnais/niveaux — ADR : docs/adr/ad-socle-1-the-socle-is-computed-by-the-level.md
AD-socle-2 → harnais/niveaux — ADR : docs/adr/ad-socle-2-a-screen-test.md
AD-socle-3 → harnais/niveaux — ADR : docs/adr/ad-socle-3-an-off-screen-test-file-is-in.md
AD-socle-4 → harnais/niveaux — ADR : docs/adr/ad-socle-4-read-run-and-served-by-literal-path.md
AD-socle-5 → harnais/niveaux — ADR : docs/adr/ad-socle-5-what-prepares-a-test.md
AD-socle-6 → harnais/niveaux — ADR : docs/adr/ad-socle-6-what-touches-no-test.md
AD-socle-7 → harnais/niveaux — ADR : docs/adr/ad-socle-7-jouer.md
AD-socle-8 → harnais/niveaux — ADR : docs/adr/ad-socle-8-an-empty-list-is-a-green-with.md
AD-socle-9 → harnais/niveaux — ADR : docs/adr/ad-socle-9-the-declaration-is-made-together-and-read.md
AD-socle-10 → harnais/niveaux — ADR : docs/adr/ad-socle-10-a-trap-is-a-test-of-the.md
AD-sons-1 → sons/bibliotheque — ADR : docs/adr/ad-sons-1-one-sound-common-part-part-per-library.md
AD-sons-2 → sons/bibliotheque — ADR : docs/adr/ad-sons-2-bytes-and-digest.md
AD-sons-3 → sons/bibliotheque — ADR : docs/adr/ad-sons-3-measures-by-ffprobe-ffmpeg-never-typed.md
AD-sons-4 → sons/bibliotheque — ADR : docs/adr/ad-sons-4-reading-by-ranges-one-door.md
AD-sons-5 → sons/bibliotheque — ADR : docs/adr/ad-sons-5-the-player-lives-above-the-pages.md
AD-sons-6 → sons/bibliotheque — ADR : docs/adr/ad-sons-6-generic-tags-and-purge.md
AD-sons-7 → sons/bibliotheque — ADR : docs/adr/ad-sons-7-sound-entries-of-a-section.md
AD-sons-8 → sons/bibliotheque — ADR : docs/adr/ad-sons-8-the-door.md
AD-sons-9 → sons/bibliotheque — ADR : docs/adr/ad-sons-9-the-system-s-library.md
AD-sons-admin-1 → sons/administration — ADR : docs/adr/ad-sons-admin-1-administrateur-is-proven-by-a-login-stamp.md
AD-sons-api-1 → sons/bibliotheque — ADR : docs/adr/ad-sons-api-1-the-shape-of-a-sound-request-on.md
AD-sons-classement-1 → sons/bibliotheque — ADR : docs/adr/ad-sons-classement-1-classifying-and-searching.md
AD-sons-globale-1 → sons/bibliotheque — ADR : docs/adr/ad-sons-globale-1-the-global-library-is-a-query-its.md
AD-sons-mcp-1 → sons/bibliotheque — ADR : docs/adr/ad-sons-mcp-1-the-sound-tools.md
AD-sons-mesures-1 → sons/bibliotheque — ADR : docs/adr/ad-sons-mesures-1-the-measure-s-mechanics-and-the-gain.md
AD-sorties-1 → carte-spatiale/rendu-formations — ADR : docs/adr/ad-sorties-1-liresorties-gains-distance-and-type-lien-taken.md
AD-sorties-2 → carte-spatiale/rendu-formations — ADR : docs/adr/ad-sorties-2-the-arrow-and-the-type-are-pure.md
AD-sorties-3 → carte-spatiale/rendu-formations — ADR : docs/adr/ad-sorties-3-the-route-colours-are-four-tokens-read.md
AD-sourcesys-1 → assistant/agentique — ADR : docs/adr/ad-sourcesys-1-the-system-source-is-a-read-never.md
AD-sourcesys-2 → assistant/agentique — ADR : docs/adr/ad-sourcesys-2-the-system-routes-mirror-the-universe-s.md
AD-sourcesys-3 → assistant/agentique — ADR : docs/adr/ad-sourcesys-3-deleting-a-system-is-the-foreign-key.md
AD-sourcesys-4 → assistant/agentique — ADR : docs/adr/ad-sourcesys-4-stub-data.md
AD-suggestion-comptes-1 → socle/acces — ADR : docs/adr/ad-suggestion-comptes-1-one-service-function-suggerercomptes.md
AD-suggestion-comptes-2 → socle/acces — ADR : docs/adr/ad-suggestion-comptes-2-who-may-read.md
AD-suggestion-comptes-3 → socle/acces — ADR : docs/adr/ad-suggestion-comptes-3-routes-beside-the-add-routes-same-guards.md
AD-suggestion-comptes-4 → socle/acces — ADR : docs/adr/ad-suggestion-comptes-4-one-component-champcompte-in-frontend-src.md
AD-suggestion-comptes-5 → socle/acces — ADR : docs/adr/ad-suggestion-comptes-5-proof.md
AD-surcharge-1 → systemes-jeu/surcharge — ADR : docs/adr/ad-surcharge-1-one-service-writes-surcharge-de.md
AD-surcharge-2 → systemes-jeu/surcharge — ADR : docs/adr/ad-surcharge-2-the-entry-is-resolved-once-by-the.md
AD-surcharge-3 → systemes-jeu/surcharge — ADR : docs/adr/ad-surcharge-3-detaching-goes-through-the-callers-of-the.md
AD-surcharge-4 → systemes-jeu/surcharge — ADR : docs/adr/ad-surcharge-4-the-counts-of-the-confirmations-are-gm.md
AD-surcharge-5 → systemes-jeu/surcharge — ADR : docs/adr/ad-surcharge-5-refusals.md
AD-systeme-1 → carte-spatiale/systeme — ADR : docs/adr/ad-systeme-1-the-port-reproduces-the-structure-not-the.md
AD-systeme-2 → carte-spatiale/systeme — ADR : docs/adr/ad-systeme-2-one-flat-answer-from-the-core-mapped.md
AD-systeme-3 → carte-spatiale/systeme — ADR : docs/adr/ad-systeme-3-lireinterieur-is-the-one-read-of-an.md
AD-systeme-4 → carte-spatiale/systeme — ADR : docs/adr/ad-systeme-4-the-route-the-address-the-migration.md
AD-systeme-5 → carte-spatiale/systeme — ADR : docs/adr/ad-systeme-5-e-23-is-a-list-until-carte.md
AD-systemes-api-1 → systemes-jeu/api — ADR : docs/adr/ad-systemes-api-1-the-system-door.md
AD-systemes-api-2 → systemes-jeu/api — ADR : docs/adr/ad-systemes-api-2-the-access-of-a-key-on-a.md
AD-systemes-api-3 → systemes-jeu/api — ADR : docs/adr/ad-systemes-api-3-token-creation-change-and-list.md
AD-systemes-api-4 → systemes-jeu/api — ADR : docs/adr/ad-systemes-api-4-the-migration-and-its-proof.md
AD-table-1 → sons/table — ADR : docs/adr/ad-table-1-the-table-reads-once-as-the-gm.md
AD-table-2 → sons/table — ADR : docs/adr/ad-table-2-the-rules-of-b-137-are-one.md
AD-taille-1 → mediatheque/images — ADR : docs/adr/ad-taille-1-size-and-placement-are-the-image-s.md
AD-taille-2 → mediatheque/images — ADR : docs/adr/ad-taille-2-rendering-stays-in-rendremarkdown.md
AD-taille-3 → mediatheque/images — ADR : docs/adr/ad-taille-3-the-kanevas-synchro-import-export-carries-the.md
AD-touches-1 → harnais/ecrans — ADR : docs/adr/ad-touches-1-the-graph-is-read-by-the-typescript.md
AD-touches-2 → harnais/ecrans — ADR : docs/adr/ad-touches-2-a-named-import-links-the-symbols-it.md
AD-touches-3 → harnais/ecrans — ADR : docs/adr/ad-touches-3-a-type-only-import-creates-no-link.md
AD-touches-4 → harnais/ecrans — ADR : docs/adr/ad-touches-4-import.md
AD-touches-5 → harnais/ecrans — ADR : docs/adr/ad-touches-5-a-rust-module-is-a-node-of.md
AD-touches-6 → harnais/ecrans — ADR : docs/adr/ad-touches-6-a-screen-test-with-no-ecrans.md
AD-touches-7 → harnais/ecrans — ADR : docs/adr/ad-touches-7-a-trap-is-a-test-of-the.md
AD-touches-8 → harnais/ecrans — ADR : docs/adr/ad-touches-8-measured-on-diffs-said-in-the-readme.md
AD-touches-9 → harnais/ecrans — ADR : docs/adr/ad-touches-9-the-client-registry-of-the-tools-is.md
AD-web-publie-1 → socle/exploitation — ADR : docs/adr/ad-web-publie-1-the-artefact-is-one-archive-per-version.md
AD-web-publie-2 → socle/exploitation — ADR : docs/adr/ad-web-publie-2-the-archive-holds-what-the-stub-needs.md
AD-web-publie-3 → socle/exploitation — ADR : docs/adr/ad-web-publie-3-lancer-bouchon.md
AD-web-publie-4 → socle/exploitation — ADR : docs/adr/ad-web-publie-4-the-archive-is-assembled-by-scripts-assembler.md
AD-web-publie-5 → socle/exploitation — ADR : docs/adr/ad-web-publie-5-same-gate-as-the-image-one-more.md
AD-web-publie-6 → socle/exploitation — ADR : docs/adr/ad-web-publie-6-one-test-no-docker-no-network-in.md
AD-zones-illustrations-1 → carte-spatiale/rendu — ADR : docs/adr/ad-zones-illustrations-1-the-illustration-of-a-formation-is-a.md
AD-zonesroutes-1 → carte-spatiale/rendu-formations — ADR : docs/adr/ad-zonesroutes-1-affichage-defaut-is-one-more-field-of.md
AD-zonesroutes-2 → carte-spatiale/rendu-formations — ADR : docs/adr/ad-zonesroutes-2-zones-is-a-state-of-the-screen.md
AD-zonesroutes-3 → carte-spatiale/rendu-formations — ADR : docs/adr/ad-zonesroutes-3-one-table-for-the-tint-of-a.md
AD-zonesroutes-4 → carte-spatiale/rendu-formations — ADR : docs/adr/ad-zonesroutes-4-the-name-of-a-zone-is-placed.md
B-1 → socle
B-2 → socle
B-3 → socle
B-4 → socle
B-5 → socle
B-6 → socle
B-7 → fiches
B-8 → fiches
B-9 → fiches
B-10 → fiches
B-11 → fiches
B-12 → socle
B-13 → systemes-jeu
B-14 → systemes-jeu
B-15 → aventures
B-16 → aventures
B-17 → aventures
B-18 → aventures
B-19 → aventures
B-20 → aventures
B-21 → assistant
B-22 → cartes
B-23 → cartes
B-24 → mediatheque
B-25 → mediatheque
B-26 → assistant
B-27 → assistant
B-28 → socle
B-29 → socle
B-30 → mediatheque
B-31 → systemes-jeu
B-32 → fiches
B-33 → fiches
B-34 → fiches
B-35 → fiches
B-36 → fiches
B-37 → fiches
B-38 → fiches
B-39 → fiches
B-40 → fiches
B-41 → socle
B-42 → fiches
B-43 → fiches
B-44 → mediatheque
B-45 → api
B-46 → api
B-47 → api
B-48 → api
B-49 → api
B-50 → api
B-51 → assistant
B-52 → fiches
B-53 → mediatheque
B-54 → mediatheque
B-55 → mediatheque
B-56 → mediatheque
B-57 → fiches — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « A game system has an owner: its creator by default, a role transferabl » → outils (docs/parcours.md L485)
B-58 → aventures — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « An « Outils » tab (E-20) sits beside « Types de fiche » on the system  » → outils (docs/parcours.md L492)
B-59 → aventures — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « Each tool has visibility by role (GM, player), declaring its default,  » → outils (docs/parcours.md L498) ; « and B-60 in this slice: a tool that is disabled or hidden is absent fr » → outils (docs/ecrans.md L3537)
B-60 → aventures — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « Each tool declares its settings and their shape; E-20 displays them wi » → outils (docs/parcours.md L504)
B-61 → aventures — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « The owner imports a catalogue (a JSON file, one section per kind » → outils (docs/parcours.md L509)
B-62 → aventures — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « Tool data has two levels: system (shared by its universes: » → outils (docs/parcours.md L514)
B-63 → outils — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « A relation carries two things: a nature, chosen in the product's list, » → fiches (docs/parcours.md L1276)
B-64 → outils — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « From the sheet of a place, an organisation, a family — any sheet that  » → fiches (docs/parcours.md L1283)
B-65 → outils — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « The advanced search (E-17) finds the sheets linked to a given sheet by » → fiches (docs/parcours.md L1289)
B-66 → outils — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « « Famille » is a type of the product's list (reglable, activated by de » → fiches (docs/parcours.md L1293)
B-67 → outils — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « A sheet can be gone: a character or a creature is mort, a faction » → fiches (docs/parcours.md L1296)
B-68 → outils — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « The import API pushes the nature and the qualifier of a relation, the  » → fiches (docs/parcours.md L1305)
B-69 → outils — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « The graph (E-11) and « Mentionnée dans » (E-9) read the nature where t » → fiches (docs/parcours.md L1308)
B-70 → outils
B-71 → carte-spatiale
B-72 → carte-spatiale
B-73 → carte-spatiale
B-74 → carte-spatiale
B-75 → vaisseaux
B-76 → vaisseaux
B-77 → vaisseaux
B-78 → vaisseaux
B-79 → outils
B-80 → vaisseaux
B-81 → carte-spatiale
B-82 → vaisseaux
B-83 → vaisseaux
B-84 → carte-spatiale
B-85 → vaisseaux
B-86 → vaisseaux — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « The generator of Éneria is the generator of Kanevas, ported to Rust (A » → carte-spatiale (docs/parcours.md L701)
B-87 → vaisseaux — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « One Rust core, compiled to WebAssembly, is loaded by the browser (map, » → carte-spatiale (docs/parcours.md L706)
B-88 → cartes — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « The designer shall carry every rule of the book on hulls, fittings, de » → vaisseaux (docs/parcours.md L663) ; « A system opens on its map (E-23): the star at the centre, each body at » → carte-spatiale (docs/parcours.md L709)
B-89 → socle — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « The target of a modification is chosen on the design, at installation, » → vaisseaux (docs/parcours.md L667) ; « Every body, star and comet has an illustration drawn by the core from  » → carte-spatiale (docs/parcours.md L714)
B-90 → api — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « The designer shall enforce the structure of the hulls and fittings as  » → vaisseaux (docs/parcours.md L674) ; « Configuration, per galaxy (so per universe): the generator settings (s » → carte-spatiale (docs/parcours.md L718)
B-91 → api — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « The designer shall compute the capacities the book gives to fittings f » → vaisseaux (docs/parcours.md L677) ; « Two coordinate systems are shown and accepted wherever an element is p » → carte-spatiale (docs/parcours.md L721)
B-92 → api — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « The designer shall give the running cost of the crew (pay and food per » → vaisseaux (docs/parcours.md L680) ; « A star, body, zone or non-celestial element (B-96) links to a sheet wh » → carte-spatiale (docs/parcours.md L723)
B-93 → fiches — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « The designer shall carry the modification rules of the book: pretech c » → vaisseaux (docs/parcours.md L683) ; « The atlas format of Éneria (bodies with moons, zones, points, transiti » → carte-spatiale (docs/parcours.md L725)
B-94 → api — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « A design or catalogue saved before this epic keeps working: a target s » → vaisseaux (docs/parcours.md L687) ; « The elements of the map are read, edited, completed and defined (ancho » → carte-spatiale (docs/parcours.md L727)
B-95 → api — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « The ships of Éneria (the ten examples and the four ships of the campai » → vaisseaux (docs/parcours.md L690) ; « The map of Éneria is taken over once: its defined systems, atlas bodie » → carte-spatiale (docs/parcours.md L730)
B-96 → api — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « A system's map carries non-celestial elements: ship, city, station, ba » → fiches (docs/parcours.md L1337) ; « Each universe has an asset library: pictures of a category (object, ve » → battlemap (docs/parcours.md L1492)
B-97 → assistant — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « A GM can hide a whole system » → fiches (docs/parcours.md L1341) ; « The GM adds assets by hand: dropping images in the library (several at » → battlemap (docs/parcours.md L1498)
B-98 → assistant — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « Each universe has an art direction: a text (Markdown, the style, palet » → battlemap (docs/parcours.md L1502)
B-99 → fiches — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « Optional — batch generation: the GM lists the assets he wants (a name, » → battlemap (docs/parcours.md L1505)
B-100 → fiches — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « The assistant has dedicated skills for the tool (writing an art direct » → battlemap (docs/parcours.md L1511)
B-101 → fiches — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « The GM composes a map: a grid (size in cells, cell size in pixels of t » → battlemap (docs/parcours.md L1514)
B-102 → fiches — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « The editor has the comforts of a real tool: select several elements an » → battlemap (docs/parcours.md L1518)
B-103 → fiches — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « The assistant composes a map from the library on request (« une tavern » → battlemap (docs/parcours.md L1521)
B-104 → fiches — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « A composed map is one of the universe's maps (E-10, with its visibilit » → battlemap (docs/parcours.md L1524)
B-105 → api — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « At the table: the GM opens the map in play mode and a display for the  » → battlemap (docs/parcours.md L1527)
B-106 → api — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « Tokens: the GM puts tokens on the map (from a character or creature sh » → battlemap (docs/parcours.md L1530)
B-107 → api — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « Fog of war: the map starts hidden to the players; the GM reveals areas » → battlemap (docs/parcours.md L1532)
B-108 → api — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « Remote play: each player opens the map on his own device and moves his » → battlemap (docs/parcours.md L1535)
B-109 → api — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « The state of a table (tokens, fog, view) is kept between sessions: the » → battlemap (docs/parcours.md L1538)
B-110 → api — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « The tool follows the registry: the GM enables it per universe (E-20),  » → battlemap (docs/parcours.md L1540)
B-111 → api
B-112 → cartes
B-113 → carte-spatiale — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « An element of a game system is a sheet with sections, a type, links an » → systemes-jeu (docs/parcours.md L1757)
B-114 → carte-spatiale — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « A game system has its own GMs: the instance admin adds or removes them » → systemes-jeu (docs/parcours.md L1759)
B-115 → carte-spatiale — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « In a universe, a GM can customise a system element: the universe then  » → systemes-jeu (docs/parcours.md L1762)
B-116 → carte-spatiale — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « Within a universe, an element and its customisation are one entry: lis » → systemes-jeu (docs/parcours.md L1765)
B-117 → carte-spatiale — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « Search (E-17) and lists carry a pictogram on every element that comes  » → systemes-jeu (docs/parcours.md L1767)
B-118 → carte-spatiale — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « The import API, the MCP door and the internal assistant read and write » → systemes-jeu (docs/parcours.md L1769)
B-119 → carte-spatiale — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « An element's sections follow the universe rules (AD-18, AD-19): the sy » → systemes-jeu (docs/parcours.md L1774)
B-120 → carte-spatiale — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « Deleting a system's element, detaching a universe from its system or m » → systemes-jeu (docs/parcours.md L1777)
B-121 → carte-spatiale — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « Each universe has a sound library written by its GMs; each game system » → sons (docs/parcours.md L1851)
B-122 → carte-spatiale — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « A sound is one sound in the instance: a common part (name, key, descri » → sons (docs/parcours.md L1853)
B-123 → carte-spatiale — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « A sound's file exists once on the disk, however many libraries hold it » → sons (docs/parcours.md L1857)
B-124 → carte-spatiale — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « A sound has a type, fixed (musique, fond, bruitage), that says how it  » → sons (docs/parcours.md L1860)
B-125 → sons
B-126 → sons
B-127 → sons
B-128 → sons
B-129 → sons
B-130 → sons
B-131 → sons
B-132 → sons
B-133 → sons
B-134 → sons
B-135 → sons
B-136 → sons
B-137 → sons
B-138 → sons
B-139 → sons
B-140 → sons
B-141 → assistant
B-142 → assistant
B-143 → assistant
B-144 → assistant
B-145 → assistant
B-146 → assistant
B-147 → assistant
B-148 → assistant
B-149 → systemes-jeu
B-150 → systemes-jeu
B-151 → systemes-jeu
B-152 → systemes-jeu
B-153 → systemes-jeu
B-154 → systemes-jeu
B-155 → systemes-jeu
B-156 → socle
B-battlemap-api-1 → battlemap/api
B-battlemap-api-2 → battlemap/api
B-battlemap-api-3 → battlemap/api
B-cr-aventure-1 → aventures/suivi
B-cr-aventure-2 → aventures/suivi
B-cr-aventure-3 → aventures/suivi
B-cr-aventure-4 → aventures/suivi
B-jeton-1 → api
B-jeton-2 → api
B-jeton-admin-1 → api
B-taille-1 → mediatheque
E-0 → socle — faux positif (renvoi « (E-0) » de ecrans.md, aucun écran de ce nom)
E-1 → socle — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « as cards » → mediatheque (docs/ecrans.md L1629)
E-2 → socle
E-3 → fiches — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « 's « Système de jeu » block » → systemes-jeu (docs/ecrans.md L645) ; « blocks (kanevas-suivi) » → aventures (docs/ecrans.md L837) ; « and E-14: what the adjustment changes » → systemes-jeu (docs/ecrans.md L1571) ; …
E-4 → socle
E-5 → socle — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « (B-51, last slice): a « Jeton de l'assistant » panel below the univers » → aventures (docs/ecrans.md L3316) ; « Administration — the panel « Jetons d'API » (kanevas-synchro) » → api (docs/ecrans.md L5339) ; « Administration — the panels « Tags de sons » (E-37) and « Purge des so » → sons (docs/ecrans.md L6277)
E-6 → aventures — retired (écran fondu dans E-8/E-9 par scenarios-suivi, AD-docs-regime-2)
E-7 → aventures — retired (écran fondu dans E-8/E-9 par scenarios-suivi, AD-docs-regime-2)
E-8 → fiches — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « the card grid » → mediatheque (docs/ecrans.md L1311) ; « the « Aventures » list » → aventures (docs/ecrans.md L4154) ; « lists, E-17 search, links » → systemes-jeu (docs/ecrans.md L6091)
E-9 → fiches — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « (Markdown, links, GM blocks, ancestor trail, « Contient » and « Mentio » → socle (docs/ecrans.md L98) ; « the « Pièces jointes » block » → mediatheque (docs/ecrans.md L874) ; « Sheet, for the GM: » → socle (docs/ecrans.md L1228) ; …
E-10 → cartes — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « (maps from an enabled, visible tool join the list, with their visibili » → socle (docs/ecrans.md L92) ; « morceau » → battlemap (docs/ecrans.md L4703) ; « morceau » → battlemap (docs/ecrans.md L4738)
E-11 → cartes — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « and « Mentionnée dans » (B-69) » → fiches (docs/ecrans.md L4528)
E-12 → assistant — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « above the « Actuel » and « Proposé » areas, two « Rendu / Source » but » → fiches (docs/ecrans.md L2191) ; « a proposal that recalculates » → outils (docs/ecrans.md L4097) ; « the GM creates an adventure through creer_fiche (AD-126), with optiona » → aventures (docs/ecrans.md L4279) ; …
E-13 → aventures
E-14 → socle — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « and E-15 — « Types de fiche » » → fiches (docs/ecrans.md L3100) ; « (universe): a fourth « Types de fiche » panel, after « Créer un systèm » → fiches (docs/ecrans.md L3113) ; « type toggle » → fiches (docs/ecrans.md L3259) ; …
E-15 → systemes-jeu — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « (outside a universe; columns describe the role in a universe attached  » → socle (docs/ecrans.md L134) ; « « MJ du système » » → socle (docs/ecrans.md L361) ; « (attached system) » → fiches (docs/ecrans.md L2206) ; …
E-16 → systemes-jeu — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « (outside a universe) » → socle (docs/ecrans.md L139)
E-17 → fiches — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « adventures are searched like any sheet, their status badge on the resu » → aventures (docs/ecrans.md L4280) ; « Search and E-8 lists » → systemes-jeu (docs/ecrans.md L5774)
E-18 → api — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « the scope of a token and tool batches » → outils (docs/ecrans.md L4018)
E-19 → mediatheque
E-20 → outils — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « The card of the designer shows the four settings in the existing row f » → vaisseaux (docs/ecrans.md L3734) ; « morceau » → battlemap (docs/ecrans.md L4704) ; « (morceau) » → battlemap (docs/ecrans.md L4757)
E-21 → carte-spatiale
E-22 → vaisseaux
E-23 → api — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « (My API tokens) (kanevas-synchro) » → socle (docs/ecrans.md L144) ; « System map » → carte-spatiale (docs/ecrans.md L4837) ; « elements (kanevas-carte-spatiale-elements, B-96, P-22 » → carte-spatiale (docs/ecrans.md L4869) ; …
E-24 → carte-spatiale — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « Historique de l'univers (GM) — kanevas-synchro » → fiches (docs/ecrans.md L5359)
E-25 → battlemap
E-26 → battlemap
E-27 → battlemap
E-28 → battlemap
E-29 → battlemap
E-30 → battlemap
E-31 → sons
E-32 → sons
E-33 → sons
E-34 → sons
E-35 → sons
E-36 → sons
E-37 → sons
E-38 → sons
E-39 → assistant
E-40 → systemes-jeu
E-41 → systemes-jeu
E-taille-1 → mediatheque
P-1 → socle/acces
P-2 → socle/acces
P-3 → aventures/scenarios
P-4 → aventures/suivi
P-5 → assistant/propositions
P-6 → fiches/fiche
P-7 → fiches/fiche
P-8 → systemes-jeu/systemes
P-9 → cartes
P-10 → api/import
P-11 → api/jetons
P-12 → fiches/fiche
P-13 → fiches/types
P-14 → fiches/hierarchie
P-15 → assistant/jeton
P-16 → mediatheque/fichiers
P-17 → outils/cadre — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « Prepare a scene in a district (Antor, GM, Friday evening, office) » → fiches (docs/parcours.md L1312)
P-18 → carte-spatiale/galaxie
P-19 → vaisseaux/concepteur
P-20 → outils/catalogue
P-21 → outils/retrait
P-22 → vaisseaux/concepteur — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « Read and tend a star system (Antor, GM, at a desk; Léa, Player, on a p » → carte-spatiale (docs/parcours.md L1345) ; « Bring Kanevas up to date from the Éneria base (Monsieur, GM, a Saturda » → api (docs/parcours.md L1385)
P-23 → carte-spatiale/reglages — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « Tidy a map (Antor, GM; the admin for the limit) » → cartes (docs/parcours.md L1402)
P-24 → carte-spatiale/systeme — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « Work the lore with an agent (Monsieur, with his agent, a session on th » → assistant (docs/parcours.md L1408)
P-25 → carte-spatiale/atlas — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « Manage one's tokens (Léa, player; Antor, GM) » → api (docs/parcours.md L1420)
P-26 → fiches/cles-historique — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « Fill a library in the universe's style (Antor, GM, Sunday evening, off » → battlemap (docs/parcours.md L1543) ; « Hide a system and its elements (Antor, GM; Léa, Player) » → carte-spatiale (docs/parcours.md L1671) ; « detail » → battlemap (docs/ecrans.md L4638) ; …
P-27 → carte-spatiale/rendu — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « Compose a map (Antor, GM; the assistant) » → battlemap (docs/parcours.md L1560) ; « One pistol, four universes (Antor, GM of four universes on Stars Witho » → systemes-jeu (docs/parcours.md L1790)
P-28 → carte-spatiale/rendu — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « Play at the table (Antor, GM; the table display; Léa and Roxane at the » → battlemap (docs/parcours.md L1573) ; « A key reads and writes a system (Monsieur, with his agent) » → systemes-jeu (docs/parcours.md L1809)
P-29 → carte-spatiale/rendu — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « Play remotely (Antor, GM; Léa and Roxane, each at home) » → battlemap (docs/parcours.md L1585)
P-30 → carte-spatiale/atlas — id réutilisé par une autre décision/un autre besoin/écran/parcours, à ranger dans la page de ce sous-système sans fichier propre sous cet id : « The GM builds and classifies a library (GM, system's GM) » → sons (docs/parcours.md L1920)
P-31 → sons/bibliotheque
P-32 → sons/sections
P-33 → sons/table
P-34 → sons/table
P-35 → sons/administration
P-36 → sons/bibliotheque
P-37 → assistant/agentique
P-38 → assistant/agentique
P-39 → assistant/agentique
P-40 → systemes-jeu/espace-systeme
P-41 → systemes-jeu/espace-systeme
P-42 → socle/acces
P-battlemap-api-1 → battlemap/api
P-jeton-unique-1 → api/jetons

## 3. Sous-pages prévues

### socle

- `docs/systemes/socle.md` — Page principale : audience, carte du produit (ce que ARCHITECTURE.md réduit garde), invariants transverses (une seule voie vers les données, services/, routes gardées, droits lus à chaque requête), décisions de socle (AD 1 à AD 5, AD 9, AD 10, AD 13 à AD 16, AD 39, AD 51, AD 53, AD 55 à AD 57, AD 86, AD 87, AD 92, AD 135, AD 143) et index des ADR. (source allouée : ≈ 269 Ko ; 40 identifiants)
- `docs/systemes/socle/acces.md` — Comptes, univers, membres, administration (E 1, E 2, E 4, E 5, E 14), parcours P 1, P 2, P 42, suggestion de comptes, limites et réglages d'instance, jetons d'assistant côté écran E 5 (renvoi), suppression d'univers. (source allouée : ≈ 39 Ko ; 8 identifiants)
- `docs/systemes/socle/donnees.md` — Entités transverses et règles de droit d'une phrase chacune (donnees.md Entities, Permission rules), migrations transverses (AD 14, AD 51), conventions de schéma. (source allouée : ≈ 13 Ko ; 0 identifiants)
- `docs/systemes/socle/exploitation.md` — Déploiement et exploitation, sécurité, mode bouchon (KANEVAS_STUB, données de départ), image Docker, page web publiée par version (AD web-publie-*), livraison. (source allouée : ≈ 23 Ko ; 6 identifiants)
- `docs/systemes/socle/interface.md` — Format des écrans, navigation et barre latérale, inventaire des écrans, matrice rôles × écrans × actions, états (vide, chargement, erreur…), refonte visuelle (tokens, polices, composants), maquettes. (source allouée : ≈ 41 Ko ; 0 identifiants)
- `docs/systemes/socle/rust.md` — Socle Rust → Wasm (AD rust-1 à AD rust-10) : forme du workspace, ajout d'un module, preuve et limites. (source allouée : ≈ 10 Ko ; 10 identifiants)

### fiches

- `docs/systemes/fiches.md` — Page principale : modèle de fiche, sections et visibilité (AD 17 à AD 22, AD 58, AD 59), invariants, index des ADR et des sous-pages. (source allouée : ≈ 0 Ko ; 73 identifiants)
- `docs/systemes/fiches/cles-historique.md` — Clés lisibles et adresses (cles.ts), historique d'écriture et restauration (historique.ts), E 24 Historique, contrat d'écriture de synchro, dates de changement. (source allouée : ≈ 26 Ko ; 2 identifiants)
- `docs/systemes/fiches/contenu.md` — Contenu : Markdown (rendu serveur, plafond 100 000), bloc MJ et contenu public, liens [[…]] et leur résolution à la lecture, vue par lecteur. (source allouée : ≈ 30 Ko ; 0 identifiants)
- `docs/systemes/fiches/fiche.md` — La fiche et ses écrans : E 3 (vue d'ensemble), E 8 (liste), E 9 (fiche), création complète (AD 128), titre, suppression (AD 119), parcours P 6, P 7, P 12. (source allouée : ≈ 46 Ko ; 3 identifiants)
- `docs/systemes/fiches/hierarchie.md` — Hiérarchie (parent_id, deplacerFiche, « Contient », fil d'Ariane, « Déplacer sous… »), arbre de E 8, entretien de la collection (P 14). (source allouée : ≈ 29 Ko ; 1 identifiants)
- `docs/systemes/fiches/recherche.md` — Recherche : listerFiches, FTS5, alias et étiquettes, E 17. (source allouée : ≈ 8 Ko ; 0 identifiants)
- `docs/systemes/fiches/relations.md` — Relations et natures, bloc « Fiches liées », mentions « Mentionnée dans », marque « disparu », recherche avancée par liens (fiches-liees complet). (source allouée : ≈ 82 Ko ; 0 identifiants)
- `docs/systemes/fiches/types.md` — Types de fiche : liste produit, deux niveaux (système, univers), sous-types, familles, E 14/E 15 « Types de fiche », P 13. (source allouée : ≈ 20 Ko ; 1 identifiants)

### aventures

- `docs/systemes/aventures.md` — Page principale : aventures comme fiches (AD 122 à AD 127), invariants des tâches de préparation et des comptes-rendus, index. (source allouée : ≈ 0 Ko ; 30 identifiants)
- `docs/systemes/aventures/scenarios.md` — Campagnes et scénarios, statut de jeu, blocs « Préparation » et « Comptes-rendus » de E 9, import et assistant (scenarios-import-assistant), P 3. (source allouée : ≈ 38 Ko ; 1 identifiants)
- `docs/systemes/aventures/suivi.md` — Comptes-rendus de séance (E 13, E 6/E 7 retirés), AD 61, date d'origine, adventure d'un compte-rendu (cr-aventure), P 4. (source allouée : ≈ 26 Ko ; 10 identifiants)

### mediatheque

- `docs/systemes/mediatheque.md` — Page principale : fichiers d'un univers (AD 7, AD 35 à AD 37, AD 65 à AD 67, AD 111, AD 117), stockage, invariants, index. (source allouée : ≈ 0 Ko ; 29 identifiants)
- `docs/systemes/mediatheque/fichiers.md` — Médiathèque E 19, pièces jointes de E 9, deux chemins d'ajout, suppression d'un fichier utilisé, import de fichiers, P 16. (source allouée : ≈ 26 Ko ; 1 identifiants)
- `docs/systemes/mediatheque/illustrations.md` — Illustrations de fiche et de système, cartes illustrées de E 8, E 1 en cartes. (source allouée : ≈ 21 Ko ; 0 identifiants)
- `docs/systemes/mediatheque/images.md` — Images dans le texte (taille et placement, AD taille-*), image attachée, génération d'image par l'assistant, bloc E 12. (source allouée : ≈ 14 Ko ; 3 identifiants)
- `docs/systemes/mediatheque/moteur-image.md` — Moteur d'image (codex, bouchon, AD 45, AD 50, AD 88 à AD 90), connexion depuis l'administration (AD codex-*). (source allouée : ≈ 15 Ko ; 6 identifiants)

### cartes

- `docs/systemes/cartes.md` — Page unique : cartes d'un univers et graphe de relations (E 10, E 11, AD 38, AD 40 à AD 43, AD 68 à AD 72, AD 142), fonds, texte de carte, fiche rattachée, import de cartes, P 9, P 23. (source allouée : ≈ 25 Ko ; 18 identifiants)

### assistant

- `docs/systemes/assistant.md` — Page principale : assistant de membre (catalogue d'outils, transport, disponibilité, AD 26 à AD 28, AD 48 à AD 54, AD 73 à AD 82), index. (source allouée : ≈ 0 Ko ; 35 identifiants)
- `docs/systemes/assistant/agentique.md` — Bibliothèque agentique : éléments, agents, ajout, portes d'administrateur, E 39, P 37 à P 39 (AD agentique-*, AD agents-*, AD ajout-*, AD portes-*, AD sourcesys-*). (source allouée : ≈ 59 Ko ; 31 identifiants)
- `docs/systemes/assistant/jeton.md` — Jeton Claude de l'assistant : fichier du volume, connexion, E 5 « Jeton de l'assistant » (AD 109, AD 112), P 15. (source allouée : ≈ 11 Ko ; 1 identifiants)
- `docs/systemes/assistant/mcp.md` — Porte MCP : adresse, transport, garde, outils, empreintes, refus, historique, essai en mode bouchon (mcp.md, AD 145, AD mcp-*), P 24. (source allouée : ≈ 19 Ko ; 6 identifiants)
- `docs/systemes/assistant/membre.md` — Écran E 12, fil en mémoire, blocs d'événements, bloc « Image attachée » côté assistant. (source allouée : ≈ 8 Ko ; 0 identifiants)
- `docs/systemes/assistant/propositions.md` — Propositions de mise à jour (AD 48, AD 49, AD 79 à AD 82), P 5. (source allouée : ≈ 9 Ko ; 1 identifiants)

### api

- `docs/systemes/api.md` — Page principale : accès par jeton, garde de portée, invariants, index. (source allouée : ≈ 0 Ko ; 35 identifiants)
- `docs/systemes/api/import.md` — API d'import /api/v1 : lots, import de fiches, fichiers, cartes par clé, E 18 « Accès par API », P 10, rejeu. (source allouée : ≈ 48 Ko ; 2 identifiants)
- `docs/systemes/api/jetons.md` — Jetons : niveaux, permissions, jeton unique, niveau administrateur, E 23 « Mes jetons », panneau E 5 « Jetons d'API », P 11, P 25. (source allouée : ≈ 35 Ko ; 6 identifiants)
- `docs/systemes/api/synchro.md` — Kanevas source principale : empreinte, précondition, écritures ciblées, export, API de jeton, P 22 « mise à jour depuis la base d'Éneria ». (source allouée : ≈ 24 Ko ; 0 identifiants)

### outils

- `docs/systemes/outils.md` — Page principale : cadre des outils (DeclarationModule, modules actifs), invariants, index. (source allouée : ≈ 0 Ko ; 11 identifiants)
- `docs/systemes/outils/cadre.md` — Cadre des outils : déclaration, portée par outil, E 20 « Outils », sections de l'outil, AD 137, P 17. (source allouée : ≈ 93 Ko ; 2 identifiants)
- `docs/systemes/outils/catalogue.md` — Catalogues à deux niveaux, import, « Voir les éléments », portée des jetons (E 18), P 20. (source allouée : ≈ 35 Ko ; 1 identifiants)
- `docs/systemes/outils/retrait.md` — Retrait des données d'un outil (D-1 à D-8), boîte de dialogue de suppression, P 21. (source allouée : ≈ 38 Ko ; 1 identifiants)
- `docs/systemes/outils/sections-gerees.md` — Sections gérées (gere_par, état a_jour/perime/desactive), E 9 section gérée, E 12 proposition qui recalcule. (source allouée : ≈ 23 Ko ; 0 identifiants)

### systemes-jeu

- `docs/systemes/systemes-jeu.md` — Page principale : le système de jeu comme dimension séparée (AD 11, AD 23 à AD 25, AD 83 à AD 85, AD 94), index. (source allouée : ≈ 0 Ko ; 22 identifiants)
- `docs/systemes/systemes-jeu/api.md` — Portes API et MCP d'un système (AD mcp-sj-*, AD systemes-api-*), bloc « Systèmes de jeu » de E 23, P 28. (source allouée : ≈ 31 Ko ; 8 identifiants)
- `docs/systemes/systemes-jeu/espace-systeme.md` — Espace du système : barre, E 40, E 41, matrice rôle × entrée, P 40, P 41. (source allouée : ≈ 48 Ko ; 7 identifiants)
- `docs/systemes/systemes-jeu/recherche.md` — Pictogramme et filtre des éléments du système (AD recherche-*). (source allouée : ≈ 10 Ko ; 3 identifiants)
- `docs/systemes/systemes-jeu/surcharge.md` — Personnaliser un élément, revenir, confirmations de disparition de l'original (AD surcharge-*), P 27. (source allouée : ≈ 30 Ko ; 5 identifiants)
- `docs/systemes/systemes-jeu/systemes.md` — Systèmes de jeu : E 15, E 16, éléments comme fiches, systèmes hors univers, bloc « Système de jeu » de E 3, P 8. (source allouée : ≈ 44 Ko ; 1 identifiants)

### carte-spatiale

- `docs/systemes/carte-spatiale.md` — Page principale : outil galaxie SWN, invariants (AD 150, AD edition-1, AD reglages-1, AD masquer-1), index. (source allouée : ≈ 0 Ko ; 21 identifiants)
- `docs/systemes/carte-spatiale/atlas.md` — Import de l'atlas d'un système (AD atlas-*), P 25, P 30. (source allouée : ≈ 10 Ko ; 6 identifiants)
- `docs/systemes/carte-spatiale/edition.md` — Édition par le MJ : ancrer, déplacer, nommer, compléter (AD edition-*), outils via le catalogue (AD outils-*). (source allouée : ≈ 21 Ko ; 10 identifiants)
- `docs/systemes/carte-spatiale/elements.md` — Éléments de la carte spatiale (swn_elements, AD elements-1, lisibilité), E 23 éléments, B 96. (source allouée : ≈ 45 Ko ; 0 identifiants)
- `docs/systemes/carte-spatiale/galaxie.md` — Carte de la galaxie : lecture, E 21, étoiles tirées par le cœur Rust (AD etoiles-*), P 18. (source allouée : ≈ 66 Ko ; 8 identifiants)
- `docs/systemes/carte-spatiale/galaxie-ecriture.md` — Tenir la galaxie : placer, promouvoir, tracer, masquer un système (AD 150, AD masquer-1, B 97). (source allouée : ≈ 31 Ko ; 0 identifiants)
- `docs/systemes/carte-spatiale/liens.md` — Un corps ou une zone lié à sa fiche, la fiche qui le montre (AD liens-*), E 9 ce qui change. (source allouée : ≈ 11 Ko ; 4 identifiants)
- `docs/systemes/carte-spatiale/reglages.md` — Réglages du générateur et catalogue d'aspects (AD reglages-*, E 24), P 23. (source allouée : ≈ 36 Ko ; 9 identifiants)
- `docs/systemes/carte-spatiale/rendu.md` — Rendu des deux cartes au niveau de la référence : géométrie, cœur Rust, couleurs, fond, format d'atlas (AD rendu-*, AD carte-*), états et critères. (source allouée : ≈ 103 Ko ; 25 identifiants)
- `docs/systemes/carte-spatiale/rendu-ciel.md` — Ciel d'un système : champ d'étoiles, ceintures, nuages, heures, comètes, face nocturne (AD ciel-*, AD cometes-*, AD nuit-1). (source allouée : ≈ 24 Ko ; 7 identifiants)
- `docs/systemes/carte-spatiale/rendu-formations.md` — Zones, routes, points de saut, aperçus, illustration d'une formation, plein écran (AD zonesroutes-*, AD sorties-*, AD apercus-1, AD pleinecran-*). (source allouée : ≈ 42 Ko ; 11 identifiants)
- `docs/systemes/carte-spatiale/rendu-modes.md` — Modes (consulter, voyager, créer), adresse, simulation de trajet (AD modes-*), P 28. (source allouée : ≈ 29 Ko ; 4 identifiants)
- `docs/systemes/carte-spatiale/systeme.md` — Intérieur d'un système et carte de système E 23 (AD systeme-*, AD carte-*), lecture par lireInterieur, P 22 « lire et tenir un système ». (source allouée : ≈ 61 Ko ; 13 identifiants)

### vaisseaux

- `docs/systemes/vaisseaux.md` — Page principale : concepteur de vaisseaux SWN, invariants, index. (source allouée : ≈ 0 Ko ; 11 identifiants)
- `docs/systemes/vaisseaux/atelier.md` — Écran E 22 : liste des conceptions et atelier (choix, budgets, enregistrer, recalculer). (source allouée : ≈ 62 Ko ; 0 identifiants)
- `docs/systemes/vaisseaux/concepteur.md` — Le concepteur : calcul, budgets, avertissements, rattachement à la fiche vaisseau, sections gérées, P 19, P 22. (source allouée : ≈ 68 Ko ; 2 identifiants)
- `docs/systemes/vaisseaux/format-catalogue.md` — Format du catalogue (coques, éléments, modifications, écarts, règles du livre, AD blindage-1, B 82 à B 87). (source allouée : ≈ 75 Ko ; 1 identifiants)
- `docs/systemes/vaisseaux/inventaire.md` — Inventaire composant par composant (104) et champs des données réelles par table swn_catalogue_*. (source allouée : ≈ 20 Ko ; 0 identifiants)
- `docs/systemes/vaisseaux/regles.md` — Règles du livre : coques, aménagements, défenses, armes, équipage, mods, modèle révisé. (source allouée : ≈ 17 Ko ; 0 identifiants)

### battlemap

- `docs/systemes/battlemap.md` — Page principale : outil battlemap, invariants (AD 151 à AD 165), index. (source allouée : ≈ 0 Ko ; 21 identifiants)
- `docs/systemes/battlemap/api.md` — Le battlemap par jeton (AD battlemap-api-*, B battlemap-api-*). (source allouée : ≈ 10 Ko ; 11 identifiants)
- `docs/systemes/battlemap/assets.md` — Bibliothèque d'assets et direction artistique (E 25, E 26), P 26. (source allouée : ≈ 19 Ko ; 5 identifiants)
- `docs/systemes/battlemap/cadre.md` — Cadrage : modèle de carte composée, noyau Rust, document JSON, limites, sécurité, essais. (source allouée : ≈ 61 Ko ; 0 identifiants)
- `docs/systemes/battlemap/editeur.md` — Éditeur de carte (E 28), commandes et annulation, liens vers les fiches, compétences et outils de l'assistant, P 27. (source allouée : ≈ 15 Ko ; 18 identifiants)
- `docs/systemes/battlemap/generation.md` — Génération par lots (E 27), moteur d'image du battlemap, transparence. (source allouée : ≈ 13 Ko ; 9 identifiants)
- `docs/systemes/battlemap/jeu.md` — Jeu à la table (E 29, E 30), brouillard, flux d'événements, distance, P 28, P 29. (source allouée : ≈ 20 Ko ; 14 identifiants)

### sons

- `docs/systemes/sons.md` — Page principale : bibliothèque de sons, invariants, index. (source allouée : ≈ 0 Ko ; 24 identifiants)
- `docs/systemes/sons/administration.md` — Étiquettes génériques et purge (E 37, E 38), niveau administrateur, P 35. (source allouée : ≈ 13 Ko ; 2 identifiants)
- `docs/systemes/sons/bibliotheque.md` — Bibliothèque (E 31, E 32, E 33), mesure, recherche, étiquettes, porte API et MCP, P 30, P 31, P 36. (source allouée : ≈ 59 Ko ; 16 identifiants)
- `docs/systemes/sons/sections.md` — Sons d'une section (E 36), bouton de lecture `son:cle:K`, P 32. (source allouée : ≈ 18 Ko ; 1 identifiants)
- `docs/systemes/sons/table.md` — Lecteur et table (E 34, E 35), règles de lecture par type, P 33, P 34. (source allouée : ≈ 10 Ko ; 4 identifiants)

### harnais

- `docs/systemes/harnais.md` — Page principale : suite attestée, niveaux, index. (source allouée : ≈ 0 Ko ; 0 identifiants)
- `docs/systemes/harnais/ecrans.md` — Choix des tests d'écran par les écrans touchés, liste des écrans, interface UI (AD touches-*, AD ecrans-liste-*, AD ecrans-ui-*). (source allouée : ≈ 21 Ko ; 18 identifiants)
- `docs/systemes/harnais/niveaux.md` — Niveaux de test, socle, avancement, installation, outillage, tests par impact (AD niveau-*, AD socle-*, AD avancement-*, AD installation-*, AD outillage-1). (source allouée : ≈ 24 Ko ; 27 identifiants)
- `docs/systemes/harnais/preuve.md` — Harnais de preuve : attente, signalement visible, Playwright (AD harnais-*). (source allouée : ≈ 4 Ko ; 5 identifiants)
