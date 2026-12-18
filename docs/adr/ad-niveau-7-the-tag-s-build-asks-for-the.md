# AD-niveau-7 — The tag's build asks for the level

## Status

In force.

## Context

The image build must refuse a commit whose proof is not the level the product says it is.

## Decision

The job of `docker-publish.yml` accepts only a `tests-complets` status in state `success` whose description starts with « niveau » (the shape `attester --publier` writes, « niveau fiche · … »). The description is `attester`'s, never written by Kanevas.

## Consequences

A status that does not say its level is refused at the tag.
