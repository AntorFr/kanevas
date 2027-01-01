# AD-111 — The media library: all the universe's files, with their own permissions, referenced, under a double guard

## Status

In force. Amended by AD-seance-5 for the animated displays of the session.

## Context

Every file of a universe (an illustration, a section attachment, an image or a file link in a text, a file an import pushes) needs one home with one permission, so that a player never sees through a sheet what is closed to them, nor the reverse, and so that a deletion never leaves sheets pointing into the void without the GM knowing.

## Decision

A **file** belongs to a universe and carries its **visibility**: `joueurs` (default) or `mj`; two levels (a per-player level would duplicate the section author, AD-19). Its **kind** (image or document) is deduced from its type, determined by the server from the signature (AD-66): PNG, JPEG, GIF, WebP are images, everything else a document.

A file is **referenced**, never copied:
- in text, `![légende](fichier:<id>)` (an image) or `[texte](fichier:<id>)` (any file, a download link); the import writes `fichier:cle:<clé>`; a known key is rewritten as `fichier:<id>` on write, an unknown key stays as written, **pending**, located by a `fichiers_attente` row (universe, key, section or sheet, manner: text, attached, illustration). The file's arrival (`PUT /fichiers/:cle`) rewrites those texts and sets the waiting attachments and illustration in the same transaction, without moving `version` or `modifie_le`, like a pending link. A pending reference renders as « Fichier en attente d'import : « K » » for a GM and as nothing for a player;
- **attached** to a section (a `fichiers_sections` row, `joint`);
- as a sheet's **illustration** (`fiches.illustration_fichier_id`, images only).

**Two add paths**: adding a file from a sheet creates it in the library **and** sets its reference in one transaction (one service function, called by E-9's upload route and the assistant's image tool); or choosing an existing file (reference only, visibility unchanged).

**Double read guard**, in the per-reader view: a file is shown if its container is readable (section, and GM block for a non-GM; sheet for an illustration) **and** the file is readable (GM outside player mode: every file; otherwise visibility `joueurs`, **or added by this account** — a third read rule, not a level: whoever added a file always sees it, in the library, through its route and in the sheet). Readable container and closed file: « Image réservée au MJ. » / « Fichier réservé au MJ. » (it says a file is there, not what it contains). Closed container: nothing. The file is served by `GET /api/univers/:id/fichiers/:fid` (`?v=<jeton>`), guarded by **its** visibility alone, with AD-66's rules and AD-93's cache. « Utilisé dans » and E-19's « Usage » filter consider only usages the reader can read, query by query, never filtered in the browser: no closed section's title, no presence within a GM block, no hint of a hidden usage.

**Writes**: a GM adds, renames, changes visibility and deletes; whoever writes a section adds a file there or references a file they see, and removes a reference there. The visibility of a file added from a sheet **follows the add location**: inside a GM block, or in a section not all players read, it enters as « Réservé au MJ »; elsewhere, « Visible des joueurs »; an illustration added from the header enters as « Visible des joueurs » if the sheet has at least one section read by players, « Réservé au MJ » otherwise. Choosing an existing file never changes its visibility (a warning applies when a GM-only file is placed where players read). The `joueurs` default applies only to a direct addition in E-19 and to the import (the script sends `mj` for what the source uses only in GM content). Only the GM deletes a file: the row, its references, the illustrations targeting it (set to null), then the disk file after commit; `(fichier:<id>)` references stay in texts and render « supprimé » (GM) or nothing.

**Limits**: at most 100 attached files per section; no limit on in-text references or on the number of files; the size is bounded by `fichiers_max_mo` (AD-7). A map background stays specific to its map.

## Rejected options

Copying the file into each sheet (two permissions for one file); splitting by kind, images in the library and documents as attachments (two homes); a GM-only default (the script carries the responsibility of marking GM files); deriving visibility from usages (a file would change permissions when placed elsewhere); an embedded PDF preview.

## Consequences

AD-7, AD-35 to AD-37 and AD-65 to AD-67 read as « an attachment is a reference; secret denotes the file's visibility ». AD-117 fixes the functions and routes.
