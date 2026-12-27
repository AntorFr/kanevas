//! Bodies drawn as a lit sphere — tellurique, verrouillée, glace, rocheux, lave, gazeuse — after the reference's
//! photographic engine (astres.py: `Disque`, `eclairer`, `halo`, `crateres`, `anneaux_calque`, the six `surf_*` and
//! `vignette`), on its gradient noise and in its (sRGB) space.
//!
//! The surface is a function of the point of the sphere in the body's frame (`Peintre::materiau`): what it is made of
//! there, before any light. A projector lights it: here the disc seen from the front (`rendre`), with the relief taken
//! from the slope of the height on the picture as the reference does; the same function can paint the faces of a cube
//! for a view that turns round the body. Several lights may shine on a body (`Lumiere`); the day and night of a locked
//! world and its air follow the first.
//!
//! Every key of the aspect keeps its meaning (AD-aspects-reliefs-1, AD-nuit-1): its neutral value draws the bytes of
//! the body without it, and the keys of `NOUVELLES` draw nothing from the seed.
use super::catalogue::Kind;
use super::utile::*;
use super::Ctx;
use serde_json::Value;
use wasm_bindgen::prelude::*;

#[cfg(test)]
#[path = "crateres_essais.rs"]
mod crateres_essais;

pub(super) type M3 = [[f32; 3]; 3];

