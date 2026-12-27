# AD-aspects-reliefs-1 — A key is drawn on the kinds the table names, refused on the others, and a body without any new key draws as before

## Status

In force.

## Context

Binds: B-114, AD-rendu-3, AD-aspects-socle-2, AD-139.

Prevents: a key accepted and silently without effect (a setting « dropped in silence »), a picture that moves for bodies that carry none of the slice's keys, a second list of kinds.

## Decision

`valider_aspect` reads, for each new key, its bound **and** its kinds from one table of `edition/aspect.rs` (`NOUVELLES`: key, bound, kinds), the table of `docs/systemes/carte-spatiale.md` being its mirror; a key on another kind is `ErreurEdition::Invalide` naming the kinds (`trier_aspect` keeps it a refusal, as for `disparue`: a known key with a bad value). `NOUVELLES` is also the only list of the slice's known keys: `trier_aspect` takes them from it (never its own copy), so none of them lands under `non_rendu`; `rust/modules/coeur/tests/aspects_reliefs_nuages.rs` and the import test prove it. The « no new key, same picture » promise has one reference: before touching any pass, a test (`rust/modules/coeur/tests/empreintes_v2.rs`) pins the digests of a few bodies (one per kind, no new key) drawn by the version-2 code; the digests change only with a `VERSION_RENDU` raise, so it is a pin of the contract and not a golden image per key. Every default reproduces the picture of `VERSION_RENDU` 2 **byte for byte** (`terre_seche` 0, `etirement` 1, `opacite_nuages` 1, `atmosphere_epaisseur` 0.5, `intensite` 1, `courbure` ≥ 0, `vue` `profil`; the others 0 or absent), and a draw that is added reads the seed **after** the draws that exist, so no existing key moves with a new one. The slice raises `VERSION_RENDU` once (2 → 3: the cache moves, the pictures of an old body do not). The GM's catalogue of settings (`reglages.rs`, `valider_aspect_type`) is unchanged: these keys come from the atlas and the core's defaults, not from the catalogue's override screen.

## Rejected options

ignoring a key on a kind that does not draw it (the import would report nothing); one version per key (the cache would move six times); stored defaults.

## Consequences

The rule is written in the page of the spatial map that cites this decision.
