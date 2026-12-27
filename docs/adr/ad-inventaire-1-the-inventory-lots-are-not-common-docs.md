# AD-inventaire-1 — The inventory lots are not common docs, and the product reads them

## Status

In force.

## Context

Every new screen test of `src/e2e/` needs its line in a `docs/guides/tests-ecran/lot-*.md`, or
`src/scripts-tests/inventaire-ecrans.test.ts` fails. Under the chain's default list, all of `docs/`
is common documentation: only the feature's assembly may write it, so the developer or the tester
who adds a screen test cannot write the line that the test demands in the same commit, and the
task goes back to the developer until it breaks down.

## Decision

`.sdlc.yaml` declares its own `fichiers_communs`, which replaces the default list:

```yaml
fichiers_communs: ["README*", "ARCHITECTURE*", "CHANGELOG*", ".agent/status.md", "docs/adr/", "docs/systemes/", "docs/maquettes/", "docs/*.md", "docs/guides/*.md", "docs/guides/tests-ecran/README.md", "docs/guides/tests-ecran/avant.md", "docs/guides/tests-ecran/apres.md"]
```

On the tree, `docs/guides/tests-ecran/lot-*.md` are the only files of `docs/` this list no longer
holds as common; every other file of `docs/` stays common. The author of a screen test writes its
inventory line in the same commit as the test.

The `docs:` block also declares `lus_par_le_produit: ["docs/guides/tests-ecran/"]` (beside
`plafonds_octets`): a test reads those files, so a change to them plays tests and is never a
« docs only » change.

## Consequences

- Two tasks of one feature that both write the same lot may conflict at integration; this is
  accepted (decided on 2026-12-24).
- A file added under `docs/` outside the listed folders and patterns (a new sub-folder of
  `docs/guides/`, say) is not common until the list names it.
- A change to the guide, its measures or its lots plays the tests the choice gives, like a code
  change.
