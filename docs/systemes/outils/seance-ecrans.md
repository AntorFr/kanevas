# The session of play: the screens

The two tools, the contracts, the services, the rules and the decisions are in [seance.md](seance.md).

## The page

The screens of the session are the site's, online and in the app. Code: `frontend/src/outils/table/seance/` (the core), `frontend/src/outils/swn/seance/` (the game system), `frontend/src/ecrans/seance-jeu.tsx`, `seance-affichage.tsx` and `seance-accueil.tsx`.

| Address | Screen |
|---|---|
| `/univers/:id/outils/table/seance` | the choice of a session, in the clothes of the table: a card plays it, « Préparer » on the card opens its preparation |
| `/univers/:id/outils/table/seance/:cible` | one session in preparation: the generic screen with a target; `:cible` is the key of the session |
| `/univers/:id/outils/table/seance/:cible/jeu` | the game screen, a surface; the two modes « Préparer » and « Jouer » name the session by the same parameter |
| `/univers/:id/outils/table/seance/:cible/affichage` | the players' screen, outside the frame |
| `/table` | the home of the app (`seance-accueil.tsx`), outside the frame and outside any universe; outside the app it answers « Page introuvable. » and reads nothing |

| File (under `frontend/src/outils/table/seance/`) | What it freezes |
|---|---|
| `donnees/port.ts` | the access of the screens to a session: the session in play (`AccesSeance`), the players' view (`AccesVue`), the preparation (`AccesPreparation`), the sound output (`SortieSon`); the codes of a failure; where the access stands (the server, or the device under its lease) |
| `donnees/contrat.ts` | the bridge between the page and the app, version 1: the local scheme `kanevas-local://localhost` and what it serves, the envelope, the refusals, a strict schema per message, per reply and per event. `creer_partie` carries `dernier_n`, the last `n` the server holds for the pen (a reinstalled device does not number from 1); `supprimer_paquet` removes a package from the device, once nothing played on it is left to bring back |
| `modules.ts` | the registry of the page per session module: the GM's panel, the drawing on the players' screen, the sentences of the journal; per tool, the pure rules the page runs in the app, who may make a cited roll (`candidats`), which rolls a text may cite (`jetsCitables`), the band of the notes (`bandeNotes`), the forms of its elements (`genresElement`) and what it adds to the shell of the game screen (`coquille`) |
| `modes.ts` | the five addresses and the two modes |

`src/outils/table/seance/exemples/` holds the example session, invented from end to end (`seance-exemple.ts`, completed by `src/outils/swn/seance/exemples/seance-exemple.ts` for what a game system brings, and filed whole as `paquet.json`), and one JSON example per message, reply and event of the bridge (`pont/`), generated from it. Every state of that example comes from its module.

Outside `donnees/`, no source of the session names the API, the network nor the bridge (`donnees/source.test.ts`): AD-seance-3, [ad-seance-3](../../adr/ad-seance-3-in-the-app-a-session-is-played-without-a-connection.md). In the app the page runs the pure rules itself: AD-seance-4, [ad-seance-4](../../adr/ad-seance-4-the-page-runs-the-pure-rules-of-the-session.md).

## The preparation page

`frontend/src/outils/table/seance/preparer/`, a page of documents in the theme of the reader (not the palette of the table).
GM only, outside player mode: anybody else gets « Page introuvable. ». Everything goes through `AccesPreparation` (`port.ts`)
and `Entourage` (`donnees/entourage.ts`: adventures, members, what was played apart); no screen names an address.

- One reading, `GET …/preparation`, plus the elements the session owns. Every write is followed by a new reading.
- A refusal because somebody else wrote reads the session again under its message. An element changed elsewhere is not overwritten.
- Under a lease the page reads and writes nothing; it offers to take the session back from the device (`emporter/rompre.tsx`).
- The form of an element of the core comes from its schema. A tool brings the forms of its own genres (`genresElement` of `modules.ts`): for `swn/seance`, `outils/swn/seance/preparation/` holds the ground fight, the space fight and the race, whose ships and opponents are taken by name from the catalogues or among the expected participants. A genre nobody on the page knows is edited from the shape of its data.
- The key of an element, and of a line, is drawn from its name once, and never typed. What an element cites is chosen by name; a sound or a picture is only proposed. The free settings of a display remain JSON.
- Each `quoi` of a missing thing has a name, a remedy and a place to go (`REMEDES`, `textes.ts`), held by a test.
- A participant is written back with the source that was read. One that comes from no sheet is named, and nothing is written.
- « Ouvrir la séance » leads to the game screen, which opens the session.