/// Rotation matrix about the x axis, `a` in radians.
pub(super) fn rx(a: f32) -> M3 {
    let (s, c) = a.sin_cos();
    [[1.0, 0.0, 0.0], [0.0, c, -s], [0.0, s, c]]
}
/// Rotation matrix about the y axis, `a` in radians.
pub(super) fn ry(a: f32) -> M3 {
    let (s, c) = a.sin_cos();
    [[c, 0.0, s], [0.0, 1.0, 0.0], [-s, 0.0, c]]
}
/// Rotation matrix about the z axis, `a` in radians.
pub(super) fn rz(a: f32) -> M3 {
    let (s, c) = a.sin_cos();
    [[c, -s, 0.0], [s, c, 0.0], [0.0, 0.0, 1.0]]
}
/// Matrix product `a · b`.
pub(super) fn mm(a: &M3, b: &M3) -> M3 {
    core::array::from_fn(|i| core::array::from_fn(|j| a[i][0] * b[0][j] + a[i][1] * b[1][j] + a[i][2] * b[2][j]))
}
/// `v @ R` of the reference: a vector of the view in the body's frame.
pub(super) fn vers_corps(r: &M3, v: V3) -> V3 {
    core::array::from_fn(|j| v[0] * r[0][j] + v[1] * r[1][j] + v[2] * r[2][j])
}
/// `R @ v`: a vector of the body's frame in the view's.
pub(super) fn vers_vue(r: &M3, v: V3) -> V3 {
    [scal(r[0], v), scal(r[1], v), scal(r[2], v)]
}
fn croix(a: V3, b: V3) -> V3 {
    [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
}
fn colonne(r: &M3, j: usize) -> V3 {
    [r[0][j], r[1][j], r[2][j]]
}
fn longueur(v: V3) -> f32 {
    scal(v, v).sqrt()
}

/// A light on the body: its direction toward the light in the view's frame (x right, y up, z toward the viewer), and its
/// colour times its strength, in the reference's space.
#[derive(Clone, Copy)]
pub struct Lumiere {
    pub dir: V3,
    pub couleur: V3,
}

/// What the surface is at one point of the sphere, before it is lit.
#[derive(Clone, Copy, Default)]
struct Mat {
    /// Colour of the ground.
    sol: V3,
    /// Height of the ground, for the slope of the relief.
    relief: f32,
    /// Strength of the light's reflection on the ground (sea, ice).
    spec: f32,
    /// Cloud cover over the ground, its opacity included.
    nuage: f32,
    /// Light the surface gives by itself, day and night (lava).
    emission: V3,
    /// Light of the night side (cities, glow, lightning), weighted by how dark the point is.
    nuit: V3,
    /// Crystals: how much of the point is a facet, and that facet's tilt in the body's frame (it flashes when it turns
    /// the light toward the viewer).
    cristal: f32,
    facette: V3,
}

/// A storm system of `eclairs` (carte-allure): its centre on the sphere (body's frame), its angular size, its strength,
/// the cosine past which it is not looked for, and its flashes.
#[derive(Clone, Copy, Debug)]
pub(super) struct Orage {
    pub centre: V3,
    pub rayon: f32,
    pub force: f32,
    pub cos_bord: f32,
    /// Its flashes, a range of `Peintre::flashs`.
    pub flashs: (u32, u32),
}

/// A flash of a storm: where (on the sphere, body's frame), the angular radius of its core, its strength.
#[derive(Clone, Copy, Debug)]
pub(super) struct Flash {
    pub pos: V3,
    pub coeur: f32,
    pub force: f32,
}

/// A geyser's vent and its plume (carte-allure): where it opens (a point of the sphere, in the body's frame) and the way its
/// jet rises, how high and how wide its plume goes (in radii), and how dense it is.
#[derive(Clone, Copy, Debug)]
pub(super) struct Bouche {
    pub base: V3,
    pub dir: V3,
    pub haut: f32,
    pub larg: f32,
    pub force: f32,
}

/// A crater of the reference (astres.py `crateres`): its centre on the sphere, its radius (radians), its wear, and the
/// cosine past which a point is out of its reach.
#[derive(Clone)]
struct Cratere {
    c: V3,
    r: f32,
    usure: f32,
    portee: f32,
}

fn crateres(graine: u32, nombre: usize, rmin: f32, rmax: f32) -> Vec<Cratere> {
    let mut f = Flux(hache(graine ^ 0xc7a7_e5e5));
    let mut v: Vec<Cratere> = (0..nombre.min(2000))
        .map(|_| {
            let c = norme([normale(&mut f), normale(&mut f), normale(&mut f)]);
            let r = rmin * (rmax / rmin).powf(f.suivant().powf(2.2));
            let usure = f.entre(0.35, 1.0);
            Cratere { c, r, usure, portee: (r * 1.8).min(core::f32::consts::PI).cos() }
        })
        .collect();
    v.sort_by(|a, b| b.r.total_cmp(&a.r));
    v
}

/// The height the craters give a point: a bowl and a rim each, summed (negative in the bowls).
fn creux(liste: &[Cratere], b: V3) -> f32 {
    let mut h = 0.0f32;
    for k in liste {
        let d = scal(b, k.c);
        if d <= k.portee {
            continue;
        }
        h += profil(borne(d, -1.0, 1.0).acos() / k.r, k.r, k.usure);
    }
    h
}

/// A crater's height at `a` radii from its centre: the bowl, and the rim just past 1.
fn profil(a: f32, r: f32, usure: f32) -> f32 {
    let creuse = if a < 1.0 { (1.0 - a * a).max(0.0).powf(0.8) } else { 0.0 };
    let bord = (-((a - 1.0) / 0.3).powi(2)).exp() * 0.22;
    (bord - creuse * 0.7) * r * usure
}

/// The size from which the largest crater stops growing: a body like the Moon (`DEFAUT_TAILLE.lune` is 0.05).
const TAILLE_LUNE: f64 = 0.04;
/// The largest crater's radius at and above `TAILLE_LUNE` (radians: its share of the diameter).
const RAYON_LUNE: f32 = 0.07;
/// The cap of the largest crater on the smallest moons.
const RAYON_PLAFOND: f32 = 0.30;

/// The largest crater of a body from its `taille` on the map (AD-crateres-1): 0.07 from `TAILLE_LUNE` up, and when the
/// size is absent or not a positive number; `min(0.30, 0.07 · (0.04 / s)^0.9)` below. The law's only place.
#[wasm_bindgen]
pub fn rayon_max_crateres(taille: Option<f64>) -> f32 {
    match taille {
        Some(s) if s.is_finite() && s > 0.0 && s < TAILLE_LUNE => ((RAYON_LUNE as f64) * (TAILLE_LUNE / s).powf(0.9)).min(RAYON_PLAFOND as f64) as f32,
        _ => RAYON_LUNE,
    }
}

// The layer of small craters (AD-crateres-2): constants to be set on the sheet of `docs/maquettes/crateres.md`.
/// Octaves at most (AD-crateres-2 allows four; the sheet holds three within the time): a photograph pays them, a thumbnail one or none.
const OCTAVES_MAX: u32 = 3;
/// A crater whose cell is under this many pixels is lost between them: the octave is not drawn. 1.5 is AD-crateres-2's bound, and the one the sheet
/// holds within the 1.25 of time (1.0 costs 1.3).
const PIXELS_MIN: f32 = 1.5;
/// The chance a cell holds a crater, at density 1.
const CHANCE_CELLULE: f32 = 0.55;
/// A cell's crater radius, in cells.
const RAYON_CELLULE: (f32, f32) = (0.25, 0.45);
/// How far a crater of the layer reaches, in radii: past it the rim is under 2 % of the bowl's depth (1.8 on the list's craters). Set on the sheet: the layer's cost.
const PORTEE_RAYONS: f32 = 1.5;
/// The same, in cells, for the largest crater.
const PORTEE_CELLULE: f32 = PORTEE_RAYONS * RAYON_CELLULE.1;

/// How many octaves of the layer a drawing shows: from cells of `2 · rmin`, each half as wide, while a cell spans at least
/// `PIXELS_MIN` pixels of `pixel` (the angle one spans), at most `OCTAVES_MAX`.
fn octaves_detail(rmin: f32, pixel: f32) -> u32 {
    (0..OCTAVES_MAX).take_while(|o| 2.0 * rmin / (1u32 << o) as f32 >= PIXELS_MIN * pixel).count() as u32
}

/// The craters of the cellular layer at a point of the sphere (AD-crateres-2): the same bowl and rim as the list's, from a
/// grid of cells (the first `2 · rmin` across) holding one crater at most, drawn from a hash of the seed, the octave and
/// the cell. `densite` is the chance's share, 0 for none.
fn detail_crateres(graine: u32, rmin: f32, octaves: u32, densite: f32, b: V3) -> f32 {
    if octaves == 0 || densite <= 0.0 {
        return 0.0;
    }
    let mut h = 0.0f32;
    // `alea(c) < CHANCE_CELLULE * densite`, as a comparison of the 24 bits the hash gives.
    let seuil = (CHANCE_CELLULE * densite * 16_777_216.0).ceil() as u32;
    for o in 0..octaves {
        let cote = 2.0 * rmin / (1u32 << o) as f32;
        let q = [b[0] / cote, b[1] / cote, b[2] / cote];
        let base = [q[0].floor(), q[1].floor(), q[2].floor()];
        let go = hache(graine ^ 0xd3a7_c9b1u32.wrapping_mul(o + 1));
        // A neighbour's crater reaches `PORTEE_CELLULE` at most and its centre is 0.15 inside its own cell: from the other
        // side of this one it is out of reach, and its cell is not read (the sum is the same, only cheaper).
        let portee = |f: f32| (if f > PORTEE_CELLULE - 0.14 { 0 } else { -1 }, if f < 1.14 - PORTEE_CELLULE { 0 } else { 1 });
        let (fx, fy, fz) = (q[0] - base[0], q[1] - base[1], q[2] - base[2]);
        let (x0, x1) = portee(fx);
        let (y0, y1) = portee(fy);
        let (z0, z1) = portee(fz);
        for dx in x0..=x1 {
            let ix = base[0] as i32 + dx;
            let cx0 = hache(go ^ (ix as u32).wrapping_mul(0x9e37_79b1));
            for dy in y0..=y1 {
                let iy = base[1] as i32 + dy;
                let cy0 = hache(cx0 ^ (iy as u32).wrapping_mul(0x85eb_ca6b));
                for dz in z0..=z1 {
                    let iz = base[2] as i32 + dz;
                    let c = hache(cy0 ^ (iz as u32).wrapping_mul(0xc2b2_ae35));
                    if (c >> 8) >= seuil {
                        continue;
                    }
                    // The centre is drawn from one hash, ten bits an axis, inside the cell's middle 0.7.
                    let p = hache(c ^ 1);
                    let pos = |k: u32, i: i32| i as f32 + 0.15 + 0.7 * (((p >> (10 * k)) & 1023) as f32 / 1024.0);
                    // Farther than the longest reach on an axis, the rest is not computed.
                    let ex = q[0] - pos(0, ix);
                    if ex.abs() >= PORTEE_CELLULE {
                        continue;
                    }
                    let ey = q[1] - pos(1, iy);
                    if ex * ex + ey * ey >= PORTEE_CELLULE * PORTEE_CELLULE {
                        continue;
                    }
                    let ez = q[2] - pos(2, iz);
                    let d = (ex * ex + ey * ey + ez * ez).sqrt();
                    let r = RAYON_CELLULE.0 + (RAYON_CELLULE.1 - RAYON_CELLULE.0) * alea(hache(c ^ 4));
                    if d >= PORTEE_RAYONS * r {
                        continue;
                    }
                    h += profil(d / r, r * cote, 0.35 + 0.65 * alea(hache(c ^ 5)));
                }
            }
        }
    }
    h
}

/// A draw of the reference's `Reglages`: one per setting the body does not fix, from its seed and the setting's name.
pub(super) fn tirage(graine: u32, cle: &str, a: f32, b: f32) -> f32 {
    a + (b - a) * alea(hache(graine ^ crate::generation::hash32(cle)))
}

/// Piecewise linear lookup in `(x, y)` points of increasing `x`, held at both ends.
fn interp(x: f32, t: &[(f32, f32)]) -> f32 {
    if x <= t[0].0 {
        return t[0].1;
    }
    for w in t.windows(2) {
        if x <= w[1].0 {
            return lerp(w[0].1, w[1].1, (x - w[0].0) / (w[1].0 - w[0].0));
        }
    }
    t[t.len() - 1].1
}

/// Kanevas's `mer` (the share of the disc under the sea) to the reference's sea level: the table the atlas measured on
/// both engines (`TABLE_MER`), read backwards; 0 is no sea at all.
const MER: [(f32, f32); 12] = [
    (0.0, 0.0),
    (0.13, 0.3),
    (0.21, 0.35),
    (0.34, 0.4),
    (0.42, 0.45),
    (0.51, 0.5),
    (0.63, 0.55),
    (0.72, 0.6),
    (0.83, 0.65),
    (0.91, 0.7),
    (0.99, 0.75),
    (1.0, 0.8),
];
/// Kanevas's `nuages` to the reference's cover (`TABLE_NUAGES` read backwards); at 1 the veil hides the ground.
const NUAGES: [(f32, f32); 8] = [(0.0, 0.3), (0.02, 0.4), (0.08, 0.45), (0.28, 0.5), (0.51, 0.55), (0.69, 0.6), (0.89, 0.65), (1.0, 0.85)];
/// The dry land of the reference (`terre_aride`), from the shore to the summits.
const ARIDE: [(f32, &str); 4] = [(0.0, "#d8b98a"), (0.3, "#c08a52"), (0.6, "#9b5e36"), (1.0, "#6e4a3a")];
/// The rings of the reference (`anneaux`), from the inner edge out.
const ANNEAUX: [(f32, &str); 5] = [(0.0, "#8d7d66"), (0.3, "#cbb999"), (0.55, "#e6d8bd"), (0.75, "#b8a689"), (1.0, "#7e705c")];
/// The lava of the reference (`lave`).
const LAVE: [(f32, &str); 5] = [(0.0, "#2a0a04"), (0.3, "#8a1d06"), (0.6, "#e2560f"), (0.85, "#ffb13b"), (1.0, "#fff1b0")];
/// The lights of the cities (astres.py), warm; the glow of a living night, cold.
const VILLES: &str = "#ffb45e";
const LUEUR: V3 = [0.45, 0.92, 0.87];
/// The lightning of a storm: a pale blue-white.
const ECLAIR: V3 = [0.81, 0.88, 1.0];
/// The shine of a crystal's facet.
const ECLAT_CRISTAL: V3 = [0.92, 0.96, 1.0];
/// The white of fresh frost round a geyser's vent.
const GIVRE: V3 = [0.95, 0.97, 1.0];
/// The white of a plume's vapour (the 3D view's shader has the same).
const VAPEUR: V3 = [0.93, 0.96, 1.0];

fn stops(l: &[(f32, &str)]) -> Vec<(f32, V3)> {
    l.iter().map(|(t, c)| (*t, srgb_hex(c))).collect()
}

/// The ring of a body, when its aspect asks for one.
struct Anneau {
    ri: f32,
    ro: f32,
    inclinaison: f32,
    angle: f32,
    opacite: f32,
    couleurs: Vec<(f32, V3)>,
}

fn anneau_de(c: &Ctx, kind: Kind, g: &mut Flux) -> Option<Anneau> {
    let v = c.asp.get("anneau");
    // The former 28 % draw of a ring is made and dropped: the other draws of the seed do not move, and a ring
    // exists only when the aspect asks for it.
    if kind == Kind::Gazeuse && v.is_none() {
        let _ = g.suivant();
    }
    let on = match v {
        Some(Value::Bool(b)) => *b,
        Some(Value::Object(_)) => true,
        _ => false,
    };
    // Drawn in every case, so the other draws of the seed do not move with the ring.
    let ri = g.entre(1.3, 1.5);
    let lar = g.entre(0.45, 0.8);
    let ang = g.entre(-0.45, 0.1);
    if !on {
        return None;
    }
    let o = v.and_then(|x| x.as_object());
    let fl = |k: &str, d: f32| o.and_then(|m| m.get(k)).and_then(Value::as_f64).map_or(d, |x| x as f32);
    let colr = |k: &str| o.and_then(|m| m.get(k)).and_then(Value::as_str).and_then(hex).map(vers_srgb);
    let ri = borne(fl("interieur", ri), 1.1, 2.5);
    // Given colours make the reference's five bands from the light one and the dark one.
    let couleurs = match (colr("couleur"), colr("couleur2")) {
        (None, None) => stops(&ANNEAUX),
        (a, b) => {
            let clair = a.unwrap_or_else(|| srgb_hex("#e6d8bd"));
            let sombre = b.unwrap_or_else(|| mul(clair, 0.55));
            vec![(0.0, sombre), (0.3, melange(sombre, clair, 0.75)), (0.55, clair), (0.75, melange(sombre, clair, 0.6)), (1.0, mul(sombre, 0.9))]
        }
    };
    Some(Anneau {
        ri,
        ro: borne(fl("exterieur", ri + lar), ri + 0.1, 3.5),
        inclinaison: borne(fl("inclinaison", 0.38), 0.12, 1.2),
        angle: fl("angle", ang),
        opacite: borne(fl("opacite", 0.85), 0.0, 1.0),
        couleurs,
    })
}

/// How full the ring is at distance `r` from the centre (astres.py `densite_anneaux`): bands, soft edges, a division.
fn densite_anneau(g: &Gradient, an: &Anneau, r: f32) -> f32 {
    let u = (r - an.ri) / (an.ro - an.ri);
    if u <= 0.0 || u >= 1.0 {
        return 0.0;
    }
    let bandes = g.fbm([r * 9.0, 0.3, 0.7], 5, false) * 0.5 + 0.5;
    let profil = lisse(0.0, 0.06, u) * lisse(1.0, 0.9, u);
    let division = 1.0 - 0.92 * (-((u - 0.62) / 0.025).powi(2)).exp();
    borne(profil * division * (0.35 + 0.75 * bandes), 0.0, 1.0)
}

/// Everything a body's surface needs, drawn once: settings, palettes, craters.
#[derive(Clone)]
struct Peintre {
    kind: Kind,
    g: Gradient,
    cel: Bruit,
    /// The most octaves the side can show: finer ones would be lost between the pixels.
    oct: u32,
    pal: Vec<V3>,
    // tellurique
    freq: f32,
    mer: f32,
    ocean: Vec<(f32, V3)>,
    terre: Vec<(f32, V3)>,
    aride: Vec<(f32, V3)>,
    calotte: f32,
    calotte_force: f32,
    mers: f32,
    decalage: f32,
    // clouds (tellurique, and a locked world that asks for them)
    couverture: f32,
    opacite_nuages: f32,
    etire: f32,
    torsion: f32,
    // ground keys
    terre_seche: f32,
    canyons: f32,
    villes: f32,
    lueur: f32,
    force_lueur: f32,
    cristaux: f32,
    lave_k: f32,
    /// A lava world's activity (astres.py `activite`, default 1): how much of the crust glows.
    activite: f32,
    /// The storm systems of the lightning and their flashes (none without `eclairs`).
    orages: Vec<Orage>,
    flashs: Vec<Flash>,
    /// The angle a pixel spans at the centre of the disc, in radians.
    pixel: f32,
    geysers: f32,
    /// The vents of the geysers, in the body's frame (none without `geysers`).
    bouches: Vec<Bouche>,
    fissures: f32,
    couleur_fissures: Option<V3>,
    cratere_glace: f32,
    // verrouillée
    jour: Vec<(f32, V3)>,
    nuit: Vec<(f32, V3)>,
    l0: V3,
    // glace, rocheux, lave
    roche: Vec<(f32, V3)>,
    liste: Vec<Cratere>,
    profondeur: f32,
    /// The cellular layer of small craters: its seed, the radius under which the list stops, its octaves and its density.
    graine: u32,
    rmin: f32,
    octaves: u32,
    densite: f32,
    lave: Vec<(f32, V3)>,
    // gazeuse
    bandes: Vec<(f32, V3)>,
    etirement: f32,
    turbulence: f32,
    tempete: f32,
    tache: Option<(f32, f32, f32, f32, V3)>,
}

impl Peintre {
    /// The cellular layer's height at a point (0 when it draws nothing here).
    fn detail(&self, b: V3) -> f32 {
        detail_crateres(self.graine, self.rmin, self.octaves, self.densite, b)
    }

    fn o(&self, n: u32) -> u32 {
        n.min(self.oct)
    }

    /// The height of a telluric world: folded continents, stretched (astres.py `surf_tellurique`), and the walls that
    /// split its sea into basins when `mers` asks for several.
    fn hauteur_tellurique(&self, b: V3) -> f32 {
        let q = self.g.deforme(mul(b, self.freq), 0.55, 1.0, self.o(4));
        let h = borne((self.g.fbm(q, self.o(7), false) * 0.5) * 1.6 + 0.5, 0.0, 1.0);
        if self.mers > 1.0 {
            h + 0.3 * self.mur(b) + self.decalage
        } else {
            h
        }
    }

    /// Low walls along the borders of large cells: they split the water into basins.
    fn mur(&self, p: V3) -> f32 {
        let f = 0.9 + 0.3 * self.mers;
        let (f1, f2, _) = self.cel.cellules([p[0] * f + 31.0, p[1] * f, p[2] * f]);
        1.0 - lisse(0.0, 0.16, f2 - f1)
    }

    /// The cloud cover at a point: banks drawn along the parallels, folded (astres.py), stretched by `etirement`.
    fn nuages(&self, b: V3) -> f32 {
        if self.couverture <= 0.0 {
            return 0.0;
        }
        let e = self.etire;
        let p = [b[0] * 1.3 / e + 11.0, b[1] * 3.0 * e.min(1.0).sqrt(), b[2] * 1.3 / e];
        let q = self.g.deforme(p, 0.9 * self.torsion, 1.1, self.o(4));
        let c = self.g.fbm(mul(q, 1.8), self.o(6), false) * 0.5 + 0.5;
        let couv = self.couverture;
        lisse(1.0 - couv, 1.0 - couv + 0.28, c).powf(1.3) * 0.85 * self.opacite_nuages
    }

    /// Narrow dark lines (canyons): ridged noise thresholded high (astres.py `surf_rocheux`).
    fn canyon(&self, b: V3) -> f32 {
        lisse(0.8, 0.96, self.g.fbm([b[0] * 2.2 + 3.0, b[1] * 2.2, b[2] * 2.2], self.o(5), true)) * self.canyons
    }

    /// Crystals: fields of small facets where a broad noise rises, a share of the cells of a fine grid that grows with the
    /// value; each facet takes its own tilt from its cell, barely whiter than the ground, and flashes when lit at the
    /// angle that sends the light to the viewer (`calque_sous`, and the 3D view from the coverage).
    fn cristal(&self, p: V3) -> (f32, V3) {
        if self.cristaux <= 0.0 {
            return (0.0, [0.0; 3]);
        }
        let champ = lisse(0.48, 0.6, self.g.fbm([p[0] * 2.2 + 9.0, p[1] * 2.2, p[2] * 2.2], self.o(4), false) * 0.5 + 0.5);
        if champ <= 0.0 {
            return (0.0, [0.0; 3]);
        }
        // A facet is a whole cell of the grid, a flat polygon with its edges: the gap between the two nearest points.
        let (f1, f2, id) = self.cel.cellules([p[0] * 72.0 + 3.0, p[1] * 72.0, p[2] * 72.0 - 8.0]);
        if alea(hache(id ^ 0xc415)) >= 0.15 + 0.35 * self.cristaux {
            return (0.0, [0.0; 3]);
        }
        let h = hache(id ^ 0x7a3);
        let tilt = [alea(h) - 0.5, alea(hache(h)) - 0.5, alea(hache(hache(h))) - 0.5];
        (lisse(0.05, 0.16, f2 - f1) * champ * (0.4 + 0.6 * self.cristaux), tilt)
    }

    /// Lightning: storm systems scattered over the sphere, more as the value rises, each a cluster of flashes of uneven
    /// strength round its centre — a sharp core and a glow that lights the cloud round it, pale blue-white — over a faint
    /// sheen of the whole system; it is light of the night side, and only where there is cloud. A core is never drawn
    /// smaller than a pixel: it spreads its light instead.
    fn eclair(&self, b: V3, nuage: f32) -> V3 {
        if self.orages.is_empty() || nuage <= 0.04 {
            return [0.0; 3];
        }
        let nuee = || 0.35 + 1.3 * lisse(0.38, 0.72, self.g.fbm([b[0] * 28.0, b[1] * 28.0 + 5.0, b[2] * 28.0], 3, false) * 0.5 + 0.5);
        let mut v = 0.0f32;
        let mut texture = None;
        for o in &self.orages {
            let c = scal(b, o.centre);
            if c <= o.cos_bord {
                continue;
            }
            let n = *texture.get_or_insert_with(nuee);
            let a2 = 2.0 * (1.0 - c);
            let systeme = o.force * (-a2 / (o.rayon * o.rayon)).exp();
            v += 0.12 * systeme * systeme * n;
            for f in &self.flashs[o.flashs.0 as usize..o.flashs.1 as usize] {
                let a2 = 2.0 * (1.0 - scal(b, f.pos));
                let halo = 5.0 * f.coeur;
                if a2 > 9.0 * halo * halo {
                    continue;
                }
                let rc = f.coeur.max(0.9 * self.pixel);
                v += f.force * (6.0 * (f.coeur / rc).powi(2) * (-a2 / (rc * rc)).exp() + 0.45 * n * (-a2 / (halo * halo)).exp());
            }
        }
        mul(ECLAIR, (v - 0.01).max(0.0) * lisse(0.04, 0.3, nuage))
    }

    /// Fresh frost round the vents of the geysers: a bright patch at each, a faint one round the row.
    fn givre(&self, b: V3) -> f32 {
        let mut f = 0.0;
        for v in &self.bouches {
            let c = scal(b, v.base);
            if c > 0.97 {
                let a2 = 2.0 * (1.0 - c);
                f += 0.85 * (-a2 / (0.035f32 * 0.035)).exp() + 0.3 * (-a2 / (0.1f32 * 0.1)).exp();
            }
        }
        borne(f, 0.0, 1.0) * self.geysers.sqrt()
    }

    /// The cities and the glow of the night side, on the ground that carries them (`terre`, the share of land).
    fn lumieres(&self, b: V3, terre: f32, nuage: f32) -> V3 {
        let mut e = [0.0f32; 3];
        if terre <= 0.0 || self.force_lueur <= 0.0 {
            return e;
        }
        if self.villes > 0.0 {
            let v = lisse(0.62, 0.8, self.g.fbm([b[0] * 9.0 + 3.0, b[1] * 9.0, b[2] * 9.0], self.o(5), false) * 0.5 + 0.5);
            e = ajoute(e, mul(srgb_hex(VILLES), v * terre * (1.0 - 0.7 * nuage) * self.villes * self.force_lueur));
        }
        if self.lueur > 0.0 {
            let v = lisse(0.45, 0.75, self.g.fbm([b[0] * 5.0 + 8.0, b[1] * 5.0, b[2] * 5.0], self.o(5), false) * 0.5 + 0.5);
            e = ajoute(e, mul(LUEUR, v * terre * (1.0 - 0.6 * nuage) * self.lueur * 0.5 * self.force_lueur));
        }
        e
    }

    /// The surface at the point `b` of the sphere, in the body's frame.
    fn materiau(&self, b: V3) -> Mat {
        let g = &self.g;
        match self.kind {
            Kind::Tellurique => {
                let h = self.hauteur_tellurique(b);
                let mer = self.mer;
                let ocean = h < mer;
                let prof = borne((mer - h) / mer.max(1e-3) * 2.2, 0.0, 1.0);
                let terre_t = borne((h - mer) / (1.0 - mer).max(1e-3), 0.0, 1.0);
                let mut relief = 0.0;
                let mut col = if ocean {
                    degrade(&self.ocean, prof)
                } else {
                    let mut t = degrade(&self.terre, terre_t);
                    if self.terre_seche > 0.0 {
                        let humid = g.fbm([b[0] * 2.2 + 40.0, b[1] * 2.2, b[2] * 2.2], self.o(4), false) * 0.5 + 0.5;
                        let seuil = lerp(0.25, 1.05, self.terre_seche);
                        // The low shore stays green: the dry land starts a little above the sea, which it never touches.
                        let k = lisse(seuil, seuil - 0.25, humid) * lisse(0.0, 0.05, self.terre_seche) * lisse(0.02, 0.08, terre_t);
                        t = melange(t, degrade(&self.aride, terre_t), k);
                    }
                    t = mul(t, 1.0 + 0.12 * g.fbm(mul(b, 12.0), self.o(4), false));
                    if self.canyons > 0.0 {
                        let cn = self.canyon(b);
                        t = mul(t, 1.0 - 0.45 * cn);
                    }
                    relief += terre_t * 0.03;
                    t
                };
                let glace = if self.calotte_force > 0.0 {
                    let cal = self.calotte;
                    lisse(cal - 0.03, cal + 0.03, b[1].abs() + 0.12 * g.fbm(mul(b, 3.0), self.o(4), false)) * self.calotte_force
                } else {
                    0.0
                };
                col = melange(col, self.pal[6.min(self.pal.len() - 1)], glace);
                relief += glace * 0.004;
                let nuage = self.nuages(b);
                let terre = if ocean { 0.0 } else { 1.0 - glace };
                let nuit = ajoute(self.lumieres(b, terre, nuage), self.eclair(b, nuage));
                Mat { sol: col, relief, spec: if ocean { 1.0 - nuage } else { 0.0 }, nuage, emission: [0.0; 3], nuit, ..Mat::default() }
            }
            Kind::Verrouillee => {
                // The day side faces the star for ever: scorched, a living ring along the terminator, ice at night.
                let h = g.fbm(mul(b, 1.8), self.o(6), false) * 0.5 + 0.5;
                let gl = scal(b, self.l0);
                let jour = lisse(0.3, 0.5, gl);
                let nuit = lisse(-0.05, -0.3, gl);
                let crep = borne(1.0 - jour - nuit, 0.0, 1.0);
                let c_crep = mul(self.pal[2.min(self.pal.len() - 1)], 0.85 + 0.3 * h);
                let mut col = ajoute(ajoute(mul(degrade(&self.jour, h), jour), mul(degrade(&self.nuit, h), nuit)), mul(c_crep, crep));
                if self.terre_seche > 0.0 {
                    col = melange(col, degrade(&self.aride, h), self.terre_seche * 0.7);
                }
                let nuage = self.nuages(b);
                let lum = ajoute(self.lumieres(b, 1.0, nuage), self.eclair(b, nuage));
                Mat { sol: col, relief: h * 0.02, spec: 0.0, nuage, emission: [0.0; 3], nuit: lum, ..Mat::default() }
            }
            Kind::Glace => {
                let q = g.deforme(mul(b, 1.5), 0.4, 1.0, self.o(4));
                let h = g.fbm(q, self.o(6), false) * 0.5 + 0.5;
                let fis = g.fbm([b[0] * 2.5 + 7.0, b[1] * 2.5, b[2] * 2.5], self.o(5), true);
                let fissure = lisse(0.78, 0.95, fis) * self.fissures;
                let mut col = degrade(&self.roche, h * 1.1);
                col = match self.couleur_fissures {
                    // A given colour paints the cracks themselves, sharp, not their faint edges.
                    Some(teinte) => melange(col, teinte, lisse(0.8, 0.88, fis) * self.fissures * 0.95),
                    None => melange(col, mul(self.roche[0].1, 0.78), fissure * 0.75),
                };
                let mut relief = h * 0.02 - fissure * 0.006;
                if self.cratere_glace > 0.0 {
                    // Craters are relief only (AD-crateres-3): the light models the bowls, the ice keeps its colour.
                    let cr = creux(&self.liste, b) + self.detail(b);
                    relief += cr * 0.5 * self.cratere_glace;
                }
                if self.geysers > 0.0 {
                    let v = lisse(0.8, 0.95, g.fbm([b[0] * 6.0 + 4.0, b[1] * 6.0, b[2] * 6.0], self.o(4), false) * 0.5 + 0.5) * self.geysers;
                    col = melange(col, [1.0; 3], v);
                    col = melange(col, GIVRE, self.givre(b) * 0.75);
                }
                let (cristal, facette) = self.cristal(b);
                col = melange(col, ECLAT_CRISTAL, cristal * 0.07);
                Mat { sol: col, relief, spec: 0.25, nuage: 0.0, emission: [0.0; 3], nuit: [0.0; 3], cristal, facette }
            }
            Kind::Rocheux => {
                let base = g.fbm(mul(b, 1.8), self.o(6), false) * 0.5 + 0.5;
                let cr = (creux(&self.liste, b) + self.detail(b)) * self.profondeur;
                let t = base * 0.8 + 0.1 + 0.1 * g.fbm(mul(b, 10.0), self.o(4), false);
                let mut col = degrade(&self.roche, t);
                let relief = base * 0.015 + cr * 0.6 + 0.004 * g.fbm(mul(b, 16.0), self.o(4), false);
                if self.canyons > 0.0 {
                    // Dark cuts only: carved into the relief, one wall would face the star and brighten.
                    let cn = self.canyon(b);
                    col = mul(col, 1.0 - 0.4 * cn);
                }
                // Coloured cracks: only when a colour is given, as strong as `fissures` or 0.6.
                if let Some(teinte) = self.couleur_fissures {
                    let crev = g.fbm([b[0] * 3.5 + 2.0, b[1] * 3.5, b[2] * 3.5], self.o(4), true);
                    let force = if self.fissures > 0.0 { self.fissures } else { 0.6 };
                    col = melange(col, teinte, lisse(0.72, 0.9, crev) * force);
                }
                let mut emission = [0.0; 3];
                if self.lave_k > 0.0 {
                    let fis = g.fbm([b[0] * 3.0 + 2.0, b[1] * 3.0, b[2] * 3.0], self.o(5), true);
                    // More veins as the value rises, each one glowing (astres.py thresholds 0.82–0.97 at any value).
                    let seuil = lerp(0.88, 0.74, self.lave_k);
                    let k = lisse(seuil, seuil + 0.12, fis);
                    emission = mul(degrade(&self.lave, 0.45 + 0.55 * k), k * 1.6);
                    col = mul(col, 1.0 - 0.6 * k);
                }
                if self.geysers > 0.0 {
                    col = melange(col, GIVRE, self.givre(b) * 0.6);
                }
                let (cristal, facette) = self.cristal(b);
                col = melange(col, ECLAT_CRISTAL, cristal * 0.07);
                Mat { sol: col, relief, spec: 0.0, nuage: 0.0, emission, nuit: [0.0; 3], cristal, facette }
            }
            Kind::Lave => {
                let q = g.deforme(mul(b, 2.0), 0.5, 1.0, self.o(4));
                let croute = g.fbm(q, self.o(6), false) * 0.5 + 0.5;
                let fis = g.fbm(mul(q, 1.6), self.o(5), true);
                let k = borne(lisse(0.7, 0.95, fis) + lisse(0.42, 0.3, croute), 0.0, 1.0) * self.activite;
                let col = mul(degrade(&self.roche, croute), 1.0 - k);
                let chaud = match self.couleur_fissures {
                    Some(c) => mul(c, 0.4 + 0.6 * k),
                    None => degrade(&self.lave, 0.3 + 0.7 * k),
                };
                Mat { sol: col, relief: croute * 0.02, spec: 0.0, nuage: 0.0, emission: mul(chaud, k * 1.3), nuit: [0.0; 3], ..Mat::default() }
            }
            Kind::Gazeuse => {
                let q = g.deforme([b[0] * 1.2, b[1] * self.etirement, b[2] * 1.2], 0.35, 1.0, self.o(5));
                let turb = g.fbm(mul(q, 2.0), self.o(6), false);
                let t = b[1] * 0.5 + 0.5 + turb * self.turbulence;
                let mut col = degrade(&self.bandes, t);
                col = mul(col, 1.0 + 0.06 * g.fbm([b[0] * 6.0, b[1] * 30.0, b[2] * 6.0], self.o(4), false));
                if let Some((lon0, la0, ta, tb, c1)) = self.tache {
                    let lon = b[0].atan2(b[2]);
                    let la = borne(b[1], -1.0, 1.0).asin();
                    let mut dl = lon - lon0;
                    if dl > core::f32::consts::PI {
                        dl -= core::f32::consts::TAU;
                    } else if dl < -core::f32::consts::PI {
                        dl += core::f32::consts::TAU;
                    }
                    let rr = ((dl * la.cos() / ta).powi(2) + ((la - la0) / tb).powi(2)).sqrt();
                    let m = lisse(1.0, 0.55, rr);
                    if m > 0.0 {
                        let anneau = 0.5 + 0.5 * (rr * 14.0 + turb * 8.0).sin();
                        let oeil = melange(c1, ajoute(mul(c1, 1.3), [0.1; 3]), anneau);
                        col = melange(col, oeil, m * 0.92 * self.tempete);
                    }
                }
                Mat { sol: col, relief: 0.0, spec: 0.0, nuage: 0.0, emission: [0.0; 3], nuit: self.eclair(b, 1.0), ..Mat::default() }
            }
        }
    }
}

/// The thickness of the air and the light kept on the night side, by type (astres.py `ATMOSPHERES`, `eclairer`).
fn defauts(kind: Kind) -> (f32, f32) {
    match kind {
        Kind::Tellurique => (0.05, 0.015),
        Kind::Verrouillee => (0.035, 0.1),
        Kind::Glace => (0.03, 0.015),
        Kind::Rocheux => (0.03, 0.015),
        Kind::Lave => (0.04, 0.015),
        Kind::Gazeuse => (0.03, 0.01),
    }
}

/// The light of the aspect: `lumiere` (degrees, x to the right, y up), `elevation` toward the viewer, `lumiere_couleur`
/// at the reference's strength (astres.py `lumiere_de`: × 1.2).
pub fn lumiere_de(c: &Ctx) -> Lumiere {
    let a = c.f("lumiere", 135.0).to_radians();
    let el = borne(c.f("elevation", 0.5), 0.05, 1.2);
    Lumiere {
        dir: norme([a.cos() * el.cos(), a.sin() * el.cos(), el.sin()]),
        couleur: mul(vers_srgb(c.col("lumiere_couleur", [1.0, 0.96, 0.9])), 1.2),
    }
}

/// The picture of a body under its aspect's light: `cote²` RGBA bytes, straight alpha, transparent around the body and
/// its air.
pub fn rendre(c: &Ctx, kind: Kind) -> Vec<u8> {
    rendre_sous(c, kind, &[lumiere_de(c)])
}

/// The picture of a body under several lights (at least one); the first is the one its air and its locked day follow.
pub fn rendre_sous(c: &Ctx, kind: Kind, lumieres: &[Lumiere]) -> Vec<u8> {
    let cq = calque_sous(c, kind, lumieres, None);
    let mut sortie = vec![0u8; c.cote * c.cote * 4];
    for (i, ((prem, alpha), ajout)) in cq.prem.iter().zip(&cq.alpha).zip(&cq.ajout).enumerate() {
        // As the reference's thumbnails: the air's light sets the alpha where it is brighter than the body.
        let a = borne(alpha.max(ajout[0].max(ajout[1]).max(ajout[2]) * 1.4), 0.0, 1.0);
        if a > 0.0 {
            let droit = mul(ajoute(*prem, *ajout), 1.0 / a);
            sortie[i * 4] = finir(droit[0]);
            sortie[i * 4 + 1] = finir(droit[1]);
            sortie[i * 4 + 2] = finir(droit[2]);
            sortie[i * 4 + 3] = (a * 255.0 + 0.5) as u8;
        }
    }
    sortie
}

/// A body as the reference's `calque_sphere` gives it, before any finish: per pixel of the `cote²` square, its colour
/// times its cover (`prem`), its cover (`alpha`) and the light its air adds (`ajout`). A scene lays it over its sky as
/// `sky × (1 − alpha) + prem + ajout`.
pub struct Calque {
    pub prem: Vec<V3>,
    pub alpha: Vec<f32>,
    pub ajout: Vec<V3>,
}

/// A body made ready to be painted, whatever the projector (a picture, or the maps of the 3D view): its turn, its ring, its
/// surface and the settings of its light and air.
struct Prepare {
    /// The body's turn: from its frame to the view's (`vers_corps` goes back).
    r: M3,
    /// Its axis in the view: the ring lies in the plane it is normal to.
    axe: V3,
    anneau: Option<Anneau>,
    pe: Peintre,
    force_relief: f32,
    ambiant: f32,
    enveloppe: f32,
    halo: f32,
    halo_col: V3,
    epaisseur: f32,
    bord: f32,
    brume: Option<V3>,
    ciel: V3,
}

/// The storm systems of a body's lightning: from 4 to 40 over the whole sphere as `eclairs` rises, each placed, sized and
/// given its strength from the seed, with 5 to 14 flashes round its centre, one of them full; in the body's frame.
fn orages(c: &Ctx, eclairs: f32) -> (Vec<Orage>, Vec<Flash>) {
    let (mut orages, mut flashs) = (Vec::new(), Vec::new());
    if eclairs <= 0.0 {
        return (orages, flashs);
    }
    let nb = 4 + (eclairs * 36.0).round() as u32;
    for i in 0..nb {
        let h = hache(c.graine ^ 0x0a6e ^ i.wrapping_mul(0x85eb));
        let z = alea(h) * 2.0 - 1.0;
        let phi = alea(hache(h)) * core::f32::consts::TAU;
        let s = (1.0 - z * z).max(0.0).sqrt();
        let centre = [s * phi.cos(), z, s * phi.sin()];
        let rayon = 0.12 + 0.18 * alea(hache(h ^ 0x51));
        let e1 = norme(croix(centre, if z.abs() < 0.9 { [0.0, 1.0, 0.0] } else { [1.0, 0.0, 0.0] }));
        let e2 = croix(centre, e1);
        let debut = flashs.len() as u32;
        let m = 5 + (alea(hache(h ^ 0x77)) * 10.0) as u32;
        for j in 0..m {
            let hf = hache(h ^ 0x3b1 ^ j.wrapping_mul(0xc2b3));
            let (u, w) = ((alea(hf) - 0.5) * 1.4 * rayon, (alea(hache(hf)) - 0.5) * 1.4 * rayon);
            let k = if j == 0 { 1.0 } else { alea(hache(hf ^ 0x15)) };
            flashs.push(Flash {
                pos: norme(ajoute(centre, ajoute(mul(e1, u), mul(e2, w)))),
                coeur: 0.006 + 0.01 * alea(hache(hf ^ 0x2d)),
                force: k * k,
            });
        }
        orages.push(Orage {
            centre,
            rayon,
            force: 0.55 + 0.45 * alea(hache(h ^ 0x93)),
            cos_bord: 1.0 - 0.5 * (1.2 * rayon + 0.1) * (1.2 * rayon + 0.1),
            flashs: (debut, flashs.len() as u32),
        });
    }
    (orages, flashs)
}

/// The vents of a body's geysers: a row across an active region, which the picture's view shows near the limb on its lit
/// side (so its plumes stand lit against the sky there), each plume its height, width and density drawn from the seed; more vents and
/// taller plumes as `geysers` rises. In the body's frame: the 3D view turns them with it.
fn bouches(c: &Ctx, r: &M3, l0: V3, geysers: f32) -> Vec<Bouche> {
    if geysers <= 0.0 {
        return Vec::new();
    }
    let nb = 3 + (geysers * 5.0).round() as u32;
    let a = l0[1].atan2(l0[0]) + tirage(c.graine, "geysers", -1.1, 1.1);
    let centre = norme([a.cos(), a.sin(), 0.32]);
    let le_long = norme(croix(centre, [0.0, 0.0, 1.0]));
    let travers = croix(centre, le_long);
    let penche = tirage(c.graine, "geysers_rangee", -0.5, 0.5);
    let sens = norme(ajoute(mul(le_long, penche.cos()), mul(travers, penche.sin())));
    (0..nb)
        .map(|i| {
            let h = hache(c.graine as u32 ^ 0x6e75 ^ i.wrapping_mul(0x9e37));
            let s = (i as f32 / (nb - 1).max(1) as f32 - 0.5) * 0.75 + (alea(h) - 0.5) * 0.75 / nb as f32;
            let ecart = (alea(hache(h)) - 0.5) * 0.12;
            let v = norme(ajoute(ajoute(centre, mul(sens, s)), mul(croix(centre, sens), ecart)));
            // A jet leans a little off the vertical, its own way.
            let penche = (alea(hache(h ^ 0x4d9)) - 0.5) * 0.6;
            let dir = norme(ajoute(v, mul(sens, penche)));
            Bouche {
                base: vers_corps(r, v),
                dir: vers_corps(r, dir),
                haut: (0.14 + 0.18 * geysers) * (0.6 + 0.4 * alea(hache(h ^ 0x1a7))),
                larg: 0.028 + 0.016 * alea(hache(h ^ 0x2b1)),
                force: geysers.sqrt() * (0.6 + 0.4 * alea(hache(h ^ 0x3c5))),
            }
        })
        .collect()
}

/// Prepares a body under `l0`, its first light's direction, for a disc of `rpx` pixels when `rayon` is given, else of
/// `echelle` of its square (the detail drawn follows the pixels it is painted on).
fn preparer(c: &Ctx, kind: Kind, l0: V3, rayon: Option<f32>) -> (Prepare, f32) {
    let mut graine = Flux(c.graine);
    // The draws of the former orientation, kept so the ring's draws do not move.
    let _ = (graine.suivant(), graine.suivant());
    let anneau = anneau_de(c, kind, &mut graine);
    let echelle = if anneau.is_some() { c.f("echelle", 0.62).min(0.46) } else { borne(c.f("echelle", 0.78), 0.2, 0.95) };
    let rpx = rayon.unwrap_or(c.demi * echelle);

    // The body's turn (astres.py `Disque`): a tilt of the axis on the screen, a lean toward the viewer, a turn on itself.
    // A ring lies in the plane of the equator, so its angle and its opening set the axis.
    let tour = tirage(c.graine, "rotation", 0.0, core::f32::consts::TAU);
    let plus = c.f("inclinaison", 0.0).to_radians();
    let (penche, bascule) = match &anneau {
        Some(an) => (-an.angle, an.inclinaison),
        // A scene may lean a mother planet away from the viewer (`_bascule`, set by `scene` only, never an aspect's key).
        None => (
            tirage(c.graine, "inclinaison", 0.15, 0.5),
            c.asp.get("_bascule").and_then(Value::as_f64).map_or_else(|| tirage(c.graine, "bascule", 0.2, 0.5), |v| v as f32),
        ),
    };
    let r = mm(&mm(&rz(penche + plus), &rx(bascule)), &ry(tour));
    let axe = colonne(&r, 1);

    let pal: Vec<V3> = c.pal.iter().map(|v| vers_srgb(*v)).collect();
    let p = |i: usize| pal[i.min(pal.len() - 1)];
    let (epaisseur_def, nuit_def) = defauts(kind);
    let oct = (rpx.max(2.0).log2().floor() as u32).clamp(2, 8);
    let (orages, flashs) = if matches!(kind, Kind::Tellurique | Kind::Verrouillee | Kind::Gazeuse) { orages(c, borne(c.f("eclairs", 0.0), 0.0, 1.0)) } else { (Vec::new(), Vec::new()) };

    // The reference's palettes, from the body's: the atlas samples the reference's ones into these places.
    let mer = interp(borne(c.f("mer", 0.5), 0.0, 1.0), &MER);
    let ocean = vec![(0.25, p(1)), (1.0, p(0))];
    let terre = {
        // The shore, then the land at a quarter and three quarters of this world's heights, then its summits: where
        // the atlas read them (heights about normal, 0.489 ± 0.142, as the reference stretches them).
        let au = |q: f32| {
            let base = phi((mer - 0.489) / 0.142);
            let h = 0.489 + 0.142 * phi_inv((base + q * (1.0 - base)).min(0.9999));
            borne((h - mer) / (1.0 - mer).max(1e-3), 0.0, 1.0)
        };
        let bas = au(0.25).max(0.05);
        let haut = au(0.75).max(bas + 0.02);
        let sommets = au(0.95).max(haut + 0.02);
        vec![(0.0, p(2)), (0.04, p(3)), (bas, p(3)), (haut, p(4)), (sommets, p(5)), (1.0, p(5))]
    };
    let roche = match kind {
        Kind::Glace => vec![(0.0, p(3)), (0.35, p(2)), (0.65, p(1)), (1.0, p(0))],
        Kind::Rocheux => vec![(0.0, p(0)), (0.27, p(1)), (0.53, p(2)), (0.8, p(3))],
        Kind::Lave => vec![(0.2, p(0)), (0.6, p(1))],
        _ => vec![(0.0, p(0)), (1.0, p(pal.len() - 1))],
    };
    let lave = if kind == Kind::Lave {
        let (a, b) = (p(2), p(3));
        vec![(0.0, mul(a, 0.19)), (0.3, mul(a, 0.61)), (0.6, a), (0.85, b), (1.0, melange(b, [1.0; 3], 0.6))]
    } else {
        stops(&LAVE)
    };
    // The bands of a giant: a named palette of the reference keeps its regular stops (six colours and more), a short
    // list makes eleven irregular bands drawn from the seed (astres.py `palette(…, bandes=True)`).
    let bandes = if pal.len() >= 6 {
        pal.iter().enumerate().map(|(i, c)| (i as f32 / (pal.len() - 1) as f32, *c)).collect()
    } else {
        let mut f = Flux(hache(c.graine ^ 3));
        (0..11)
            .map(|i| {
                let cc = if f.suivant() > 0.35 { pal[i % pal.len()] } else { pal[((f.suivant() * pal.len() as f32) as usize).min(pal.len() - 1)] };
                let k = f.entre(0.86, 1.12);
                (i as f32 / 10.0, [borne(cc[0] * k, 0.0, 1.0), borne(cc[1] * k, 0.0, 1.0), borne(cc[2] * k, 0.0, 1.0)])
            })
            .collect()
    };

    let crateres_nombre = c.asp.get("crateres_nombre").and_then(Value::as_f64).map(|v| v.max(0.0) as usize);
    let cratere = borne(c.f("cratere", 0.0), 0.0, 1.0);
    // The largest crater follows the body's size on the map, the smallest of the list a sixth of it (AD-crateres-1).
    let rmax = rayon_max_crateres(c.taille);
    let rmin = rmax / 6.0;
    let liste = match kind {
        Kind::Rocheux => crateres(c.graine, crateres_nombre.unwrap_or((cratere * 220.0).round() as usize), rmin, rmax),
        Kind::Glace if c.f("cratere_glace", 0.0) > 0.0 => crateres(c.graine, crateres_nombre.unwrap_or(60), rmin, rmax),
        _ => Vec::new(),
    };
    let pixel = 1.0 / rpx.max(1.0);
    // The layer of small craters: as dense as the list is (a list of 220 or more fills it), none where the list has none.
    let densite = (liste.len() as f32 / 220.0).min(1.0) * if kind == Kind::Glace { borne(c.f("cratere_glace", 0.0), 0.0, 1.0) } else { 1.0 };
    let octaves = if densite > 0.0 { octaves_detail(rmin, pixel) } else { 0 };
    // With a count given, `cratere` says how deep they are; without, it already said how many.
    let profondeur = if crateres_nombre.is_some() { 0.4 + 0.75 * cratere } else { 1.0 };

    // The giant's storm: where the aspect puts it (its latitude, north up, toward the viewer), or the reference's.
    let face = vers_corps(&r, [0.0, 0.0, 1.0]);
    let lon_face = face[0].atan2(face[2]);
    let tempete = borne(c.f("tempete", 0.0), 0.0, 1.0);
    let tache = if kind == Kind::Gazeuse && tempete > 0.0 {
        Some(match c.asp.get("tache").and_then(Value::as_object) {
            Some(t) => {
                let fl = |k: &str, d: f32| t.get(k).and_then(Value::as_f64).map_or(d, |x| x as f32);
                let taille = borne(fl("taille", 0.12), 0.02, 0.4);
                let col = t.get("couleur").and_then(Value::as_str).and_then(hex).map_or(p(2), vers_srgb);
                // Its centre is the point of the face at that height (north up), a little toward the light.
                let lat = borne(fl("latitude", -0.3), -0.98, 0.98);
                let x0 = (1.0 - lat * lat).sqrt() * 0.35f32.sin() * if l0[0] < 0.0 { -1.0 } else { 1.0 };
                let v = vers_corps(&r, [x0, lat, (1.0 - x0 * x0 - lat * lat).max(0.0).sqrt()]);
                (v[0].atan2(v[2]), borne(v[1], -1.0, 1.0).asin(), 2.5 * taille, 1.08 * taille, col)
            }
            None => (
                lon_face + tirage(c.graine, "tache_longitude", -0.7, 0.1),
                tirage(c.graine, "tache_latitude", -0.45, -0.2),
                0.3,
                0.13,
                srgb_hex("#a8462a"),
            ),
        })
    } else {
        None
    };

    let couleur_nuages = c.asp.get("couleur_nuages").and_then(Value::as_str).and_then(hex).map(vers_srgb);
    let opacite_nuages = borne(c.f("opacite_nuages", 1.0), 0.0, 1.0);
    let etirement = borne(c.f("etirement", 1.0), 0.25, 4.0);
    let nuages_k = borne(c.f("nuages", 0.0), 0.0, 1.0);
    // A locked world draws no clouds unless the aspect asks for a look of them.
    let veut_nuages = match kind {
        Kind::Tellurique => nuages_k > 0.0,
        Kind::Verrouillee => nuages_k > 0.0 && (couleur_nuages.is_some() || opacite_nuages < 1.0 || etirement != 1.0),
        _ => false,
    };
    let calottes = c.f("calottes", 0.0);
    let lumieres_ok = matches!(kind, Kind::Tellurique | Kind::Verrouillee);
    let mut pe = Peintre {
        kind,
        g: Gradient::new(c.graine),
        cel: c.bruit,
        oct,
        pal: pal.clone(),
        freq: tirage(c.graine, "frequence", 1.3, 2.0),
        mer: if c.f("mer", 0.5) <= 0.0 { 0.0 } else { mer },
        ocean,
        terre,
        aride: stops(&ARIDE),
        calotte: 0.97 - 0.28 * borne(calottes, 0.0, 1.5),
        calotte_force: lisse(0.0, 0.04, calottes),
        mers: c.f("mers", 1.0).round().max(1.0),
        decalage: 0.0,
        couverture: if veut_nuages { interp(nuages_k, &NUAGES) } else { 0.0 },
        opacite_nuages,
        etire: etirement,
        torsion: borne(c.f("turbulence", 1.0), 0.0, 2.0),
        terre_seche: borne(c.f("terre_seche", 0.0), 0.0, 1.0),
        canyons: borne(c.f("canyons", 0.0), 0.0, 1.0),
        villes: if lumieres_ok { borne(c.f("villes", 0.0), 0.0, 1.0) } else { 0.0 },
        lueur: if lumieres_ok { borne(c.f("lueur", 0.0), 0.0, 1.0) } else { 0.0 },
        force_lueur: borne(c.f("force_lueur", 1.0), 0.0, 2.0),
        cristaux: borne(c.f("cristaux", 0.0), 0.0, 1.0),
        lave_k: borne(c.f("lave", 0.0), 0.0, 1.0),
        activite: borne(c.f("activite", 1.0), 0.0, 1.0),
        orages,
        flashs,
        pixel,
        geysers: borne(c.f("geysers", 0.0), 0.0, 1.0),
        bouches: if matches!(kind, Kind::Glace | Kind::Rocheux) { bouches(c, &r, l0, borne(c.f("geysers", 0.0), 0.0, 1.0)) } else { Vec::new() },
        fissures: borne(c.f("fissures", 0.0), 0.0, 1.0),
        couleur_fissures: c.asp.get("couleur_fissures").and_then(Value::as_str).and_then(hex).map(vers_srgb),
        cratere_glace: borne(c.f("cratere_glace", 0.0), 0.0, 1.0),
        jour: vec![(0.3, p(1)), (0.7, p(0))],
        nuit: vec![(0.3, p(3)), (0.7, p(4))],
        l0: vers_corps(&r, l0),
        roche,
        liste,
        profondeur,
        graine: c.graine,
        rmin,
        octaves,
        densite,
        lave,
        bandes,
        etirement: 5.0 * etirement,
        turbulence: 0.035 * (c.f("bandes", 0.8) / 0.8) * borne(c.f("turbulence", 1.0), 0.0, 2.0),
        tempete,
        tache,
    };
    // Several seas: the land sinks by an offset found on a grid of the visible disc so the walls take no water share
    // (the same sea level as with one sea, whatever the seed): bisection on the share below the level.
    if kind == Kind::Tellurique && pe.mers > 1.0 && pe.mer > 0.0 {
        let mut seul = pe.clone();
        seul.mers = 1.0;
        let gr = 36;
        let mut pts: Vec<(f32, f32)> = Vec::new();
        for j in 0..gr {
            for i in 0..gr {
                let (x, y) = ((i as f32 + 0.5) / gr as f32 * 2.0 - 1.0, (j as f32 + 0.5) / gr as f32 * 2.0 - 1.0);
                if x * x + y * y >= 1.0 {
                    continue;
                }
                let b = vers_corps(&r, [x, y, (1.0 - x * x - y * y).sqrt()]);
                pts.push((seul.hauteur_tellurique(b), pe.mur(b)));
            }
        }
        let cible = pts.iter().filter(|(h, _)| *h < pe.mer).count();
        let (mut lo, mut hi) = (-0.6f32, 0.6f32);
        for _ in 0..16 {
            let mid = 0.5 * (lo + hi);
            let k = pts.iter().filter(|(h, m)| *h + 0.3 * m + mid < pe.mer).count();
            if k > cible {
                lo = mid
            } else {
                hi = mid
            }
        }
        pe.decalage = 0.5 * (lo + hi);
    }

    // Light and air.
    let force_relief = match kind {
        Kind::Tellurique => c.f("relief", 0.6) / 0.6,
        Kind::Rocheux => c.f("relief", 0.8) * 1.5,
        _ => c.f("relief", 0.5) / 0.5,
    }
    .max(0.0);
    let ambiant = nuit_def * borne(c.f("ombre", 0.05), 0.0, 0.5) / 0.05;
    let enveloppe = 0.04 * borne(c.f("terminateur", 0.12), 0.01, 0.6) / 0.12;
    let halo = borne(c.f("halo", 0.0), 0.0, 2.0) / 0.7;
    let halo_col = vers_srgb(c.col("halo_couleur", [0.5, 0.7, 1.0]));
    let epaisseur = epaisseur_def * (c.f("atmosphere_epaisseur", 0.5) / 0.5).max(0.05);
    let bord = borne(c.f("bord", 0.5), 0.0, 2.0) / 0.5;
    let brume = c.asp.get("brume").and_then(Value::as_str).and_then(hex).map(vers_srgb);
    let ciel = couleur_nuages.unwrap_or_else(|| srgb_hex("#f4f6f8"));
    let pr = Prepare { r, axe, anneau, pe, force_relief, ambiant, enveloppe, halo, halo_col, epaisseur, bord, brume, ciel };
    (pr, rpx)
}

/// `Calque` of a body under its lights, centred in its square; `rayon`, in pixels, sets its disc's radius in place of
/// `echelle` (a scene places a body at the reference's sizes, ringed or not).
/// A plume as a picture sees it: its vent and its axis in the view's frame, the inverse of its axis's projected length
/// squared, how much thicker it looks for the slant of its axis, and the box of the picture it can touch.
struct Panache {
    base: V3,
    axe: V3,
    inv_l2: f32,
    incl: f32,
    larg: f32,
    force: f32,
    boite: [f32; 4],
}

impl Panache {
    fn new(r: &M3, b: &Bouche, rpx: f32) -> Self {
        let base = vers_vue(r, b.base);
        let axe = mul(vers_vue(r, b.dir), b.haut);
        let l2 = axe[0] * axe[0] + axe[1] * axe[1];
        let sin = (l2.sqrt() / b.haut).clamp(0.35, 1.0);
        let marge = 8.0 * (b.larg * 2.3).max(0.7 / rpx);
        let haut = ajoute(base, axe);
        Panache {
            base,
            axe,
            inv_l2: 1.0 / l2.max(1e-6),
            incl: 1.0 / sin,
            larg: b.larg,
            force: b.force,
            boite: [base[0].min(haut[0]) - marge, base[1].min(haut[1]) - marge, base[0].max(haut[0]) + marge, base[1].max(haut[1]) + marge],
        }
    }
}

/// The layer of a body drawn under the lights of a scene: `rayon` is its radius in pixels when it sits in a larger image
/// (`None` for a body that fills its own square). `lumieres` is never empty: the first one is the main light.
pub fn calque_sous(c: &Ctx, kind: Kind, lumieres: &[Lumiere], rayon: Option<f32>) -> Calque {
    let n = c.cote;
    let l0 = lumieres[0].dir;
    let (pr, rpx) = preparer(c, kind, l0, rayon);
    let Prepare { r, axe, anneau, pe, force_relief, ambiant, enveloppe, halo, halo_col, epaisseur, bord, brume, ciel } = pr;
    let lxy = (l0[0] * l0[0] + l0[1] * l0[1]).sqrt().max(1e-6);

    // The ring's shadow on the body, for one light (astres.py `surf_gazeuse`).
    let ombre_anneau = |nv: V3, l: V3| -> f32 {
        let Some(an) = &anneau else { return 1.0 };
        let la = scal(l, axe);
        if la.abs() < 1e-4 {
            return 1.0;
        }
        let t = -scal(nv, axe) / la;
        if t <= 0.0 {
            return 1.0;
        }
        let h = ajoute(nv, mul(l, t));
        1.0 - 0.85 * densite_anneau(&pe.g, an, longueur(h)) * (an.opacite / 0.85).min(1.0)
    };

    // Rows of the surface, three at a time: the slope of the relief needs the row above and the row below.
    let marge = 1.0 + 1.5 / rpx;
    let point = |x: usize, y: usize| -> (f32, f32) { ((x as f32 + 0.5 - c.demi) / rpx, -(y as f32 + 0.5 - c.demi) / rpx) };
    let rangee = |y: usize| -> Vec<Option<Mat>> {
        (0..n)
            .map(|x| {
                let (sx, sy) = point(x, y);
                let d2 = sx * sx + sy * sy;
                if d2 >= marge * marge {
                    return None;
                }
                let nv = norme([sx, sy, (1.0 - d2).max(0.0).sqrt()]);
                Some(pe.materiau(vers_corps(&r, nv)))
            })
            .collect()
    };
    let haut = |m: &Option<Mat>| m.map_or(0.0, |m| m.relief);

    let panaches: Vec<Panache> = pe.bouches.iter().map(|b| Panache::new(&r, b, rpx)).collect();
    let mut cq = Calque { prem: vec![[0.0; 3]; n * n], alpha: vec![0.0; n * n], ajout: vec![[0.0; 3]; n * n] };
    let mut fenetre: [Vec<Option<Mat>>; 3] = [vec![None; n], rangee(0), if n > 1 { rangee(1) } else { vec![None; n] }];
    for y in 0..n {
        if y > 0 {
            fenetre.rotate_left(1);
            fenetre[2] = if y + 1 < n { rangee(y + 1) } else { vec![None; n] };
        }
        for x in 0..n {
            let (sx, sy) = point(x, y);
            let d = (sx * sx + sy * sy).sqrt();
            let mut prem = [0.0f32; 3];
            let mut alpha = borne((1.0 - d) * rpx + 0.5, 0.0, 1.0);
            let zs = (1.0 - d * d).max(0.0).sqrt();
            if let Some(m) = fenetre[1][x] {
                let nv = norme([sx, sy, zs]);
                // Relief: the slope of the height on the picture bends the normal (astres.py `eclairer`).
                let mut nr = nv;
                if force_relief > 0.0 {
                    let droite = if x + 1 < n { haut(&fenetre[1][x + 1]) } else { m.relief };
                    let gauche = if x > 0 { haut(&fenetre[1][x - 1]) } else { m.relief };
                    let (gx, gy) = ((droite - gauche) * 0.5, (haut(&fenetre[0][x]) - haut(&fenetre[2][x])) * 0.5);
                    let k = force_relief * rpx * lisse(0.0, 0.15, nv[2]);
                    nr = norme([nv[0] - gx * k, nv[1] - gy * k, nv[2]]);
                }
                let ombre_nuage = 1.0 - 0.35 * m.nuage;
                let (mut sol, mut haut_ciel) = (mul(m.sol, ambiant), mul(ciel, ambiant));
                let mut ndl_max = -1.0f32;
                // A crystal's facet: the surface's normal turned by the facet's own tilt.
                let facette = if m.cristal > 0.0 { Some(norme(ajoute(nr, mul(vers_vue(&r, m.facette), 0.8)))) } else { None };
                for l in lumieres {
                    let ndl = scal(nr, l.dir);
                    ndl_max = ndl_max.max(ndl);
                    let ombre = ombre_anneau(nv, l.dir);
                    let diff = borne((ndl + enveloppe) / (1.0 + enveloppe), 0.0, 1.0).powf(0.9) * ombre;
                    sol = ajoute(sol, produit(mul(m.sol, diff * ombre_nuage), l.couleur));
                    let hv = norme(ajoute(l.dir, [0.0, 0.0, 1.0]));
                    if m.spec > 0.0 {
                        let s = borne(scal(nr, hv), 0.0, 1.0).powi(120) * m.spec * diff * ombre_nuage;
                        sol = ajoute(sol, mul(l.couleur, s * 0.45));
                    }
                    // It flashes only when it sends this light to the viewer.
                    if let Some(nf) = facette {
                        let g = borne(scal(nf, hv), 0.0, 1.0).powi(60) * 3.0 + borne(scal(nr, hv), 0.0, 1.0).powi(8) * 0.12;
                        sol = ajoute(sol, mul(produit(l.couleur, ECLAT_CRISTAL), g * m.cristal * diff * ombre_nuage));
                    }
                    if m.nuage > 0.0 {
                        let dn = borne((scal(nv, l.dir) + enveloppe) / (1.0 + enveloppe), 0.0, 1.0).powf(0.9) * ombre;
                        haut_ciel = ajoute(haut_ciel, produit(mul(ciel, dn), l.couleur));
                    }
                }
                let mut col = ajoute(melange(sol, haut_ciel, m.nuage), m.emission);
                // The night's lights, dimmed at the limb where they are seen through the most air.
                let sombre = lisse(0.05, -0.15, ndl_max) * lisse(0.1, 0.6, zs);
                if sombre > 0.0 {
                    col = ajoute(col, mul(m.nuit, sombre));
                }
                // The haze of a world: a veil of the `brume` colour, thicker toward the limb, on the lit side.
                if let Some(bc) = brume {
                    let k = (0.25 + 0.75 * (1.0 - nv[2]).powf(1.5)) * 0.4 * lisse(-0.35, 0.55, scal(nv, l0));
                    col = melange(col, bc, k);
                }
                prem = mul(col, alpha);
            } else {
                alpha = 0.0;
            }
            // The ring: in the plane of the equator, in front of the body or beside it (astres.py `anneaux_calque`).
            if let Some(an) = &anneau {
                if axe[2].abs() > 1e-3 {
                    let z = -(axe[0] * sx + axe[1] * sy) / axe[2];
                    let pt = [sx, sy, z];
                    let rr = longueur(pt);
                    if rr > an.ri && rr < an.ro && (d >= 1.0 || z > zs) {
                        let dens = densite_anneau(&pe.g, an, rr);
                        let u = borne((rr - an.ri) / (an.ro - an.ri), 0.0, 1.0);
                        let mut lum = [0.0f32; 3];
                        for l in lumieres {
                            let pl = scal(pt, l.dir);
                            let perp = longueur(ajoute(pt, mul(l.dir, -pl)));
                            let ombre = if pl < 0.0 { 1.0 - lisse(1.0 - 1.0 / rpx, 1.0 + 1.0 / rpx, perp) } else { 0.0 };
                            let eclat = (0.25 + 0.85 * scal(axe, l.dir).abs()) * (1.0 - 0.92 * ombre);
                            lum = ajoute(lum, mul(l.couleur, eclat));
                        }
                        let col = produit(degrade(&an.couleurs, u), lum);
                        let ra = borne(dens * an.opacite / 0.85 * 0.95, 0.0, 1.0);
                        prem = ajoute(mul(prem, 1.0 - ra), mul(col, ra));
                        alpha = alpha * (1.0 - ra) + ra;
                    }
                }
            }
            // The air: a glow of the lit limb, inside the disc and around it (astres.py `halo`), fading before the edge.
            let mut ajout = [0.0f32; 3];
            if halo > 0.0 {
                let eclaire = lisse(-0.45, 0.7, (sx * l0[0] + sy * l0[1]) / d.max(1e-6) / lxy);
                let dehors = if d >= 1.0 { (-(d - 1.0) / epaisseur).exp() } else { 0.0 };
                let dedans = if d < 1.0 { (1.0 - zs).powi(4) * 0.9 * bord } else { 0.0 };
                let bord_image = (x as f32 + 0.5 - c.demi).abs().max((y as f32 + 0.5 - c.demi).abs()) / c.demi;
                ajout = mul(halo_col, (dehors + dedans) * eclaire * halo * (1.0 - lisse(0.93, 0.99, bord_image)));
            }
            // Geysers: each plume a column of vapour rising from its vent, widening and fading as it rises, seen in front
            // of the body or beside it but never through it, lit by the stars it is not hidden from (brightest against
            // the light), on a faint ambient.
            for (ip, pl) in panaches.iter().enumerate() {
                if sx < pl.boite[0] || sx > pl.boite[2] || sy < pl.boite[1] || sy > pl.boite[3] {
                    continue;
                }
                let t = borne(((sx - pl.base[0]) * pl.axe[0] + (sy - pl.base[1]) * pl.axe[1]) * pl.inv_l2, 0.0, 1.0);
                let pt = ajoute(pl.base, mul(pl.axe, t));
                if d < 1.0 && pt[2] < 0.0 {
                    continue;
                }
                let w_base = pl.larg * 0.45;
                let w = (pl.larg * (0.45 + 2.0 * t)).max(0.7 / rpx);
                let (dx, dy) = (sx - pt[0], sy - pt[1]);
                let r2 = (dx * dx + dy * dy) / (w * w);
                let profil = (-r2).exp() + 0.12 * (-r2 / 9.0).exp();
                if profil < 1e-3 {
                    continue;
                }
                // Filaments along the jet: a noise stretched along its axis, its own for each plume.
                let cote = (dx * pl.axe[1] - dy * pl.axe[0]) * pl.inv_l2.sqrt() / w;
                let fil = pe.g.fbm([t * 2.5 + ip as f32 * 7.3, cote * 0.9, ip as f32 * 3.1 + 11.0], 4, false) * 0.5 + 0.5;
                let tex = 0.45 + 1.1 * lisse(0.3, 0.72, fil);
                let monte = (1.0 - t).powf(1.4) * (0.55 + 0.45 * lisse(0.0, 0.15, t));
                let tau = 2.6 * pl.force * monte * (w_base / w).min(1.0).powf(0.6) * profil * tex * pl.incl;
                if tau < 1e-4 {
                    continue;
                }
                let mut lum = mul(VAPEUR, ambiant * 0.5);
                for l in lumieres {
                    let b = scal(pt, l.dir);
                    let perp = (scal(pt, pt) - b * b).max(0.0).sqrt();
                    let cache = if b < 0.0 { 1.0 - lisse(0.97, 1.03, perp) } else { 0.0 };
                    let cos_t = -l.dir[2];
                    let hg = 0.64 / (1.36 - 1.2 * cos_t).powf(1.5);
                    lum = ajoute(lum, produit(mul(VAPEUR, (1.0 - cache) * (0.8 + 0.4 * hg)), l.couleur));
                }
                let bord_image = (x as f32 + 0.5 - c.demi).abs().max((y as f32 + 0.5 - c.demi).abs()) / c.demi;
                let a = (1.0 - (-tau).exp()) * (1.0 - lisse(0.9, 0.99, bord_image));
                prem = ajoute(mul(lum, a), mul(prem, 1.0 - a));
                alpha = a + alpha * (1.0 - a);
            }
            cq.prem[y * n + x] = prem;
            cq.alpha[y * n + x] = alpha;
            cq.ajout[y * n + x] = ajout;
        }
    }
    cq
}

/// The standard normal distribution function (Abramowitz–Stegun 7.1.26 for the error function).
fn phi(x: f32) -> f32 {
    let z = x.abs() / core::f32::consts::SQRT_2;
    let t = 1.0 / (1.0 + 0.327_591_1 * z);
    let erf = 1.0 - (((((1.061_405_4 * t - 1.453_152_1) * t) + 1.421_413_8) * t - 0.284_496_74) * t + 0.254_829_6) * t * (-z * z).exp();
    0.5 * (1.0 + if x < 0.0 { -erf } else { erf })
}

/// Its inverse, by bisection (a few points per body).
fn phi_inv(p: f32) -> f32 {
    let (mut lo, mut hi) = (-6.0f32, 6.0f32);
    for _ in 0..40 {
        let mid = 0.5 * (lo + hi);
        if phi(mid) < p {
            lo = mid
        } else {
            hi = mid
        }
    }
    0.5 * (lo + hi)
}

/// The side of a cube map of the 3D view: from 16 to 1024 texels.
pub const COTE_CUBE_MIN: usize = 16;
/// See `COTE_CUBE_MIN`.
pub const COTE_CUBE_MAX: usize = 1024;
/// How many samples of the ring, from its inner edge to its outer one, the 3D view reads.
pub const ECHANTILLONS_ANNEAU: usize = 1024;

/// The direction of the texel `(sc, tc)` (each in [−1, 1], `tc` down the face) of the face `face` of a cube map, in WebGL's
/// order (+X, −X, +Y, −Y, +Z, −Z) and orientation.
pub fn direction_cube(face: usize, sc: f32, tc: f32) -> V3 {
    match face {
        0 => [1.0, -tc, -sc],
        1 => [-1.0, -tc, sc],
        2 => [sc, 1.0, tc],
        3 => [sc, -1.0, -tc],
        4 => [sc, -tc, 1.0],
        _ => [-sc, -tc, -1.0],
    }
}

/// A slope of the relief, a few units at most, in one byte that keeps the gentle slopes: the square root of its share of 4.
fn octet_pente(t: f32) -> u8 {
    let e = t.signum() * (t.abs().min(4.0) / 4.0).sqrt();
    ((0.5 + 0.5 * e) * 255.0).round() as u8
}

/// A light of up to 4 in one byte that keeps the faint ones: the square root of its share of 4.
fn octet_lumiere(v: f32) -> u8 {
    ((v.clamp(0.0, 4.0) / 4.0).sqrt() * 255.0).round() as u8
}

/// The maps of a body for the 3D view, as one surface of the sphere a projector turns and lights at will: four cube maps
/// of side `n` in the body's frame, each six faces of `n²` RGBA texels in WebGL's order, then the ring's `ECHANTILLONS_ANNEAU`
/// RGBA samples (its colour, and how full it is), and what the projector needs to light it as `calque_sous` lights a
/// picture (`parametres`, with the plumes of its geysers in the body's frame). The maps: the ground's colour and its shine;
/// the slope of the relief (`octet_pente`, the gradient of its height along the surface times the relief's strength, in the
/// body's frame) and the clouds' cover; the light the surface gives (`octet_lumiere`) and how much of it is crystal facets;
/// the light of its night side. The surface is the picture's (`Peintre::materiau`),
/// prepared for a disc whose pixels are the texels', so its detail is what the side can show.
pub fn cartes_sous(c: &Ctx, kind: Kind, lumiere: &Lumiere, n: usize) -> (Vec<u8>, Value) {
    let l0 = lumiere.dir;
    // A face spans a quarter turn: a texel at its middle is as wide as a pixel at the middle of a disc of 2n/π pixels.
    let (pr, _) = preparer(c, kind, l0, Some(2.0 * n as f32 / core::f32::consts::PI));
    let m = n + 2;
    let pas = 2.0 / n as f32;
    let coord = |i: usize| (i as f32 - 0.5) * pas - 1.0;
    let mut octets = vec![0u8; 4 * 6 * n * n * 4 + ECHANTILLONS_ANNEAU * 4];
    let carte = |k: usize, face: usize, x: usize, y: usize| ((k * 6 + face) * n * n + y * n + x) * 4;
    for face in 0..6 {
        // The face and a border of one texel into its neighbours: the slope at the edge needs the texels beyond it.
        let dirs: Vec<V3> = (0..m * m).map(|i| norme(direction_cube(face, coord(i % m), coord(i / m)))).collect();
        let mats: Vec<Mat> = dirs.iter().map(|d| pr.pe.materiau(*d)).collect();
        for y in 0..n {
            for x in 0..n {
                let i = (y + 1) * m + x + 1;
                let (d, mat) = (dirs[i], mats[i]);
                // The gradient of the height along the surface, from the texels on either side: the vector of the tangent
                // plane whose products with the two chords are the two differences of height.
                let (tx, ty) = (ajoute(dirs[i + 1], mul(dirs[i - 1], -1.0)), ajoute(dirs[i + m], mul(dirs[i - m], -1.0)));
                let (hx, hy) = (mats[i + 1].relief - mats[i - 1].relief, mats[i + m].relief - mats[i - m].relief);
                let (a, b, cc) = (scal(tx, tx), scal(tx, ty), scal(ty, ty));
                let det = a * cc - b * b;
                let pente = if det.abs() > 1e-12 && pr.force_relief > 0.0 {
                    let (u, v) = ((hx * cc - hy * b) / det, (hy * a - hx * b) / det);
                    let g = ajoute(mul(tx, u), mul(ty, v));
                    mul(ajoute(g, mul(d, -scal(g, d))), pr.force_relief)
                } else {
                    [0.0; 3]
                };
                let j = carte(0, face, x, y);
                for k in 0..3 {
                    octets[j + k] = (borne(mat.sol[k], 0.0, 1.0) * 255.0).round() as u8;
                }
                octets[j + 3] = (borne(mat.spec, 0.0, 1.0) * 255.0).round() as u8;
                let j = carte(1, face, x, y);
                for k in 0..3 {
                    octets[j + k] = octet_pente(pente[k]);
                }
                octets[j + 3] = (borne(mat.nuage, 0.0, 1.0) * 255.0).round() as u8;
                let j = carte(2, face, x, y);
                for k in 0..3 {
                    octets[j + k] = octet_lumiere(mat.emission[k]);
                }
                octets[j + 3] = (borne(mat.cristal, 0.0, 1.0) * 255.0).round() as u8;
                let j = carte(3, face, x, y);
                for k in 0..3 {
                    octets[j + k] = octet_lumiere(mat.nuit[k]);
                }
                octets[j + 3] = 255;
            }
        }
    }
    let base = 4 * 6 * n * n * 4;
    if let Some(an) = &pr.anneau {
        for i in 0..ECHANTILLONS_ANNEAU {
            let u = (i as f32 + 0.5) / ECHANTILLONS_ANNEAU as f32;
            let col = degrade(&an.couleurs, u);
            let dens = densite_anneau(&pr.pe.g, an, an.ri + u * (an.ro - an.ri));
            let j = base + i * 4;
            for k in 0..3 {
                octets[j + k] = (borne(col[k], 0.0, 1.0) * 255.0).round() as u8;
            }
            octets[j + 3] = (dens * 255.0).round() as u8;
        }
    }
    let v3 = |v: V3| serde_json::json!([v[0], v[1], v[2]]);
    let parametres = serde_json::json!({
        "cote": n,
        "r": [v3(pr.r[0]), v3(pr.r[1]), v3(pr.r[2])],
        "lumiere": { "dir": v3(lumiere.dir), "couleur": v3(lumiere.couleur) },
        "ambiant": pr.ambiant,
        "enveloppe": pr.enveloppe,
        "ciel": v3(pr.ciel),
        "brume": pr.brume.map(v3),
        "halo": if pr.halo > 0.0 {
            serde_json::json!({ "force": pr.halo, "couleur": v3(pr.halo_col), "epaisseur": pr.epaisseur, "bord": pr.bord })
        } else {
            Value::Null
        },
        "anneau": pr.anneau.as_ref().map(|an| serde_json::json!({ "ri": an.ri, "ro": an.ro, "opacite": an.opacite })),
        "panaches": pr.pe.bouches.iter().map(|b| serde_json::json!({
            "base": v3(b.base), "dir": v3(b.dir), "haut": b.haut, "larg": b.larg, "force": b.force,
        })).collect::<Vec<_>>(),
    });
    (octets, parametres)
}
