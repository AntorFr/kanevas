# Kanevas — visual design guidelines

> Product documentation. Tokens read by the code live in `frontend/src/ui/tokens.css` (the night map's own palette in
> `frontend/src/outils/swn/galaxie/carte-palette.css` and the session table's in
> `frontend/src/outils/table/seance/ui/palette.css`, § 6); this
> document explains their meaning, each component's behaviour and the measured thresholds. The
> reference mockup is `docs/maquettes/e09-fiche.html`: it includes the shell of all
> universe screens and the shared components below (the assistant panel, update proposal and system card have only their description here and their own mockups, listed in `docs/maquettes/`), in both themes, on desktop and
> phone. Changing an existing token's value changes every screen: it is a decision
> for Monsieur, recorded here with its reason (see “Deliberate deviations”).

## 1. Direction

- **Subject.** The memory of a role-playing table. A GM writes here at their desk in the evening, for long stretches;
  a player rereads on her phone between sessions. People **read** long texts here, and
  secrecy and sharing are central: a leak means a spoiler.
- **References.** Notion's document page (one reading column, blocks without frames, the
  title opening the page); Linear's navigation and menus (density, icons everywhere, account
  menu, subtle hover and focus states); world wikis (World Anvil, Kanka)
  for vocabulary — sheets, lore, relations — without their clutter of panels.
- **Distinctive trait: “who sees what”, made tangible.** Each section has an
  **audience rule** in its margin: solid green, the table reads it; neutral dashes, entrusted to a
  player; and a **GM-only** section becomes more than text — a hatched texture and
  amber rule, extending beyond the column. Scrolling down a sheet, you read its map of secrets
  in the margin before reading a word. Player mode erases the margin: there is nothing to hide
  from someone who sees only what they may see.
- **Book typography, tool interface.** Fraunces for headings (a serif with an optical axis,
  warm without looking “medieval”), Newsreader for reading text (designed for long
  reading on screen), Inter for everything interactive. The accent is **ink**: an indigo
  meaning “act, write”, far from the amber of secrecy and the green of the table.

## 2. Tokens

Source: `frontend/src/ui/tokens.css`, properties on `:root` (dark) and
`:root[data-theme="light"]`; `color-scheme: light dark`. The « Clair » / « Sombre » / « Système » choice is
remembered (`localStorage`, key `kanevas-theme`); « Système » follows `prefers-color-scheme` and is
the default until a choice is stored; `theme.ts` resolves it to dark or light, so these two blocks are the only places
where colours live. Three tokens derived from GM tokens (`--mj-section-fond`, `--mj-section-bord`, `--mj-section-filet`, blended through `color-mix`) give a « MJ seul » section its background, border and amber rule. Components read only these tokens: a hex value in a component
is a defect. The mockup carries the same names and values.

Neutrals are tinted towards ink (a very slight cool blue), never pure grey.

