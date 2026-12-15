# Exploration of forms

## `kanevas-factions` — the faction room (2026-12-15)

Reopened by Monsieur at his review of the first framing (2026-12-15): « au moins trois approches en
esquisse, la forme d'Éneria à égalité avec les autres. Ce que Monsieur veut voir : l'image du chef de
la faction, qui lui dit ce qu'il propose ; des choix déjà faits, qu'il n'a plus qu'à valider ou
refuser. » Those two wishes are demands, not starting assumptions: every approach below carries them.
The sketches are drawn in the navigation of `kanevas-navigation-univers` (its « documents » and
« surface » frames, AD-navigation-univers-1 and -7, read on its branch) and the charter's tokens.

Sketches (structure only, invented data; dark by default, `?theme=clair` for light; each with its
390 px phone view): `docs/maquettes/esquisses/factions-a-conseil.html`,
`factions-b-table.html`, `factions-c-salle.html`. *Not captured*: the pod that wrote them has no
browser (no Playwright, no Chromium); the finished mockup of the retained approach is captured in
dark, light and at 390 px by the slice that draws it, before its review.

### Starting assumptions (what Éneria's room takes for granted)

| Assumption of Éneria's room | Confronted with the journeys |
|---|---|
| The **state of every faction** is on screen while playing (the « Factions » tab beside « Tour ») | P-58 needs it to judge a proposal, but only at moments: the leader's choices already carry their odds and targets. Visible all the time it competes with the proposal for the place. |
| The GM **builds the action in a form**; a leader's plan only pre-fills it (`chargerPlan`, Éneria's `factions_ui.js`) | Monsieur wants « des choix déjà faits » to validate or refuse: the proposal should be the object, the form the exception (« Modifier »). |
| **No leader on screen**: the plan is a block of fields; the justification is not shown at all (`justification`, `envisage` absent from Éneria's UI) | Monsieur wants « l'image du chef qui lui dit ce qu'il propose »: the leader, its voice, its reasons. |
| The **order is a queue** at the side, every faction's status at a glance | Kept by every approach (a strip or a list): the GM must see who is next and that the turn is « au fil ». |
| The **map is elsewhere** (a separate page); a location is a name | P-58 judges an attack or an expansion by where it is; B-210 already draws the factions on the galaxy. |
| The **journal is a tab** read at the end | P-58 step 9 reads it whole at the end; during play only « ce tour, avant nous » matters. |

### Competitors, by their screens

None looked at: no image of a competitor's faction-turn screen was reachable from this pod (no
browser). Known by name only, not described from memory: Foundry VTT's « SWN » system faction
sheets, Roll20 character sheets for SWN factions, Kanka's organisation entities. Éneria's own room
(`factions/salle-des-factions.html`, read in its source) is the reference form, approach C.

### Approaches — they differ on where the proposal lives and whether the state is always shown

**A — « Le conseil »** (`factions-a-conseil.html`, frame « documents » without tree). *Datum changed*:
the proposal is the whole screen; the state and the map are **called** (« État des factions »,
« Carte », in the navigation's annex panel E-43), not shown. The leader whose turn it is speaks: its
portrait, its name (« Le Conseil d'Obscura », or « La direction de … » when the lore names none), its
justification in its voice; under it « Ce que je propose »: the choices already made — action,
asset, target, defence, intention — each a row with its odds; three gestures « Valider et jouer »,
« Modifier » (opens the engine's menu pre-filled), « Refuser… » (a reason; the leader is asked again,
at most twice); « Jouer autre chose (menu) » for the GM's own action. The order is a strip of
portraits above; « Avant Obscura, ce tour » shows the factions already played with their dice. *For*:
exactly Monsieur's two wishes, nothing between him and the decision; one column that reads the same
at 390 px; no dependency on the galaxy rendering. *Against*: judging a location needs a gesture (the
map in the annex); a GM who likes to see all the factions at once must open « État des factions ».

**B — « La table de commandement »** (`factions-b-table.html`, frame « surface »: the galaxy map full
screen). *Datum changed*: the state is **always visible, on the map** (every faction's bases and
assets as the B-210 layer), and the proposal is **spatial** (its moves drawn as arrows with their
odds); the leader's portrait and voice in a floating panel with the same choices and the three
gestures. *For*: the most striking; where things happen is never a gesture away; the layer B-210 and
the room become one screen. *Against*: depends on `kanevas-carte-rendu` (not in `main`, AD-factions-12)
for the whole room, not only for the layer; the justification and the choices get a narrow panel; on
a phone the leader's sheet covers the map; a proposal with no place (a « rien », an asset bought at
home) draws nothing.

**C — « La salle d'Éneria »** (`factions-c-salle.html`, frame « documents »): Éneria's form as it is,
plus Monsieur's wishes where they fit. *Datum kept*: tabs Factions / Tour / Renseignement /
Chronologie, the order as a queue at the left, **the action built in a form**, the leader's plan a
block above it with its portrait and voice, « Charger dans le formulaire », « Appliquer ». *For*: the
GM knows it; every rule's field in view; the smallest step from Éneria. *Against*: the proposal is an
input to a form, not a decision to take (Monsieur's « choix déjà faits » become a pre-fill); the
leader's voice is a block among others; three panels at 390 px stack into a long page.

### Recommendation — *[À TRANCHER — the form is Monsieur's]*

**A, « Le conseil »**, with the state and the map one gesture away (annex panel), and C's tabs kept
for what is not the turn: « Factions » (the state, the set-up of P-62, the publication switches),
« Renseignement » (E-48), « Chronologie », « Chefs et conseillers » (E-50) — as entries of the room's
own menu, the turn being its landing page. *Why*: it is the only approach where the proposal *is*
the screen, which is what Monsieur asked for; it holds on a phone; it waits for nothing but the
navigation. *Renversed if* Monsieur wants the map to be the room (then B, and the room waits for
`kanevas-carte-rendu`), or wants to keep building the action himself (then C with A's leader block).
The screens of `docs/ecrans.md` (section `kanevas-factions`) are written in A; the finished mockup
`docs/maquettes/e47-salle-factions.html` of the first framing (C's form) is withdrawn as reference
until Monsieur chooses, and is redrawn in the retained approach by the room's slice.
