# Pose of the comets — before / after sheet

Reference mockup of `kanevas-comete-pose` (AD-comete-pose-3). Twelve fixed comets: the first ten that `tirer_systeme(q, 0, 0.8, "K", version_generateur_courante(), "{}")` draws for q = 0, 1, 2, …, then the first once more with `vue: "face"` and with `vue: "profil"`. Each is an illustration (512 px) and a photograph (1024 × 768, the photographs' light). *Before* is the engine of `main` at the base of the slice (the comet follows its `sens`, no pose: « — »), *after* the engine of the slice (side, angle and view drawn from the seed). The judgement of the look is the product owner's, on this sheet.

Regenerate: build the core of each tree (`npm run build:wasm`; the base tree is a separate `git worktree` of the « before » commit below), then run, in this order, `WASM_DIR=<base tree>/rust/pkg node --import tsx scripts/planche-cometes.mjs --sortie avant`, `node --import tsx scripts/planche-cometes.mjs --sortie apres`, and `--sortie page` for this page. The pictures and the poses come out the same at each run; the times do not.

## Measure

| | before | after |
|---|---|---|
| Commit | `d69702d1` | `d943cb65` |
| Render version | 5 | 6 |
| Median of the twelve photographs (ms) | 311.7 | 325.1 |

Ratio after / before: **1.043** (accepted: at most 1.15, the limit set by AD-comete-pose-3's plan for the photograph's time).

Machine (one session, both builds, release Wasm of the repository): 13th Gen Intel(R) Core(TM) i5-13500 × 18, 98 GiB, Node v22.24.0. Each time is the median of five renders of the photograph by `dessiner_scene`. The pose after is the output of `cargo run --release --example poses_cometes` (run from `rust/`, with `-p coeur`; it reads one `{"type", "aspect"?}` JSON entry per line on the standard input and prints `side angle view` per line) on the entries of the twelve comets (side −1 or +1, angle in degrees, view in [0, 0.9]; `vue: "face"` gives 1, `vue: "profil"` gives 0).

## Comets

### 1. Comet of system 0

| | before | after |
|---|---|---|
| Pose | — | side +1, angle 48.5°, view 0.777 |
| Photograph, median of 5 (ms) | 311.7 | 325.1 |

| | before | after |
|---|---|---|
| Illustration | ![before](comete-pose/avant-01-illustration.webp) | ![after](comete-pose/apres-01-illustration.webp) |
| Photograph | ![before](comete-pose/avant-01-photo.webp) | ![after](comete-pose/apres-01-photo.webp) |

### 2. Comet of system 2

| | before | after |
|---|---|---|
| Pose | — | side +1, angle 50.9°, view 0.158 |
| Photograph, median of 5 (ms) | 286.7 | 283.9 |

| | before | after |
|---|---|---|
| Illustration | ![before](comete-pose/avant-02-illustration.webp) | ![after](comete-pose/apres-02-illustration.webp) |
| Photograph | ![before](comete-pose/avant-02-photo.webp) | ![after](comete-pose/apres-02-photo.webp) |

### 3. Comet of system 7

| | before | after |
|---|---|---|
| Pose | — | side −1, angle 22.6°, view 0 |
| Photograph, median of 5 (ms) | 288.3 | 294.9 |

| | before | after |
|---|---|---|
| Illustration | ![before](comete-pose/avant-03-illustration.webp) | ![after](comete-pose/apres-03-illustration.webp) |
| Photograph | ![before](comete-pose/avant-03-photo.webp) | ![after](comete-pose/apres-03-photo.webp) |

### 4. Comet of system 8

| | before | after |
|---|---|---|
| Pose | — | side −1, angle 39.8°, view 0.348 |
| Photograph, median of 5 (ms) | 341.2 | 337.5 |

| | before | after |
|---|---|---|
| Illustration | ![before](comete-pose/avant-04-illustration.webp) | ![after](comete-pose/apres-04-illustration.webp) |
| Photograph | ![before](comete-pose/avant-04-photo.webp) | ![after](comete-pose/apres-04-photo.webp) |

### 5. Comet of system 13

| | before | after |
|---|---|---|
| Pose | — | side −1, angle -3.1°, view 0.642 |
| Photograph, median of 5 (ms) | 283.4 | 281.6 |

| | before | after |
|---|---|---|
| Illustration | ![before](comete-pose/avant-05-illustration.webp) | ![after](comete-pose/apres-05-illustration.webp) |
| Photograph | ![before](comete-pose/avant-05-photo.webp) | ![after](comete-pose/apres-05-photo.webp) |

### 6. Comet of system 16

| | before | after |
|---|---|---|
| Pose | — | side +1, angle 2.8°, view 0.164 |
| Photograph, median of 5 (ms) | 291.9 | 304.7 |

| | before | after |
|---|---|---|
| Illustration | ![before](comete-pose/avant-06-illustration.webp) | ![after](comete-pose/apres-06-illustration.webp) |
| Photograph | ![before](comete-pose/avant-06-photo.webp) | ![after](comete-pose/apres-06-photo.webp) |

### 7. Comet of system 18

| | before | after |
|---|---|---|
| Pose | — | side +1, angle 3.7°, view 0.447 |
| Photograph, median of 5 (ms) | 332.6 | 368.7 |

| | before | after |
|---|---|---|
| Illustration | ![before](comete-pose/avant-07-illustration.webp) | ![after](comete-pose/apres-07-illustration.webp) |
| Photograph | ![before](comete-pose/avant-07-photo.webp) | ![after](comete-pose/apres-07-photo.webp) |

### 8. Comet of system 24

| | before | after |
|---|---|---|
| Pose | — | side −1, angle 56.5°, view 0.534 |
| Photograph, median of 5 (ms) | 283.4 | 303.2 |

| | before | after |
|---|---|---|
| Illustration | ![before](comete-pose/avant-08-illustration.webp) | ![after](comete-pose/apres-08-illustration.webp) |
| Photograph | ![before](comete-pose/avant-08-photo.webp) | ![after](comete-pose/apres-08-photo.webp) |

### 9. Comet of system 26

| | before | after |
|---|---|---|
| Pose | — | side −1, angle -1°, view 0.054 |
| Photograph, median of 5 (ms) | 340.6 | 355.6 |

| | before | after |
|---|---|---|
| Illustration | ![before](comete-pose/avant-09-illustration.webp) | ![after](comete-pose/apres-09-illustration.webp) |
| Photograph | ![before](comete-pose/avant-09-photo.webp) | ![after](comete-pose/apres-09-photo.webp) |

### 10. Comet of system 33

| | before | after |
|---|---|---|
| Pose | — | side +1, angle 24.7°, view 0.028 |
| Photograph, median of 5 (ms) | 337 | 348.3 |

| | before | after |
|---|---|---|
| Illustration | ![before](comete-pose/avant-10-illustration.webp) | ![after](comete-pose/apres-10-illustration.webp) |
| Photograph | ![before](comete-pose/avant-10-photo.webp) | ![after](comete-pose/apres-10-photo.webp) |

### 11. Comet of system 0, `vue: "face"`

| | before | after |
|---|---|---|
| Pose | — | side +1, angle 48.5°, view 1 |
| Photograph, median of 5 (ms) | 322.4 | 325.3 |

| | before | after |
|---|---|---|
| Illustration | ![before](comete-pose/avant-11-illustration.webp) | ![after](comete-pose/apres-11-illustration.webp) |
| Photograph | ![before](comete-pose/avant-11-photo.webp) | ![after](comete-pose/apres-11-photo.webp) |

### 12. Comet of system 0, `vue: "profil"`

| | before | after |
|---|---|---|
| Pose | — | side +1, angle 48.5°, view 0 |
| Photograph, median of 5 (ms) | 289.5 | 303 |

| | before | after |
|---|---|---|
| Illustration | ![before](comete-pose/avant-12-illustration.webp) | ![after](comete-pose/apres-12-illustration.webp) |
| Photograph | ![before](comete-pose/avant-12-photo.webp) | ![after](comete-pose/apres-12-photo.webp) |

