# Characters: E-45 printed

« Imprimer… » in the header of the character sheet (E-45), and the sheet of paper it makes: A4 landscape, front and back. The rest of the screen: [personnages-ecrans.md](personnages-ecrans.md). The slice's decisions `AD-personnages-imprimer-1` to `4` are at the end of this page.

**What decides what.** The reference mockup `docs/maquettes/e45-fiche-imprimee.html` decides what one **sees** on the paper (`?cas=marta`, `?cas=sans`: nothing for the back, `?cas=long`: long lists and texts; it prints as it stands); this page decides what **exists and does what**. The button is drawn in `docs/maquettes/e45-fiche-personnage.html`. The look is that of the request (B-182: frames with cut corners, hexagons) in the families of colour of the sheet, on white; every colour is doubled by a title or a shape, so that it reads in black and white.

## Parts

| Part | What the person does or reads |
|---|---|
| Header, « Imprimer… » | a neutral button with a printer, before « Menu du MJ » and « ⋯ » (and there even when neither is), whatever the tab. A press shows « Préparation… » on it, then the browser's own print dialog opens, already set to A4 landscape without margins. The sheet is never shown on the screen: there is no preview but the dialog's |
| Front (page 1) | a band with the name and « fiche de personnage », then four columns of framed blocks, in this order. **1**: « Attributs » (score in a hexagon, name, modifier in a filled round), « Sauvegardes », « Santé ». **2**: « Compétences », « Talents ». **3**: « Combat », « Armes », « Charges », « Pouvoirs psy ». **4**: « Identité », « Progression », « Équipement » |
| Back (page 2 and after) | a band with « <nom> — détail » and « verso », or « verso 2 sur 5 »; four columns of running text, in this order: what the front could not hold (« Équipement (suite) »…), « Talents », « Capacités de classe », « Pouvoirs psy », « Objets » |
| Blank page | added last when the count of pages is odd: the next sheet printed starts on a front |

**What each block holds.** Every figure and word is the view's, as the screen shows it at that moment.

| Block | Content |
|---|---|
| Attributs, Sauvegardes | the six scores, names and modifiers; the three saves, « 1d20 ≥ score » |
| Santé | « 15 sur 18 », and one square per hit point, the lost ones struck; « Tension système », « 1 sur 11 », one round per point, those taken struck (absent when the maximum is 0). « barré : perdu ». Above 80 hit points, one box « à écrire » instead of the squares |
| Compétences | the skills learnt, by name: five dots, filled as on the screen (one at level 0, five at level 4), the level as a modifier; last line « Compétence non apprise : −1. » |
| Talents | the name, « niveau 2 » from 2 on, its one-line summary; « détail au verso » |
| Combat | armour class and its source, attack bonus, initiative « 1d8+1 », movement with « par round » under it, or « légèrement encombré », « lourdement encombré » in its place; under them, when they exist, the damage reduction, the notes of combat and the armour's penalties to tests, on one centred line that wraps, separated by « · » |
| Armes | a line per weapon ready or stowed: name, to-hit (« sans jet » without one), damage; under the name range, shock, mods and « rangé » |
| Charges | per object with charges: « 6 sur 8 », one round per charge, the used ones struck; « barré : utilisé » |
| Pouvoirs psy | « détail au verso »; the Effort, one double box « scène / jour » per point, the committed half struck; then a line per power: name, level, summary |
| Identité | the name, the portrait or its initials, and nothing else (B-182) |
| Progression | the level, the class with its partial classes, the background; « XP » with the total and « niveau suivant à 12 »; « Crédits » with the amount; both with room to write |
| Équipement | « prêt 6 / 7 · rangé 2 / 14 »; a line per object: name on the sheet, quantity, state, the ready ones first; what is left aboard in one last line, « À bord (sans poids) : … » |
| Back: Talents, Capacités de classe, Pouvoirs psy, Objets | the whole text of each: the talent's levels held, the class's features, the disciplines then the powers, the objects on oneself (ready or stowed) that have a text, once per object of the catalogue, with the text of their mods |

**A block without content is absent**, frame included: no « Pouvoirs psy » without Effort nor power, no « Charges », « Armes », « Talents », « Compétences » nor « Équipement » without a line of their own. Never printed: the homeworld, the employer, the **player** (B-195), the notes, the rules mark, « modification libre », the linked sheet, the journal.

**Nothing is cut and nothing is lost.** Front blocks keep their column; when a column is full, the lines left go to the head of the back under « <Bloc> (suite) », and the blocks after them whole. On the back a text runs from a column to the next, and from a page to the next.

## Roles

