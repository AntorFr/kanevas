# AD-92 — Bundled fonts and icons

## Status

In force.

## Context

The instance must stay self-contained.

## Decision

Fraunces, Newsreader and Inter come from `@fontsource` packages and the icons from `lucide-react`, at pinned versions, bundled by Vite and served by the application. No request goes to a third-party host. A missing font falls back to its system stack.

## Rejected options

Google Fonts and an icon CDN (network dependency, visits leaked to a third party); a custom-drawn icon set (inconsistent, to maintain).

## Consequences

The visual system is described in `docs/charte.md`.
