# AD-installation-1 — `tests.installation` holds what needs the network or a toolchain

## Status

In force.

## Context

A failure of the registry or of a toolchain is a transient outage, not a red of the code under test.

## Decision

`.sdlc.yaml` declares `tests.installation: npm ci && npm run build:wasm`, played once per extraction by the chain (`attester` plays it too, before its replays). `ecrans:` and `rejouer:` do not start with `npm ci`; `commande:`, `fiche:` and `local:` stay self-contained (`npm ci && …`) because they are played alone.

## Consequences

A failure of the installation is replayed without a returned task.
