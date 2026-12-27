# Playing: the player bar E-34 and the table E-35

How sounds play, at the table and anywhere else. Needs B-136 to B-139 are in [`../sons.md`](../sons.md); the entries come from [sections.md](sections.md).

## P-33 — The GM plays the session (GM)

1. He opens the scenario as a **table** (E-35): one group per scene; he starts a background, a music, an effect with the rules of B-137.
2. He opens an NPC sheet, the map, a rule: the bar of the player (E-34) keeps playing and stays reachable; he stops one sound, changes a volume, « Tout couper ».
3. Outside a table he plays a sound found in E-31 or on a sheet. *Failure*: a missing sound is shown as such and plays nothing; the browser blocks sound before a first gesture: the table asks for one click.

*Marc's path* (GM of a scenario of two scenes, before the evening, on his laptop): he opens the scenario sheet (E-9), presses « Table » in its header and reads one group per scene; he clicks a background, then a music — a click on a 40-minute file shows « Démarrage… » beside the button until he hears it, and a second click meanwhile changes nothing; he opens an NPC sheet, then the map: the bar keeps his sounds; he lowers one sound's volume, then « Tout couper ». *Failures*: a scenario with no sound says « Aucun son sur cette fiche. » and links to E-36; a sound removed from the library shows « Son manquant : <nom> » and « Placer le son »; a sound whose file does not answer says « Fichier introuvable », plays nothing and tries again at the next click; a table that cannot be read, offline included, says « Impossible de charger la table. » with « Réessayer ».

## P-34 — A player hears what is opened to him (player)