| Token | Dark | Light | Role |
|---|---|---|---|
| `--fond` | `#121317` | `#fcfcfd` | document page background |
| `--fond-lateral` | `#0e0f12` | `#f4f5f7` | sidebar |
| `--surface` | `#191a1f` | `#ffffff` | floating elements (menu, settings, dialog, toast), field, inline form |
| `--surface-2` | `#202128` | `#f1f2f5` | item hover, segment background, relation target |
| `--surface-3` | `#2a2b33` | `#e8e9ee` | neutral button, off switch |
| `--bord` | `rgba(255,255,255,.08)` | `rgba(22,26,44,.09)` | decorative divider (header rule, between blocks) |
| `--bord-fort` *(new)* | `rgba(255,255,255,.14)` | `rgba(22,26,44,.16)` | border of a neutral button, thumbnail, inline form |
| `--bord-champ` | `#74757f` | `#808290` | border that **identifies** a field, checkbox, off switch (3:1) |
| `--texte` | `#ebecf0` | `#1a1b22` | body text, reading text |
| `--texte-2` | `#a6a7b0` | `#4a4c58` | secondary text, idle navigation item |
| `--texte-3` | `#8b8c97` | `#646674` | help, caption, group heading, empty state |
| `--accent` | `#8b9bf0` | `#3a4cc0` | ink: primary action, on switch, current choice |
| `--sur-accent` | `#11142b` | `#ffffff` | text on `--accent` |
| `--accent-texte` | `#9aa6f5` | `#3a4cc0` | accent icon or text (current item, avatar) |
| `--accent-fond` | `rgba(154,166,245,.16)` | `rgba(58,76,192,.10)` | current navigation item, halo around a field being edited |
| `--mj` | `#f2a33c` | `#8a5300` | **GM-only**: text, icon, GM-only section rule, secret attachment frame (since `kanevas-import`: a GM-only file) |
| `--mj-fond` | `rgba(242,163,60,.14)` | `rgba(214,140,30,.14)` | « MJ seul » badge background, « Mode MJ » segment |
| `--mj-bord` *(new)* | `rgba(242,163,60,.42)` | `rgba(176,108,10,.45)` | border of a GM-only section, secret attachment (a GM-only file) |
| `--mj-trame` *(new)* | `rgba(242,163,60,.075)` | `rgba(176,108,10,.09)` | GM-only section hatching (1 px every 8 px, at 135°) |
| `--table` | `#3fc79a` | `#08694a` | **read by the table**: text, icon |
| `--table-fond` | `rgba(63,199,154,.14)` | `rgba(8,105,74,.12)` | « Lue des joueurs » badge, « Mode Joueur » segment, Player mode banner |
| `--table-bord` *(new)* | `rgba(63,199,154,.55)` | `rgba(8,105,74,.70)` | audience rule of a section read by players |
| `--danger` | `#ec7b6f` | `#b4352b` | error, refusal, destructive action |
| `--sur-danger` *(new)* | `#1a0c0a` | `#ffffff` | text on a `--danger` button |
| `--danger-fond` | `rgba(236,123,111,.14)` | `rgba(180,53,43,.10)` | error message, lost connection banner |
| `--focus` | `#9aa6f5` | `#3a4cc0` | focus ring |
| `--voile` *(new)* | `rgba(5,6,9,.62)` | `rgba(20,22,34,.38)` | beneath a dialog, beneath the drawer |
| `--ombre-flottant` *(new)* | white ring 6 % + shadow 32 px | ink ring 8 % + shadow 32 px | all floating elements (the product's only shadow) |
| `--squelette` *(new)* | `rgba(255,255,255,.06)` | `rgba(22,26,44,.07)` | loading blocks |

**Typography.** `--police-titre`: Fraunces (optical axis: 144 for a sheet title, 48 for
a section), fallback `"Iowan Old Style", Georgia, serif`. `--police-lecture` *(new)*:
Newsreader, same fallback. `--police-texte`: Inter, fallback `system-ui, -apple-system, "Segoe UI",
Roboto, sans-serif`. In production, all three are served by the product (`@fontsource`,
weights 400/500/600, Newsreader with italics), never by an external host; the mockup gets them
from Google Fonts. Scale: `--t-12` caption, badge · `--t-13` dense interface (navigation,
buttons, blocks) · `--t-14` interface body · `--t-16` dialog heading · `--t-18`
*(new)* reading text (17 px on phones), line height 1,68, at most 66 characters per line ·
`--t-22` section heading · `--t-32` *(new)* sheet title on phones · `--t-40`
*(new)* sheet title on desktop, line height 1,08, letter spacing −1,5 %. Weights: 400 reading,
500 interface and headings, 600 universe name and dialog headings. *(kanevas-import)* `--police-code`: system stack
`ui-monospace, "SF Mono", Menlo, Consolas, monospace`, for content copied verbatim (an API
token, an address, an origin key, code within text); no additional font is served.

**Spacing.** 4 px grid: `--e-1` 4 · `--e-2` 8 · `--e-3` 12 · `--e-4` 16 · `--e-5` 24 ·
`--e-6` 32 *(new)* · `--e-7` 48 *(new)* · `--e-8` 64 *(new)*. Reading column:
784 px wide including margins (688 px of text), centred; 64 px above the title; 32 px
between sections; audience margin 28 px to the left of the column (18 px below 1 080 px,
10 px on phones, where the gutter is 16 px).

**Depth.** One strategy: **planes of colour and thin rules**; one
shadow, `--ombre-flottant`, reserved for elements floating above the page. Sections are not
cards: only a GM-only section has a texture. Radii: `--rayon-item` *(new)*
6 px (item, icon button, segment) · `--rayon-champ` 8 px (button, field, thumbnail, file
row) · `--rayon-panneau` 12 px (menu, dialog, inline form, GM-only section) ·
`--rayon-pastille` 999 px.

**Icons.** Lucide, stroke 1,75, 16 px (14 px in a button or block row, 12 px in a
badge), `currentColor`. Served by the product (`lucide-react`), never by a CDN. An icon
beside each navigation item and each action; an icon-only button has an
accessible label and a tooltip. Never emoji. Fixed mappings: « Vue d'ensemble »
`layout-grid`, « Campagnes » `flag`, « Comptes-rendus » `notebook-pen`, « Personnages » `users-round`, « Lieux »
`map-pin`, « Factions » `shield`, « Objets » `gem`, « Événements » `hourglass`, « Quêtes » `scroll-text`, « Membres »
`contact-round`, « Paramètres » `settings-2`, « Systèmes de jeu » `dices`, « Mes univers » `library`, « Cartes » `map`, « Administration » `shield-check`, « Relations » `waypoints`, « Pièces jointes » `paperclip`, GM-only
and secret `lock`, read by players `eye`, written by players `pen-line`, GM mode
`lock-keyhole`, assistant `sparkles`, theme `sun` / `moon` / `monitor`, sign-out `log-out`,
phone menu `panel-left`.
Since `kanevas-import` (new types and screens, same set, same rules): « Créatures » `paw-print`,
« Races » `dna`, « Vaisseaux » `ship`, « Savoirs » `lightbulb` (general knowledge: history, phenomena, resources, chronology), « Récits » `book-open`, « Règles » `scale`, « Notes »
`sticky-note`, « Rechercher » `search`, « Accès par API » `key-round`, « Médiathèque » `images`, document `file-text` (PDF), `file-spreadsheet` (spreadsheet), `file-archive` (archive), `file` (other), editor's « Fichier » `paperclip`, « Cartes » `map` (the bar had it without a fixed icon), GM-only image `lock` (neutral frame, `--texte-3`), label `tag`, « Contient »
`folder-tree`, « Mentionnée dans » `link-2`, tree view `list-tree`, broken link `link-2-off`.
Since `kanevas-battlemap-assets` (E-25): « Bibliothèque » `images`, selection bar « Catégorie » `shapes`, « Empreinte » `scaling`, « Vue de dessus » `layers`, « Visibilité » `eye`, « Retirer… » `trash-2`, « Ajouter des images » `upload`, « Choisir dans la médiathèque » `library`.

**Motion.** `--duree` 160 ms, `--courbe` *(new)* `cubic-bezier(.2,.7,.2,1)`. Only
these move: a menu, settings panel or dialog appearing (opacity and 4 px), the drawer,
toast and switch. No page entrance animation. Under `prefers-reduced-motion`,
`--duree` is 0.

## 3. Conventions

Those Kanevas follows:

- **Account**: an avatar and displayed name at the top right of the bar (inside a universe, the « Compte » block of its menu), opening a menu —
  the name (« Votre nom affiché »), **theme** as a three-icon toggle (sun, moon,
  monitor), « Mon compte », « Mes jetons d’API », « Se déconnecter ». None of this is spread through navigation.
- **Navigation**: universe selector at the top (seal, name, role badge, menu of the
  account's universes and « Mes univers »); grouped icon items, group headings in sentence
  case (« Lore », « Univers »), current item on `--accent-fond` with its icon in
  `--accent-texte`; a drawer under a « Menu » button on phones.
- **Top bar**: breadcrumb (universe › type › readable ancestors › sheet; on phones (≤ 760 px), the universe seal and type label disappear, and at 480 px and below ancestors collapse (a « … » menu from two ancestors onwards); E-9 gives the details) and, on screens that have it, the GM / Player mode toggle.
- **Inline editing**: « Modifier » turns the section into a field with the same typography, in
  the same place; Escape cancels, Ctrl/⌘ + Enter saves; the character counter is visible.
- **Infrequent settings are collapsed**: a section's audience is read from its badge and
  configured behind it. **Secondary actions appear on hover and focus** (« Modifier »
  and a section's « ⋯ » menu, « Retirer » on a relation or member; a member's role is
  configured behind a badge menu, like the status); they stay visible where
  hover is unavailable (touchscreen).
- **Feedback**: a toast per successful action; an inline message above the relevant
  panel for a failure (text from the `Screens` section of the subsystem page in `docs/systemes/`); skeletons when loading
  a sheet.
- **Components** are custom drawn: menus, switches, checkboxes, segmented toggles, dialogs.
  A native select is kept only for a choice from a short list
  (author, sheet type), styled (background, border, Lucide chevron).

Deliberate departures from convention:

- **No ⌘K palette** yet: no `Screens` section of `docs/systemes/` describes one; search lives
  in E-8. It is proposed, not designed.
- **The assistant button is dark on light (inverted), not accented**: it floats on
  every page and must not be confused with the screen's primary action.

**Secrets within text** (no new token). A **GM block** in the middle
of a section takes the texture of a GM-only section at paragraph scale: hatching
`--mj-trame`, 2 px `--mj` left rule, `--mj-bord` border, `--rayon-champ`, « MJ seul » badge
(`lock`) at the top; it does not overflow the column (only the whole section overflows). A **sheet
link** uses `--accent-texte`, underlined at 1 px with 30 % opacity, solid on hover; a **broken
link** (GM-only) keeps the text colour with a dashed `--danger` underline; a **waiting link**
(GM-only), dashed `--texte-3`. A link to an unreadable sheet has **no** marking: it is
text. State is conveyed by the underline **and** the tooltip, never colour alone.

**The brand (AD-135).** The "Marge" icon (`assets/brand/kanevas-marge/`: ink #121317,
periwinkle #8B9BF0, paper #FCFCFD — neutrals and the accent of the charter, no token added) is Kanevas's
identity. It shows in the tab (favicon), on the home screen (apple-touch-icon), at install (manifest), and
**in the sidebar, in place of the "K" square**, outside a universe: the `favicon.svg` image at 30 px (same size as
the universe seal), empty `alt` (the link carries "Kanevas — Mes univers"), no border, shadow or added background,
identical in both themes (its ink square carries its own background). The **universe seal** (initial of the name)
is not the brand and does not change. Inside a universe, the sidebar shows the selector, not the brand. The icon is
not redrawn and not recoloured.

With one provider the sign-in page is the provider's; with two, Kanevas serves its own (`/connexion`, E-connexion-1), and in stub mode a plain server page. It declares no brand (a browser asks `/favicon.ico` by itself and may show the icon in that tab, since the file is public); the tab icon of the app is declared by `index.html`. The source is the pack's main icon (ink square variant, « Encre & papier »).

*States.* Loading, empty, permission denied and extreme content do not apply to the brand (a fixed image, the same
for every role, and served without a session). If the image fails to load (network, 404), the link shows
« Kanevas » alone: the 30 px slot stays empty, nothing else moves, and the link keeps its `aria-label`.
Offline use is out of scope (no service worker, see the `Journeys` section of `docs/systemes/socle.md`): the installed app needs the network, and the brand image is no exception. A browser "offers installation" when it shows its own install prompt or menu entry for a manifest with name, icons and `display: standalone`; where, depends on the browser and is not specified here.
*Criteria.* Given the app served, when a browser asks for `/favicon.ico`, `/favicon.svg`, `/apple-touch-icon.png`,
`/icon-192.png`, `/icon-512.png`, `/icon-maskable-512.png` or `/site.webmanifest` without a session, then each answers
200, not a redirect to the sign-in. Given a signed-in user outside a universe, when the page opens, then the tab shows
the Marge icon and the sidebar shows it before « Kanevas », in both themes; inside a universe, the sidebar shows the
selector. Given a browser that offers installation, when the user installs, then the app is named « Kanevas » and its
icon is the Marge icon (on iOS, « Add to Home Screen » uses the 180 px apple-touch-icon). The mock-ups under
`docs/maquettes/` still draw the "K" square (for example `e01-accueil.html`): on this point the charter prevails, and the mock-ups are not redrawn.

## 4. Components

For each: **V** visual, **C** behavioural. All have the focus ring (2 px `--focus`,
2 px offset) on `:focus-visible`.

**Button** (neutral, primary, danger, ghost, `mj`; normal 30 px, small 26 px; icon button 28 px).
- V: neutral `--surface-3`, border `--bord-fort` (hover: `--bord-champ`), text `--texte`;
  primary `--accent` / `--sur-accent` (hover: 12 % `--texte` blended in); danger `--danger` /
  `--sur-danger`; ghost without background, `--texte-2`, hover `--surface-2` and `--texte`;
  **`mj` variant** (`variante="mj"`, a GM writing gesture: « Ancrer », « Enregistrer » of the map forms): `--mj-fond` background, `--mj-bord` border (hover: `--mj`), `--mj` text, weight 600 — no new token; its contrasts are in the thresholds table;
  icon button `--texte-3`, hover `--surface-2` (danger: `--danger-fond` and `--danger`). Radius
  `--rayon-champ` (icon: `--rayon-item`). Lucide icon 14 px left of the label. Disabled:
  45 % opacity and not-allowed cursor. Loading: label « … ».
- C: Tab reaches it, Enter and Space activate it; disabled, it carries `aria-disabled="true"`
  and does not fire; while sending, it displays « … » and fires only once. A destructive
  button names the verb and object (« Retirer la section », « Retirer le fichier »), never
  « OK ». An icon button has an accessible label naming the object (« Retirer la relation
  membre de → Lames Grises ») and a short tooltip (« Retirer »). 36 to 40 px on phones.

**Menu** (account, universe, section actions).
- V: `--surface`, `--ombre-flottant`, radius `--rayon-panneau`, 4 px padding;
  32 px entries (40 on phones), `--texte-3` icon on the left, hover `--surface-2`; a
  danger entry in `--danger` (including the icon); divider `--bord`; group heading 12 px
  `--texte-3`. Appearance: opacity and 4 px, `--duree`. A toggle line (`coche` on the entry, `ui/menu.tsx`) that is on takes
  `--accent-fond` / `--accent-texte` and a trailing 16 px `Check`; it is a `menuitemcheckbox` with `aria-checked`.
- C: the opening button carries `aria-haspopup="menu"` and `aria-expanded`; the menu
  `role="menu"`, its entries `role="menuitem"`. Opened with the keyboard, focus moves to the first
  entry; ↑ ↓ move it; Escape closes and returns focus to the button; clicking outside closes.
  An unavailable entry (« Monter » on the first section) is `aria-disabled`, visible,
  inert. A section's menu: « Monter », « Descendre », then « Retirer la section ».
- `kanevas-taille-images` (E-taille-1, verdict of the guardian: existing component, no new one): `Menu`
  gains (1) the trigger variant `varianteDeclencheur: 'outil'`, rendered as the editor's `.outil-md` (Lucide
  `image`, label « Image »), `desactive` outside « Écrire » or with the caret outside an `![…](fichier:N…)`
  reference; (2) the textarea selection is read at opening and the write uses that frozen position, the focus
  goes back to the field on close; (3) the current choice of a `groupe` comes from the title read in the text
  (`aria-checked`), none when the title is no setting. Icons of the `groupe` options: placement `align-left`,
  `align-right`, `align-center`; size three Lucide `square` at 12, 16 and 20 px; labels in `aria-label` and
  `title`. Keyboard: ↑ ↓ cross the choices (no ← →). No token added.

**Switch** (the four boolean audience settings).
- V: 32 × 18 px; off `--surface-3` bordered by `--bord-champ`, thumb `--texte-2`; on
  `--accent`, thumb `--sur-accent` on the right. The whole row (40 px) is the target; its
  label is on the left with its icon.
- C: `role="switch"` and `aria-checked`; Space and clicking the row toggle it; the
  change is saved immediately (no « Enregistrer » button) and confirmed by a toast;
  on failure it returns to its previous value and the message « L'action n'a pas abouti.
  Réessayez. » appears. Motion follows `--duree`.

**Audience badge** (and role, secret badges).
- V: 22 px high, pill radius, 12 px weight 500, Lucide icon 12 px. A section's four
  states: **« Lue des joueurs »** (`eye`, `--table` on `--table-fond`); **« Écrite par les
  joueurs »** (`pen-line`, same colours); **« Confiée à Léa »** (author avatar, neutral
  `--texte-2` on `--surface-2`); **« MJ seul »** (`lock`, `--mj` on `--mj-fond`). Role in the
  selector: « MJ » amber, « Joueur » green. Secret attachment: « Secrète — MJ seul » (`lock`, *since `kanevas-import`, a GM-only file carries the « MJ seul » badge, same rendering; AD-111*,
  `--mj` on `--surface` bordered by `--mj-bord`), placed on the thumbnail. On a GM's sheet, the
  badge is a button (12 px chevron): on hover, a ring in its own colour. It sits
  **just after the section title**, never pushed away by actions.
- C: state is conveyed by **icon + word + colour**, never colour alone. Wording follows the
  five settings: players read it → « Lue des joueurs » (« Écrite par les joueurs » if they
  also write it); otherwise an author reads or writes it → « Confiée à <auteur> »; otherwise
  « MJ seul ». It opens audience settings (a `role="dialog"` panel, titled « Qui voit
  « <section> » », 320 px): the two player switches, the « Auteur » list (none,
  then the universe's Players), the two author switches, and « Chaque changement est
  enregistré aussitôt. ». Escape closes it and returns focus to the badge. Its accessible label
  names the state and action (« Lue des joueurs — régler l'audience de « Apparence » »). It
  exists neither for a Player nor in Player mode.

**Audience rule and GM-only section** (the distinctive trait).
- V: 28 px to the left of the column, a 2 px rule over the section's height:
  solid `--table-bord` (read, or written, by players), dashed `--bord-champ` 4/4 (entrusted).
  The GM-only section overflows 28 px on each side of the column (its text stays aligned):
  `--mj-fond` background at 22 % under `--mj-trame` hatching (1 px every 8 px, 135°),
  `--mj-bord` border at 45 %, 3 px `--mj` left rule, right corners rounded to `--rayon-panneau`.
  E-14 (« Paramètres ») reuses this closed block for its three GM blocks (« Identité », « Système de jeu », « Créer un système »), in a
  688 px column (page `max-width`); as in E-6, blocks overflow by 28 px on each side.
- C: purely redundant — the badge says the same thing in words; the rule is never the sole
  carrier. It changes with the setting (a section closed to players becomes hatched before
  the GM's eyes). In Player mode, no rule or hatching: the GM-only section does not exist.

**Toast.**
- V: `--surface`, `--ombre-flottant`, radius `--rayon-champ`, 40 px high; icon
  `circle-check` in `--table`, 13 px text, « Fermer » icon button. Centred at the bottom on desktop;
  on phones, full width minus the space for the assistant button; while audience
  settings (bottom sheet on phones) are open, toasts move to the top of the screen
  to avoid covering any row.
- C: a toast per successful action (« « Rumeurs entendues » enregistrée », « Audience de
  « Apparence » enregistrée », « Section « … » retirée »), in a `role="status"` region with
  `aria-live="polite"`; it leaves on its own after 4 s, or on « Fermer »; it never takes focus.
  A failure is not a toast: it is an inline message that stays. The variant with an action is specified below.

**Dialog** (section removal confirmation).
- V: `--surface` on `--voile`, `--ombre-flottant`, radius `--rayon-panneau`, at most 440 px,
  24 px margin; 36 px icon badge (`trash-2` in `--danger` on `--danger-fond`); heading
  16 px weight 600; text `--texte-2`; buttons on the right, neutral « Annuler » then the danger
  action.
- C: `role="alertdialog"`, `aria-modal`, titled and described; focus enters on « Annuler » and
  stays within (Tab loops); Escape or clicking the overlay closes; focus returns to the button that
  opened it (to the sheet title if the section disappeared). Text comes from
  the `Screens` sections of `docs/systemes/`. File removal confirmation, however, happens **inline**: the
  row « Retirer « plan-des-egouts.pdf » ? Le fichier sera perdu. » with « Annuler » and
  « Retirer le fichier ».
- *Variant without action* (kanevas-outils-cadre, « Transférer la responsabilité » when no other GM
  can take over): same look and icon badge, the footer holds a single « Fermer » button on the right and no
  action button; the text explains why no action is available. Focus enters on
  « Fermer »; Escape and the overlay close; focus returns to the opening button; `role="alertdialog"`,
  titled and described.
- *Neutral variant* (`variante="neutre"`, kanevas-carte-spatiale-edition: « Ancrer ce système ? », « Ajouter un astre », « Rayon de transition »): same frame (at most 440 px) with a neutral badge (`anchor`, `--texte-2` on `--surface-2`), the action in the `mj` Button variant, and form fields as children (`formulaire`: a `.boite-champs` column). Under 760 px the body scrolls inside the dialog (24 px margin kept) so the actions stay reachable. `role="dialog"` when it carries fields, `role="alertdialog"` for a pure confirmation (« Retirer l'astre »); the focus enters on « Annuler » (anchoring, confirmation) or, with `focusChamp`, on the first field (« Ajouter », « Rayon »); Escape, the overlay and the return of the focus are those of the base dialog.

**Field** (text, section textarea, list, checkbox).
- *Account field* (`ChampCompte`, `frontend/src/ui/champ-compte.tsx`, kanevas-suggestion-comptes, B-156): a `Field` with the ARIA attributes of a combobox (`role="combobox"`, `aria-autocomplete="list"`, `aria-expanded` only while the panel is drawn, `aria-controls`, `aria-activedescendant`, `autocomplete="off"`; the panel (`role="listbox"`) has `aria-label="Comptes proposés"`, and no option is active when it opens; the focus never leaves the field). Panel under the field at its width, floating (the « Rôle / Ajouter » row does not move): `--surface`, `--ombre-flottant`, `--rayon-panneau`, padding `--e-1`, `max-height` 50vh scrolling; the rows reuse `.liste-liens` / `.option` of `ui/liste-liens.css` (34 px, 40 px under 760 px, `--t-14` `--texte`, `--rayon-item`, `--surface-2` on hover and on the active option), displayed name only (`nom`), no icon, badge or second text; no suggestion: no panel, no message, no `aria-live`. Keys: ↓/↑ move (↓ opens), Enter on an option fills the field with the displayed name, gives its `compteId` to `onChoix` and does not submit, Enter on none submits the typed text, Esc closes, Tab leaves; `mousedown` on a row picks (focus kept), a click outside closes. Takes `urlSuggestions?` (without it, a `Field` with no list), `onChoix?` and `aide?`, a help line (`.aide-champ`) under the field, always in the flow: a `.formulaire-ligne` holding the field is aligned from its top, its button (no label) pushed down by the label height, and at 760 px and narrower the field takes the whole width with « Rôle » and « Ajouter » on the line below; other form rows are untouched. `ui/champ-compte.css`, `ui/liste-liens.tsx` and `ui/liste-liens.css` are listed here too, by path.
- V: 34 px, `--surface`, border `--bord-champ`, radius `--rayon-champ`, 12 px label
  weight 500 `--texte-2` above; on focus, `--accent` border and 3 px
  `--accent-fond` halo. A section's textarea keeps the reading typography (Newsreader
  18 px) on `--surface`, bordered by `--accent` with a halo, footer « 313 / 100 000 », keyboard help,
  « Annuler », « Enregistrer ». Checkbox: 16 px, outline `--bord-champ`; checked in `--mj`
  for « Secrète (MJ seul) », in `--accent` for the search filter « sous-lieux compris » and for the token permissions of E-23. `Case` takes an optional `detail` (kanevas-jeton-unique): a 12 px `--texte-3` line under the 13 px label, inside the `<label>` (clickable, part of the accessible name); without it the output is unchanged. **`Case`, *indisponible* variant** (kanevas-outils-sans-systeme, a tool that no chosen universe admits, E-23 and E-5): `aria-disabled="true"` on the input, never the native `disabled` (Tab reaches it and the reason in its `detail` is read), a click or Space changes nothing; never checked; label and `detail` in `--texte-2` (7.3:1 dark, 8.5:1 light; no opacity: the reason must be read), box `--surface-2` with a `--bord` outline, cursor `not-allowed`; styled in `ui/ui.css` from `input[aria-disabled="true"]`.
- C: a visible label linked to the field; the error appears beneath in `--danger` with
  « Erreur : » before it, linked by `aria-describedby`; input is never lost on failure.
- *Variants of the ship designer's « Visée » rows (`kanevas-concepteur-vaisseaux-cibles`, guardian's verdict, no new token or component):* the list form repeated once per installation of a modification line, labelled « Visée 1 », « Visée 2 » (« Visée » alone for one installation), options grouped by a native `optgroup`; the alert of a row (`.vx-alerte`, blocking or watch) sits **under the row it concerns** and is linked to its select by `aria-describedby` (`aria-invalid` alone is not enough); the muted help line (`.vx-sous` style, 12 px `--texte-3`) is the one shared muted line of the workshop.
- *The workshop's numeric stepper `Equipage` and its two variants (`kanevas-concepteur-vaisseaux-mods-livre`, guardian's verdict, no new token or component):* `maximum` follows a value that may change (« Intégrées à la coque » takes the line's quantity; the value clamps down with it) and `minimum` (0 by default) lets a field be signed (« Modificateurs Int + Con », −10 to 10): the field is then a text input that accepts the typographic « − » (or a hyphen) and shows « − »; its refusal line reads « un nombre entier de −10 à 10 ». The label sits above, « sur n » beside the control; at 390 px they stack. Never a second `.vx-stepper` (the quantity's).

**Navigation item.**
- V: 30 px (40 on phones), radius `--rayon-item`, 16 px `--texte-3` icon and 13 px
  weight 500 `--texte-2` label; hover `--surface-2`, `--texte`; current `--accent-fond`, label
  `--texte`, icon `--accent-texte`. Group heading 12 px `--texte-3`, sentence case.
- C: inside a labelled `nav`; the current item carries `aria-current="page"`; an item whose screen
  is not offered to the role, or not built, is absent. On phones the bar is a drawer
  (at most 300 px, on `--voile`) under the « Menu » button (`panel-left`, `aria-expanded`); Escape
  or tapping the overlay closes it and returns focus to « Menu ».

**Avatar.**
- V: 28 px circle (16 px in a badge), initials in 11 px weight 600; signed-in
  account on `--accent-fond` / `--accent-texte`; player author on `--table-fond` /
  `--table`.
- C: decorative (`aria-hidden`): the name is always written beside it. The account button
  (avatar, displayed name, chevron) opens the account menu, `aria-haspopup="menu"`.

**GM / Player mode toggle.**
- V: two segments on a `--surface-2` background; « Mode MJ » (`lock-keyhole`) active in `--mj`
  on `--mj-fond`; « Mode Joueur » (`eye`) active in `--table` on `--table-fond`. At 760 px and below, the documents
  top bar draws one icon button instead (`aria-pressed`; `crown` in « Mode MJ », `user` in « Mode Joueur »). In Player mode, a `--table-fond` banner below the top bar: « Mode
  Joueur : vous voyez ce que voit un joueur. » In a surface's row, the one-icon form (`cadre/BasculeMode.tsx`)
  keeps the mode's colours over an opaque `--surface`: `--mj` on `--mj-fond` with a `--mj-bord` border in « Mode MJ »,
  `--table` on `--table-fond` in « Mode Joueur ».
- C: the two segments are a `role="radiogroup"`, two `role="radio"`, ← → switch; the banner is `role="status"`.

**Segments** (an exclusive choice among a few; `frontend/src/ui/segments.tsx`; the galaxy system « Taille » of E-21 is now a `Curseur`, no longer a `Segments`).
- V: the segments sit on a `--surface-2` background, radius `--rayon-champ`, each at least 44 px high; the checked one
  on `--accent` / `--sur-accent`; the legend above, `--texte-2` 13 px. Disabled: 45 % opacity.
- C: `role="radiogroup"` labelled by the legend, one `role="radio"` per segment with `aria-checked`; a single tab stop
  (the checked segment); ← → ↑ ↓ move and select, wrapping around.
- *`mj` variant* (`variante="mj"`, the GM's « Déplacer » three-frame choice): the checked segment on `--mj-fond` / `--mj` inset-bordered by `--mj-bord`, instead of the accent.


**ApercuEtoile** (the star of a system as the galaxy map draws it: E-21's system dialogue at 40 px and its panel at 56 px; `frontend/src/ui/apercu-etoile.tsx`, `kanevas-carte-rendu-galaxie-systemes`).
- V: an SVG disc on `--surface-2`, radius from `rayonEtoile(taille)` (the map's own function), filled with the free colour if set, else the colour of the class (a datum of the core, `classes_etoile()`, like a free colour: no token), outlined 1 px `--texte-3` so a pale star stays visible on the light ground. No hexadecimal in the component. No animation; redrawn live while the slider moves.
- C: `aria-hidden="true"` in the dialogue (the « Classe » field says it); in the panel `role="img"` with `aria-label` « Étoile de classe <label> », colour never saying it alone. A Player gets it in the panel only.
- Contrast: the outline against `--surface-2` is measured with `contraste.py` in both themes before the screen is built (task `-ecran`).
**ChampCouleur — optional variant** (`frontend/src/ui/champ-couleur.tsx`): an empty value is valid when the field is optional; a ghost `Bouton` « Effacer la couleur » shows when it holds a value; the server's `champ: couleur` refusal goes through `erreur`. **Curseur** also serves E-21 (size, `pas` 0.01, `affichage`).
**Conversion line** (`LigneConversion`, `frontend/src/ui/composants.tsx`; the « = Orbite 4 · 7 h » line under the « Déplacer » fields).
- V: 13 px `--texte-2`, tabular figures, one line; « = — » while the entry is not valid.
- C: `aria-live="polite"`; each field of the form points to it with `aria-describedby`. Its text comes from `texteConversion` (`ui/glisser.ts`).

**Tabs** (`frontend/src/ui/onglets.tsx`, E-24; the three screens that styled their own — settings, system, tool catalogue — take it when they are next touched).
- V: a horizontal list under the header, `--texte-3`; the active tab `--texte` with a 2 px `--accent` rule; no literal value. Its class is `.onglets-liste` (the legacy `.onglets` of the three screens is left alone).
- C: `role="tablist"`, `role="tab"` with `aria-selected`, one tab stop, ← → move; the tab rides in the address query (`?onglet=`).

**Slider** (`frontend/src/ui/curseur.tsx`, E-24; twin of the neighbouring `Champ`).
- V: a native `<input type="range">` styled: 4 px track `--bord-champ` (3:1, WCAG 1.4.11; `--surface-2` would vanish on the page), fill `--accent`, the value beside the label, 16 px thumb `--texte` bordered 2 px `--accent`, hit area at least 24 px, the standard focus ring.
- C: step 0,05, arrows and Page keys; the same bounds as the field, which carries the error; labelled like the field.

**Colour field** (`frontend/src/ui/champ-couleur.tsx`, E-24).
- V: a 30 px square, radius `--rayon-champ`, bordered `--bord-champ`, filled with the typed colour, then a monospace `Champ`.
- C: input `#rrggbb` else « Couleur invalide : #rrggbb. » and the field marked; the square is not a target; the hex is always shown (colour never alone).

**Choice list with thumbnails** (`frontend/src/ui/liste-choix.tsx`, E-24 « Aspects »; a variant of `LigneFicheLiee` if it can carry a selected state and titled groups, else its own file).
- V: 56 px rows (48 px thumbnail, label, `Pastille` on the right), selected `--surface-2` with a 2 px `--accent` left rule, group heading `--texte-3` 12 px.
- C: `role="listbox"` / `role="option"` with `aria-selected`, one tab stop, ↑ ↓ move; scrolls inside, Enter or click opens the editor.

**Apply bar** (`frontend/src/ui/barre-application.tsx`, E-24).
- V: sticky at the foot, `--surface` with a `--bord` top rule; the sentence on the left (detail small below), the primary `Bouton` on the right, an optional neutral `Bouton` before it (« Annuler les changements »); no count → « Rien à appliquer. » and the action off; the content keeps a bottom margin so the bar never hides the focused field (WCAG 2.4.11). A translucent background no token covers would be a decision of Monsieur, not made here.
- C: the sentence is an `aria-live="polite"` region; the button is disabled when nothing is to apply or the count failed; after the confirmation the focus returns to it.

**Section block** (« Relations », « Pièces jointes »).
- V: a row below the text, separated by `--bord`: label on the left (136 px, icon and 13 px
  `--texte-3`), content on the right; on phones, stacked. Relation: « membre de »
  `--texte-2`, arrow, then the target as a chip (`--surface-2`, type icon, title, type in
  `--texte-3`). Thumbnail 160 × 120, radius `--rayon-champ`, 12 px caption below then its
  icon buttons; a secret attachment (a GM-only file, since `kanevas-import`) has a 2 px `--mj` border and its badge. File:
  a 40 px row bordered by `--bord` (secret: `--mj-bord` and `--mj` rule), icon, name,
  size, icon buttons. Upload: the same row with « Envoi… 42 % » and a 2 px
  `--accent` bar. Empty: « Aucune relation pour l'instant. » in `--texte-3` followed by the action.
- C: each role sees what the `Screens` sections of `docs/systemes/` describe (a block with nothing to say does not exist
  for a player; the GM sees every block, even empty).

**Ligne de fiche liée** (`LigneFicheLiee` and `VignetteFiche`, `frontend/src/ui/ligne-fiche-liee.tsx`; the block « Fiches liées » of E-9; E-17 reuses the thumbnail).
- V: a row of at least 40 px, gap `--e-1` / `--e-3`; thumbnail 36 px (40 px in E-17) that keeps its image inside the frame (the image is clipped by its own radius, the « disparu » mark stays free to overflow), radius `--rayon-champ`, background `--surface-2`, the illustration or else the type icon in `--texte-3`; the title as a link (`.jeton`), then the type badge (`pj` for a player character), the sub-type in `--texte-3` 13 px, the « MJ seul » pill, the qualifier in grey, and « — via » (the sub-place) in grey 12 px. The « disparu » mark is the shared one: a round 16 px pill at left/bottom −4 px, 10 px icon, image at `saturate(.4)`. At 360 px the row wraps.
- C: the thumbnail is `aria-hidden` unless it carries the mark (`role="img"`, the word of the mark); the title is truncated with `title`, the whole qualifier is in a tooltip; the link is reached by keyboard with the `--focus` ring.

**Banner** (lost connection, stub mode, Player mode).
- V: full width, attached below the top bar, opaque (`--fond` beneath the tint); lost
  connection `--danger` on `--danger-fond` with `wifi-off`; stub mode `--mj` on `--mj-fond`.
- C: `role="status"`, not dismissible; exact text in the `Screens` sections of `docs/systemes/`. Lost connection: every
  write action is disabled (`aria-disabled`, 45 %).

**System element banner** (`BandeauElement`, `frontend/src/ecrans/fiche/bandeau-element.tsx`, E-9, `kanevas-systemes-jeu`; guardian verdict).
- V: a strip under the sheet header, before the first section, in the page and not sticky (the `Banner` above is an application state, full width under the top bar). `--accent-fond` background, `--accent-texte` text 13 px, `--bord` border on four sides, `Eye` icon 14 px (`lucide-react`), no tint of meaning: the word « lecture seule » carries the state. The system's name is a link to E-15 for who reads it. An actions zone on the right stays empty in `elements`; `surcharge` puts « Personnaliser pour cet univers » (small neutral `Button`) and the « Personnalisé » pill (`accent`) there, in components of its own.
- C: `role="status"`, text « Élément de <système> — lecture seule », not dismissible; actions follow the text in tab order; under 760 px the strip stacks under the text; no animation. Absent in the system's own space for a GM of the system.

**Assistant panel** (E-12).
- V: an **inverted** floating « Demander à Kanevas » button (`--texte` on `--fond`, see “Deliberate
  deviations”), pill radius, `sparkles` icon, `--ombre-flottant`, bottom right; panel on
  `--fond-lateral`, left border `--bord-champ`, 380 px, full screen below 760 px; person's
  message `--surface-3`, answer `--surface` with `--bord` border; « Écrit par l'assistant » block:
  `--surface-2`, `--accent` rule, wording in `--accent-texte`; error: `--danger-fond` and
  `--danger`. The « Envoyer » button and the others follow **Button** above.
- C: the button is reachable by Tab and carries `aria-expanded`; the panel is a
  titled (`h2`) `complementary`; on opening, focus moves to the field, Escape closes and returns focus to the
  button; a new answer is announced (`role="log"`, `aria-live="polite"`); « Kanevas
  réfléchit… » is a `role="status"`; an error is a `role="alert"`; the unavailable state disables
  the field **and** says why. The button never obscures a screen field or button: the
  content keeps a bottom margin equal to the button's height. No state through colour alone.
- **Update proposal** (E-12 block). V: a taller « Écrit par l'assistant » block:
  `--surface-2`, `--accent` rule; « Mise à jour proposée » in `--accent-texte`; two
  areas side by side, « Actuel » on `--surface` with `--bord` border, « Proposé » on `--accent-fond` with
  `--accent` border (never a diff's red and green: colour alone says nothing); « Appliquer »
  primary button, « Abandonner » secondary button; stale: `--danger-fond` and `--danger` banner.
  C: each area is a labelled region (`role="region"`, `aria-label` « Actuel » / « Proposé »),
  `tabindex="0"` for keyboard scrolling; maximum height 15 lines; « Appliquer » disabled
  through `aria-disabled` (it stays in tab order, the reason is read in the banner); the
  result (« Appliquée… », « Proposition abandonnée. ») is a `role="status"`, the reason for
  staleness a `role="alert"`; after « Appliquer » or « Abandonner », focus moves to the result. Below
  760 px the areas stack.
- **Modal** (create a sheet). V: `--surface` on overlay; C: `role="dialog"`, focus
  enters and stays within, Escape closes, focus returns to the opening button.
- **Screen state** (empty, loading, error, refusal). V: a centred block, `--texte-2` text, a
  heading, an action. C: loading `role="status"`; error `role="alert"` with the
  « Réessayer » button.

**Sheet card** (E-8 grid).
- V: no frame or shadow (cards are not a kit); a 4:3 thumbnail, radius
  `--rayon-champ`, inner rule `--bord` (`--bord-fort` on hover), image in `object-fit:
  cover`, `object-position: 50% 30%`; below, 14 px weight 500 title over at most two lines
  and the « PJ » / « PNJ » badge (`.type`). Hover: `--surface-2` behind the card, 6 px overflow.
  **Fallback thumbnail**: `--surface-2` with `--bord-fort` dots (1 px every 12 px) —
  never hatching, which means secrecy —, initial in Fraunces 56 px `--texte-3` (4,81 / 5,08:1
  on `--surface-2`), type icon in a 26 px `--surface` chip at top left.
- C: the whole card is a link (focus ring around it); the image is decorative
  (`alt=""`) since the title follows; it loads as it approaches the viewport; an image that fails gives way
  to the fallback without a message.

**Adventure status** (`fiche/statut.tsx`, E-8 and E-17; reusable by E-9).
- Visual: a 24 px pill, icon and label; preparation uses `--texte-2` on `--surface-2`,
  ready uses `--accent-texte` on `--accent-fond`, in progress uses `--table` on
  `--table-fond`, finished uses `--texte-3` on `--surface-2`. No new colour tokens.
  Sub-type and status wrap below the title; on phone cards they each take a line.
- Behaviour: `StatutAventure` is read-only by default. Only a GM outside player mode gets
  the standard keyboard menu, disabled offline and during PATCH. The old label stays until
  the response succeeds; failure stays inline. A card's menu is a sibling of its link,
  and opens toward the available space. The search result carries a passive badge only.

**Adventure creation** (the shared E-8 window).
- The optional parent is a searchable radio list, twenty adventures at a time, with a
  bounded scroll area and full-title tooltips. The visibility checkbox starts unchecked.
  The fields stay in the window on failure; they are disabled during creation.

**Report rows** (`suivi/commun.tsx`, E-13).
- Visual: the title leads; below it, the author (when present), a middle dot only when
  both author and adventure are shown, and the adventure in a neutral `badge-type` pill.
  The date stays at the right; hairlines separate rows. Long titles and pills wrap within
  the text column, including on phones. Existing `--texte`, `--texte-3`, `--texte-2`,
  `--surface-2` and `--bord` tokens provide both themes.
- Behaviour: the title opens the report; the adventure pill is a separate keyboard link
  to its sheet, at least 24 px high. Only adventure fields returned by the server appear.
  A deleted adventure is plain text for the GM; a hidden one leaves no placeholder or
  separator. Dates use a semantic `time` element. Without the adventure option (E-9 block),
  the same row keeps only its title, author and date; the block of an adventure's sheet turns the option on for the
  rows of a scenario only (`cr.campagneId` differs from the sheet's id), the adventure's own rows staying without a pill.

**Adventure sheet blocks** (`fiche/blocs-fiche/`, E-9, AD-124).
- Visual: the compact panels of `e09-aventure.html`, `--surface` and `--bord`,
  `--rayon-panneau`, 16 px padding and gap; the preparation border uses `--mj-bord`.
  Titles use Fraunces 18 px, secondary text `--texte-3`, standard fields and buttons.
  The task form stacks on phones. No new colour token.
- Behaviour: each block loads and retries independently. Categories with open tasks are
  shown in order; checked tasks stay in a folded disclosure, last checked first.
  Checkboxes keep their old state until success. Creation failures keep the fields and
  show an inline alert; report drafts use session storage, scoped to their account and adventure,
  until creation or cancellation.
  The report window uses the shared focus trap. Offline, writing and pagination are disabled.
  Preparation is absent for players and in player mode; report pagination uses the server's
  filtered pages. Existing sheets keep these blocks when their type is deactivated.

**Compact universe card** (E-41, `ui/carte-univers.tsx`, `compacte` variant of E-1's universe card, `kanevas-espace-systeme-univers`): no drawn header, no description, no system, no member count; `Sceau` `moyen` on the left over two rows, the name in the title face 18 px on one line, cut at 24 characters by `coupe` (`text-overflow` only as a safeguard), `PastilleRole` under it, left-aligned. Inner rule `--bord` (`--bord-fort` on hover), background `--surface` then `--surface-2` on hover, radius `--rayon-panneau`, no shadow, transition `--duree`, focus ring `--focus`. The whole card is one link; the role is icon and word, never a tint alone. No value written by hand.

**System card** (E-16) and **universe card** (E-1): the sheet card, with a drawn header
instead of an image.
- V: same rules as the sheet card — no frame or shadow, hover `--surface-2` behind the
  card, inner rule `--bord` (`--bord-fort` on hover); 2:1 header, radius `--rayon-champ`,
  on `--surface-2`. System: `--bord-fort` lattice, large die in `--accent-fond` bordered
  by `--accent-texte` at 55 % with an ink halo, small die `--surface` bordered by `--bord-champ`,
  Fraunces monogram 46 px `--texte-2`. Universe: `--bord-fort` contour lines, the top three
  in `--accent-texte` at 50 %, summit tinted at 14 %; universe seal (44 px, `--surface`)
  at bottom left. Badge at top right (role, or « Lecture seule » on `--surface`).
  Grid `minmax(288 px, 1fr)`, 24 px; one column on phones. Name Fraunces 18 px; metadata 13 px
  `--texte-3`.
- C: the header is decorative (`aria-hidden`), computed from the name, identical on each visit; the whole
  card is one link (focus ring around it); universe chips on a system card
  are not separate links. Never amber or green in the header: they mean secrecy
  and the table.

**Sheet illustration** (E-9 header).
- V: 176 px 4:5 frame (96 px on phones), radius `--rayon-panneau`, inner rule
  `--bord`; GM actions in a `--surface` + `--ombre-flottant` chip, bottom right,
  `image-up` and `trash-2` (danger) icon buttons; « Ajouter une illustration » is a small ghost
  button (`image-plus`) followed by 12 px `--texte-3` help. Upload: 2 px `--accent` bar.
- C: actions appear on hover and focus (always when hover is unavailable), exist neither for a
  Player nor in Player mode; clicking the image opens the original in a new tab;
  removal is confirmed inline (« Annuler » takes focus).
- Since `kanevas-fiche-image-astre` (verdict of the gardien: existing, no new file): the frame (`.cadre-ill`,
  `frontend/src/ecrans/fiche/entete.tsx`) may show a body's **live image** — same frame and crop, the side asked
  twice the displayed height, alternative text « Illustration de « <titre> » — <astre>, sur la carte spatiale ».
  States without an image share `.ko-ill` (`--surface-2`, `image-off`, neutral text, never the GM amber):
  « Image indisponible. » (a file or a render that fails) and, GM outside Player mode only, « L'astre de cette
  illustration n'est plus lié à la fiche. »; the GM chip stays in both. The inline confirmation of a live image
  reads « … ? L'astre reste sur la carte. » instead of « L'image sera perdue. » (the question alone when the body is gone).

**Reversible notice** (`BandeauAnnulable`, E-26 banner « Texte modifié par l'assistant »). A notice attached to a content, with one reversible gesture; not an application state, so not the `Bandeau`.
- V: block in normal flow under the page title (neither sticky nor full width); `--accent-fond` background, `--texte` text 13 px (`--t-13`), 1 px `--accent` border, radius `--rayon-champ`, padding `--e-2` `--e-3`; text on the left, small neutral `Bouton` « Annuler » beside it. No new token.
- C: `role="status"`, not dismissible; shown while the server says `source = 'assistant'`, removed by a hand save or by « Annuler » (after the status line « Texte précédent rétabli. », `role="status"`, not a toast). « Annuler » is `aria-disabled` offline, « Annulation… » while sending, one shot; accessible name « Annuler la modification de l'assistant ». A stale version replaces the notice with the `Alerte` « Ce texte a changé depuis que vous l'avez ouvert. » + « Recharger ». GM only.

**Components of the battlemap assets** (verdict of the design-system guardian; mockups `e25-bibliotheque.html`, `e26-direction.html`; the mockups keep their own variables and hard-coded radii, the code takes the tokens).
- **Tabs** (`ui/onglets.tsx`, the E-24 component described under « Tabs » above; the asset library E-25/E-27 and the map editor E-28 / table E-29 use it as is, with `etiquette`, `onglets` of `{ id, libelle }`, and the active tab in the address `?onglet=`). The legacy `.onglets` class is no longer used by them. Not `Segments` (a value choice).
- **Filter chip** (`ui/puce-filtre.tsx`, drawn from `Pastille`). V: 24 px, `--rayon-pastille`, 12 px, `--texte-2` on `--surface-2` with `--bord`; active `--accent-texte` on `--accent-fond` with a 12 px `check`. C: `<button aria-pressed>`, several at once, never colour alone; the row wraps, never scrolls sideways.
- **Asset card** (`ui/carte-asset.tsx`, from the sheet card). V: 4:3 thumbnail on a transparency checkerboard of `--surface-2` and `--bord-fort` (never hatching), name then footprint « 2×1 » in `--texte-3` 12 px; no frame, no shadow; selected: 2 px `--accent` ring; GM-only asset: `--mj-bord`; 16 px selection box top right. C: the card is a `<button>` opening the side panel; the box is a separate checkbox « Sélectionner <nom> », shift-click selects a range; 44 px target on a phone; marks are `Pastille` (« Vue de dessus » neutral, « MJ » variant `mj`).
- **Drop zone** (`ui/zone-depot.tsx`, extracted from `ecrans/mediatheque.tsx`, reused by E-19, E-25, E-26). V: 1 px dashed `--bord-champ`; a file over it: `--accent` and `--accent-fond`. C: the button opens the file picker, several files; `aria-live="polite"` « 3 images déposées »; a refused file is an `Alerte` naming it, the others go through.
- **Selection bar** (`ui/barre-selection.tsx`, content are existing `Menu`, `Champ`, `Interrupteur`, `Bouton`). V: 44 px, `--accent-fond`, `--accent-texte` border at 40 %, `--rayon-panneau`, « N sélectionné » on the left; on a phone sticky at the bottom. C: `role="toolbar"` named; exists only with a selection and never for a player; arrows between controls, Esc clears; changes are saved at once with a toast.
- **Pill field** (`ui/champ-pastilles.tsx`, extracted from `ChampPastilles` of `ecrans/fiche/etiquetage.tsx`, which then imports it from `ui`; E-32 own tags, `kanevas-sons-classement`). V: a `Champ` (30 px), under it a wrapping row of neutral `Pastille`s (`gap` `--e-2`, 12 px, `--rayon-pastille`); each carries its text truncated with the full `title`, then a remove button (Lucide `x` 12 px, 18 px round target, `--bord` on hover); tokens only, same in both themes; the error shows through the `Champ`'s `erreur`, under it, and the field stays open. C: Enter adds and never submits a form; a comma adds too, and pasted text with commas adds one pill per value; text is trimmed, a duplicate (case-insensitive) or an empty text is ignored silently; 1 to 40 characters, else « Étiquette de 1 à 40 caractères » and the input is kept; `max`, `longueurMax` and `quoi` are parameters (the sheet keeps its cap of 20, sounds have none); the remove button is named « Retirer <valeur> », the row is a `ul` named « <label> saisies »; suggestions come from an optional native `datalist` (the library's own tags); leaving the field validates the text in progress; each add or remove saves at once; read-only (a player, a system sound's library part): neutral `Pastille`s only, no field, no cross.
- **Sound row** (`ui/ligne-son.tsx`, from `LigneJeton`/`ListeJetons`; E-31). V: framed list `--rayon-panneau`, inner rule `--bord`, rows 56 px minimum, `--rayon-champ`, hover and focus-within `--surface-2`; left the play/stop `BoutonIcone` (where a thumbnail would be); the name 14 px 500 on one line, truncated with a tooltip, a link to E-32; under it 13 px `--texte-3` separated by « · » (source, duration, tags, or « Mesure en cours »); right a neutral `Pastille` of the type then a mark `Pastille`; a playing sound marks its button with `--accent-fond` and the `square` icon, never the tint alone; under 760 px the pills go under the name, targets 36 to 40 px. C: `ul` of `li`; Tab reaches the button then the link; Enter/Space on the button plays or stops by the type's rule, the whole row is not clickable; `aria-pressed` carries « playing »; a player gets the button and the link only and never a « GM only » row nor a count of hidden ones. Amber stays « GM only »: « non écouté » is an `accent` `Pastille` with icon and word.
- **Sound row, variants** (`ui/ligne-son.tsx` and `ui/ligne-son.css`; E-36; same component, new props). *Section entry*: `LigneSon` without `vers` (the name is plain text, no link, no type pill), `commandes` at the end of the row (↑ ↓ as `BoutonIcone` with Lucide `chevron-up` / `chevron-down`, « Modifier », « Retirer », each with the sound's name in its accessible name), `pied` under the row (the instruction, wrapped, 13 px `--texte-2`); the « MJ seul » `Pastille` is the only amber; ↑ is absent on the first entry and ↓ on the last. *Missing or removed sound* (`absent`): no play button, a `volume-x` icon 16 px in `--texte-3` where it stood, a dashed `1px --bord-champ` frame, a neutral `Pastille` with the `volume-x` icon (« Son manquant », « Son retiré de la bibliothèque : <nom> »), never amber. *Choice* (a `ul` per group, `h5` « Bibliothèque de l'univers / du système / globale »): the row carries its play button, the name, the type and, for a global sound, « sera importé dans l'univers, MJ seul », and a small neutral `Bouton` « Choisir » (`aria-label` « Choisir <nom> ») in `commandes`. Under 760 px the controls go under the name.
- **Inline play button** (`button.son-lecture` rendered by `son:cle:K`, styled in `ui/markdown.css`, animated by `ui/sons-texte.ts`; E-36). V: 24 px high (32 px under 760 px), `--surface-2`, `1px --bord-fort`, `--rayon-champ`, 13 px text, Lucide `play` 12 px that becomes `square` while it plays, `--accent-fond` and `--accent` when pressed. C: a `button` in the text; `aria-pressed` carries « playing », its accessible name is « Écouter <nom> » (« Arrêter <nom> » while playing); a click plays or stops by the type's rule, like the row's button; a key the reader does not read is not a button at all (the text stays as written). The class is `button.son-lecture`, never `.son-lecture` alone (E-32 has a `dl` of that name).
- **Choice line** (`ui/ligne-choix.tsx`, moved from `ecrans/fiche/` when E-33 became its second user; « Déplacer sous… », « Changer d'aventure… », « Importer dans… »). V: one row of a `radiogroup` list, 34 px (40 px under 760 px), `--rayon-item`, hover and checked `--surface-2` (`--accent-fond` in the dialogs built on `.deplacer`), the dot `--bord-champ` filling with `--accent` when chosen, the icon `--texte-3`, the title 14 px, the detail 12 px `--texte-3` at the right. C: a native radio hidden behind the dot keeps role and keyboard; a row that cannot be chosen (`soi`: the sheet itself, the current adventure, a library that already holds the sound) is `aria-disabled` with its radio disabled and says why in its detail.
- **Player bar** (`ui/barre-lecteur.tsx` and `ui/barre-lecteur.css`, from `BarreSelection`; E-34, mounted once in `Cadre.tsx`) and **bar entry** (`EntreeLecteur`, same file, from `Pastille` neutral). V: 44 px minimum, `--surface-2`, top rule `--bord`; left the entries (28 px pill, `music` icon 12 px, name cut at 24 characters with a tooltip, an inline `Curseur`, a `square` `BoutonIcone` « Arrêter <nom> », `repeat` icon for a looping background, never the tint alone); right four inline `Curseur` (general, backgrounds, music, effects, unfolded by a « Volumes » button on a phone) then « Tout couper » (small neutral `Bouton`, `volume-x`); under 760 px the bar wraps. Browser blocked: « Cliquer pour activer le son » (small `Bouton`) replaces the entries. C: `role="region"` named « Lecteur de sons » with an `aria-live="polite"` region (« <nom> joue », « Lecture terminée »); appearing takes no focus; never hides the focused element (WCAG 2.4.11: the page keeps a bottom padding while the bar is there); Tab crosses stop, sliders, « Tout couper »; « Tout couper » returns focus to the page body and empties the bar; nothing playing = no bar in the DOM; motion off under reduced motion.
- **Variant added**: `Curseur` **inline** (no value shown beside the label; an accessible label such as « Volume des fonds »; default step 0.05).
- **Side panel** (`ui/panneau-lateral.tsx`, promoted from `.med-panneau` of `ecrans/mediatheque.tsx`, reused by E-19 and E-25). V: 300 px, `--surface`, `--bord` left rule, icon label and « Fermer » header; full-screen sheet on a phone. C: named `aside`, Esc closes and returns the focus to the card.
- **Variants added**: `Segments` « count » (a `--texte-3` number after the label); `Alerte` `avertissement` in a **neutral** tint (amber means « GM only »); the attachment thumbnail with an editable caption (E-26 reference images).
**System map** (E-23; verdict of the gardien).
- V: a `<canvas>` on `--ciel` (new token: `#0b0b10`→`#17182a` gradient, the same in both themes, a space stays dark), orbit rings in `--nuit-orbite` (low alpha; the night palette of § 6 takes over the ground, `--nuit-fond`), the twelve hour marks past the transition circle (ticks `--nuit-heure-trait`, numbers `--nuit-heure`, `kanevas-carte-rendu-habillage-ciel`), a selected planet, moon, comet, element or zone ringed in `--accent` (a selected star has no ring), transition zone a dashed circle in `--nuit-transition` with a glow of the same hue just outside it, legend « zone de transition (sauts) » in `--nuit-transition-texte`, each exit a whirl and an arrow in the colour of its route (« Jump points » below); labels in `--nuit-blanc` over a `--nuit-ombre` shadow, 13 px (moon, comet and element names in `--nuit-nom-lune`, 11 px; zone names in italic `--nuit-zone-systeme`; the transition legend in `--nuit-transition-texte`, 12 px; a jump point's name 13 px, the line under it 11 px in the route's colour); frame radius `--rayon-panneau`, border `--bord`. Panel at the right (320 px), below the map at 390 px (`Panneau`, `Bouton`, `Pastille`, `Case`, `BoutonIcone` as they are).
- C: every body is a keyboard target (Tab, Enter opens the panel, `aria-label` name, type, place); the canvas is `role="application"` and points to the list, its text alternative and fallback; drag to pan, wheel / pinch / « + » « − » to zoom, « Recentrer »; no zoom animation under `prefers-reduced-motion`; a label moves, shortens or hides to keep clear, except a star's and a planet's name, a cloud's name and the « zone de transition (sauts) » legend are always written, even over something, and the other labels do not keep clear of the last two.
- *Drag gesture* (GM outside player mode; constants and rules in `frontend/src/ui/glisser.ts`): mouse — drag a body, it follows the pointer without snapping, release writes. Touch — a press of 300 ms (`APPUI_LONG_MS`) then drag moves the body; a plain drag always pans the view. Keyboard, the second path: on a selected body ← → move the hour and ↑ ↓ the orbit by 0.25, Shift ×4; presses are sent once, 600 ms after the last, and the live region announces « <nom> déplacé ». While the request is in flight the body is dimmed by opacity (never a colour) and reads « Enregistrement… »; on an error or a refusal it returns to its place. A moon moves around its planet, a planet takes its moons along.
- **Jump points** (verdict of the gardien). Each exit is a violet whirl past the transition circle, at the neighbour's exact hour, from which a 2.2 px line with a filled head points outward (3.5 px while its card is open, dashed `7 5` for a private route), in the colour of the route's family (`COULEUR_ROUTE`: public `#d9b04a`, private `#b08cf0`, pirate `#ff5a4f`, other `#999999`); past the head, the neighbour's name and under it the distance, with the type when it is not public, written as SVG text. The whirl is the button (`.cs-sortie`, `--focus` ring, the keyboard's target); the head (a 44 px disc) and the name are targets for the pointer, and hovering them underlines the name in `--accent`. The legend is written in the zone label style; nothing new in `frontend/src/ui`. The tokens of the jump card's colour swatch, declared in `:root`, `[data-theme="light"]` and `.cs-ciel` (the sky imposes the dark values in both themes): `--route-public` `#5ad1c4`, `--route-private` `#efe27a`, `--route-pirate` `#ff6b6b`, `--route-autre` `#a6a7b0` (no type or any other text; neutral); outside the sky, light theme, for `-zones-routes`: `#0b7a70`, `#7d6a00`, `#c0332b`, `#4a4c58` (to be measured again on the galaxy's real ground). Contrast of each on `--ciel` / `--ciel-lueur` (non-text 3:1): public 10.61 / 9.46, private 14.80 / 13.19, pirate 7.08 / 6.30, autre 8.20 / 7.31 (on a white surface: 5.21, 5.34, 5.60, 8.52). The hues are close to each other (pirate/public 1.50:1), so the type is **never carried by hue alone**: it is in the `aria-label` and the `title` of the whirl's button.
- New tokens `--ciel`, `--ciel-trait`, `--ciel-halo`: contrasts of `--texte-3` and the label over `--ciel` measured with `contraste.py` in both themes before the screen is built.

**Zones and routes of the galaxy** (E-21; verdict of the gardien). Existing: the « Zones ▾ » command (a `Bouton` that discloses one `Case` per zone with its swatch, « MJ seul » on a secret one, then « Tout », « Rien », « Par défaut »; never `mj`: every reader uses it), the zone form's « Affichée à l'ouverture de la carte » (`Interrupteur`, GM only), `Champ`, `Bouton`; the galaxy has no legend. New, by path: `frontend/src/outils/swn/galaxie/galaxie.css`, `zones-style.ts`, `zones-affichage.ts` (logic, not components).
- **Zone tints**: each of the six names of `COULEURS` sets a tint drawn on the canvas (`TEINTES_ZONE` in `ciel-galaxie.ts`, the same in both themes, no token): the zone's hexagons filled at low alpha and their outer edge stroked in the same colour (`accent` `#4f6bff`, `danger` `#ff5a4f`, `ambre` `#e7c35a`, `table` `#3fc79a`, `neutre` `#a46ad8`, `clair` `#cdd3f0`); any other text is `neutre`. Nothing sets a secret zone apart; the chosen zone takes a `--focus` outline. A zone's name is written only for a zone not shown at the opening, at its anchor.
- **Route strokes**: drawn on the canvas in the family's colour (`COULEUR_ROUTE`, the hex values of the jump points above; the `--route-*` tokens do not colour the map): public solid, private violet in dashes of 8 and 5.6 screen px, pirate red, solid and wider (3.2 against 2.2), any other type thin grey; the chosen system's routes, or the chosen route, are thicker and the others fade. The type is also the route's `<title>`; the map carries no « MJ seul » mark. The invisible touch band (18 px, GM only) stays.
- On a phone (< 760 px) the toolbar with « Zones » stacks under the map's title as the rest of the toolbar does.

**Sky of a system** (B-115, E-23; verdict of the gardien: six new tokens `--ciel-etoile`, `--ciel-gaz`, `--ciel-roche`, `--ciel-roche-sombre`, `--ciel-metal`, `--ciel-glace`, no component; `--ciel-or` is the comets', `--ciel-lueur` an earlier one).
- V: new tokens, the same in both themes (a space stays dark), contrasts over `--ciel` measured by `frontend/src/ui/contraste-ciel.test.ts` (the repository holds no `contraste.py`; threshold 3:1; decorative, outside 1.4.11, but kept): `--ciel-etoile` `#e6e8ff` (16,22:1, the neutral star), `--ciel-gaz` `#8a8fb8` (6,27:1; a cloud has no gas without a `brume`: the token is read, not drawn), `--ciel-roche` `#8a7f72` (5,01:1), `--ciel-roche-sombre` `#6b6459` (3,36:1; `#4f4a58` fell to 2,29:1: not that one), `--ciel-metal` `#aab3c4` (9,31:1), `--ciel-glace` `#bfe3f2` (14,48:1). The six tokens are read by `lireJetonsCiel` (`ciel-dessin.ts`); the drawn rocks and dust take the mean colour of their material from `ciel-systeme.ts` (`roche`, `roche_sombre`, `metal`, `fer`, `glace`, `silicate`; an unknown material takes `roche`); the **`voile` and a cloud's `brume` are data** (`#rrggbb` of the GM), never tokens (AD-rendu-6). The canvas reads the tokens with `getComputedStyle` on `.cs-ciel` with the others. The stars of the sky are 0,6 to 1,8 px whatever the zoom; a rock grows with the zoom slower than it (`k^0,7`) and a rock under 1,6 px is a grain of at least 0,8 px. Hour marks: ticks `--nuit-heure-trait`, numbers `--nuit-heure`, all ticks of one length.
- C: everything of the sky is decorative (not a target, not in the tab order, no text, no announcement); nothing moves under reduced motion. A material is never information (the panel and the lists say what a formation is). To measure at build: the gas over the wash of a `voile`.

**Comets** (B-116, E-23; verdict of the gardien: one new token, no component).
- V: the chosen comet's trajectory is a **1 px continuous** line in `--nuit-orbite-choisie` (gold, `rgba(231,195,90,.6)`, the night palette of the map: `carte-palette.css`); the other comets' trajectories are 1 px dashed `--nuit-trajet-comete` (`rgba(190,210,240,.22)`). The line is told apart from `--element-ambre` (`#f2a33c`, an element ring) and `--mj*` (« GM only ») by its stroke, never by colour alone. The tail is the picture's own, turned and faded (the core's top view; traced when the picture is not there yet); the head ring of a chosen comet is 11 px (`ANNEAU_COMETE`). Tokens read by `lireTokens`.
- C: the trajectory is decorative (not a target, not in the tab order); the text alternative of the map says « Trajectoire de <nom> affichée » when a comet is chosen. No animation.

**Body illustration** (panel, dialog, map sprite).
- V: a 4/3 frame in the panel (`--bord`, radius `--rayon-champ`), the image `role="img"` with `aria-label` « Illustration de <nom>, <type> »; blurred low-resolution version first (never a flat disc), the sharp one in a 160 ms (`--duree`) fade; unavailable: the blurred version stays with « Illustration indisponible. » and « Réessayer » below (`Alerte` with action). *Amended by `carte-allure`:* no border, radius 8 px, under the sub line; the first state is a 256-px preview drawn by the core in the browser, not the blur. *Amended by `carte-allure` (2026-12-17, the photographs):* a planet or a moon is its **photograph**, as the reference's: its starry sky, the body at the reference's size and place, a moon before its planet, large in the bottom right corner, 4 wide for 3 high, so it fills the frame; its preview is the same photograph, 256 px wide, drawn in the browser. A star, a comet and an anomaly keep their own picture on the frame's ground. *Amended by `carte-allure` (2026-12-17, stars and comets):* a star and a comet are photographed too, as the reference's: a star at the middle at its class's size, its corona running out into the sky; a comet with its star's glow beyond the top and its tails running off the picture. Only an anomaly keeps its own picture on the frame's ground. *Amended by `carte-allure` (2026-12-17, the 3D view):* the dialog's frame holds the 3D canvas the same size as the large picture (radius 8, no border), the focus ring `--focus` round it, the grab cursor; under it the one line of help in `gx-note`, then the icon buttons « Approcher (+) », « Reculer (−) », « Recentrer » and the text buttons « Voir la photo », « Fermer ». *Amended by `kanevas-vue3d-panneau` (AD-vue3d-2):* for a planet or a moon, the frame holds the 3D canvas over the photograph, the same box (radius 8, no border), transparent until its sharp maps (512) and its sky (the starfield's six faces round the body) are in, then a 160 ms (`--duree`) fade in (none under reduced motion); the focus ring `--focus` round it, the grab cursor; no zoom or « Recentrer » buttons and no help line on the canvas (the dialog keeps them; the panel's row « Voir l'illustration », « Voir en 3D » stays). The canvas carries its own `role="img"`, « Vue 3D de <nom>, <type> »; the frame keeps « Illustration de <nom>, <type> » for the photograph under it. A click or Enter on the canvas opens nothing (a drag turns, the arrows turn): the dialogs open by their buttons — the « click or Enter on it opens `Fenetre` » of C below is not in the code and this amendment does not add it. The component is `Vue3D` (`frontend/src/outils/swn/galaxie/Vue3D.tsx`) in its `compact` form, the canvas styled by `.cs-3d` with `touch-action: pan-y` instead of `none`; the fade is the `.cs-net` / `.cs-net.pret` one. No token added.
- *Reduced size* (`.cs-illustration.reduite`, 96 px wide, same 4/3 frame, blur then sharp): the live thumbnail of the « Modifier » form; its `role="img"` label is unchanged.
- C: loading blocks nothing; click or Enter on it opens `Fenetre` in its **image** variant (`image`) (the window sized to the image, zoom buttons, Esc closes, focus returns to « Voir l'illustration »).
- *Formation variant* (`IllustrationFormation`, `kanevas-carte-rendu-zones-illustrations`, B-119, P-27; no new token): the same `.cs-illustration` frame (4/3, `--ciel` ground), `role="img"`, label « Illustration de <nom>, ceinture | nébuleuse | anomalie »; an `svg` painted by the browser from a pure list of primitives seeded by the formation's `cle` (grains, translucent layers, stars, ring, disc). The veil and lens colours are the zone's data, not tokens. No loading, no failure, no animation, not a target (click: nothing). *Amended by `carte-allure` (2026-12-17, the photographs of formations):* the frame shows the formation's **photograph**, as the reference's (a belt's stones along a band, a nebula's gas, an anomaly's lens), 4 wide for 3 high so it fills the frame: the empty frame on its ground, then a 256-px preview, then the sharp one in the 160 ms fade; where the core cannot draw, the former drawing of primitives.

**Loading state.** V: `--squelette` skeletons shaped like the sheet (type, title,
rule, two sections). C: `role="status"`, « Chargement de la fiche… » read and written below.

### Components of the map render modes (verdict of the guardian; mockup `e23-rendu.html`, which keeps its own variables: the code takes the tokens)
Existing, taken as they are: `BasculeMjJoueur` and `Bandeau` `joueur` (unchanged; the removal of « Éditer » at Player mode is the logic of `mode.ts`); `PuceFiltre` (`aria-pressed`) for « Noms », « Orbites », « Heures », « Routes » (neither `Case` nor `Interrupteur`); `Segments` (its plain form, three values read without opening anything) for « Zones »; `ChampSysteme` (`outils/swn/galaxie/Panneaux.tsx`, moves with the controls); the « Trajet » block (`champ-liste`, `Bouton`, `Alerte`) as the travel bar, only its layout changes; `Bouton variante="mj"` for every write action of « Éditer ».
- **`CommandesCarte`** (`frontend/src/ui/commandes-carte.tsx` and its CSS; new; closest: `PastilleConnexion` and `.gx-zoom`). V: three groups on the map frame (`position: absolute`, margins `--e-2` / `--e-3`): top left the tools of the mode (the row wraps), top right the zoom, bottom the travel bar in Voyage; group ground `--surface` at 92 %, `--bord`, `--rayon-champ`; the page header keeps its title only. C: each group a named `role="toolbar"` (« Outils de la carte », « Trajet »); tab order follows the visual order; no group hides the focus (2.4.11); the frame is `pointer-events: none` and the groups `auto`, so a drag of a body and a pan work under it; write commands exist only with `niveau: 'mj'`.
- **`LigneEtatCarte`** (`frontend/src/ui/ligne-etat-carte.tsx`; new; closest: `.gx-legende-zone`, `LigneConversion`). V: bottom left at `--e-2`, `--texte-2` 12 px on `--surface` at 92 %, `--rayon-pastille`, `--bord`; text only (« q · r · nom », « Orbite n · h h · nom », « <nom> déplacé. », « Connexion perdue. »), no icon or sense colour; after a written move a small neutral `Bouton` « Annuler le déplacement » on its right (the `BandeauAnnulable` pattern, in this container). C: `role="status"` `aria-live="polite"`; the hover text is another node without `aria-live` (only a selection and « <nom> déplacé. » are announced); the button is `aria-disabled` offline, reads « Annulation… » while sending, one shot, stays until the next written move, the mode changes or the screen is left; a conflict removes it and leaves the `Alerte` of the changed body; no transition under `prefers-reduced-motion`.
- **Inventory to write with the code**: `ui/commandes-carte.tsx`, `ui/ligne-etat-carte.tsx` with their CSS; the floating variant and `ton` join the entry « Segments ». No token to add. `mode.ts` and the browser memory are not components (no entry). **Note**: the `.sdlc.yaml` declares no `design_system` block; the guardian worked from this charte's paths.

### Components of the battlemap distance (verdict of the guardian)
Existing, taken as they are: `Interrupteur` for « Suivre le MJ » (floating pill at the canvas's bottom right; no toast, the value stays in the browser) and for « Jeu à distance » in the registry card of E-20 (`ecrans/outils/reglage.tsx`); the states of `ui/etats.tsx` for « Page introuvable. », « La partie n'a pas commencé. » and the loading. `Alerte` (`ui/etats.tsx`, in line, `role="alert"`) carries the refusals; variant to register: it fades after 4 s when it reports a refused gesture on the play canvas; placed above the screen's bar, never over the focus (2.4.11). A refusal is an `Alerte`, not a toast.
- **`PionTable`** (new; closest: `Avatar`, not interactive). A disc `--surface-2` with initials and a `--bord-fort` outline. The player's own tokens carry a 3 px ring in `--accent`, separated from the disc by a `--fond` hairline (readable on both themes and any map ground; measure 3:1 in the light theme at build). A held token is lifted by a colour plane (no shadow) and follows the pointer; the target is a 2 px dashed `--accent` outline with `--rayon-item` corners on the cell(s) it will take, in the token's footprint. 44 px minimum target at 390 px. No hexadecimal. Grab: mouse, finger or stylus (250 ms long press on a phone); **keyboard**: Tab focuses a token, Enter grabs it, arrows move it by one cell, Enter drops, Esc cancels; `aria-label` « <nom>, votre pion » for hers, « <nom> » otherwise; the drop is announced in a `role="status"`. With remote play off, ring and grab are absent, not disabled. `prefers-reduced-motion`: a refused token returns at once.
- **`PastilleConnexion`** (the E-30 badge, reused; closest: `Banner`, which is opaque and full width — a different form). A floating pill at the top right of the canvas, `--rayon-pastille`, `--surface` at 92 %, `--bord` border, `--texte-2` text with a 12 px Lucide `wifi-off` icon (word and icon, never colour alone), `role="status"` « Reconnexion… », neither focusable nor clickable; it fades out in `--duree` when the stream is back (no fade under `prefers-reduced-motion`). Shared by the player's E-29 and by E-30 (there on `#000` with the forced dark colours of § 6): specified once, here; the table slice builds the badge of E-30 and this slice, which depends on it, takes that component for the player's E-29 (extracting it unchanged if it was built inline). Measure `--texte-2` on the pill ground at 4.5:1 and the icon at 3:1, both themes.
- **The line « Seul le MJ déplace les pions. »**: not a component; a paragraph under the bar, `--texte-2`, body size, `role="status"`.

**Components of the battlemap editor** (verdict of the design-system guardian; mockup `e28-editeur-carte.html`; the mockup keeps its own variables, the code takes the tokens: `--accent` not the mockup's violet, `--mj` / `--mj-bord` / `--mj-trame` for GM-only, Lucide icons only).
- **Existing, reused as is**: `Bouton` (« Jouer » primary and disabled), `BoutonIcone` (undo / redo), `Champ`, `Interrupteur` (« Aimanter à la grille »), `Chargement`, `Alerte`, `Bandeau` (a kind `lecture` is added to the existing `joueur` kind), `Toast`, `Pastille` (« Asset retiré », « Masquée aux joueurs »), `Menu`, `BoiteDialogue`, `Fenetre`, `Segments`; `Onglets`, `Asset card`, `Side panel` and `Filter chip` from `kanevas-battlemap-assets`.
- **Tool column** (`ui/colonne-outils.tsx`, new, from `Segments` and `BoutonIcone`). V: 56 px on `--surface`, `--bord` right rule; 40 px cells, Lucide 16 px icons without text, `--rayon-item`; rest `--texte-3`, hover `--surface-2`, active `--accent-fond` with icon and outline `--accent`, disabled 45 %; « Aimanter » at the bottom. C: `role="toolbar"` `aria-orientation="vertical"`, one tab stop (the active tool), ↑ ↓ move and select, wrapping; each tool has an `aria-label` and a tooltip naming its key; the active state is carried by shape and `aria-checked`, not tint alone; 44 px on a phone.
- **Layers panel** (`ui/panneau-calques.tsx`, new, from `LigneRelation`). V: 36 px rows, no frame, `--bord` separators; grip, name, three 28 px `BoutonIcone` (eye, lock, menu); a GM-only layer has `--mj-trame` and a `--mj-bord` rule (not an amber frame on each row); the selected layer a `--accent` ring. C: a `listbox`; each icon button is a named `aria-pressed` (« Masquer le calque Objets »); order by Alt+↑ / Alt+↓ or the menu entries; deletion by `BoiteDialogue` naming the verb, the layer and what goes with it; the eye says « vue éditeur seulement ».
- **Canvas** (`ui/canevas-carte.tsx`, new; the drawing is Canvas 2D from the document, the rules are the core's). V: ground `--surface-2`, grid `--bord`; floors and walls are drawn from the assets (never from tokens); a GM-only element has `--mj-trame` and a dashed `--mj-bord`; the selection a 2 px `--accent` outline with 8 px handles of contrast ≥ 3:1 against the cell. C: focusable (`tabindex=0`, focus ring), arrows move the selection one cell, Suppr deletes, Ctrl+Z / Ctrl+Maj+Z, Ctrl+C / Ctrl+V; a polite `aria-live` summary of the selection (« Console, case 12, 4, calque Objets »); wheel / pinch zoom, no animation under reduced motion; it filters nothing (the server sends the filtered document).
- **Inventory to write with the code**: `Onglets` (moved from `ecrans/ecrans.css` by the assets slice), the three components above with their support files under `frontend/src/ui/`. **Deliberate gap**: none. **Note**: the `.sdlc.yaml` of the repository declares no `design_system` block, so the guardian worked from the paths of this charte and `CLAUDE.md`.

**Components of the library agents** (verdict of the design-system guardian, screen E-39; mockup `e39-bibliotheque-agentique.html`).
- **Data table** (`ui/tableau-donnees.tsx`, `ui/tableau-donnees.css`, new: no table component existed, the only `<table>` being the catalogue summary of `ecrans/outils/catalogue/report.tsx`). V: `--surface`, `--bord` border, `--rayon-panneau`; headers 12 px `--texte-3`, weight 600, sentence case (never the spaced capitals of a mockup); rows 40 px minimum, 13 px, separated by `--bord`; hover `--surface-2`; selected row `--accent-fond` with a 2 px `--accent` left rule (the mark of `liste-choix.tsx`); a long name is truncated, its full text is in the panel; below 760 px each row is a block, each cell preceded by its header (`data-l`). C: `<caption>` or `aria-label`; the name of a row is a `<button>` (`aria-current="true"`), Tab reaches it, Enter and Space select; the selected row is also said in text; read-only, no sort, no resize, no motion. Without selection (kanevas-connexion-publique, « Anciens identifiants et adresses » of E-5): with no `nom` column, `selection` and `onChoisir` are omitted and no row has a button nor a selected state; a column of actions has a header read by screen readers only, drawn neither above the column nor as a prefix below 760 px, where its button takes the whole width; inside a `.panneau` the table drops its own background and border; a value with no space wraps inside its cell (`overflow-wrap: anywhere`).
- **Side panel, in-flow variant** (`enLigne` option of `ui/panneau-lateral.tsx`). V: same header and tokens as the side panel, `position: static`, right column of a 1.7fr / 1fr grid, under the table below 760 px (not a full-screen sheet); sections « Ce qu'il fait », « Texte », « Actif dans » with 12 px `--texte-2` weight-500 headings; the body scrolls inside; dates `--texte-3`. C: named `aside`, the focus enters it on opening, Esc closes and returns the focus to the row; without a selection it does not exist and the table takes the full width.
- **Inventory to write with the code**: both files above. **Deliberate gap**: none. **Note**: the `.sdlc.yaml` still declares no `design_system` block (the guardian worked from the paths of this charte).
**Ligne d'historique** (`ui/ligne-historique.tsx`, E-24; spec of the design-system keeper). V: a row without frame or card, separated by a `--bord` rule; on the left the date in `<time>` (12 px, `--texte-3`, 96 px wide); in the middle, line 1 the contributor (`--texte`, weight 500) then « via <token> », « assistant » or « import · lot n » in `--texte-2` and the origin as a neutral Pastille with a 12 px Lucide icon; line 2 the sheet link, « — », the change label; a deleted sheet is plain `--texte-2` text with a « supprimée » Pastille; hover `--surface-2`; minimum height 40 px (48 px on a phone, where the date moves above). A line older than 30 days is not dimmed by opacity (contrast). C: the change label is the link that opens the detail, the sheet link is a second, separate link (≥ 24 px target), never nested; a `<ul>` with an accessible name, `aria-current` on the open line; the origin is carried by the word and the icon, never by the hue alone.

**Comparaison** (`ui/comparaison.tsx`, E-24 and the assistant's update proposal share it). V: two zones side by side (stacked under 760 px), « Valeur précédente » on `--accent-fond` with an `--accent` border, « Valeur actuelle » on `--surface` with a `--bord` border; 12 px `--texte-3` label in each, text `--texte`, 15 lines at most then scroll; never the red and green of a diff. One-zone variant (a deleted sheet's sections, a field with no current value): one `--surface` zone with its `--bord` border labelled with the section's name. C: each zone is a `role="region"` with an `aria-label` and `tabindex="0"`; plain text, read-only, no Markdown rendering and no active link; no action inside (the restore button sits under it).

**Confirmation de restauration** (variant of the Boîte de dialogue, E-24). A neutral `rotate-ccw` icon badge on `--accent-fond`, the action in the primary button (not danger), focus on « Annuler ».

**Components added for tokens (verdict of the design-system guardian).** No token is added.
- **Choix segmenté** (`frontend/src/ui/choix-segmente.tsx`; CSS of the four components of this block: `frontend/src/ui/jetons.css`; generic segmented choice; `BasculeMjJoueur` stays the MJ/Joueur one). V: `--surface-2` ground with an inner
  `--bord` line, `--rayon-champ`, 2 px margin; segment 28 px (26 px *small*, 36 px on a phone), `--rayon-item`, `--texte-2`, hover
  `--texte`; the active one `--surface`, `--texte`, `--bord-fort` line, icon `--accent-texte` — **never** `--mj` or `--table` (they
  say « secret » and « table »). C: `role="radiogroup"` with a visible label, each segment `role="radio"` with `aria-checked`, one tab
  stop, ← → move and select, Home/End go to the ends; the state is carried by text and ground, not hue alone;
  `prefers-reduced-motion` cuts the transition.
- **Liste d'accès** (`frontend/src/ui/liste-acces.tsx`; one line per universe: name, role pill, a *small* segmented choice). V: frame `--rayon-champ`, inner `--bord`
  line, lines separated by `--bord`; name 14 px `--texte`; the choice wraps under the name on a phone. C: one line = one
  radiogroup labelled by the universe name; a universe the account left keeps its line, followed by « (plus membre) » in `--texte-3`; a
  refusal (« Choisissez au moins un univers. ») in `--danger`, tied to the list by `aria-describedby`.
- **Variants of the two above, no new component, no token (verdict of the design-system guardian).** *Liste d'accès*, used for the
  block « Systèmes de jeu » of E-23: (1) the list takes **its own set of options per call** (« — » / « Lecture » / « Écriture » for a system, where `TOUS` is hard-wired to
  « Lecture + écriture »); (2) a line carries `ecritureOfferte` (the third choice exists on that line only: two choices on a line where the account is a reader); (3) the suffix of a
  line the account left is a prop (`libelleAbsent`: « (plus lecteur) » for a system, « (plus membre) » for a universe); (4) the role pill is passed by the caller (`Pastille`
  `mj` / `table` with « MJ du système » / « Lecteur »; `PastilleRole` stays « MJ » / « Joueur »); (5) a refusal can be tied to **one line** (message under the line, `aria-describedby` on that
  line's group) as well as to the whole list. Loading: two lines of the `.squelette` class; load error: the box's `.alerte` with a « Réessayer » `Bouton`. *Ligne de jeton*: the
  accesses may be two lines, the second (« Systèmes : … ») in `--texte-3` 13 px. `liste-acces.tsx`, `choix-segmente.tsx`, `ligne-jeton.tsx` and `jetons.css` are the files concerned.
- **Ligne de jeton** (`frontend/src/ui/ligne-jeton.tsx`, with `ListeJetons`; named object + meta + actions revealed on hover; class `ligne-jeton`, **not** `.jeton`, which is the relation-target pill
  of `ui.css`). V: frame `--rayon-panneau`, inner `--bord` line; line 60 px min, `--rayon-champ`, hover and focus-within `--surface-2`; icon disc
  28 px `--surface-2` (inactive: transparent, `--texte-3`); name 14 px 500 on one line, cut with a tooltip (inactive `--texte-2`); accesses 13 px
  `--texte-2`, « Tous mes univers » `--texte` 500; meta 13 px `--texte-3` joined by « · »; actions *small ghost* `Bouton`s at the line's right
  edge, shown on hover and focus, always shown when `(hover: none)`; offline 45 %. C: a `ul`; each action's label names the token; offline
  `aria-disabled`; an inactive token has no action.
- **Valeur copiable** (`frontend/src/ui/valeur-copiable.tsx`; a value shown to be copied: the token, the base address; E-23, E-18). V: 34 px min, `--surface-2`, `--bord-fort` line for a
  secret, `--rayon-champ`, `user-select: all`, `--police-code` 13 px on one line scrolling sideways (wrapping on a phone); « Copier » (`copy`) at its right, 34 px
  (40 on a phone); the note « Il ne sera plus affiché. » a `--surface-2` block with a 16 px icon. C: a `code` named by its label; « Copier » has
  `aria-label` and a toast; never copied by itself.
- **Pastille** gains the *sens* `accent` (`--accent-texte` on `--accent-fond`, icon and word): « Modifié par l'admin ». « Révoqué » and « Révoqué par l'admin » are
  `danger`, « Expiré » `neutre`. Contrast of `--danger` on `--danger-fond` and of `--accent-texte` on `--accent-fond` in a 22 px pill measured in both themes (`contraste.py`, § 5).
- **Pastille « système »**: the `neutre` *sens* with the icon `Dices` and the system's name marks an element of the game system on a result row (E-17) and a card (E-8); « Personnalisé » (`MarquePersonnalise`: `accent`, icon `Layers`) marks its copy. The filter « Masquer les éléments du système » is a checkbox, same spec as « sous-lieux compris » (a filter, never the `Interrupteur`, which is for saved settings). Empty filtered result: text in `--texte-2` and a ghost `Bouton` with `eye`. No token added.
- **Fenêtre** (`Fenetre` in `frontend/src/ui/composants.tsx`) gains a *large* variant (560 px, scrolling inside itself) and a *locked* property (neither Esc nor the veil closes it while a value is
  shown — E-23).
- **Customisation mark** (`MarquePersonnalise` under `frontend/src/ecrans/fiche/`, no new component of `ui/`): the `Pastille` of *sens* `accent` « Personnalisé » with a 12 px Lucide icon beside the sheet's title; the confirmations of a return or a detachment are `BoiteDialogue` danger with the 36 px icon pastille and a body that scrolls under 760 px; no new token.

### Components of `kanevas-navigation-univers-surfaces` (verdict of the guardian, 2026-12-11)

No token is added. Mockup: `docs/maquettes/surfaces.html`. Files of the frame: `cadre/CadreSurface.tsx` (the surface frame), `cadre/BarreCommandes.tsx` (`BarreCommandes`), `cadre/surface.tsx` (where a screen plugs in: `CommandesSurface`, `PanneauSurface`, `BandeauSurface`, `ModesSurface`), `cadre/surface.css` (`BarreCommandes`, `PastilleCadre`, `Bandeau` `flottant`).
- **`PastilleCadre`** (new, `frontend/src/cadre/PastilleCadre.tsx`; closest: the left group of the documents top bar). V: a floating capsule top left at `env(safe-area-inset-top/left)` + 12 px, 46 px high (54 px under `pointer: coarse`), `--surface`, border `--bord-fort`, `--ombre-flottant`, `--rayon-pastille`; the universe button (36 px, 44 px coarse), « / », the tool name (a link), « · », the open thing's title in `--texte-3` truncated at 220 px with « … » and a tooltip, the search button; below 760 px the seal, the tool and the search only; while the universe loads, a `--squelette` seal and « … ». C: first tab stop of the frame; the universe button opens E-42, the tool name goes to its line's address, the search button opens E-44; the title (`useTitreAriane`) is not focusable; no width threshold but 760 px. When the row is short the title gives way first, then the universe name down to its seal and chevron, then the tool's name; nothing is drawn over anything.
- **`BarreCommandes`** (new, `.commandes`, filled by `CommandesSurface`; closest: the right group of the documents top bar). V: one row that never wraps, top right at `env(safe-area-inset-top/right)` + 12 px, gap `--e-2`, each control with `--ombre-flottant`; order: mode control, `BasculeMjJoueur`, the tool's commands, « Commandes », the screen's last command (« Plein écran » on the maps), the assistant last; 44 px targets under `pointer: coarse`; below 760 px everything but the assistant folds into « Commandes » (44 px lines). C: commands are declared primary or secondary, secondary ones always in « Commandes »; outside a surface frame `CommandesSurface` renders in place; DOM and keyboard order pill, commands, panels, surface.
- **Variants of existing components**: `ChoixSegmente` — icon and label per segment, floating on `--surface` with the active segment `--accent-fond` / `--accent-texte`, `aria-busy`; full width inside a `Menu` `{contenu}` entry below 760 px. `BasculeMode` (`cadre/BasculeMode.tsx`, the GM / Player toggle) — inside « Commandes » below 760 px, a line « Mode MJ · activé »; in the row, when the pill would lose what it needs to be read (measured by `cadre/budget-pastille.ts`, no width threshold), one `BoutonIcone` with `aria-pressed` (`LockKeyhole` for « Mode MJ », `Eye` for « Mode Joueur »), which keeps the focus when the shape changes. `BoutonIcone` — 36 px for the pill's search (44 px coarse). `PanneauLateral` — `flottant`: `--ombre-flottant`, `--rayon-panneau`, 12 px from the edges, 300 or 320 px wide; below 760 px a bottom sheet of `46dvh` max with the bottom safe area (instead of the full-screen sheet); its z-index inside the frame's stacking context. `ColonneOutils` — `flottante`: `--surface`, border and shadow instead of the right rule. `BarreSelection` — floating, centred at the bottom (never for a player). `Bandeau` — `flottant`: under the pill, left, the pill's width or less. `PastilleConnexion` — on a surface, under the pill among the banners (not the canvas's top right, which the commands take); never doubled by a `Bandeau perdue`.

### Components of `kanevas-navigation-univers-menu` (verdict of the guardian, 2026-12-11)

No token is added. **Where they live**: the shell components are files of `frontend/src/cadre/` (AD-menu-4), inscribed here by path as `Barre.tsx` and `Cadre.tsx` already are: `cadre/MenuUnivers.tsx` (panel, disclosure, account block), `cadre/BarreHaute.tsx`, `cadre/Arbre.tsx`. Mockup: `docs/maquettes/menu-univers.html`.
- **Existing, reused as is**: `Sceau`, `PastilleRole`, `Avatar`, `Bouton`, `BoutonIcone`, `BasculeMjJoueur`, `Bandeau` (`perdue`, `joueur`), the `Menu` entries and the theme choice of the account block, the states of `ui/etats.tsx` (on a surface, a refusal such as `PageIntrouvable` goes through `cadre/refus.tsx`, which puts the documents frame back). E-30 (`nature: 'diffuser'`) has no component.
- **Navigation item, variant « phrase »** (the E-42 menu line). V: 40 px min (44 px under `pointer: coarse` and below 760 px), 16 px Lucide icon, name `--texte` weight 500, sentence `--texte-2` 13 px on two lines at most then « … », a tooltip on a cut name; current line `--accent-fond` / `--accent-texte` in both columns; the right column's lines have no sentence. C: a link with `aria-current`. The block titles are the item's group title (12 px, `--texte-3`, sentence case); a block with no line is not shown, its title neither.
- **Universe menu panel** (new; closest `Menu`, which is `role="menu"` with arrow keys: the panel holds links, blocks and a disclosure). V: `--surface`, `--ombre-flottant`, `--rayon-panneau`, two columns of 320 and 280 px each scrolling on its own, `max-height: calc(100dvh - 72px)`, the opening of `Menu` (opacity and 4 px, `--duree`); below 760 px `position: fixed; inset: 0`, safe areas, a head with `Sceau`, the universe name and a 44 px `BoutonIcone` « Fermer » (`X`). C: non-modal `role="dialog"`, `aria-label="Menu de l'univers"`; the button carries `aria-haspopup="dialog"` and `aria-expanded`; focus goes to the current line, else the first; Tab walks the left column then the right; Esc, a click outside or a chosen line closes and gives the focus back to the button; `/` does nothing while it is open; reduced motion: no transition.
- **« Changer d'univers » disclosure** (new; from the menu line). V: a menu line with `ChevronsUpDown`; unfolded, the universe rows of today's selector (`Sceau`, cut name, `PastilleRole`, check on the current one) in their own box, scrolling beyond 8 rows, then « Mes univers »; loading: one « … » line; error: « Impossible de charger vos univers. » in `--danger` and a small `Bouton` « Réessayer ». C: a `button` with `aria-expanded` and `aria-controls`; Enter and Space toggle; Esc folds the disclosure first, then closes the menu; the rows are links.
- **Documents top bar** (new; from today's top bar of `Cadre.tsx`; its breadcrumb is `cadre/Ariane.tsx`). V: 56 px, `--surface`, bottom rule `--bord`; in order: the tree button (below 760 px), the universe button, the tool name (a link), the breadcrumb without the universe crumb, a spacer, « Rechercher » with the `/` hint, `BasculeMjJoueur`, the `#assistant-bouton` slot. Below 1100 px the role pill and the text of « Rechercher » go; below 760 px the breadcrumb moves to a second row; below 480 px the universe button keeps only the seal and the chevron. C: « Rechercher » is a neutral `Bouton` with `Search`, an `aria-label` when reduced to its icon, 44 px under `pointer: coarse`; the assistant's slot is a 36 px `BoutonIcone`, the last focusable control of the bar (AD-menu-5).
- **Account button, variant « initial only »** (outside a universe, below 760 px): the *Avatar* button with the avatar and the chevron, no identifier; its `aria-label` names the account.

### Components of the full-screen map (verdict of the guardian)

- **Map controls** (`ui/commandes-carte.tsx`, **new**, from `.canevas-zoom` of `ui/canevas-carte.tsx` and `ColonneOutils`; generic, the battlemap canvas may reuse it). V: four absolute places in the map container, `hautGauche`, `hautDroite`, `basGauche`, `bas`; no frame of its own, every control a `bouton-icone` (`ColonneZoom`; not `BoutonIcone`, which reads the connection store, and these controls never write) or a `Bouton` on `--surface` with `--ombre-flottant` and `--rayon-champ`; 44 px targets (*amended by `carte-allure`*: on a phone or with a coarse pointer; the night map's compact boxes otherwise, see « The night map »); on a phone the places stack under `env(safe-area-inset-*)`; an empty place draws nothing; no new token. C: each place is a `ReactNode` prop, nothing wraps; a group has `role="group"` (or `toolbar`) and a name; the frame is `pointer-events: none`, the controls `auto`; « + » disabled at the top of the range, « − » at the bottom; `prefers-reduced-motion` stops every animation. **It replaces the three zoom columns** (`.gx-zoom`, the three buttons of `CarteSysteme.tsx`, and none is written a fourth time).
- **Full screen button**: a `bouton-icone` of `ColonneZoom` with `aria-pressed`, icons `Maximize` / `Minimize` (not `Maximize2`, which means « Ajuster » on the battlemap canvas), named « Plein écran » / « Quitter le plein écran ». On a surface the command is in the frame's row instead (below, « Plein écran » in the commands row).
- **Full screen layer**: `body.plein-fenetre .conteneur-carte` (container taken by layout) sits at layer **45**, above `.panneau-lateral` (30, 35 on a phone) and `.med-depot` (40), under `.voile` (50) and the toasts (60), so an open dialogue stays visible over a map in full screen.
- **Side panel, variant « anchored to a container »** (`ui/panneau-lateral.tsx`): the same `aside`, header and « Fermer », Esc and focus return, but `position: absolute` in the map container instead of the window, `min(360px, 40vw)` wide, at most the container's height minus 16 px; at 390 px a bottom sheet of at most 55 % of the container, not a full-screen sheet. No `.gx-panneau` of its own.
- The pure state and the hook of full screen (`ui/plein-ecran.ts`, `ui/usePleinEcran.ts`) are logic, not a component.

### Components of the sounds table (verdict of the design-system guardian)
- **Entrée de son** (`frontend/src/ui/entree-son.tsx`, CSS in `entree-son.css`; closest: `PuceFiltre`, a 24 px filter, not a play action). V: a native `<button>`, 34 px high at least (40 on a phone), `--rayon-champ`; at rest `--surface-3`, `--bord-fort` line, `--texte`, Lucide `play` 14 px; playing (`aria-pressed="true"`) `--accent-fond`, `--accent-texte`, line `--accent`, icon `square`: icon and colour, never colour alone; the label is the entry's, else the sound's name; inside the button after the label, 12 px, the mode then « boucle » if it loops; under it the GM's note in `--texte-3`; a missing sound is not an Entrée de son but a disabled neutral `Bouton` of the screen; buttons flow and wrap, 8 px apart. C: Enter and Space; accessible name = the label (« Fond de station »), the playing state carried by `aria-pressed` only; stays pressed until the end of the 1.5 s fade; the same sound in two entries is pressed in both (AD-table-2); under `prefers-reduced-motion` the audio fade stays and no visual transition is added; the focus ring of the charte. No token.
- **Barre du lecteur** (`frontend/src/ui/barre-lecteur.tsx`, mounted in `Cadre.tsx`; closest: `BarreApplication`). V: stuck at the foot, `--surface`, `--bord` rule above, wrapping on a phone; on the left one pill per sound (`--rayon-pastille`, `--surface-2`, `--bord`): Lucide `music`, the name, a compact `Curseur`, a `BoutonIcone` « Arrêter <nom> »; on the right the neutral `Bouton` « Tout couper »; absent when nothing plays; the page keeps a bottom margin so the bar never hides a focused field (2.4.11). C: `role="region"` named « Lecteur »; the list of what plays is announced `aria-live="polite"` when a sound enters or leaves; Tab goes pill by pill (slider, stop) then « Tout couper », which stays until the last fade ends; blocked audio: the amber `Pastille` is a button that resumes the audio context, with an accessible name. No token.
- **Variants.** `Curseur` *compact*: 70 px, label visually hidden, still read by a screen reader. `Pastille` sense `mj`: an `onClick` variant without chevron or `aria-haspopup`, for « Cliquer pour activer le son » (icon `volume-x` and word).

### Components of `kanevas-navigation-univers-annexe` (verdict of the guardian, 2026-12-11)

No token is added or changed. Mockup: `docs/maquettes/annexe.html`. Judged against the specs of `kanevas-navigation-univers-surfaces` (above once merged), whose code was not yet on the branch.
- **E-43 Annexe panel** — built from existing components: `PanneauLateral` `flottant` (the surfaces variant) for the frame, `Bouton` primary with `ArrowUpRight` for « Ouvrir la fiche », `Markdown` for the server's `html`, `badgeFiche` / `iconeDuType` for the type, the « MJ seul » mark of E-9's sections, the `.squelette` blocks (`.s-titre`, `.s-ligne`: a title and three lines, the « panel » variant of the loading state), `Alerte` with « Réessayer » for the error and `EtatVide` for « Introuvable. » (not `PageIntrouvable`, which is the whole page). Support files, not UI components: `frontend/src/cadre/annexe.tsx`, `cadre/PanneauAnnexe.tsx`, `cadre/annexe-liens.ts`, `cadre/retour.ts`.
- **Variant of `PanneauLateral`** — `flottant` gains a 360 px width (beside 300 and 320 px) and its head a `retour` slot: a `BoutonIcone` `ArrowLeft` present only when the panel's stack holds more than one sheet (44 px under `pointer: coarse`), and a title truncated with « … » and a tooltip.
- **`BarreElement`** (new, the floating bar of one selected element; replaces the local `.jeu-barre-fiche` of E-29 and `.carte-panneau` of E-11; closest: `BarreSelection`, which counts a multiple selection of assets and never shows to a player). V: same fill `--accent-fond`, border `--accent-texte` at 40 %, `--rayon-panneau`; floating, centred at the bottom, 44 px high, `--ombre-flottant`; left the element's name and type in `--texte`, truncated with « … » and a tooltip, then `Bouton` neutral « Fiche » with `BookOpen`, then, for the GM outside player mode, `Bouton` danger « Retirer de la carte » (token and E-11 node only); below 760 px full width with 12 px margins and `env(safe-area-inset-bottom)`, above E-43's bottom sheet; no hard-coded colour. C: `role="toolbar"` named « Actions de <nom> », present only with a selection; ← → between controls; Échap closes E-43 if open, else clears the selection; « Fiche » gets the focus back when E-43 closes; « Fiche » is absent when the element has no readable sheet; no transition under `prefers-reduced-motion`.
- **`RetourSurface`** (new, `frontend/src/cadre/RetourSurface.tsx`, beside the documents bar; closest: the bar's search button, `Bouton` neutral). V: in the 56 px bar, before the search button, `ArrowLeft` and « Retour à la battle map » or « Retour à la carte », `--accent-texte` on `--accent-fond` on hover; above 760 px the label stays and the breadcrumb yields first (two ancestors or more fold into « … », and the tool's name then goes at every width), the tool's name goes below 1200 px, the Mode toggle takes its short words below 1000 px; the breadcrumb is `cadre/Ariane.tsx`; from 1200 px the tool's name is cut first (down to 64 px), then the ancestors, and the current title is cut last; at 760 px and below « Retour » alone in place of the tool name, with the full `aria-label`; 44 px under `pointer: coarse`. C: reached by Tab, Enter activates; exists only when `location.state.retour` is set (`history.state.usr.retour`) (a link followed inside E-9 creates none); `navigate(-1)` when the previous entry is the surface, else `navigate(retour.adresse)` (AD-annexe-5); no animation.
- **Existing, taken as they are**: the token menu's entry becomes « Fiche » with `BookOpen` (`Menu`); E-28 « Propriétés → Fiche liée » keeps its neutral `Bouton` with the same icon.

### Components of the film strip (mockup `e09-pellicule.html`, which keeps its own variables: the code takes the tokens)
- **Pellicule** (`frontend/src/ui/pellicule.tsx`, CSS `ui/pellicule.css`, pure logic `ui/pellicule-logique.ts`; closest: `VignetteReference`, a fixed thumbnail with no current image nor navigation; `LigneFicheLiee`/`VignetteFiche` and the choice list with thumbnails are lists). V: a stage the column's width, `--surface-2`, radius `--rayon-champ`, one height for every slide (480 / 420 / 300 px by width, never above the tallest slide at the column's width), the image whole (`contain`), never enlarged past its natural size; under it one line, caption `--texte-2` 14 px cut with « … » and count `--texte-3` tabular figures; then the thumbnail strip, 64 px (56 px under 761 px) squares, `cover`, radius `--rayon-item`, gap `--e-2`, `--bord` line, the current one a 2 px `--accent` outline, scrolling sideways inside itself; a 160 ms (`--duree`) fade between slides. C: `role="group"`, `aria-roledescription="pellicule"`, named « Pellicule, N images »; the stage image is a button « Agrandir l’image » opening `Fenetre` `image`; ← → Home End; one tab stop for the strip (roving `tabindex`, `aria-current`); a polite live region « Image k sur N : <alt> »; swipe on the stage (40 px, more horizontal than vertical), `touch-action: pan-y`; no animation under `prefers-reduced-motion`. A slide from a GM block carries `Pastille sens="secrete" icone={Lock}` « MJ seul » (stage top-left, and on its thumbnail). A slide that fails: « Image indisponible. » on the stage and the neutral thumbnail motif of `.vignette.indisponible` (`ecrans/fiche/blocs/pieces-jointes.tsx`), reused, not redrawn. No token added.
- **`BoutonIcone`, variant *flottante*** (`frontend/src/ui/composants.tsx`, `.bouton-icone.flottante` in `ui.css`): 44 px round, `--surface` at 92 %, `--bord` line, `--ombre-flottant`; same `aria-disabled` and 45 % opacity as the base. Used for « Image précédente » / « Image suivante » (`chevron-left` / `chevron-right`) over the stage's edges; the controls of `CommandesCarte` are its precedent, no second button is written.
- **`SelecteurFichier`, mode *multiple*** (`frontend/src/ecrans/fiche/fichiers.tsx`; screen component: « Choisir un fichier », the E-19 grid `.med-tuile` in `.boite.selecteur`). `multiple`: title « Choisir des images », images only (nature switch hidden, as with `images`), no device tile; a tile is a `role="checkbox"` with `aria-checked`, its ticked state the `.med-tuile.choisie` outline plus an **order badge** (closest: the 16 px box of `CarteAsset`, without number): a disc in the top-right corner, `--accent` ground, `--sur-accent` figure, 12 px, the tile's name and number in its `aria-label` (« Aldric blessé, 3 »); unticking renumbers. Foot: count text (« 3 images choisies », `--texte-2`), neutral `Bouton` « Annuler », primary `Bouton` « Insérer N images » (or « Ajouter N images ») disabled under its minimum. Its loading, empty and error states are the single mode's, unchanged.

## 5. Thresholds

Floor: WCAG 2.2 AA. Measured with the `charte-graphique` skill's contrast script (outside this repository), replayed by `frontend/src/ui/contraste.test.ts`; a
translucent colour is composited over what lies beneath.

| Foreground | Background | Theme | Ratio | Threshold | |
|---|---|---|---|---|---|
| `--texte` | `--fond` | dark / light | 15,73 / 16,74 | 4,5 | ok |
| `--texte` | `--surface` | dark / light | 14,72 / 17,16 | 4,5 | ok |
| `--texte-2` | `--fond` | dark / light | 7,76 / 8,31 | 4,5 | ok |
| `--texte-2` | `--fond-lateral` | dark / light | 8,01 / 7,81 | 4,5 | ok |
| `--texte-3` | `--fond` | dark / light | 5,57 / 5,54 | 4,5 | ok |
| `--texte-3` | `--fond-lateral` | dark / light | 5,75 / 5,21 | 4,5 | ok |
| `--texte-3` | `--surface` | dark / light | 5,21 / 5,68 | 4,5 | ok |
| `--texte-3` | `--surface-2` | dark / light | 4,81 / 5,08 | 4,5 | ok |
| `--texte-2` (adventure preparation) | `--surface-2` | dark / light | 6.70 / 7.61 | 4.5 | ok |
| `--accent-texte` (adventure ready) | `--accent-fond` on `--surface-2` | dark / light | 5.15 / 5.43 | 4.5 | ok |
| `--table` (adventure in progress) | `--table-fond` on `--surface-2` | dark / light | 5.77 / 5.02 | 4.5 | ok |
| `--sur-accent` | `--accent` | dark / light | 6,94 / 7,06 | 4,5 | ok |
| `--accent-texte` | `--fond` | dark / light | 8,09 / 6,88 | 4,5 | ok |
| `--texte` (current item) | `--accent-fond` on `--fond-lateral` | dark / light | 12,48 / 13,52 | 4,5 | ok |
| `--accent-texte` (current icon) | `--accent-fond` on `--fond-lateral` | dark / light | 6,42 / 5,56 | 3 | ok |
| `--mj` | `--mj-fond` on `--fond` | dark / light | 6,97 / 5,43 | 4,5 | ok |
| `--mj` | `--mj-fond` on `--surface-2` (« Mode MJ » segment) | dark / light | 5,87 / 5,01 | 4,5 | ok |
| `--mj` | `--mj-fond` on `--surface` (`mj` Button in a dialog) | dark / light | 6,43 / 5,56 | 4,5 | ok |
| `--mj` | `--mj-fond` on `--surface-2` (checked amber `Segments`) | dark / light | 5,89 / 5,02 | 4,5 | ok |
| `--mj` | `--surface-2` (`mj` text on a neutral panel) | dark / light | 7,70 / 5,65 | 4,5 | ok |
| `--mj` | `--surface` (« Secrète — MJ seul » on thumbnail) | dark / light | 8,34 / 6,33 | 4,5 | ok |
| `--texte` | GM hatching on `--fond` (GM-only section text) | dark / light | 15,06 / 15,03 | 4,5 | ok |
| `--table` | `--table-fond` on `--fond` | dark / light | 6,84 / 5,45 | 4,5 | ok |
| `--table` | `--table-fond` on `--surface-2` (« Mode Joueur » segment) | dark / light | 5,77 / 5,02 | 4,5 | ok |
| `--table-bord` (audience rule) | `--fond` | dark / light | 3,40 / 4,24 | 3 | ok |
| `--danger` | `--danger-fond` on `--fond` | dark / light | 5,53 / 5,03 | 4,5 | ok |
| `--texte` (error message) | `--danger-fond` on `--fond` | dark / light | 12,90 / 14,33 | 4,5 | ok |
| `--danger` (pills « Révoqué », « Révoqué par l'admin »; 22 px) | `--danger-fond` on `--surface-2` (hovered token line) | dark / light | 4,68 / 4,63 | 4,5 | ok |
| `--accent-texte` (pill « Modifié par l'admin »; 22 px) | `--accent-fond` on `--surface-2` (hovered token line) | dark / light | 5,15 / 5,43 | 4,5 | ok |
| `--sur-danger` | `--danger` | dark / light | 6,93 / 6,03 | 4,5 | ok |
| `--bord-champ` | `--surface-2` | dark / light | 3,51 / 3,40 | 3 | ok |
| `--bord-champ` | `--surface` | dark / light | 3,80 / 3,81 | 3 | ok |
| `--focus` | `--fond` | dark / light | 8,09 / 6,88 | 3 | ok |
| `--mj` (GM-only section rule) | `--fond` | dark / light | 8,91 / 6,17 | 3 | ok |
| `--fond` (assistant, inverted) | `--texte` | dark / light | 15,73 / 16,74 | 4,5 | ok |

Measured and rejected along the way: the former light green, `#0a7554` (then `#0b7352`), fell
to 4,42:1 in the « Mode Joueur » segment and its rule to 2,39:1; light `--table` changed to
`#08694a` and `--table-bord` to 70 %.

Guaranteed by construction: the focus ring is never removed without replacement (2.4.7); the
sticky top bar (52 px) and banners are compensated by `scroll-padding-top` and never
obscure the focused element (2.4.11); every target is at least 24 × 24 CSS px (the
smallest, the 22 px-high badge and 26 px icon buttons, are spaced so
that their 24 px circle touches no other target), 36 to 40 px on phones (2.5.8);
no state relies on colour alone — audience, role, secret, mode: icon + word +
colour (1.4.1). `--texte-3` is never placed on `--surface-3`.

## 6. Deliberate deviations

No ratio below a threshold.

**The night map** (`carte-allure`, decided by Monsieur on 2026-12-16: the galaxy (E-21) and a system map (E-23) take the
reference map's look). Its palette belongs to the map, not to these global tokens (Monsieur, 2026-12-16): it lives in
`frontend/src/outils/swn/galaxie/carte-palette.css`, imported by `galaxie.css`, the one file besides `tokens.css` allowed to write a
colour, and it declares custom properties only (`ui/fondations.test.ts` holds both). Inside `.gx-carte` and `.cs-carte`, in both themes, it overrides the semantic
tokens with the night palette: `--surface` `#0c0f1c`, `--surface-2` `#171c33`, `--surface-3` `#1f2542`, `--bord` / `--bord-fort` /
`--bord-champ` `#2a3050`, `--texte` `#e8e6dc`, `--texte-2` and `--texte-3` `#8b90a8`, and **gold for what is chosen**:
`--accent`, `--accent-texte`, `--focus` `#e7c35a` (`--accent-fond` at 14 %). The panels, forms and controls floating over a map
follow; outside a map nothing changes. The palette's own tokens, the same in both themes, are `--nuit-*` (ground `#04050c`, boxes
and tooltip, system and zone names, hour marks, the transition circle, the hovered cell). Measured: `--texte` 15,25:1 on
`#0c0f1c`, 13,42:1 on `#171c33`; `--texte-2` 6,04:1 and 5,32:1; gold 11,22:1 and 9,88:1. The galaxy's sky, grid, zone tints,
routes and star glows are drawn on a canvas by `ciel-galaxie.ts` with the reference map's colours (route gold `#d9b04a`, violet
`#b08cf0`, red `#ff5a4f`), and a system's starfield, rocks, dust and gas by `ciel-systeme.ts` (a rock's colour by material):
drawing data, like the sprites, not tokens. Orbits are `--nuit-orbite`; the chosen body's ring is gold (the sky's block takes the
night accent too). As on the reference map, a moon's orbit is `--nuit-orbite-lune` (0.8 px), drawn from the reference's zoom 0.55 on (`ZOOM_ORBITES_LUNES`, `ciel-systeme.ts`), a far companion's
`--nuit-orbite-compagne` dashed 8–6, a close companion's `--nuit-orbite-serree` dotted 2–4, the chosen orbit
`--nuit-orbite-choisie`, an element's orbit `--nuit-orbite-point` dashed 3–5, a comet's trajectory `--nuit-trajet-comete` dashed 3–5, and the names of moons, comets and elements
`--nuit-nom-lune` at 11 px. The panels' route words use `--nuit-prive` `#c9a8ff` and `--nuit-pirate` `#ff5a4f`, a note
`--nuit-fantome` `#cdbff0` in italics, the portrait link's foot fades to `--nuit-pied` (`#04050c` at 87 %); the portrait's own sky,
orbit arcs and belt grains are drawing data of `CartePortrait.tsx`. The controls floating in a map (modes, tools, zoom column, the bottom bar) take the reference's compact boxes with a fine pointer — `--nuit-boite`, radius 6 px, `padding: 3px 10px`, 30 px icon buttons —; on a phone (under 560 px) or with a coarse pointer every one of them keeps its 44 px target (`galaxie.css`).

**The session table** (the game screen of a session, `frontend/src/ecrans/seance-jeu.tsx`; validated by Monsieur on a mockup,
2026-12-27). Dark only, night blue, with relief: a key has a 3 px edge, a block lies on the sky, a panel floats. Targets are 44 px
and texts 14 px at least, for an iPad on the table. The palette belongs to the table, not to these global tokens: it lives in
`frontend/src/outils/table/seance/ui/palette.css`, the second file besides `tokens.css` allowed to write a colour, and it declares
custom properties only, under the classes of the table (`ui/fondations.test.ts` holds both). Under `.ts-racine` it redeclares the
names of `tokens.css`, so the components of Kanevas rendered inside follow; the players' screen (`.ts-joueurs`) keeps the dark
theme of Kanevas, even inside `.ts-racine`. A disabled key is a dark piece, never a transparent one, and says why; `danger` is the
alert only. The pairs of text and ground of the palette are measured at 4.5:1 by
`frontend/src/outils/table/seance/ui/contraste.test.ts`. No screen outside the session takes this deviation.

**Existing token values changed by these guidelines — Monsieur's decision.** The mockup
and these guidelines carry them; `frontend/src/ui/tokens.css` has carried them since `kanevas-refonte-visuelle` (names do not
change: the code reads them as they are).

| Token | Before (dark / light) | After | Reason |
|---|---|---|---|
| `--accent`, `--accent-texte`, `--accent-fond`, `--focus`, `--sur-accent` | violet `#8b7cf6` / `#5240d0` | ink `#8b9bf0` / `#3a4cc0` | violet is the default colour of SaaS and “AI” products; ink means writing, and differs from amber and green without competing with them |
| `--fond`, `--fond-lateral`, `--surface`, `--surface-2`, `--surface-3`, `--bord`, `--bord-champ`, `--texte`, `--texte-2`, `--texte-3` | warm grey neutrals (`#101012`… / `#f4f3f0`…) | neutrals tinted towards ink; in light mode, an almost white page (`#fcfcfd`) | a document page is read on white; pure greys looked like a “form” |
| `--table`, `--table-fond` (light) | `#0a7554` | `#08694a` | the former green fell to 4,42:1 in the « Mode Joueur » segment |
| `--mj-fond` (light) | `rgba(242,163,60,.14)` | `rgba(214,140,30,.14)` | an amber tint specific to light mode, denser on white |
| `--danger`, `--danger-fond` (light) | `#b0332a` | `#b4352b` | measured alignment; almost unchanged |
| `--police-titre`, `--police-texte` | system serif and sans-serif | Fraunces, Inter (served by the product) | a real font chosen for the subject; the system font made the screen look “basic” |
| `--duree` | 120 ms | 160 ms | within the 150–250 ms range; 120 ms felt abrupt on menus |
| sheet title (`h1`) | `--t-22` | `--t-40` (`--t-32` on phones) | the title opens the page like a document; `--t-22` remains the section heading |

**Table display (E-30) — Monsieur's mandate decision.** The players' screen is chrome-less and full frame: a pure black background (`#000`) and the dark theme forced, whatever the account's theme, because it is projected in a dark room. The text pair `--texte-2` (dark) on `#000` must be measured at 4.5:1 at build time; below it, the screen uses `--texte`. No other screen takes this deviation.

Tokens marked *(new)* are added without changing anything existing.

**Toast with an action** (E-23 « Illustrer la fiche »; verdict of the gardien; variant of `Toast`, no new file).
- V: the tokens of `Toast` (`--surface`, `--ombre-flottant`, radius `--rayon-champ`, 40 px, icon `circle-check` in `--table`, 13 px text); between the text and « Fermer », an action in `--accent-texte`, 13 px, weight 500, underlined on hover and focus, target at least 24 px, ring `--focus`; at 390 px full width minus the assistant button, the text wraps on two lines before the action is cut.
- C: `ToastInfo.action?: {libelle; href | onClick}` and `useToasts().toast(texte, action?)`; the action is a real link or button reachable by keyboard; a toast with an action does not fade after 4 s but stays while the pointer or focus is on it, or until « Fermer » (WCAG 2.2.1); announced in the `role="status"` region, never takes the focus; no motion under `prefers-reduced-motion`. A failure is never a toast (`Alerte` with action).
- Inventory by path: `CadreBlocFiche` lives in `frontend/src/ecrans/fiche/bloc-fiche.tsx` (not in `ui/`) and frames « Sur la carte spatiale ».

**System portrait** (B-119, AD-apercus-1; verdict of the gardien; a role of its own, not a variant of the compact map).
- V: a 16:9 frame (`aspect-ratio: 16/9`), radius `--rayon-champ`, `--bord` line, on `--ciel` (dark in both themes, in every state, loading included); a drawn sky with its dust, the main star's limb at the left and the companions, the orbits as faint arcs round it, the planets and comets in a row, a moon small by its planet, the belts as arcs of grains. No label, no control, no count under the frame. In the galaxy's panel it is framed in gold as the link into the system, and in the jump point's card the frame is 2:1.
- C: decorative (`aria-hidden`, not focusable; the counts are said in words beside it); loading: `aria-busy`, the star's edge alone, no spinner; read failed: no frame, no message (the name and the distance stay); no motion. Files: `frontend/src/outils/swn/galaxie/carte-portrait.ts` (pure layout) and `CartePortrait.tsx` (the core's sprites), reached by the `portrait` prop of `CarteSysteme`.
- The galaxy's panel of a system and the jump point's card are the floating panel of the full screen, with the contract of `Menu` for the card (Escape and a click elsewhere close it, focus returns to the jump point's whirl); the card is not modal. The route swatch of the jump point's card is the token of the route's type (`--route-*`), the type's word always written beside it.

**Star class colours are data, not tokens** (verdict of the gardien): the seven colours of `classes_etoile()` (`docs/systemes/carte-spatiale/rendu.md`) belong to the core, as a system's free `couleur` belongs to its row; a star keeps its colour in both themes and is outlined 1 px `--texte-3`. No hexadecimal of a class in `frontend/`.

**Sound administration** (E-37, E-38; verdict of the gardien; two new components, no token). The mockup `e37-administration-sons.html` is a sketch with its own colours: the code takes the existing components below.
- Existing: `Panneau` (as `Limites`), `Bouton` (`petit`; « Retirer » `danger`, « Ajouter » primary; the object named in `aria-label`), `Champ` (error under it, `aria-describedby`), `Fenetre` danger (focus on « Annuler »; the changed or unreadable count is its content), `Chargement`/`ChargementListe`/`EtatVide`/`ErreurChargement`, `Bandeau` `perdue`, `Pastille` for « Privé », `Case` with its `detail`, `ChoixSegmente` with a third segment « Administrateur » for the instance admin only (active state `--surface`/`--texte`, never `--mj` nor `--table`).
- **Category block and value row** (`frontend/src/ui/bloc-categorie.tsx`, or a variant of `LigneJeton` if the code keeps one file). V: `--rayon-panneau` frame, `--bord` inner rule; header on `--surface-2` (name 14 px weight 600, « N valeurs » 13 px `--texte-3`, two small buttons); rows 40 px (name 14 px, count 13 px `--texte-3`, actions `ghost` shown on hover and focus, always when `(hover: none)`); foot « Ajouter une valeur »; over 30 values the block scrolls (`max-height`); a 40-character name is cut with a tooltip; under 760 px the row stacks (name and count, then the two buttons full width). C: a `section` titled by the category, values in a `ul`; « Renommer » turns the name into a `Champ` in place (Enter saves, Escape cancels, focus back to the button); after a removal the focus goes to the block's title; « 0 son » stays `--texte-3`, never a colour alone.
- **Tick list** (`frontend/src/ui/liste-cochable.tsx`). V: `--rayon-champ` frame, `--bord` rules; group title 12 px `--texte-3`, no spaced capitals, then a heading row (Type, Libère, Sections; the name column heading is the group title) whose columns have the same fixed widths as the rows, so a size always sits in the same place; rows 44 px minimum, a 16 px `Case` (`--accent`), name 14 px cut with a tooltip, type and size 13 px `--texte-2` (« 0 Mo » and its words in `--texte-3`), « Portée par N sections » 13 px `--texte-3`; a ticked row on `--surface-2`; footer: summary and a `danger` `Bouton`; under 760 px the heading row goes and each row becomes a block, each value led by its heading (« Libère : 4,2 Mo »). C: one `ul` per group, the `Case` is the control and its `aria-label` is the name (« Fichier inutilisé 1 » for a file); no « Tout cocher »; boxes locked (`aria-disabled`) while erasing, button « Effacement… »; the summary is `role="status"` `aria-live="polite"` (« Rien de coché »); lines left ticked after a partial failure are announced; over 100 lines, « Charger la suite ».

### Components of `kanevas-navigation-univers-ouverture-rapide` (verdict of the guardian, 2026-12-11)

No token is added; every token named exists in both themes. Mockup: `docs/maquettes/ouverture-rapide.html`. Reused: `BoutonIcone` (« Fermer », 44 px below 760 px and under `pointer: coarse`), the `Menu` entry and group title, the *Navigation item*'s current state, `LigneFicheLiee`'s type icons, `ChampCompte`'s combobox contract.
- **Quick opening** (new, `frontend/src/ui/ouverture-rapide.tsx` with its CSS; from `BoiteDialogue` for the frame, `ChampCompte` for the combobox, `Menu` for the lines). V: panel `--surface`, `--ombre-flottant`, `--rayon-panneau` over `--voile`; from 760 px centred, 84 px from the top, width `min(600px, 100% - 24px)`; below 760 px `position: fixed` at the top, full width, `env(safe-area-inset-top)`, no veil margin. Field 52 px, borderless, a `--bord` rule under it, `Search` in `--texte-3`, 16 px text below 760 px (no iOS zoom). List `max-height: min(480px, 100dvh - 200px)`, own scroll; lines 40 px (44 px under `pointer: coarse` and below 760 px), hover `--surface-2`, active `--accent-fond` with the name in `--accent-texte`; a tool's sentence `--texte-2` 13 px on one line; typed words in a scoped `mark` (`--accent-texte`, no background). Status lines `<p role="status">` `--texte-2` / `--danger`. Opening: opacity and 4 px over `--duree`, none under `prefers-reduced-motion`. No hexadecimal. C: `role="dialog"`, `aria-modal="true"`, `aria-label="Ouvrir…"`; focus in the field, Tab kept inside, Escape or the veil closes and gives the focus back; full ARIA combobox, `listbox` of `group`s of `option`s; ↑↓ wrap, Enter opens the active line, Escape never just clears; below 760 px the list's height follows `window.visualViewport`, the field never hidden (WCAG 2.4.11); the page behind does not scroll.
- **Waiting band** (new, `frontend/src/ui/bande-attente.tsx`, or in the palette's file while it has no other use; from `LigneFichier`'s progress bar). V: 2 px high, `--surface-2` track, an `--accent` segment sliding in a loop on `--courbe`. C: `role="progressbar"` with no `aria-valuenow` and a name (« Recherche des fiches »); under `prefers-reduced-motion` the segment stays still at a third.
- **Key** (new, `<kbd>`; from `.editeur-raccourcis kbd`). V: 11 to 12 px, `--texte-3`, border `--bord-fort`, `--rayon-item`, background `--surface-2`, padding 1 to 3 px. C: decoration, never focusable; the palette's foot is hidden below 760 px and under `pointer: coarse`; the `/` of the bar's « Rechercher » takes it; the local `kbd` styles reduce to it later.

### Tokens and components of `kanevas-personnages-allure` (verdict of the guardian, 2026-12-18)

The character sheet (E-45, then E-46) wears the look Monsieur accepted on 2026-12-17 (`docs/maquettes/e45-fiche-personnage.html`, `e46-creation-personnage.html`, from Éneria's prototype): a warm paper, block headers in the colour of their family, boxed figures. It is **scoped**: the `--pj-*` tokens are read only by files under `frontend/src/outils/swn/personnages/` (a source-scan test fails otherwise); the frame around the sheet (top bar, menu, dialogs, toasts) keeps the tokens of § 2. Precedent: the `--ciel-*` family of the space map. The guardian's alternative — redefining `--fond`, `--surface`, `--texte` under the page — is set aside: it would lose the pair measured per token and leak the paper into the menus and dialogs that open over the sheet.

**Tokens** (new, `frontend/src/ui/tokens.css`, in `:root` (dark, « papier de nuit », Monsieur's decision of 2026-12-17) and `:root[data-theme="light"]`; the mockup writes the families `--f-*`, the code writes `--pj-<famille>`):

| Token | Dark | Light | Role |
|---|---|---|---|
| `--pj-papier` | `#1b1915` | `#e9e4da` | the page ground under the frame's top bar |
| `--pj-bloc` | `#24221d` | `#fffdf9` | a block, the header card, a list card, a box's ground |
| `--pj-bloc-2` | `#2c2a24` | `#f6f2ea` | hover, a closed tab |
| `--pj-trait` | `rgba(255,240,210,.09)` | `rgba(60,45,20,.10)` | decorative rule inside a block |
| `--pj-ombre` | `0 1px 2px rgba(0,0,0,.18)` | `0 1px 2px rgba(0,0,0,.18)` | the shadow of a block on the paper |
| `--pj-encre`, `--pj-encre-2`, `--pj-encre-3` | `#ece7dc`, `#b9b2a4`, `#958e80` | `#1d1b17`, `#4f4a40`, `#6b6559` | text, secondary text, reason and help |
| `--pj-sur-tete` | `#ffffff` | `#ffffff` | text on a family header, a filled modifier round, the open tab |
| `--pj-<famille>` | attr `#34558a`, sante `#a8312f`, comp `#1c6b67`, combat `#a84a19`, psy `#5f3f93`, objet `#7a5e10`, ident `#3d4a55` | attr `#2f4f7f`, sante `#a3262a`, comp `#1f6f6b`, combat `#a8481a`, psy `#5d3a8e`, objet `#7a5d0f`, ident `#3d4a55` | header bar, filled round, open tab (ident) |
| `--pj-<famille>-texte` | `#a9c1ec`, `#f4a09a`, `#7fd6cb`, `#f3ab7c`, `#c9b0f2`, `#e6c766`, `#b7c4cf` | `#2f4f7f`, `#a3262a`, `#1a625e`, `#9c4317`, `#5d3a8e`, `#6e540d`, `#3d4a55` | a figure and its box outline, the skill dots |
| `--pj-<famille>-fond` | `rgba(110,150,220,.14)`, `rgba(240,110,100,.13)`, `rgba(90,200,185,.13)`, `rgba(240,150,90,.13)`, `rgba(180,140,240,.14)`, `rgba(220,190,90,.13)`, `rgba(160,180,200,.12)` | `#e6edf7`, `#f9e5e4`, `#e1f1ef`, `#fbeadf`, `#ece5f6`, `#f6efd9`, `#e8ecef` | the tint of a tappable box on hover, the portrait's ground |
| `--pj-nouveau` | `rgba(226,184,102,.20)` | `#fff1c9` | a figure bought in the level in progress (`monter`) |
| `--pj-montee`, `--pj-montee-texte`, `--pj-montee-fond` | `#e2b866`, `#f0c97a`, `rgba(226,184,102,.10)` | `#c99a3e`, `#7a3e00`, `#fff7e8` | level-up banner, the dot just bought, a purchase button (`monter`, `creer`) |
| `--pj-sur-montee` | `#2a1d00` | `#2a1d00` | text on `--pj-montee` (the « à faire » pill) |

Families: `attr` attributes and saves, `sante` health, `comp` skills, `combat` combat and weapons, `psy` psychic powers and Effort, `objet` objects and charges, `ident` identity, talents, class, creation, journal and the tabs. **Doublons, not tokens:** the mockup's `--pj-ok` and `--pj-err` are `--table` and `--danger` (same role: success, failure, a ticked step, the conformity mark; measured on `--pj-bloc` below); `--pj-nom` is `--police-titre` (Fraunces). The mockup's undefined `--rayon-pcrea` is `--rayon-panneau` in the code (header card, portrait 84 px, menus); blocks and list cards keep 10 px as `--rayon-panneau` too (the 2 px difference is not a role). Every other literal of the mockup takes a token: the modifier round's and open tab's `#fff` → `--pj-sur-tete`, the « à faire » pill's `#2a1d00` → `--pj-sur-montee`, the blocks' shadow → `--pj-ombre`, the d6 face has its own token `--pj-de-6` (`#4a4740` dark, `#2b2b2b` light), under a `--pj-sur-tete` figure.

**Typography.** `--police-pj-titre` *(new)*: Orbitron 700, fallback `"Inter", system-ui, sans-serif` — the block headers and tab names only, in capitals, 12 px (11 px on a tab under 900 px of window), letter spacing .07–.08 em. Served by the product (`@fontsource/orbitron`, weight 700, version pinned exactly like the other faces, imported by the personnages tool's entry `frontend/src/outils/swn/personnages/index.tsx`), never by Google Fonts; `frontend/src/ui/fondations.test.ts` names it with the others. The rest of the sheet keeps Inter; the character's name keeps `--police-titre`.

**Deliberate deviation — amber.** § 2 gives amber to « GM only » (`--mj*`). The level-up amber `--pj-montee*` (a lighter, yellower hue, never hatched, never with a lock, never the words « MJ seul ») is kept because Monsieur accepted the banner as drawn (2026-12-17); on the sheet, a GM control keeps `--mj` and the « MJ » badge, so the two are told apart by their words and their shape, never by hue alone. In light theme `--pj-montee` on `--pj-bloc` is 2,53:1: it is never the only border that identifies a control (a purchase button is identified by its text in `--pj-montee-texte`, 8,21:1).

**Measured** (the skill's method, composited over `--pj-bloc` for a translucent tint; to be replayed by `frontend/src/ui/contraste.test.ts`; dark / light):

| Foreground | Background | Ratio | Threshold |
|---|---|---|---|
| `--pj-encre` | `--pj-papier` / `--pj-bloc` / `--pj-bloc-2` | 14,23 / 13,57 · 12,89 / 16,92 · 11,63 / 15,40 | 4,5 |
| `--pj-encre-2` | `--pj-papier` / `--pj-bloc` / `--pj-bloc-2` | 8,33 / 6,95 · 7,54 / 8,66 · 6,81 / 7,88 | 4,5 |
| `--pj-encre-3` | `--pj-papier` / `--pj-bloc` / `--pj-bloc-2` | 5,40 / 4,56 · 4,89 / 5,69 · 4,41 / 5,18 | 4,5 (dark on `--pj-bloc-2`: **4,41**, so `--pj-encre-3` is never set on `--pj-bloc-2` — a closed tab uses `--pj-encre-2`) |
| `--pj-sur-tete` | `--pj-attr`, `sante`, `comp`, `combat`, `psy`, `objet`, `ident` | 7,47 / 8,25 · 6,68 / 7,32 · 6,27 / 5,92 · 5,74 / 5,82 · 8,02 / 8,53 · 6,11 / 6,18 · 9,09 / 9,09 | 4,5 |
| `--pj-<famille>-texte` | `--pj-bloc` | attr 8,72 / 8,12 · sante 7,83 / 7,21 · comp 9,37 / 7,00 · combat 8,27 / 6,40 · psy 8,31 / 8,40 · objet 9,63 / 7,04 · ident 8,94 / 8,95 | 4,5 (also the 3:1 of a box outline) |
| `--pj-<famille>-texte` | `--pj-<famille>-fond` on `--pj-bloc` | attr 7,05 / 7,00 · sante 6,48 / 6,05 · comp 7,26 / 6,11 · combat 6,52 / 5,56 · psy 6,58 / 6,95 · objet 7,27 / 6,22 · ident 7,08 / 7,65 | 4,5 |
| `--pj-encre` | `--pj-nouveau` on `--pj-bloc` | 8,27 / 15,29 | 4,5 |
| `--pj-montee-texte` | `--pj-bloc` / `--pj-montee-fond` on `--pj-bloc` | 10,09 / 8,21 · 8,20 / 7,84 | 4,5 |
| `--pj-sur-montee` | `--pj-montee` | 8,85 / 6,42 | 4,5 |
| `--table` / `--danger` | `--pj-bloc` | 7,45 / 6,60 · 5,77 / 5,93 | 4,5 |

The frame's states (`etats.tsx`: loading, empty, error, « Connexion perdue. », « Page introuvable. », the stale line, the journal's error) are set **in a `--pj-bloc` card** on the paper, never on `--pj-papier` itself: `--texte-3` on `--pj-papier` in light is **4,49:1**, under the threshold. Measured in the card (dark / light): `--texte` 13,46 / 16,89 · `--texte-2` 6,64 / 8,38 · `--texte-3` 4,76 / 5,59 · `--danger` 5,77 / 5,93 · `--accent-texte` 6,92 / 6,95 (threshold 4,5).

A family's header `--pj-<famille>` against `--pj-bloc` in dark is 1,75 to 2,77:1: the bar is a ground for `--pj-sur-tete`, never a boundary that identifies a control.

**Components.** Existing, taken as they are: `Menu` (« ⋯ », the GM's menu), the states of `frontend/src/ui/etats.tsx` with `--squelette`, the neutral `Pastille` (« Sans joueur », the player's name, « MJ · écran » in the journal; never amber here), `Bouton` (its neutral variant reads `--surface-3`, kept: the frame's controls stay the frame's), `Avatar` (the header's portrait or initials, `taille="grand"`; the name in the header card wraps like a card's at 390 px, the card's right part going under it; a size of 84 px and 44 px and a 3 px / 2 px `--pj-ident` frame on `--pj-ident-fond` are set by the sheet's CSS, no new component). Doublons that later slices take, not rebuild: `Champ` (dice to type, searches), `Segments` / `PuceFiltre` (talent filters). Changed:
- **`Onglets`, variant `chemise`** (`frontend/src/ui/onglets.tsx`, prop `variante?: 'souligne' | 'chemise'`, default unchanged). V: tabs as folders, each as wide as its label from 640 px (under 640 px they share the row equally), radius 10 px 10 px 0 0 (8 px up to 640 px), 40 px high, padding 0 16 px (11 px under 900 px), name in `--police-pj-titre` capitals; a closed tab `--chemise-fond` with `--chemise-texte`, the open one `--chemise-actif` with `--chemise-sur-actif`, a 3 px rule `--chemise-actif` under the row (under the last row when they wrap); widths here are the window's (`@media (max-width)`, not a container query); from 640 to 900 px of window the row scrolls sideways without hiding the open tab (the socle's behaviour, kept), under 640 px it wraps on rows instead (the mockup accepted on 2026-12-17: the one behaviour of the socle's reading that the look changes). The four `--chemise-*` are custom properties the caller sets (the sheet: `--pj-bloc-2`, `--pj-encre-2`, `--pj-ident`, `--pj-sur-tete`), falling back to `--surface-2`, `--texte-2`, `--accent`, `--sur-accent`; `ui/` never names `--pj-*`. C: the contract of `Onglets` unchanged (`tablist`, arrows, `?onglet=`); the « à faire » pill (`monter`) is a child of the tab, `--pj-montee` / `--pj-sur-montee`, 11 px Inter.
- **`CaseValeur`** (`frontend/src/ui/case-valeur.tsx`, built by `kanevas-personnages-socle`; the guardian, reading the epic branch, did not see it — it is the existing component for the boxed figure). V: the component itself keeps its box (1 px border, figure 22 px) and only reads `--cv-*`; **the sheet's stylesheet** (`personnages/personnages.css`, under `.bloc-famille`) sets the look — a 2,5 px outline, the figure in `--cv-texte` on `--cv-fond`, radius 8 px, min 52 × 46 px, figure 23 px weight 800 tabular; the variant `attribut` becomes a **row**: the box with the score, the abbreviation (13 px bold) and the name (12 px `--pj-encre-3`), then the modifier in a 38 px **filled round** `--cv-rond` with `--cv-sur-rond`, 15 px weight 800; `sante` keeps « sur N » under the box. The `--cv-*` custom properties are set by the sheet per family (`--pj-<famille>-texte`, `--pj-bloc`, `--pj-<famille>`, `--pj-sur-tete`) and fall back to today's tokens (`--texte`, `--surface`, `--surface-2`, `--texte`), so no other screen changes. C: unchanged (`role="group"`, `aria-label`, hint through `aria-describedby`); « nouveau » (`monter`) sets `--cv-fond: var(--pj-nouveau)`.
New, in `frontend/src/outils/swn/personnages/` (they read `--pj-*`; no use outside the sheet):
- **Family block** (`BlocFamille`, `bloc-famille.tsx`; from `Panneau`; its markup is `BlocTitre`, `bloc-titre.tsx`, shared with the session table). V: `--pj-bloc`, radius `--rayon-panneau`, `--pj-ombre`, no border; a header bar on `--pj-<famille>`, padding 7 px 12 px, title `--police-pj-titre` 12 px capitals in `--pj-sur-tete`, an optional help line at its right (Inter 12 px, opacity .88); body padding 10 px 12 px. C: the title is the block's `h2` (the page has one `h1`, the name); `famille` is a closed union of the seven; it sets the `--cv-*` of the boxes it holds.
- **Level dots** (`PastillesNiveau`, `pastilles-niveau.tsx`). V: five 11 px circles, 4 px apart, 1,5 px outline `--pj-comp-texte`; a skill at level N fills N + 1 dots, a skill not learnt fills none and its row is in `--pj-encre-3` with « −1 »; the dot just bought (`monter`) takes `--pj-montee`. C: `role="img"`, `aria-label` « niveau N » or « non appris »; decorative to the touch (the row's name is the control).
- **Character card** (`CartePersonnage`, `carte-personnage.tsx`; from the list row of the socle). V: a 64 px row on `--pj-bloc`, radius `--rayon-panneau`, a 5 px `--pj-ident` left edge, the 44 px portrait, the name in `--police-titre` 17 px, the class and level 12 px `--pj-encre-2`, for a GM outside Player mode the player's name or « Sans joueur » at the right in a **neutral** `Pastille` (amber is « GM only », never this badge: the socle's decision in « E-45 in reading », which wins over the mockup's amber), no badge for a player nor a GM in Player mode; hover `--pj-bloc-2`; a long name (80 characters) wraps on several lines (`overflow-wrap: anywhere`), never cut nor ellipsed, the card growing in height; 30 cards are one scrolling column. C: the whole card is one link (`<a>`), focus ring `--focus`; the list is a `<ul>`, 8 px apart, on `--pj-papier`; its title « Personnages » is the page's `h1`, with no count (« E-45 in reading »).
Specified for the slices that build them (the guardian's verdict, kept here so none is reinvented; built by the first slice named): **Effort and charge tokens** (`JetonsPoints`, built by `jouer`: a 20 px disc: full = filled, committed for the scene = left half filled, empty = outline only; the fill is `--jeton-couleur` (Effort `--pj-psy` with a `--pj-psy-texte` outline, charges the objects' ink); each a button (44 px, 30 px wide for charges) named « Point d'Effort N : libre / engagé pour la scène / engagé pour le jour » or « Charge N de <objet> : disponible / utilisée »), **dice drawn by their shape** (in `EntreeJet`, built by `jouer`: d6 square, d20 hexagon, d8 lozenge by CSS `clip-path` (`EntreeJet`), face `--pj-de-6` / `--pj-comp` / `--pj-attr` under a `--pj-sur-tete` figure (panel header `--pj-ident`), the value in its middle, `aria-hidden`, the total said in text, « réussi » `--table`, « raté » `--danger` with their word), and the level-up's components, below.

### Components of `kanevas-personnages-monter` (verdict of the guardian, 2026-12-27)

The mockup `docs/maquettes/e45-fiche-personnage.html` decides the look. The files that read `--pj-*` are in `frontend/src/outils/swn/personnages/`; `frontend/src/ui/` gains props that name no `--pj-*`. No token is added.

**New:**
- **Step banner** (`BandeauEtapes`, `frontend/src/outils/swn/personnages/bandeau-etapes.tsx`, drawn by `frontend/src/outils/swn/personnages/personnages.css`, its actions sent by `frontend/src/outils/swn/personnages/action-niveau.ts`; from `Bandeau`, which announces a state of the application and has neither steps, counts nor actions; to be reused by `creer`, not built yet). V: `position: sticky`, stuck under the stub banner and the frame's header, its banners included, `--pj-montee-fond` over `--pj-bloc` (opaque, so the page never shows through), 2 px `--pj-montee` border, radius 12 px, padding 10 px 14 px; title `--police-pj-titre` 14 px in `--pj-montee-texte`. Steps: an `<ol>` of chips on `--pj-bloc`, each a 20 px round — `--pj-montee-texte` ground, `--pj-bloc` figure 11 px — then its label 13 px; done, the round is `--table` with « ✓ »; a link « choisir » where the step is played elsewhere (`creer`, not built yet, will draw its steps as buttons with a current one, below). Boxes of points: 2 px `--pj-montee` border, radius 10 px, the count 24 px weight 800 in `--pj-montee-texte`, the kind 12.5 px bold and its use 11 px `--pj-encre-3`; at 0 the border and the figure fade, the words keep `--pj-encre-3` at full opacity. Two rows under 900 px of window: title, steps and actions; then the boxes. C: `<section>` with `aria-label` « Passage au niveau N »; each step says « , fait » or « , à faire » in visually hidden text; the boxes are one `role="status"`; « C'est fini » is `Bouton` `principal`, `aria-disabled` with « Il reste des étapes » as its description while one is left; the undoing is `Bouton` `petit`, its confirmation `BoiteDialogue` `danger`; messages (server error, offline, the module's refusal) are `Alerte` as the banner's first child — a conflict or a lost right is said at the top of the page (`docs/systemes/outils/personnages-monter.md` « States »); the page's `scroll-padding-top` follows its height.
- **Choice card** (`CarteTalent`, `frontend/src/outils/swn/personnages/carte-talent.tsx`, drawn by `frontend/src/outils/swn/personnages/personnages.css`, laid out at a level by `frontend/src/outils/swn/personnages/talents-niveau.tsx`; from `CarteAsset`, a clickable thumbnail; generic props — name, summary, help, content, action or reason, chosen mark — so that `creer` takes it for backgrounds, classes and talents). V: `--pj-bloc`, 1 px `--pj-trait` border, radius `--rayon-panneau`, padding 10 px, grid (`GrilleChoix`) `repeat(auto-fill, minmax(230px, 1fr))` 8 px apart; name 14 px bold, summary 13 px `--pj-encre-2`; chosen or held: `--table` border and « ✓ pris au niveau N » bold in `--table`; held but still takeable at its next level (`tenu`): the mark and « Prendre » together; not takeable: **no opacity** (the mockup's .62 puts the reason at 2.6:1) — name and summary in `--pj-encre-3`, the reason in italics `--pj-encre-3`. C: an `<article>` named by its heading; the « ? » is `useAide` / `TexteAide`, the skill to choose a `Champ` `liste`, « Prendre » a `Bouton` `achat` inert until it is chosen.
- **Rules mark** (`MarqueRegles`, `frontend/src/outils/swn/personnages/marque-regles.tsx` and `frontend/src/outils/swn/personnages/marque-regles.css`). V: the trigger is its own `<button>` with the look of `Pastille` `table` or `danger`, outlined only (1 px border of its ink, no ground, no chevron), 12.5 px bold, its hit area 44 px under a coarse pointer; the panel `--surface`, `--bord`, `--ombre-flottant`, radius `--rayon-panneau`, max width 360 px, anchored under the mark and kept inside the window; the title of a conforming sheet or each problem line bold in `--texte`, the rest `--texte-2` 13 px. C: a `<button>` with `aria-expanded` / `aria-controls`; the panel is a named `role="dialog"` that is not modal, focused on opening — not a `Menu`: it is a text to read, not entries; Escape or a tap outside closes it and gives the focus back; no `title`.
- **Experience bar** (`BarreXp`, `frontend/src/outils/swn/personnages/barre-xp.tsx`, drawn by `frontend/src/outils/swn/personnages/personnages.css`, placed in the header by `frontend/src/outils/swn/personnages/montee.tsx`; `LigneFichier`'s progress bar is not exported and reads the frame's colours). V: 8 px high, radius 6 px, `--pj-bloc-2` track with a `--pj-trait` border, filled with the mockup's gradient `--pj-combat` to `--pj-montee` — the one use of the combat colour outside its blocks, as Monsieur accepted it. C: `aria-hidden`: the text above says the same figures.

**Existing, extended:**
- **`Bouton`** gains `variante="achat"` (`ui/composants.tsx` admits the name, `frontend/src/outils/swn/personnages/personnages.css` draws it; `frontend/src/outils/swn/personnages/FournisseurEnNiveau.tsx` builds the purchase and « annuler » buttons of the sheet, handed to the tabs by the context of `frontend/src/outils/swn/personnages/en-niveau.ts`; their writes go through `frontend/src/outils/swn/personnages/action-niveau.ts`): transparent, **1.5 px `--pj-montee-texte`** outline and text (`--pj-montee` is 2.53:1 in light), bold, hover `--pj-montee-fond`; `petit` everywhere. « Lancer pour moi » takes it; « Relancer » is `variante="mj"`. « annuler » and « Retirer » are `Bouton` `petit` `fantome` `danger`, underlined. A link-like gesture (« Saisir le maximum directement », « Choisir un autre talent ») is `Bouton` `petit` `fantome` with the class `pj-lien`: `--accent-texte`, underlined.
- **`LigneValeur`** (`frontend/src/ui/ligne-valeur.tsx`) and **`CaseValeur`** gain `nouveau`: a `data-nouveau` attribute, nothing drawn by `ui/`; the sheet's CSS sets `--pj-nouveau` on the whole row (a skill) or on the box (`--cv-fond`, an attribute). `LigneValeur` gains `action`, a node before the value. A refused skill passes its reason in that place, in italics `--pj-encre-3`; `grisee` stays for a skill not learnt.
- **`PastillesNiveau`** (`frontend/src/outils/swn/personnages/pastilles-niveau.tsx`) gains `neuf` (the last filled dot in `--pj-montee`); its name becomes « niveau N, acheté à ce niveau ».
- **`Champ`** gains `libelleMasque`; a die is a `Champ` 40 px square (44 px coarse), 2 px `--pj-encre-3` border, `inputMode="numeric"`, named « Dé 1 »; the error is one line under the row, tied by `aria-describedby`. The dice box of Health (`PvDuNiveau`, `frontend/src/outils/swn/personnages/pv-niveau.tsx`): 1.5 px dashed `--pj-montee` on `--pj-montee-fond`, radius 8 px; « Relancer » follows the dice, where « Lancer pour moi » stands; under them the link « Saisir le maximum directement », which replaces the dice by one `Champ` « Maximum » (72 px wide), and « Revenir aux dés ».
- **`Segments`** (never `PuceFiltre`: one choice) filters the talents, its legend hidden, `--pj-ident` as the active ground.
- **`Onglets`**: a tab gains `marque`, a node after its label (the « à faire » pill).
- **`Pastille`** `neutre`: « Modification libre ».
- Under `pointer: coarse`, every `Bouton`, « ? », link « choisir » and field of the level is at least 44 px high.

### Components of `kanevas-personnages-creer` (verdict of the guardian, 2026-12-27)

The mockup `docs/maquettes/e46-creation-personnage.html` decides the look; its `--pj-ok` and `--pj-err` are `--table` and `--danger`. No token is added. `BandeauEtapes`, `CarteTalent`, `Bouton` `achat`, `Champ` `libelleMasque`, `LigneValeur` `action` and `Onglets` `marque` are `monter`'s, reused as they are but for what follows.

**New,** in `frontend/src/outils/swn/personnages/`:
- **What is missing** (`ListeManque`, `liste-manque.tsx`; from `Alerte`, which announces an incident in a neutral tone: this is a standing list of what is left, in amber, never red). V: `--pj-montee-fond`, 1 px `--pj-montee` border, radius 8 px, padding 10 px 12 px; title 13 px bold « Pour finir cette étape »; a list of three items at most, 13 px, then « et N de plus ». C: a `<section>` named by its title, `role="status"`; absent when nothing is missing.
- **Rows of the base** (`RangeesBase`, `rangees-base.tsx`; from `BlocCategorie`, whose values are kept and renamed one by one: these are lines of a form sent whole). V: per row, `Champ` `liste` (the entry), `Compteur` (its level), `Bouton` `petit` `fantome` `danger` « Retirer »; « Ajouter une compétence » (`Bouton` `petit`) under the rows; 8 px between rows; one column under 560 px. C: a `<fieldset>` with its legend; each field named with its row (« Compétence 3 »); « Retirer » gives the focus to the row before, « Ajouter » to the new row; an error is the line under its row, tied by `aria-describedby`.

**Existing, extended:**
- **`BandeauEtapes`**: a step may be a button — 32 px high, radius 16 px, its round 24 px —, the current one with a 2 px `--pj-montee-texte` outline and `aria-current="step"`; no boxes of points and no actions in the creation.
- **`Segments`** gains, naming no `--pj-*`: per option `discret` (drawn in the third ink, still active, with its own accessible name, « 14, donné à Dextérité : échanger ») and `refusee` (third ink, no opacity, `aria-disabled`); `activation="manuelle"` (the arrows move the focus, Space or Enter chooses: an arrow must not swap two scores); `retour` (the options wrap on several lines); `libelleMasque`. The six values, the hobby and the short choices of a step take it. Under the hobby, one line says « Déjà au niveau 1 : Conduite, Visée. ».
- **`AideDepliable`** (`useAide` / `TexteAide`) gains a trigger with a visible label and a structured content: « Comment choisir la table ? », a link button and, unfolded, a list of `LigneValeur`.
- **`CarteTalent`**: its chosen mark and its button's word are props (« ✓ choisie », « Choisir »); backgrounds, classes, disciplines, talents, techniques and kits take it.
- **`Journal`** (the sheet's) takes the address it reads, for a character or for the draft.
- « Qui joue ce personnage ? » is `ListeChoix` with `Avatar`, as in the GM's menu; the base's window is `Fenetre` `large`, « Poser la base » and « Modifier la base… » `Bouton` `mj`; « Lancer pour moi » and « Mettre à 14 » are `Bouton` `achat`, « annuler » and « Retirer » `petit` `fantome` `danger`; « Changer » and « Fermer » `petit` `fantome`; « à compléter » is the « à faire » pill, never `Pastille` `mj`.
- Under `pointer: coarse`, every command above is at least 44 px high.

### Components of `kanevas-personnages-equiper` (verdict of the guardian, 2026-12-27)

The mockup `docs/maquettes/e45-fiche-personnage.html` (`?onglet=equip`, `?onglet=equip&cas=detail`) decides the look, in the family `objet`. No token is added; `frontend/src/ui/` names no `--pj-*`.

**New,** in `frontend/src/ui/`:
- **Value typed in place** (`ValeurSaisie`, `valeur-saisie.tsx`; from `Compteur` `saisie`, whose field and − / + are always there and which has no way to give up; the title of a sheet, `frontend/src/ecrans/fiche/titre.tsx`, has the same keyboard). V: read, the figure in the bold of the text around it, tabular, over a 1 px dashed rule `--vs-trait` (falls back to `--texte-3`; the sheet sets `--pj-encre-3`); open, a field of the same height, 1 px `--bord-champ`, radius `--rayon-champ`, 10 characters wide, its text selected; the refusal under it in `--danger`, 12 px. C: read, a `<button>` named « Crédits : 1 240, modifier »; open, an `<input inputMode="numeric">` named « Crédits »; Enter or leaving sends, Escape gives up, and the focus goes back to the button; spaces typed between figures are accepted; out of bounds or no whole number, « Entre 0 et 10 000 000. » tied by `aria-describedby`, nothing sent; `desactive` while a write waits; without the right, plain text. 44 px high under `pointer: coarse`.

**Existing, extended:**
- **`BarreXp`** (`monter`'s) gains the variant `charge`: 10 px high, 110 px wide, `--cf` track, `--ct` border and fill, filled at 100 % at most; the text beside it says « Prêt 8 / 7 ». The loads take it.
- **`LigneValeur`** (`frontend/src/ui/ligne-valeur.tsx`) gains `sous`, a node under the row (the unfolded detail, the charges), and `aidePres`, which puts the « ? » right after the name; its help takes a structured content. The lines of the inventory and of the catalogue are both `LigneValeur`, controls in `action`, reason in `pourquoi`, `grisee` for an object too dear: no component of an object's row.
- **`TexteAide`** (`frontend/src/ui/aide-depliable.tsx`) takes nodes as its content: the extension `creer` specifies, done once by the slice that comes first.
- **`ChoixSegmente`** `petit` (`frontend/src/ui/choix-segmente.tsx`): « prêt / rangé / à bord », named « État : <objet> », described by the reason; the sheet's CSS joins the segments and fills the active one with `--ct`, 30 px high.
- **`Compteur`** `saisie` (`frontend/src/ui/compteur.tsx`) gains Escape, which gives the typed text up: the quantity, 1 to 999, « Entre 1 et 999. ».

**Existing, as they are:** `BlocFamille` `objet` (« crédits 1 240 » in its help line); `Pastille` `neutre` (« 2 mods »); `BoutonIcone` (« × », « Retirer <objet> »); `BoiteDialogue` `danger` (« Retirer » / « Garder »); `ChargesObjet` and `JetonsPoints` (`frontend/src/ui/jetons-points.tsx`); `Champ` (the name, 80 characters; the search, `libelleMasque`); `Case` with its detail (a mod); `Segments`, legend hidden, `--pj-objet` as the active ground (the kinds: a filter, where the state of an object is `ChoixSegmente`); `Bouton` `petit` neutral (« Acheter · 300 », « Ajouter gratuit » — never `achat`, the amber of the level); `Chargement`, `ErreurChargement`, `EtatVide`, `Alerte`; the toasts (« Ajouté : Carabine d'essai, rangé. »); `Journal`.
- Under `pointer: coarse`, every command above is at least 44 px high.

### Components of `kanevas-personnages-progression` (verdict of the guardian, 2026-12-28)

Existing, extended: `ErreurChargement` (`frontend/src/ui/etats.tsx`) gains `detail?: ReactNode`, read in its full-page form only: a paragraph between the title and the actions, inside the same `role="alert"`, for the cause of the failure and the way out of it. Style in `frontend/src/ui/ui.css`, `.page-message p`: `margin-top: var(--e-3)`, `--texte-2`; a link in it takes `--accent-texte`. Measured in the `--pj-bloc` card above: 6,64 / 8,38 and 6,92 / 6,95. Without `detail` the rendering is unchanged. No token, no new component; `PageIntrouvable` (a refusal, no « Réessayer »), the empty states and `Alerte` (in line, a second alert in the first) do not hold this role.

## Components of `kanevas-navigation-univers-cartes-rendu`

Verdict of the design-system guardian (2026-12-15) on the galaxy E-21 and the system map E-23 in the surface frame (`docs/systemes/socle/navigation-cartes-rendu.md`): ten elements, **no new component, no token**; two variants and four spec amendments, decided by the slice's design.

- **`Bouton`, variant « appuyé »** (new variant, `ui/composants.tsx`; rule `.bouton.appuye[aria-pressed="true"]` in `ui/ui.css`): a command with two states, `aria-pressed`; pressed = `--accent-fond` background, `--accent-texte` text and icon, the state is also `aria-pressed`; only « Plein écran » also swaps its icon and name, « Voyage » and « Contenu » keep theirs (below 760 px their line of « Commandes » is checked). Used by « Voyage » (`Route`, label shown), « Contenu » (`ListTree`, icon only: `BoutonIcone` with `aria-label`, the same pressed colours) and the row's « Plein écran » (a `BoutonIcone` too). Components that redeclare a pressed state in their own CSS (`.gx-fiches`, `.asst-prop-bascule`, `entree-son.css`, `son-lecture`) may move to it later; this slice does not touch them. Not `Interrupteur` (a form setting) nor `PuceFiltre` (filters a list).
- **« Plein écran » in the commands row** (variant of `ColonneZoom`'s command, `ui/commandes-carte.tsx`): the same button (`Maximize` / `Minimize`, « Plein écran » / « Quitter le plein écran », `aria-pressed`, never `Maximize2`), 36 px (44 px under `pointer: coarse`) on `--surface` with `--ombre-flottant` like the other commands of `BarreCommandes`, in the slot just before the assistant; below 760 px a line of « Commandes ». Its target is the surface frame's root (AD-cartes-rendu-5), so the « plein écran » layer by layout (`body.plein-fenetre`, layer 45) has no use on these maps; `ColonneZoom` keeps « + », « − », « Recentrer ».
- **`ControleModes`** (slice 3) also renders from `ModesSurface` (`cadre/surface.tsx`, a portal, no spec of its own): « Explorer » (`Compass`) | « Éditer » (`Pencil`). Both are out of reach while a dialog is open (`cadre/dialogue-ouvert.ts`). `Segments` is no longer the galaxy's mode switch.
- **`CommandesCarte`**: its « Modes » group goes; on a surface its places `hautGauche` and `hautDroite` start under the frame's row (the pill's height — 46 px, 54 px under `pointer: coarse` — plus 12 px, and under the banners on the left), `bas` and `basGauche` stay above `#pied-cadre`.
- **`Bandeau` `flottant`** (slice 3) may hold a content mark: a `Pastille sens="mj"` « MJ seul » (a hidden galaxy, GM only), besides the application states; the mark sits on a floating panel (`--surface`, `--bord`, `--ombre-flottant`), never bare over the map.
- **`RetourSurface`** (slice 4): the label comes from the surface left; adds « Retour à la galaxie » and « Retour à la carte du système » (below 760 px « Retour », the whole label in `aria-label`).
- **Existing, as is**: `PastilleCadre`, `BarreCommandes` and its « Commandes » `Menu` (the « Galaxie ▾ » entries moved as they are, the separator before « Supprimer la galaxie… »), `BasculeMode`, `PanneauLateral ancre` (`kanevas-carte-rendu`'s panel, 360 px at most, also E-23's contents panel: its `Pastille`s, its lines, `EtatVide`).