| Account | « Imprimer… » |
|---|---|
| Linked player; GM outside Player mode, on every character of the universe, « Sans joueur » included; GM in Player mode on a character linked to them | yes |
| GM in Player mode on another character; another member; a non-member; the tool turned off | — (« Page introuvable. ») |
| Creation (E-46), a deleted character read in E-24 | no button |

The paper is the same for each of them.

## States

| State | Text and behaviour |
|---|---|
| page loading, in error, not found | no button: it comes with the sheet |
| preparing | « Préparation… » on the button, busy; the rest of the page stays usable. Hidden from the screen and from a screen reader, the sheet is laid out, its fonts and portrait awaited |
| portrait slow or unreadable | after 5 s, the initials in its place |
| ready | the browser's dialog; closed, printed or not, the page is as before, on the same tab |
| failure | at the top of the page « Impossible de préparer l'impression. » + « Réessayer » |
| offline | it prints: the sheet is made from the page already read, nothing is asked of the server; a portrait not already loaded gives the initials |
| a write under way, or refused | the sheet prints what the page shows when the button is pressed |
| level being chosen, rules not met | the button stays; the paper shows the figures of the page and says nothing of the rules |
| nothing for the back | the front and a blank page |
| long content | a name of 120 characters wraps in « Identité » and is cut by « … » in the bands; 200 objects, 20 talents, a text of several columns: as many backs as needed, an even count |

**Where the text goes past the mockup.** « Préparation… » and the alert are drawn by neither mockup: they are the button's and the page's own forms (`docs/charte.md`). The encumbrance takes the place of « par round », and the notes of combat join the damage reduction and the armour's penalties on the line drawn under the boxes. The mockup's « Effort » has three points and its texts are invented; the figures come from the view.

**Known limits.** A browser that ignores `@page` leaves the paper's orientation to choose in its dialog. A browser or an application shell without a print dialog opens nothing: the page is as before. « Ctrl+P » without the button prints the page as the browser does.

## Criteria

Characters placed by the test, and « invented views »: the route's answer replaced in the browser by one the test writes (AD-personnages-imprimer-4). The characters: « Court » (linked to Léa, no power, no talent, two objects without text) and « Long » (« Sans joueur », 60 objects, long texts). The seed's Marta is Léa's.

- Given Léa on Marta, when she presses « Imprimer… », then the button says « Préparation… » and the print dialog is asked for once; the sheet is A4 landscape, its number of pages is even, and the tab open before is still open.
- Given « Court », then the paper has 2 pages, the second blank, and no « Pouvoirs psy », « Talents » nor « Charges ».
- Given « Court » printed by Léa and by Mira, then the two papers have the same text, without « Léa », its notes nor its rules mark.
- Given « Long », then the count of pages is even and at least 4, every one of the 60 objects is on the paper, those that the front could not hold under « Équipement (suite) » at the head of the back, and the last words of the longest text are on a back.
- Given a character with 15 hit points of 18 and a charge used, then three squares and one round are struck, and « 15 sur 18 » is written.
- Given a character with 95 hit points, then one box replaces the squares.
- Given a portrait, then it is printed, and not the initials; given one that never answers, then after 5 s the initials are, and the dialog opens.
- Given the network cut after the page was read, then « Imprimer… » still opens the dialog.
- Given a preparation that fails (`window.print` that throws once), then « Impossible de préparer l'impression. » + « Réessayer » show, and « Réessayer » opens the dialog once the cause is gone.
- Given the dark theme, then the paper is white with the light theme's inks, and the page behind is still dark.
- Given a page still loading, or in error, then no « Imprimer… ».
- Given hit points changed while their write is under way, then the paper has the new figure; given that write refused, the figure gone back to.
- Given a level being chosen, or a red rules mark, then « Imprimer… » is there and the paper has no word of either.
- Given a name of 120 characters, 200 objects and 20 talents (invented view), then the name wraps in « Identité », ends with « … » in the bands, and no line is lost.
- Given a character without skill, weapon nor object (invented view), then these three blocks are absent.
- Given Mira on « Long », then « Imprimer… » shows before « Menu du MJ »; given Mira in Player mode on « Long », Roxane (a player of the universe, not linked to her) on Marta, a non-member, or the tool turned off, then « Page introuvable. »; given Mira in Player mode on a character linked to her, then « Imprimer… » shows; given E-46 or a deleted character in E-24, then no « Imprimer… ».
- Given 834 px and a coarse pointer, then « Imprimer… » is at least 44 px high and the header does not scroll sideways.
- Given the pages of the two characters, then they match `?cas=sans` and `?cas=long` of the mockup; the frames have cut corners and the scores hexagons.

## Decisions