## The engine of the page

The screens speak to one port (`donnees/port.ts`), never to a server nor to the app.

| File (under `frontend/src/outils/table/seance/donnees/`) | What it does |
|---|---|
| `moteur.ts` | the port played by the page itself: one gesture at a time, decided by the core, filed whole or not at all |
| `depot.ts` | what the engine needs of a store: texts to read, one gesture to file, the players' view to show |
| `depot-memoire.ts`, `depot-pont.ts` | the store in memory (tests, screens without an app) and the local base of the app, through its bridge |
| `http.ts` | the same port over the server: session, preparation, players' view |
| `jeu.ts` | the game of a package (`monterJeu`): the rules, the players' view and the words of the journal, from the thread, the core and the pure rules of each tool whose share the package carries |
| `branchement.ts` | the two realisations the game screen opens: on the site the universe the address names (id or key) is read once and only its GM goes on; in the app the session is the one of the device the address names, by the id of its universe |
| `son-web.ts` | the sound that comes out in a browser: it does what it is told and decides nothing |
| `sortie-son.ts` | the sound that comes out in the app, by the `son/*` messages of the bridge: one output per page, which outlives the game screen |
| `echo.ts` | the gestures of this page told to those that must act on them once (a one-shot sound): reading the journal again replays nothing |
| `choix.ts` | whether the page runs in the app: the tag `kanevas-app`, read in one place and loading nothing of the session |
| `appareil.ts` | what the device holds: one line per package, and the party under way of a session, which is the one with a lease |
| `emport.ts` | taking a session away and bringing it back, over the bridge: one gesture at a time |
| `rupture.ts` | breaking a lease, on the site alone |
| `report.ts` | the access of the report, over the server |
| `essai-commun.ts` | one series of gestures and the core's outcome, which every realisation is held to: the engine of the page, and the server (`src/services/table/essai-commun.test.ts`) |

- After a failed write the engine reads the store again: the gesture is there or it is not, never guessed.
- A gesture whose answer is lost keeps its token until the session moves, so that trying again never plays it twice.
- Reading or writing the durable sheets (`rafraichir`, `reporter`) needs the server: refused with `en_ligne_seulement`.
- Every twentieth gesture files the prints of every state, for the upload to compare.
- The players' access asks for the view and nothing else, and tells its screen only when the view has changed.
- For now the game screen is the GM's alone: any other reader gets « Page introuvable. », and the session is not asked.
- `portraits` of the package says whose picture is which file, by the key of a participant or of a lore sheet. Optional in the contract: a package made before it draws people without their picture. A character without a portrait has the illustration of its linked sheet when the players may see it (the sheet and the file); reserved to the GM, everyone has the initials at the table, the GM too, though the character's page shows it to the GM (AD-import-portrait-3). Its own portrait, whoever set it (the GM, the linked player or the import), is shown to everyone at the table, even when its file is reserved to the GM. Given Marta without a portrait, linked to an illustrated sheet the players read, when the GM opens the preparation, then her illustration shows there and, once she is shown, on the players' screen; given that illustration reserved to the GM, then both show « MV ».
- The pure rules of the game system are `reglesSwn` (`frontend/src/outils/swn/seance/regles.ts`), the same objects as the declaration of the server; `regles.test.ts` holds the two together.

The components of the table are under `frontend/src/outils/table/seance/ui/` and are taken from its `index.ts`, which brings the palette and the three style sheets; `planche.tsx` is their control board.

## The shell and what fills it

The game screen is a shell (`coquille/`): the bar, the tabs, the centre, the right-hand column. Each tab, each panel, the scene of the bar, the column and the place of the brief messages are a line of a registry: `coquille/registre.ts` for the core, `outils/swn/seance/registre.ts` for the game system. Every tab is filled: « Notes » by the core, « Personnages », « Combat », « Vaisseaux », « Course » (shown only when the session has a race) and « Carte » by the game system. The core also brings the scene of the bar, the panels of the notes, « Dés et journal », the enlarged players' screen, the panels of the column, the report on the sheets, the brief messages and the column itself (`regie/`); the game system brings the panel `combat-sol`.

### The home of the app and the journal

