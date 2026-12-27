# Characters: E-45 in play

The controls of play and « Derniers jets » on the character sheet (E-45). The rest of the screen: [personnages-ecrans.md](personnages-ecrans.md). Decisions `AD-personnages-jouer-1` to `7`: [personnages-tranches.md](personnages-tranches.md). The reference mockup `docs/maquettes/e45-fiche-personnage.html` decides the look; this page decides what exists and does what.

## Parts

| Part | In play |
|---|---|
| Skills | every skill of the catalogue in one alphabetical list, one not learnt rolled at −1 (the view's `non_apprises`: psychic skills not learnt are left out, hidden ones are named to the GM outside Player mode only; the read-only sheet of E-24 lists the learnt ones only); the skill's name is a button that opens the roll dialog (`BoiteDialogue`): the six attributes (`Segments`, the skill's own preselected when the catalogue gives one, else none and « Lancer » waits), the talents' situational options as `Interrupteur`s, the options always applied written under them, the armour's penalty |
| Saves, initiative | tapping the box rolls at once |
| Weapons | tapping the name rolls attack and damage at once, with the « Si c'est raté » and shock reminders that apply, in one entry; the damage is written as text (drawn as dice only for a weapon without an attack roll) |
| « Derniers jets » | `PanneauJets` at the bottom right, common to every tab, closed by default with the count; `EntreeJet` entries, newest first, 20 kept, gone after a reload (« Aucun jet pour l'instant. »); « Raté ? Relancer (Expert, une fois par scène) » where the class carries it, never on a re-roll; the page keeps room under its content, so that any control scrolls clear of the folded button (B-189) |
| Health | hit points and system strain (no strain for a character whose maximum is 0): a typed value or − / +, « sur N »; at 0 hit points « 0 PV : hors de combat » with its « ? » |
| Effort | one token per point (`JetonsPoints`: full = committed for the day, half = for the scene, empty = free); tapping a committed token frees it; « + scène » and « + jour » (only while a point is free), « Fin de scène » (only with a point committed for the scene), « Après une nuit » (only with a committed point) |
| Charges | one token per charge (full = available, empty = used), « 6 / 8 », « utiliser » (not at 0), « recharger » (not when full) |
| Journal | the play lines in words (`AD-personnages-jouer-6`) |

## Code

The screen is in `frontend/src/outils/swn/personnages/`: `Page.tsx`, `jeu.tsx` (the queue of gestures), `jets.tsx` (rolls), `controles.tsx`, `gestes-jeu.ts`. `Contenus.tsx` also serves the read-only sheet of E-24: it reaches the controls of play through `ContexteEnJeu` (`en-jeu.ts`) only, and imports none of them; `FournisseurEnJeu.tsx` provides that context on E-45. The dice are `src/outils/swn/personnages/des.ts`, the write is `jouerPersonnage` (`src/services/swn/personnages.ts`) behind `PUT /:pid/jeu` (`src/outils/swn/routes-personnages.ts`). The test files and how to play them: « Tests of play » in [personnages-ecrans.md](personnages-ecrans.md).

## Dice and colours

The shape tells the die: d6 square, d20 hexagon, d8 lozenge (CSS `clip-path`); any other die takes the d6's square and colour; a discarded die is struck through and named « écarté ». The sheet's stylesheet gives the panel its slate header (`--pj-ident`) and the die colours (`--pj-de-6`, `--pj-comp` for d8, `--pj-attr` for d20), the Effort tokens `--pj-psy` and the charge tokens the objects' ink: `frontend/src/ui/` reads `--jeu-*` and `--jeton-couleur` and never names a `--pj-*` token.

## Roles

The linked player and the GM outside Player mode have every control; a GM in Player mode has them on the characters linked to their account only. Rolls write nothing: every reader of the page rolls. A control is never shown greyed to someone without the right: the values stay text.

## States

| State | Behaviour |
|---|---|
| saving | the new value shows at once; gestures are sent one at a time |
| conflict | the values go back to the last saved state; « Cette fiche a changé » + « Recharger » at the top of the page (the rolls are kept) |
| refusal | the values go back; « Vous ne pouvez pas modifier ce personnage. »; the controls of play and the rolls' buttons disappear (the panel stays, with its « Raté ? Relancer », which writes nothing) |
| any other failed write | the values go back; « Connexion perdue — rien n'a été enregistré. » + « Réessayer », which sends the whole state of the last gesture again, at the tap only |
| the network is down | « Connexion perdue. » at the top of the page |
| « Recharger » fails | the error's text + « Réessayer », which reloads |
| typed value out of bounds | the box goes back to the saved value and says « Entre 0 et N. »; nothing is sent |

The conflict and failed-write messages stay until « Recharger » succeeds or « Réessayer » is tapped, even if a later gesture is saved. Nothing is kept in the browser to be sent later (R-7).
