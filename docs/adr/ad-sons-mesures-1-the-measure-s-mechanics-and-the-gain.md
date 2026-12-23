# AD-sons-mesures-1 — The measure's mechanics and the gain's formula

## Status

In force.

## Context

Refines AD-sons-3; concerns B-126, B-127, B-139.

Where it lives: `services/sons-mesures.ts`, `services/sons.ts` (`gainDe`, the duration filter of `listerSons`), `src/core/sons-niveaux.ts` (targets), `Dockerfile`.

## Decision

(1) **Trigger**: `mesurerSon(db, octetsId)` is started after the deposit or replacement commits, never inside the request's transaction, by a single in-process queue (one child at a time, ordered by id); at startup the queue takes every `sons_octets` row with `mesure_le` null, so a restart loses nothing. (2) **Two children, bounded**: `ffprobe -v error -print_format json -show_format -show_streams` then one `ffmpeg -nostats -i <file> -af ebur128=peak=true -f null -`; `stdio` piped and parsed, 60 s deadline plus 3 s per MB beyond 20 MB, killed on expiry; neither output is stored nor logged, and a failure writes nothing but leaves `mesure_le` null. (3) **`mesure_le` is the end of the attempt**: it is set when the probe succeeded, even if the loudness pass failed (`lufs`, `crete_dbtp`, `lra` stay null: a file with no audio level, silence at −70 LUFS or less, is stored as null, not as −inf); a probe that fails leaves everything null and `mesure_le` null, and the row is retried only by the startup scan, at most once per start. (4) **No ffmpeg on the host** (`ffprobe` not found at the first call): the queue does nothing, the sound's `mesure.etat` is `indisponible` (decided at read from the same one-time probe of the host, memoized) and E-32 says « Mesure indisponible sur ce serveur » where the measure would be; the sound plays. With `KANEVAS_STUB=1` the bouchon writes fixed measures (`format` `wav`, 2 000 ms, 48 000 Hz, 2 channels, −23 LUFS, −3 dBTP, 4 LU) and sets `mesure_le`; the tests that need real values synthesize a sine with `ffmpeg` and skip with a stated reason, never silently, when it is absent. (5) **Gain** = `clamp(cible(type) − lufs, −12, +6)` in dB, computed by `gainDe(type, lufs)` at each read, `null` when `lufs` is null (the player then plays at 0 dB); targets in the core: `musique` −18, `fond` −24, `bruitage` −20 LUFS (a type's number, never a column); the reply of a sound carries `gain` and `mesure` (`{etat: 'en_cours'\|'faite'\|'indisponible', …}`), never the source of a target. (6) **Duration filter**: `dureeMin` / `dureeMax` in seconds on `listerSons`, applied to `duree_ms`; a sound with no duration yet matches neither bound.

## Rejected options

A measuring thread pool (one disk, one child is enough); storing the gain; a cron re-measure.

## Consequences

Proof: a −23 LUFS sine reads −23 ± 0.5; two `fond` files of different sources and levels, once their gains are applied, differ by less than 2 LU (B-139), and a `fond` and a `musique` differ by the targets' gap.