- **AD-personnages-imprimer-1 — The paper is a component fed by the view, mounted for the print only.** Binds: AD-personnages-1, 9, B-182, B-195. Prevents: a figure computed for the paper, a player's name printed, two layouts of the same block. Rule: `frontend/src/outils/swn/personnages/impression/` holds `blocs.ts`, pure: `blocsDe({nom, portrait, fiche}) → {colonnes: Bloc[][], detail: Detail[]}`, the only place that says which block exists, in which order and with which lines; and `Feuille.tsx` (`FeuilleImprimee`), which draws them with the components of `docs/charte.md` « Components of `kanevas-personnages-imprimer` ». `fiche` is the view's sheet **with the values of play the page shows** (hit points, strain, Effort, charges, states: those of `jeu.tsx`, a gesture still being sent included) and the skills learnt only (`Page.tsx` adds `non_apprises` to the list of the screen). The homeworld and the employer have no field in the view (B-195): there is nothing to hide. `vue.joueur`, `vue.notes`, `vue.ficheDeLaBase`, `problemes` and `droits` are not read there. No route, no service, no field added to the view: what is missing from the browser's type (`xp_prochain`, `enc.mouvement`, `techniques[].base`) is already in the answer. *Rejected:* the page of the screen restyled by `@media print` (tabs, controls, one tab mounted at a time); a list of the skills not learnt (the GM's view names the hidden ones, the paper is handed to the player: one line says −1 for all).
- **AD-personnages-imprimer-2 — The front is measured, the back is one flow cut into windows.** Binds: AD-personnages-9 (even count), P-54's failure path. Prevents: an odd count, a line lost at the foot of a column, a hand-written algorithm that cuts paragraphs. Rule: the sheet is mounted in `document.body` by a portal, `visibility: hidden`, out of the flow, `inert` and `aria-hidden`; **after** this first layout, `document.fonts.ready` is awaited — before it no face is asked for, and a front measured with a fallback face overflows (seen on the mockup) — with the portrait (`decode()`, 5 s at most). Then `couperColonne(hauteurs, place)` (`pagination.ts`, pure) says for each column of the front how many lines hold; a block of which no line holds goes whole; « Attributs », « Sauvegardes », « Santé », « Identité », « Progression » and the boxes of « Combat » are never cut (their greatest height fits); the notes of « Combat », all together, are one line like the others: first in their column, they hold in practice. The back is one element of four columns of fixed height (`column-fill: auto`): the browser breaks the texts, and its `scrollWidth` gives the number of pages, `versosDe(largeur, largeurDePage)`, measured with columns 2 mm shorter than printed, so that the print never needs one more. Each back page shows the same flow shifted by one page's width in a window that hides the rest. `pagesDe(versos)` adds the blank page when 1 + versos is odd. *Rejected:* letting the browser break one long back (its count of pages is unknown before the print, so no blank page can be added); blocks placed one by one from their heights (a text longer than a column has to be cut by hand).
- **AD-personnages-imprimer-3 — The print rules live and die with the sheet.** Binds: AD-personnages-allure-1, B-189, B-190. Prevents: every other screen of Kanevas printed in landscape without margins, a sheet left in the dark theme, a dialog that photographs a page already emptied. Rule: `@page { size: A4 landscape; margin: 0 }` is in a `<style>` that the sheet mounts, never in a style sheet; under `@media print` and only while the sheet is there, the other children of `body` are not displayed. The sheet takes the light values by joining the light theme's rule in `tokens.css` (`.feuille-imprimee, :root[data-theme="light"] { … }`): no value copied, no token added; `print-color-adjust: exact`. Colours are tokens only; the source scan of the sheet's folder (`allure-source.test.ts`) reads `impression/` too. Then two frames after the last layout, `window.print()`. The sheet stays mounted and hidden after the dialog and leaves when the view changes, at the next press or with the page: some browsers report the end of the print before they have read the page, so `afterprint` is not used. The sheet is a copy of the view taken at the press. *Rejected:* a named page (not every browser of a tablet reads it).
- **AD-personnages-imprimer-4 — Proof.** Binds: the slice's exit. Rule: `blocsDe` and the three functions of `pagination.ts` have unit tests on figures written by hand. On screen, one Playwright file, `window.print` replaced by a counter: characters placed by `poserPersonnage` in « Éneria d'essai » with texts and objects of a test catalogue; after the press, `page.pdf({preferCSSPageSize: true, printBackground: true})`, whose pages are counted in its bytes (`/Type /Page`, no PDF library) and whose size is read in its `/MediaBox`; under `emulateMedia({media: 'print'})`, the last block of each front column ends above the foot of the column, the flow has at most four columns per back page, the body's other children are hidden. Then captures of the pages under print emulation, read against the mockup, and of the header in both themes at 834 and 1280 px. A page whose reading answers 500, a refused write, 200 objects with 20 talents and a name of 120 characters, a character with nothing are invented views (`page.route`). The seed's Marta serves for the rights alone.