`accueil/` is the first screen of the app. It reads the device only (`donnees/accueil.ts`, over the bridge); the site is asked for one thing, the sessions one may bring down. It never starts nor stops a sound, and never shows an image marked as a surprise. Its address is `/table` (`CHEMIN_ACCUEIL_APP`, `frontend/src/ecrans/seance-accueil.tsx`).

`journal/` holds ONE reading of the journal per open session (`tenue.ts`): the whole of it once, then its tail after each signal. An undone line stays, struck out; the line of the undo carries « Rétablir ». A message offers the way back for six seconds after a gesture of the GM. It lies in a place the column always keeps, so it covers no key and moves none. Where a journal is in sight (`useJournalVisible`), its own key « Annuler » is the way back and only a failure is still said (`bandeauDit`). A roll that is completed is said by the roll and its total (`jetDeLEntree`). None of it is in the page while the tablet is shown to the players.

### Taking a session away and bringing it back

`emporter/` is a page of documents, in the theme of Kanevas, opened from the home (`?emporter`). It says what the device holds, whether each session is
ready to play and otherwise which of the four things is missing (opened, leased, the rules of the page, every file), and what the site offers.

- Its access is `donnees/emport.ts`, over the bridge: the app speaks to the site, one gesture at a time. The party is laid as soon as the lease is held.
- The device lists one line per package. The party under way is the one with a lease (`donnees/appareil.ts`), never the most recent line.
- A copy leaves the device when it was only downloaded, or once everything went up and its lease is over.
- Breaking a lease is the site's alone (`donnees/rupture.ts`, `emporter/rompre.tsx`).
- In the app the state of the network never makes the page « disconnected »: `frontend/src/api.ts` reads the tag of the app (`donnees/choix.ts`).

### The control column

`regie/` holds what no part of the game screen owns: the right column, its five panels, the way out of the sound, and the
opening of a session.

- The column assembles the components of `ui/`: the preview of the players' screen with « Images » and « Tout masquer », the
  block of the moment, « Ensuite · scène N / Enchaîner », the message of the last gesture, up to four sounds of the scene,
  « Tous les sons ». The last rolls stay in the panel « Dés et journal ».
- The block of the moment: in a fight or a race, the order and the alert; otherwise the next stage of the tracker, one
  counter, the alert.
- When the height runs short, the preview gets smaller, whole; no key does.
- « Ensuite » says « Image prête », « Sons prêts » when launching the scene would neither show nor play them by itself.
- One full key per screen: « Enchaîner » steps back to an outlined key while the centre shows a full key of its own.
- « Enchaîner » keeps its own way back for six seconds, in its block; the message of the journal stays silent for it
  (`ecrire(…, { tu: true })`). Every other gesture is undone by the one message of the journal.
- Sound: the state of the session says what is asked; `regie/sons-regles.ts` compares it with what the output plays and
  sends the difference only. The output is `son-web.ts` in a browser, the `son/*` messages of the bridge in the app
  (`donnees/sortie-son.ts`). A one-shot sound is played once, by the device that sent the gesture (`donnees/echo.ts`);
  reading the journal again replays nothing.
- A browser that holds the sound back says so in the column, with a key to enable it. Nothing starts by itself.
- In a browser the sound stops when the game screen leaves; in the app the output belongs to the page, outlives the
  game screen, and the home shows what still plays.
- Volumes belong to the device and are never written in the session. « Tout couper » in the game is a command of the
  session (`table/fil:sons_couper`), undone like any gesture.
- A session that is prepared and never opened has no thread: its GM is offered « Ouvrir la séance », with what the
  preparation still misses. The menu of the bar closes the session and reopens it; closing is not undone, it is reopened. Closing asks first (`regie-clore`) and says what is still open; the sounds stop in the same gesture.
- `/table` is the home of the app, outside the frame. Outside the app it answers « Page introuvable. » and reads nothing.
- The gestures every part shares are in `gestes.ts` (`commandeFil`, `commandeSocle`, `direEchec`).

### The notes

`notes/` fills the tab « Notes », the scene of the bar, and three panels: `notes-scenes`, `notes-texte`, `notes-jet`.

