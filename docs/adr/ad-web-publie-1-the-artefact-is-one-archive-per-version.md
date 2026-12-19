# AD-web-publie-1 — The artefact is one archive per version

## Status

In force.

## Context

A consumer of the stub, the iOS application's interface tests, needs Kanevas' web page already built: building it needs Rust and `wasm-bindgen`.

## Decision

Each version publishes `kanevas-web-<version>.tar.gz` and `kanevas-web-<version>.tar.gz.sha256` as assets of the GitHub Release of the tag; `<version>` is the tag without its `v` (the value `docker/metadata-action` gives, also the image's `APP_VERSION`). Pre-release tags publish it too. A consumer takes a version with `gh release download v<version> --repo AntorFr/kanevas --pattern 'kanevas-web-*'` or the plain release URL.

## Rejected options

A workflow artefact (it expires and needs a token); an OCI image of its own (a consumer without Docker could not pull it); a branch or a tracked directory of built files (the build is not source).

## Consequences

What a consumer pins and how it downloads is the consumer's business.
