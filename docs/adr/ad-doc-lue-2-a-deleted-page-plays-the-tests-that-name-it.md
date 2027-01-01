# AD-doc-lue-2 — In the socle, a deleted documentation page chooses the tests that read it

## Status

In force. Amends AD-socle-6, which let a deleted documentation file touch no test.

## Context

The reach is read on the head, where a deleted file no longer exists: a literal that still names it found nothing, and a test that reads the page, now red, was not chosen. A rename is a deletion and an addition (`--no-renames`), so moving a page had the same hole.

## Decision

In the level `socle`, a literal is resolved against the files of the head **plus the deleted documentation paths of the change**. A deleted page, or a page deleted from a folder (the last one included), then chooses the tests that read it: an off-screen test by AD-socle-3 and 4, a screen test by AD-doc-lue-1. The deleted page itself is never opened. A deletion chooses the tests a modification of the same page would: the off-screen tests that read the whole of `docs/` are among them, and a page that no test names, neither by its path nor by a folder above it, chooses none.

A test that named the page and no longer does is a changed test, hence already in the socle.

## Rejected options

Every test for a deleted page, as for any other deleted file: pages are moved often, and the literals of the head say who still reads them.

## Consequences

Any other deleted file keeps the rule of AD-socle-6: every test.