- The moments of the scene are its tabs, then come its outcomes and asides. Each has two halves: « Aux joueurs », what is read aloud and the picture to show, and what is the GM's. At the foot, the band a tool brings (`bandeNotes`) shows the characters the text names and the ships.
- While the tablet is shown to the players, the GM's half is not in the document.
- The server renders `jet:` and `action:` links as inert marked spans. The page turns them into keys: an action sends `table/fil:agir`; a roll opens « Qui lance ? » and is written with its threshold. A roll asked by a way through carries that way (`sys.facon`): once its total is known, the page marks the way passed (total at least the threshold) or failed (`table/fil:marque`, daughter of what gave the total) and the text of that outcome is shown. « Changer le total », on that way and in the panel of the roll, says the total anew (`table/fil:jet_completer`): the roll stays, and its result follows. A roll cited anywhere else says neither.
- Reading another scene writes nothing. Launching one is a single command, so one undo takes its whole setting back.
- A consequence is offered as a key; a mark applies nothing by itself. Only a way without a roll is marked by hand (« Fait »).
- Where the GM is reading is the memory of the screen (`memoire.ts`), one per access, never the session's.

### The players' screen

`joueurs/` draws what the players see. `VueJoueurs` is the only drawing: the television (`…/table/seance/:cible/affichage`), the preview of the column and the enlarged view of the GM call it with the same built view.

- It draws what `VueTable` carries and nothing more: no hit points, no maximum, no threshold, no reason why a layer steps back.
- Every size is in `cqh`, hundredths of the height of the drawing. No text under 4.5, 5 of margin on the four edges.
- An alert is laid over everything but a display, a portrait included: the only layer a portrait keeps.
- With nothing shown, the screen waits: the picture marked « Image de l’écran d’attente », else a sky, with the name of the universe and the title of the session. In the app they come from the package (`univers`, optional, and `seance`).
- A stage of a race has its own picture (`image`), else the one its scene shows. A ship keeps one colour for the whole race, given by the order of engagement.
- The alert never blinks. `clignote: false` removes its two slow beams.
- A display (artefact) lives in a sandboxed frame: scripts, never the same origin. It receives `kanevas.artefact` (`pour`, `reglages`, `etat`); only the copy of the GM is listened to, for a change of state. Its files come from a ZIP archive: AD-seance-5, [ad-seance-5](../../adr/ad-seance-5-a-display-runs-in-an-isolated-frame.md).
- A field of a display follows a counter shown to the players, or what an episode publishes in its shape (`artefacts/publications.ts`). Its fields are shown in the order of the list `ordre` the deposit writes, never in that of an object.
- The order of a fight is drawn by `OrdreJoueurs`, which knows no rule; the module of a fight calls it from its `vueJoueurs`. One order at a time: the last one shown takes the place of the other, in the same entry. An opponent has a name there as soon as the GM made them visible, never as a silhouette. A counter stands above the order.
- Its colours are in `ui/palette.css` (`.ts-vue-joueurs`): they do not depend on the theme.

### The characters

`frontend/src/outils/swn/seance/entites/` fills the tab « Personnages » and gives the panels of `swn/pj`, `swn/pnj` and `swn/vaisseau`.

- Hit points are a figure in a box, never a gauge. Every gesture writes a difference, and is undone by one key.
- The figures of a character are computed by the Characters tool on the state of the session. Its catalogue is read by `donnees/part-outil.ts`: from the package in the app, from the server on the site. Without it, the sheet says so and keeps what the state says by itself.
- A roll shows its dice and its total, never a verdict. The attribute of a skill is added after the dice, by a command that completes the roll: the sheet and the journal show the same total.
- Who is in the scene is worked out: the hosts of its section, and whoever one of its episodes names.
- The tablet turned to the players shows every player character with its armour class and its hit points, set by − and +. No NPC, no sheet, no note, no typed box. « No hit points » is a rule of the players' SCREEN (the second display) alone.
- A refusal is shown there only when it is about a player character (`Avis.espace`); any other stays for the GM.
- « Fiche complète », on the panel of a player character, leads to the page of the Characters tool, with « Retour à la séance », which opens the sheet that was left (`useSelectionDeVue`). It is on when the server answers (`EtatAcces.mode === 'serveur'`, link not lost), and off with its reason otherwise.

### The fights on the ground

The tab « Combat » opens both kinds of fight, on the ground and in space. `frontend/src/outils/swn/seance/sol/` draws the first, gives the panel `combat-sol` and draws `swn/sol` on the players' screen.

- The tab lists EVERY fight of the session, on the ground and between ships: the one under way first, then those of the scene in
  play, then the others. It opens by itself on the only one under way. « Nouveau combat » asks which kind; « … » renames a
  fight, puts it back to its start or opens it again, or takes it out of the list; « Nouveau combat » puts back those taken out.