He browses the library of his universe (E-31): only the sounds « for the players » and the system's, hears them, hears the effect on the sheet of his weapon. The system's sounds are in the same list, marked « Système ». He sees neither the global library, nor GM-only sounds (the system's included), nor the entries of sections he does not read. A section he reads with no sound he may hear shows no « Sons » block at all, and the GM in player mode sees the same. *Failure*: a sound turned « GM only » or removed while it plays leaves the bar with « <nom> n'est plus disponible »; a blocked audio asks for one click. The bar (E-34) is his too: he stops each sound and sets his volumes.

## E-34 — Player bar

Mounted once in `Cadre.tsx`, beside the router outlet, on every page once something plays; nothing playing = the bar is hidden. It lists what plays (an entry per sound: name, a `Curseur` compact volume, `BoutonIcone` `square` to stop), holds « Tout couper » (a small neutral `Bouton`), the general and per-type volumes in a collapsible « Volumes », and « Cliquer pour activer le son » (`Pastille` `mj` with the `volume-x` icon, a button without chevron) when the browser blocks audio. The volumes (0–100 %, 100 % at opening) are memory only: they reset at reload.

**States.** Before the first byte an entry shows a `Spinner`; a file that cannot be read, or a sound that turned « GM only » or was removed while it plays, is dropped from the bar with a toast « <nom> n'est plus disponible »; a network cut stops the entry with « Lecture interrompue » and « Réessayer »; ten sounds at once scroll inside the bar, names truncated; at 390 px the bar is one line (count and « Tout couper »), the entries open in a panel above it, the volumes stay in « Volumes ». A sound that ends by itself leaves the list. Any role may use it: a player stops each sound and sets his volumes.

## E-35 — Table

`/univers/:id/fiches/:fid/table`, reached by the « Table » button of E-9 (header actions, after the existing ones) for a **GM outside player mode** only: the button is absent for a player and in player mode, and the address answers « Page introuvable. » to them and to a GM of a system alone, an instance admin who is not a GM of the universe or a sheet of another universe, like any unknown address (the read answers `introuvable`, AD-table-1). The button is shown on every sheet, with or without sounds. Page title: the sheet's title and a neutral `Pastille` « Table »; a link « Retour à la fiche » to E-9 sits above the groups.

**Groups.** One group per section **that carries at least one entry**, in the order of the sections (the GM reads all of them); the heading is the section's title (13 px `--texte-2`). In a scenario each scene is a section, so one group per scene. A section with no sound is not a group, and nothing counts the sections left out. Inside a group, the entries in their order, one toggle button each (`Entrée de son`, `frontend/src/ui/entree-son.tsx`): « ▶ <label, else the sound's name> » at rest, « ■ » on while it plays (`aria-pressed`), then, inside the button, in small text the **playing mode** (fond, musique, bruitage — the entry's `lecture` when it has one, else the sound's type) and « boucle » when it loops; the entry's `consigne` is shown under the button as 12 px text (`--texte-3`). The same sound in two entries is one sound: it plays once, and the click on either button stops it. A long label wraps in its button; a scenario of 30 scenes or 100 buttons scrolls as one column of groups, and the volumes and the bar stay reachable. Targets are at least 34 px high, every control has a text label, the tab order is the groups', the volumes', then the bar's.

**Volumes.** A block « Volumes » under the groups: general, fonds, musiques, bruitages (four `Curseur` sliders, 0–100 %, 100 % at opening). A volume per sound lives in the list of what plays (E-34). The table shows the block, the bar the list; they are the same controls.

**Playing** follows B-137 (rules below): a click starts the sound with a 1.5 s fade-in; a second click stops it with a 1.5 s fade-out (the button is « on » until the fade ends); a music replaces the playing music in a 1.5 s crossfade; a background loops and joins the other backgrounds; an effect plays once, over the rest; a sound that ends by itself leaves the list. « Tout couper » fades every sound out at once. Opening another table or sheet keeps the sounds playing; the buttons of the new table show « on » for the ones that play (the identity is the sound's key).

**Preload.** On opening, the table fetches and decodes the sounds of its entries whose file is at most 8 MB, four at a time, so the click starts at once; a bigger file is not fetched: its click opens it as a streamed media element read by ranges, which starts before the whole file is there. A preload that fails marks nothing: the click tries again. Leaving the table releases what was decoded and does not play; what plays keeps playing.

**States.**

| State | What is read |
|---|---|
| loading | « Chargement de la table… » (the groups and the volumes absent) |
| read error | the E-9 error alert « Impossible de charger la table. » with « Réessayer », which shows « Chargement de la table… » again |
| no sound at all | « Aucun son sur cette fiche. » and the link « Ajouter des sons à une section » to E-9 (E-36) |
| missing sound (removed, or never placed) | a disabled neutral `Bouton` « Son manquant : <nom> » (`aria-disabled`) with the description and where to find it in small text, playing nothing, and a small « Placer le son » leading to the section on E-9 |
| starting a big file or preload in progress | a click on an entry whose sound is not yet playing sets the button `aria-busy` and shows « Démarrage… » beside it until the sound is heard, a second click meanwhile being ignored; a decoded sound starts at once and shows nothing; the preload shows nothing |
| file not found | after 10 s without sound, a failed ranged stream, or a browser still blocking audio: « Démarrage… » gives way to « Fichier introuvable » (`--danger` 12 px beside the button, which keeps its « ▶ »), plays nothing; the next click tries the file again, and the text leaves at that click |
| browser blocks sound | the first click starts the audio context itself; if the browser still blocks, the bar shows « Cliquer pour activer le son » |
| offline | the table already shown stays, what plays keeps playing, a click on a sound not yet loaded shows « Fichier introuvable », a stream that breaks while it plays makes the sound leave the list; the table carries no offline mark of its own |

At 390 px the buttons wrap and the bar goes to the next line.

## The rules of playing

`decider(enCours, demande) → actions` (`frontend/src/sons/regles.ts`) is a pure function tested without audio; the audio graph executes its actions. `demande = {cle, mode, boucle, gainDb}` with `mode = entree.lecture ?? son.type`: the entry's mode overrides the sound's type. A sound is identified by its `cle`: a demand for one that plays is an `arreter` (second click). Else: `fond` → `demarrer` (loops, joins the other backgrounds); `musique` → `arreter` for each music playing, then `demarrer` (loops only if the entry says `boucle`); `bruitage` → `demarrer` once (never loops, whatever `boucle` says; leaves the list on its own end). Every `demarrer` and `arreter` carries `fondu: 1.5` seconds, linear on the gain node. The effective gain is the measure's gain of the sound (0 while unmeasured) plus the entry's `gainDb`, times the type volume and the general volume. A looped effect is a background: the entry says `lecture: fond`.

## The player

`frontend/src/sons/lecteur.ts` is a module singleton: one `AudioContext`, one gain node per playing sound, one per type, one master. It is not a screen's state: it outlives route changes, so navigating never stops a sound, and it reads no browser storage. A file up to 8 MB is fetched and decoded whole; a larger one plays through a media element streamed by ranges (`GET …/sons/:cle/fichier`), so that 30 minutes start at once. Outside the table any sound of a library, and every entry of E-36, plays with the same rules through the same player.

## The table's read

`tableDeFiche(db, acteur, universId, ficheId)` in `services/sons.ts` composes `sonsDeSection` per section (the only reader of `sections_sons`); `GET /api/univers/:id/fiches/:fid/table`, in the guarded scope of the session. It answers the sections **that carry at least one entry**, in the order of the sheet, each with its entries `{position, libelle, lecture, boucle, gainDb, consigne, son: {cle, nom, type, duree, octets, gainMesure}}` or `{manquant: {nom, description, ou}}`. It is for a GM outside player mode only: a player, a GM in player mode, an unknown or unreadable sheet all get the same `introuvable` (404, no body that tells them apart). It carries no count of what it leaves out and no source text of a section. The file is read by the route of AD-sons-4, never by this one. The table has no door on the token side: its sections' reads already give the entries.
