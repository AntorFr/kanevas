# AD-sons-3 — Measures by `ffprobe`/`ffmpeg`, never typed

## Status

In force.

## Context

Concerns B-126, B-139.

Where it lives: `services/sons-mesures.ts` (the only writer of the measure columns of `sons_octets`), `Dockerfile` (adds `ffmpeg`, pinned like `CODEX_VERSION`; the image is on Debian trixie, `node:20-trixie-slim`, and the reference is trixie's `7:7.1.6-0+deb13u1`, the same as in the runner's image).

## Decision

After a deposit the measure runs outside the request (`mesure_le` null while it runs; the sound plays and shows « Mesure en cours »): format, duration, bit rate, sample rate, channels (`ffprobe`), integrated loudness, true peak, loudness range (`ffmpeg -af ebur128=peak=true`, one pass). The child runs with `stdio` captured and a deadline; its output is parsed, never stored or logged; failure leaves the measures null and the sound playable. The **playback gain** is computed at read from the LUFS and the type (target per type, constants in the core), never stored, so changing a target changes every sound. A file without ffmpeg on the host (a dev pod) measures nothing and says so; the tests use a bouchon that returns fixed measures (`KANEVAS_STUB=1`, never a silent stub elsewhere).

## Rejected options

Measuring in the browser (not reproducible, no server search by duration); storing the gain.

## Consequences

Proof: a fixture file of known loudness gives the expected LUFS within 0.5 LU; the gain of a background and of a track from another source differ by less than 2 LU.