- Nothing goes by itself: the app rolls the dice of the opponents, the GM says whom a shot goes to and how much it takes. What waits stands above the journal.
- A squad is one head in the order and one card, with one die per member who stands.
- The target of a shot is taken in the order of the fight: a ship is never offered.
- « Remettre au départ » goes back to just before the first round. The characters keep what they lost, unless they are ticked.
- Which fight is open and who is looked at belong to the screen, never to the session.
- The players' screen shows who plays and who follows, in pictures: no hit points, no armour class, no name of an NPC. While the tablet is shown to them, nothing of the GM's is in the document.

### The ships and the space fight

`frontend/src/outils/swn/seance/espace/` fills the tab « Vaisseaux », plays the space fight inside the tab « Combat »
(`combat-spatial.tsx`) and draws `swn/espace` on the players' screen.

- The tab « Vaisseaux » is a gallery (ours, those of the session, those of the catalogue), then the sheet of one, full page.
  The hull and the damaged systems are one state, read alike in the gallery, the sheet and the fight.
- A ship expected in the session and the line of a fight that names the same combat sheet are ONE ship.
- A post whose skill is not in the catalogue of the characters is said on the screen; it counts as untrained.
- The FIGHT card (figures of the moment, what weighs on the ship, what each post may do) and the DETAILED sheet
  (`entites/fiche-vaisseau`) are two things; the second is reached from the card and from the list.
- A crew of NPCs is set as a whole, and the app rolls for it. A player's total is typed, or rolled by the app on demand.
- « Changer » sends the settlement again in place of its entry: nothing is applied twice. What came after a crisis
  (`echanger`, `sans_crise`) is taken back by its own line, never replaced.
- A ship comes from the session, from a combat sheet of the catalogue, or is made up on the spot. A made-up one can be kept:
  its state does not change, the report of the session lists the sheet to create.
- The players' screen has the order, the name of who plays and the round; no figure of a ship.

### The race

`frontend/src/outils/swn/seance/course/` fills the tab « Course », and gives the panel and the players' drawing of
`swn/course`. The tab exists only when the session has a race, prepared or opened.

- The list shows the races of the scene in play first, then the others. Opening one creates its episode, then engages
  everyone: a ship that cannot be copied leaves the race open, and is engaged by hand.
- One plain key takes the race further, one step at a time. When the table owes a die or a roll, the head says which one.
- Aboard a ship of the players, one touches a face: the actions are those of that person.
- An action closed to the crew keeps its place and says why. What the GM corrects by hand is under « Régler ».
- A stage whose scene shows a surprise picture asks first. « Partir sans l'écran » launches the scene without its picture.
- « Reprendre juste avant cette étape » puts the race back before the start of a stage, and is undone like any gesture.
- The players see the stage, the places and the points, then the podium: no hit point, no roll, no card.

### The star map

`frontend/src/outils/swn/seance/carte/` fills the tab « Carte » of the GM with the standard view of the map, read only.
The players only see what is public in Kanevas: no list of hidden things, no choice place by place, no framed picture.

- It reads one document, `PaquetCarte`: `contributions['swn/seance'].carte` of the package in the app,
  `GET …/outils/swn/seance/carte` on the site. After that nothing is asked of the server.
- The two drawings are those of the galaxy tool. They take their blocks and exits from `ContexteSourceCarte`.
- A touch takes the nearest place within 30 px; when two are as close, the screen asks which one.
- While the tablet is shown to the players, the map is computed again at their level: nothing of the GM is in the document.
  From a hidden system the screen goes back to the galaxy.
- « Montrer aux joueurs » is one gesture of the session (`montrer`, view of genre `outil`, module `swn/carte`), undone like any
  other. What the GM then frames, opens, touches and points at follows live (`montrerEnDirect`, `PUT …/direct`): in memory,
  never journalled. After a restart the players see again the pose of the gesture.
- `src/outils/swn/seance/carte-montree.ts` is the one place that makes what leaves: read at the level of the players from the
  start, against closed schemas. From a hidden system nothing leaves, and the players keep the last view.
- « Pointer »: a touch lays a mark that goes by itself after three seconds, a stroke that closes a surface leaves a region until « Effacer ».
- On the GM's map, what the players do not read carries « MJ seul » after its name, jump points included.

## To be written with their slices

The preview of a display in the preparation; telling the app that a sheet changed on the site while the session is away; the name of a sound in the package, whose key the journal says in the app; renaming or removing a fight, and an opponent made up without a profile.
