# Craters at the scale of the body — before / after sheet

Reference mockup of `kanevas-moteur-crateres` (AD-crateres-5). Ten fixed bodies, each as a photograph (1024 × 768, the photographs' light) and as a thumbnail (512 px, lit from the side: `angle` 0, the terminator across the disc, where the light grazes). *Before* is the engine of `main` at the base of the slice, *after* the engine of the slice. The judgement of the look is the product owner's, on this sheet.

Regenerate: make a worktree of the base (`git worktree add <dir> 4ec0deea`), build the core of each tree (`npm ci && npm run build:wasm`; `rust/pkg` does not exist before), then `WASM_DIR=<base tree>/rust/pkg node --import tsx scripts/planche-crateres.mjs --sortie avant`, `node --import tsx scripts/planche-crateres.mjs --sortie apres`, and `--sortie page` for this page (it reads `mesures-avant.json` and `mesures-apres.json` of this folder, next to the forty pictures: keep them). The pictures and the shares of the diameter come out the same at each run; the times do not.

## Measure

| | before | after |
|---|---|---|
| Commit | `4ec0deea` | `b973bb48` |
| Render version | 4 | 5 |
| Median of the ten photographs (ms) | 229.8 | 284.2 |

Ratio after / before: **1.237** (accepted: at most 1.25).

Machine (one session, both builds, release Wasm of the repository): 13th Gen Intel(R) Core(TM) i5-13500 × 18, 98 GiB, Node v22.24.0. Each time is the median of five renders of the photograph by `dessiner_scene`. The share of the diameter of the largest crater is, after, the law's own function (`rayon_max_crateres(taille)`), before the reference's constant 0.22 (the build of `main` has no export to tell it).

## Constants of the detail layer

Set on this sheet within the bounds of AD-crateres-2 (`rust/modules/coeur/src/rendu/corps.rs`, named constants):

| Constant | Value | Note |
|---|---|---|
| `OCTAVES_MAX` | 3 | four at most; four cost 1.28 of the time, three 1.2 |
| `PIXELS_MIN` | 1.5 | the bound; 1.0 cost 1.3 |
| `CHANCE_CELLULE` | 0.55 | unchanged |
| `RAYON_CELLULE` | 0.25 to 0.45 | unchanged (a narrower range leaves too few shaded craters on ice) |
| `PORTEE_RAYONS` | 1.5 | the reach of a crater of the layer, in radii (1.8 on the list); the rim left past it is under 2 % of the bowl |

The timings of this machine vary by about ±10 % from one session to the next (five sessions gave ratios 1.10 to 1.30); the session kept here is the one of median ratio.

## Bodies

### 1. Moon-like moon, taille 0.006

| | before | after |
|---|---|---|
| Largest crater (share of the diameter) | 0.22 | 0.3 |
| Photograph, median of 5 (ms) | 205.8 | 319 |

| | before | after |
|---|---|---|
| Photograph | ![before](crateres/avant-01-photo.webp) | ![after](crateres/apres-01-photo.webp) |
| Thumbnail | ![before](crateres/avant-01-vignette.webp) | ![after](crateres/apres-01-vignette.webp) |

### 2. Moon-like moon, taille 0.012

| | before | after |
|---|---|---|
| Largest crater (share of the diameter) | 0.22 | 0.206866 |
| Photograph, median of 5 (ms) | 160.1 | 251.5 |

| | before | after |
|---|---|---|
| Photograph | ![before](crateres/avant-02-photo.webp) | ![after](crateres/apres-02-photo.webp) |
| Thumbnail | ![before](crateres/avant-02-vignette.webp) | ![after](crateres/apres-02-vignette.webp) |

### 3. Moon-like moon, taille 0.025

| | before | after |
|---|---|---|
| Largest crater (share of the diameter) | 0.22 | 0.106858 |
| Photograph, median of 5 (ms) | 185.4 | 260.7 |

| | before | after |
|---|---|---|
| Photograph | ![before](crateres/avant-03-photo.webp) | ![after](crateres/apres-03-photo.webp) |
| Thumbnail | ![before](crateres/avant-03-vignette.webp) | ![after](crateres/apres-03-vignette.webp) |

### 4. Moon-like moon, taille 0.05

| | before | after |
|---|---|---|
| Largest crater (share of the diameter) | 0.22 | 0.07 |
| Photograph, median of 5 (ms) | 384.3 | 305.9 |

| | before | after |
|---|---|---|
| Photograph | ![before](crateres/avant-04-photo.webp) | ![after](crateres/apres-04-photo.webp) |
| Thumbnail | ![before](crateres/avant-04-vignette.webp) | ![after](crateres/apres-04-vignette.webp) |

### 5. Rocky planet, taille 0.105

| | before | after |
|---|---|---|
| Largest crater (share of the diameter) | 0.22 | 0.07 |
| Photograph, median of 5 (ms) | 151 | 194.3 |

| | before | after |
|---|---|---|
| Photograph | ![before](crateres/avant-05-photo.webp) | ![after](crateres/apres-05-photo.webp) |
| Thumbnail | ![before](crateres/avant-05-vignette.webp) | ![after](crateres/apres-05-vignette.webp) |

### 6. Rocky planet, taille 0.14

| | before | after |
|---|---|---|
| Largest crater (share of the diameter) | 0.22 | 0.07 |
| Photograph, median of 5 (ms) | 229.8 | 284.2 |

| | before | after |
|---|---|---|
| Photograph | ![before](crateres/avant-06-photo.webp) | ![after](crateres/apres-06-photo.webp) |
| Thumbnail | ![before](crateres/avant-06-vignette.webp) | ![after](crateres/apres-06-vignette.webp) |

### 7. Moon in front of its planet (taille 0.05, planet 0.14)

| | before | after |
|---|---|---|
| Largest crater (share of the diameter) | 0.22 | 0.07 |
| Photograph, median of 5 (ms) | 417.9 | 719.8 |

| | before | after |
|---|---|---|
| Photograph | ![before](crateres/avant-07-photo.webp) | ![after](crateres/apres-07-photo.webp) |
| Thumbnail | ![before](crateres/avant-07-vignette.webp) | ![after](crateres/apres-07-vignette.webp) |

### 8. Moon-like moon, cratere 0.3

| | before | after |
|---|---|---|
| Largest crater (share of the diameter) | 0.22 | 0.07 |
| Photograph, median of 5 (ms) | 209 | 235.6 |

| | before | after |
|---|---|---|
| Photograph | ![before](crateres/avant-08-photo.webp) | ![after](crateres/apres-08-photo.webp) |
| Thumbnail | ![before](crateres/avant-08-vignette.webp) | ![after](crateres/apres-08-vignette.webp) |

### 9. Moon-like moon, crateres_nombre 600

| | before | after |
|---|---|---|
| Largest crater (share of the diameter) | 0.22 | 0.07 |
| Photograph, median of 5 (ms) | 240.1 | 321.3 |

| | before | after |
|---|---|---|
| Photograph | ![before](crateres/avant-09-photo.webp) | ![after](crateres/apres-09-photo.webp) |
| Thumbnail | ![before](crateres/avant-09-vignette.webp) | ![after](crateres/apres-09-vignette.webp) |

### 10. Icy body, cratere_glace 1

| | before | after |
|---|---|---|
| Largest crater (share of the diameter) | 0.22 | 0.07 |
| Photograph, median of 5 (ms) | 233.3 | 259.4 |

| | before | after |
|---|---|---|
| Photograph | ![before](crateres/avant-10-photo.webp) | ![after](crateres/apres-10-photo.webp) |
| Thumbnail | ![before](crateres/avant-10-vignette.webp) | ![after](crateres/apres-10-vignette.webp) |

