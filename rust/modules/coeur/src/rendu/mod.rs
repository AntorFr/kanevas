//! `rendu` (AD-carte-1, AD-139, AD-140, AD-149): draws a celestial body from its aspect as RGBA bytes.
//!
//! The renderer reads nothing but its arguments: no file, no clock. Its random streams are those of a
//! generator of its own. The body itself (its continents, its bands, its spots) is seeded by the hash of the
//! canonical aspect, so the thumbnail and the high-definition image show the same body; the fine grain
//! of the image is seeded by the hash of the canonical aspect *and* the side. Same aspect, same side,
//! same version give the same bytes; a modified aspect gives other bytes.
mod catalogue;
mod ciel;
mod corps;
mod etoile;
mod formation;
mod rochers;
mod scene;
mod utile;

use serde_json::{json, Value};
use std::fmt;
use utile::{hache, hex, Bruit, Px, V3};
use wasm_bindgen::prelude::*;

pub use catalogue::{catalogue_defaut, types};
pub(crate) use catalogue::{famille, Famille};
pub use ciel::{Pose, TETE_COMETE};
pub use corps::rayon_max_crateres;
pub use rochers::{planche_rochers, CASE_ROCHER, MATERIAUX, TAILLE_ROCHER};

/// Version of the renderer: part of the cache hash (AD-142), so a better rendering moves no body.
pub const VERSION_RENDU: u32 = 6;
/// The smallest and the largest side `dessiner` accepts, in pixels.
pub const COTE_MIN: u32 = 16;
pub const COTE_MAX: u32 = 2048;

/// Why `dessiner` refuses. Never a panic.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum ErreurRendu {
    Version(u32),
    Cote(u32),
    TypeInconnu(String),
    Aspect(String),
}

impl fmt::Display for ErreurRendu {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            ErreurRendu::Version(v) => write!(f, "unknown render version {v}"),
            ErreurRendu::Cote(c) => write!(f, "side {c} is out of [{COTE_MIN}, {COTE_MAX}]"),
            ErreurRendu::TypeInconnu(t) => write!(f, "unknown body type {t}"),
            ErreurRendu::Aspect(m) => write!(f, "invalid aspect: {m}"),
        }
    }
}

/// What every family draws with.
pub(crate) struct Ctx {
    pub cote: usize,
    pub demi: f32,
    pub bruit: Bruit,
    /// Seed of the fine grain: hash of the canonical aspect and the side.
    pub flux: u32,
    pub graine: u32,
    /// The body's size on the map (the entry's `taille`), out of the seed: it only scales its craters (AD-crateres-1).
    pub taille: Option<f64>,
    pub pal: Vec<V3>,
    pub asp: Value,
}

impl Ctx {
    pub fn f(&self, k: &str, d: f32) -> f32 {
        self.asp.get(k).and_then(Value::as_f64).map_or(d, |v| v as f32)
    }
    pub fn col(&self, k: &str, d: V3) -> V3 {
        self.asp.get(k).and_then(Value::as_str).and_then(hex).unwrap_or(d)
    }
    pub fn pal_i(&self, i: usize) -> V3 {
        self.pal[i.min(self.pal.len() - 1)]
    }
    /// The same body at another side (a scene paints it at the size it places it).
    pub fn a_cote(&self, cote: usize) -> Ctx {
        Ctx { cote, demi: cote as f32 / 2.0, bruit: Bruit { g: self.bruit.g }, flux: self.flux, graine: self.graine, taille: self.taille, pal: self.pal.clone(), asp: self.asp.clone() }
    }
}

fn fusion(base: &mut Value, sur: &Value) {
    match (base, sur) {
        (Value::Object(a), Value::Object(b)) => {
            for (k, v) in b {
                match a.get_mut(k) {
                    Some(x) => fusion(x, v),
                    None => {
                        a.insert(k.clone(), v.clone());
                    }
                }
            }
        }
        (a, b) => *a = b.clone(),
    }
}

const CLES_COULEUR: [&str; 6] = ["halo_couleur", "lumiere_couleur", "couleur", "gaz", "poussiere", "brume"];

/// Draws `aspect_json` (`{"type", "taille"?, "aspect"?}`: the object the generator returns for a body)
/// at `cote` x `cote` pixels: RGBA, straight alpha, `cote * cote * 4` bytes.
pub fn dessiner(aspect_json: &str, cote: u32, version_rendu: u32) -> Result<Vec<u8>, ErreurRendu> {
    dessiner_avec(aspect_json, cote, version_rendu, None, None)
}

/// Share of the requested light colour mixed into `lumiere_couleur` (AD-aspects-socle-1, amended by AD-carte-1): the
/// reference's `lumiere_de`, white mixed with 35 % of the star's colour.
pub const TEINTE_LUMIERE: f32 = 0.35;

fn octets_hex(s: &str) -> Option<[u8; 3]> {
    if s.len() != 7 || !s.starts_with('#') || !s[1..].bytes().all(|b| b.is_ascii_hexdigit()) {
        return None;
    }
    let o = |i: usize| u8::from_str_radix(s.get(i..i + 2)?, 16).ok();
    Some([o(1)?, o(3)?, o(5)?])
}

/// Same as `dessiner`, with the direction of the star (`angle`, degrees in [0, 360), x to the right, y up;
/// replaces the `lumiere` key of the aspect) and the colour of its star (`lumiere`, `#rrggbb`, mixed by
/// `TEINTE_LUMIERE` into the aspect's `lumiere_couleur`, white when it has none). Neither changes the body itself,
/// only how it is lit.
pub fn dessiner_avec(
    aspect_json: &str,
    cote: u32,
    version_rendu: u32,
    angle: Option<f64>,
    lumiere: Option<&str>,
) -> Result<Vec<u8>, ErreurRendu> {
    if let Some(a) = angle {
        if !(a.is_finite() && (0.0..360.0).contains(&a)) {
            return Err(ErreurRendu::Aspect("`angle` is not a number in [0, 360)".into()));
        }
    }
    let lumiere_octets = match lumiere {
        None => None,
        Some(l) => Some(octets_hex(l).ok_or_else(|| ErreurRendu::Aspect("`lumiere` is not a colour `#rrggbb`".into()))?),
    };
    if version_rendu != VERSION_RENDU {
        return Err(ErreurRendu::Version(version_rendu));
    }
    if !(COTE_MIN..=COTE_MAX).contains(&cote) {
        return Err(ErreurRendu::Cote(cote));
    }
    let entree: Value = serde_json::from_str(aspect_json).map_err(|_| ErreurRendu::Aspect("not JSON".into()))?;
    let (ctx, type_corps) = contexte(&entree, cote, angle, lumiere_octets)?;
    let type_corps = type_corps.as_str();
    // The comet's top view, for the system map: its own light, already in bytes (`ciel::comete_dessus`).
    if matches!(catalogue::famille(type_corps), Some(catalogue::Famille::Comete))
        && ctx.asp.get("vue").and_then(Value::as_str) == Some("dessus")
    {
        return Ok(ciel::comete_dessus(&ctx));
    }
    let pixels: Vec<Px> = match catalogue::famille(type_corps) {
        // A star and a body drawn as a sphere: the reference's own space and finish, already in bytes.
        Some(catalogue::Famille::Etoile) => return Ok(etoile::rendre(&ctx)),
        // A rocky body may be one irregular stone, as the reference draws a lone asteroid.
        Some(catalogue::Famille::Planete(catalogue::Kind::Rocheux)) if ctx.asp.get("forme").and_then(Value::as_str) == Some("rocher") => {
            return Ok(rochers::rocher_seul(&ctx))
        }
        Some(catalogue::Famille::Planete(k)) => return Ok(corps::rendre(&ctx, k)),
        Some(catalogue::Famille::Comete) => return Ok(ciel::comete(&ctx)),
        Some(catalogue::Famille::Nebuleuse) => ciel::nebuleuse(&ctx),
        Some(catalogue::Famille::Ceinture) => ciel::roches(&ctx, true),
        Some(catalogue::Famille::Champ) => ciel::roches(&ctx, false),
        Some(catalogue::Famille::Anomalie) => ciel::anomalie(&ctx),
        None => return Err(ErreurRendu::TypeInconnu(type_corps.to_string())),
    };
    Ok(vers_octets(&ctx, &pixels))
}

/// The photograph of a body, as the reference's photographic engine takes it: `largeur × hauteur` opaque RGBA bytes, its starry
/// sky and the body at the reference's size and place. A planet or a moon (`scene::photo`) has, for a moon, `mere` (`{"type",
/// "aspect"?}` of the planet it turns round) large in the corner behind it; both are lit by the reference's light of its
/// photographs, from the top left and toward the viewer, which `angle` turns about the view. A star (`etoile::photo`) is its
/// own light; a comet (`ciel::comete_photo`) has its star's glow beyond the top. `entree` is `{"type", "taille"?, "aspect"?, "mere"?}` (`taille` the body's size on the map, absent = the Moon's scale for craters);
/// `lumiere` colours the light as it colours `dessiner_avec`. Refuses a formation, a mother to anything but a planet or a moon,
/// a mother that is not a planet, and a side out of [16, 2048]; the height may not exceed the width.
pub fn dessiner_scene_avec(
    entree_json: &str,
    largeur: u32,
    hauteur: u32,
    version_rendu: u32,
    angle: Option<f64>,
    lumiere: Option<&str>,
) -> Result<Vec<u8>, ErreurRendu> {
    if let Some(a) = angle {
        if !(a.is_finite() && (0.0..360.0).contains(&a)) {
            return Err(ErreurRendu::Aspect("`angle` is not a number in [0, 360)".into()));
        }
    }
    let lumiere_octets = match lumiere {
        None => None,
        Some(l) => Some(octets_hex(l).ok_or_else(|| ErreurRendu::Aspect("`lumiere` is not a colour `#rrggbb`".into()))?),
    };
    if version_rendu != VERSION_RENDU {
        return Err(ErreurRendu::Version(version_rendu));
    }
    for c in [largeur, hauteur] {
        if !(COTE_MIN..=COTE_MAX).contains(&c) {
            return Err(ErreurRendu::Cote(c));
        }
    }
    if hauteur > largeur {
        return Err(ErreurRendu::Aspect("a scene is at least as wide as high".into()));
    }
    let entree: Value = serde_json::from_str(entree_json).map_err(|_| ErreurRendu::Aspect("not JSON".into()))?;
    let planete = |v: &Value, quoi: &str| -> Result<(Ctx, catalogue::Kind), ErreurRendu> {
        let (ctx, t) = contexte(v, hauteur, angle, lumiere_octets)?;
        match catalogue::famille(&t) {
            Some(catalogue::Famille::Planete(k)) => Ok((ctx, k)),
            _ => Err(ErreurRendu::Aspect(format!("{quoi}, not of a `{t}`"))),
        }
    };
    let a_mere = !matches!(entree.get("mere"), None | Some(Value::Null));
    let (ctx, t) = contexte(&entree, hauteur, angle, lumiere_octets)?;
    match catalogue::famille(&t) {
        Some(catalogue::Famille::Etoile) if !a_mere => return Ok(etoile::photo(&ctx, &t, largeur as usize, hauteur as usize)),
        Some(catalogue::Famille::Comete) if !a_mere => {
            let lumiere = corps::lumiere_de(&ctx).couleur;
            return Ok(ciel::comete_photo(&ctx, lumiere, largeur as usize, hauteur as usize));
        }
        Some(catalogue::Famille::Etoile | catalogue::Famille::Comete) => {
            return Err(ErreurRendu::Aspect("only a planet or a moon is photographed with a `mere`".into()))
        }
        _ => {}
    }
    let (ctx, kind) = planete(&entree, "a scene is taken of a star, a planet, a moon or a comet")?;
    let mere = match entree.get("mere") {
        None | Some(Value::Null) => None,
        Some(m) => Some(planete(m, "the mother of a moon in a scene is a planet")?),
    };
    let corps = scene::Sujet { kind, ctx: &ctx };
    let mere = mere.as_ref().map(|(c, k)| scene::Sujet { kind: *k, ctx: c });
    Ok(scene::photo(&corps, mere.as_ref(), angle, largeur as usize, hauteur as usize))
}

/// The pose of a comet drawn from its seed (`ciel::pose`), for the Rust side only: `entree_json` is the body's `{"type", "aspect"?}`
/// as the drawings take it, the same `contexte`. Refuses what is not a comet.
pub fn pose_comete(entree_json: &str) -> Result<Pose, ErreurRendu> {
    let entree: Value = serde_json::from_str(entree_json).map_err(|_| ErreurRendu::Aspect("not JSON".into()))?;
    let (ctx, t) = contexte(&entree, COTE_MIN, None, None)?;
    match catalogue::famille(&t) {
        Some(catalogue::Famille::Comete) => Ok(ciel::pose(&ctx)),
        _ => Err(ErreurRendu::Aspect(format!("a pose is drawn for a comet, not a `{t}`"))),
    }
}

/// The photograph of a planet or a moon (`dessiner_scene_avec`): `largeur * hauteur * 4` opaque RGBA bytes.
#[wasm_bindgen]
pub fn dessiner_scene(
    entree_json: &str,
    largeur: u32,
    hauteur: u32,
    version_rendu: u32,
    angle: Option<f64>,
    lumiere: Option<String>,
) -> Result<Vec<u8>, JsError> {
    dessiner_scene_avec(entree_json, largeur, hauteur, version_rendu, angle, lumiere.as_deref()).map_err(|e| JsError::new(&e.to_string()))
}

/// The maps of a planet or a moon for the 3D view (`corps::cartes_sous`): the little-endian length of a JSON object on
/// four bytes, that object (`cote`, the body's turn `r`, its `lumiere`, the settings of its light and air, its `anneau`),
/// then four cube maps of side `cote` (16 to 1024), six faces of `cote²` RGBA texels each in WebGL's order, then the ring's
/// samples (`corps::ECHANTILLONS_ANNEAU` RGBA: colour, fullness; zero without a ring). `entree` is `{"type", "taille"?, "aspect"?}` (`taille` as in `dessiner_scene`);
/// the light is that of its photograph (`angle`, `lumiere` as `dessiner_scene`), its direction in the frame of the
/// photograph's view, where the projector starts. Refuses another family than a planet.
pub fn dessiner_cartes_avec(
    entree_json: &str,
    cote: u32,
    version_rendu: u32,
    angle: Option<f64>,
    lumiere: Option<&str>,
) -> Result<Vec<u8>, ErreurRendu> {
    if let Some(a) = angle {
        if !(a.is_finite() && (0.0..360.0).contains(&a)) {
            return Err(ErreurRendu::Aspect("`angle` is not a number in [0, 360)".into()));
        }
    }
    let lumiere_octets = match lumiere {
        None => None,
        Some(l) => Some(octets_hex(l).ok_or_else(|| ErreurRendu::Aspect("`lumiere` is not a colour `#rrggbb`".into()))?),
    };
    if version_rendu != VERSION_RENDU {
        return Err(ErreurRendu::Version(version_rendu));
    }
    if !(corps::COTE_CUBE_MIN..=corps::COTE_CUBE_MAX).contains(&(cote as usize)) {
        return Err(ErreurRendu::Cote(cote));
    }
    let entree: Value = serde_json::from_str(entree_json).map_err(|_| ErreurRendu::Aspect("not JSON".into()))?;
    let (ctx, t) = contexte(&entree, cote, angle, lumiere_octets)?;
    let Some(catalogue::Famille::Planete(kind)) = catalogue::famille(&t) else {
        return Err(ErreurRendu::Aspect(format!("the 3D view shows a planet or a moon, not a `{t}`")));
    };
    let lum = scene::lumiere_photo(&ctx, angle);
    let (cartes, parametres) = corps::cartes_sous(&ctx, kind, &lum, cote as usize);
    let tete = parametres.to_string().into_bytes();
    let mut sortie = Vec::with_capacity(4 + tete.len() + cartes.len());
    sortie.extend_from_slice(&(tete.len() as u32).to_le_bytes());
    sortie.extend_from_slice(&tete);
    sortie.extend_from_slice(&cartes);
    Ok(sortie)
}

/// The maps of a body for the 3D view (`dessiner_cartes_avec`).
#[wasm_bindgen]
pub fn dessiner_cartes(entree_json: &str, cote: u32, version_rendu: u32, angle: Option<f64>, lumiere: Option<String>) -> Result<Vec<u8>, JsError> {
    dessiner_cartes_avec(entree_json, cote, version_rendu, angle, lumiere.as_deref()).map_err(|e| JsError::new(&e.to_string()))
}

/// The starry sky round the 3D view: a cube map of side `cote` (16 to 1024), six faces of `cote²` RGBA texels in WebGL's
/// order, each the reference's sky of a photograph (`scene::ciel`, its density 1) drawn from `graine` and the face.
/// Same seed, same side, same bytes.
pub fn dessiner_ciel_cube_avec(graine: u32, cote: u32, version_rendu: u32) -> Result<Vec<u8>, ErreurRendu> {
    if version_rendu != VERSION_RENDU {
        return Err(ErreurRendu::Version(version_rendu));
    }
    if !(corps::COTE_CUBE_MIN..=corps::COTE_CUBE_MAX).contains(&(cote as usize)) {
        return Err(ErreurRendu::Cote(cote));
    }
    let n = cote as usize;
    let mut sortie = Vec::with_capacity(6 * n * n * 4);
    for face in 0..6u32 {
        for p in scene::ciel(n, n, graine.wrapping_add(face.wrapping_mul(7919)), 1.0) {
            sortie.extend_from_slice(&[utile::finir(p[0]), utile::finir(p[1]), utile::finir(p[2]), 255]);
        }
    }
    Ok(sortie)
}

/// The starry sky round the 3D view (`dessiner_ciel_cube_avec`).
#[wasm_bindgen]
pub fn dessiner_ciel_cube(graine: u32, cote: u32, version_rendu: u32) -> Result<Vec<u8>, JsError> {
    dessiner_ciel_cube_avec(graine, cote, version_rendu).map_err(|e| JsError::new(&e.to_string()))
}

/// The photograph of a formation, `largeur × hauteur` (at least as wide as high): `entree_json` is `{"cle", "genre",
/// "parametres"?, "mere"?}`, `mere` the planet (`{"type", "aspect"?}`) a field of stones turns round, drawn behind it, `cle` the formation's key (1 to 200 characters: its seed), `genre` what it is photographed as
/// (`asteroides`, `nebuleuse`, `anomalie`), `parametres` its own (`swn_formations.parametres`, read leniently: a key of the
/// wrong type takes its default, a number its bound). `lumiere` is its star's colour `#rrggbb` (a yellow star's when absent),
/// mixed into white as the reference's `lumiere_de`. Same entry, same size, same version, same bytes.
pub fn dessiner_formation_avec(
    entree_json: &str,
    largeur: u32,
    hauteur: u32,
    version_rendu: u32,
    lumiere: Option<&str>,
) -> Result<Vec<u8>, ErreurRendu> {
    let lumiere_octets = match lumiere {
        None => [0xff, 0xc3, 0x5a],
        Some(l) => octets_hex(l).ok_or_else(|| ErreurRendu::Aspect("`lumiere` is not a colour `#rrggbb`".into()))?,
    };
    if version_rendu != VERSION_RENDU {
        return Err(ErreurRendu::Version(version_rendu));
    }
    for c in [largeur, hauteur] {
        if !(COTE_MIN..=COTE_MAX).contains(&c) {
            return Err(ErreurRendu::Cote(c));
        }
    }
    if hauteur > largeur {
        return Err(ErreurRendu::Aspect("a photograph is at least as wide as high".into()));
    }
    let entree: Value = serde_json::from_str(entree_json).map_err(|_| ErreurRendu::Aspect("not JSON".into()))?;
    let cle = entree
        .get("cle")
        .and_then(Value::as_str)
        .filter(|c| (1..=200).contains(&c.chars().count()))
        .ok_or_else(|| ErreurRendu::Aspect("`cle` must be a text of 1 to 200 characters".into()))?;
    let genre = entree
        .get("genre")
        .and_then(Value::as_str)
        .and_then(formation::Genre::lire)
        .ok_or_else(|| ErreurRendu::Aspect("`genre` must be `asteroides`, `nebuleuse` or `anomalie`".into()))?;
    let vide = serde_json::Map::new();
    let parametres = match entree.get("parametres") {
        None | Some(Value::Null) => &vide,
        Some(Value::Object(o)) => o,
        Some(_) => return Err(ErreurRendu::Aspect("`parametres` is not an object".into())),
    };
    let lum = lumiere_octets.map(|c| (1.0 + (c as f32 / 255.0 - 1.0) * TEINTE_LUMIERE) * 1.2);
    let graine = utile_hash(&format!("formation|{cle}"));
    let mere = match entree.get("mere") {
        None | Some(Value::Null) => None,
        Some(m) => {
            let (ctx, t) = contexte(m, hauteur, None, None)?;
            match catalogue::famille(&t) {
                Some(catalogue::Famille::Planete(k)) => Some((ctx, k)),
                _ => return Err(ErreurRendu::Aspect(format!("a field turns round a planet, not a `{t}`"))),
            }
        }
    };
    let mere = mere.as_ref().map(|(c, k)| scene::Sujet { kind: *k, ctx: c });
    Ok(formation::photo(genre, parametres, graine, lum, mere.as_ref(), largeur as usize, hauteur as usize))
}

/// The photograph of a formation (`dessiner_formation_avec`): `largeur * hauteur * 4` opaque RGBA bytes.
#[wasm_bindgen]
pub fn dessiner_formation(
    entree_json: &str,
    largeur: u32,
    hauteur: u32,
    version_rendu: u32,
    lumiere: Option<String>,
) -> Result<Vec<u8>, JsError> {
    dessiner_formation_avec(entree_json, largeur, hauteur, version_rendu, lumiere.as_deref()).map_err(|e| JsError::new(&e.to_string()))
}

/// The context a body is drawn with, from `{"type", "aspect"?}` at `cote`: the catalogue's default of its type, the variant
/// of its nature, its own aspect over them, its seeds, its palette, the call's light. Returns it with the type.
fn contexte(entree: &Value, cote: u32, angle: Option<f64>, lumiere_octets: Option<[u8; 3]>) -> Result<(Ctx, String), ErreurRendu> {
    let objet = entree.as_object().ok_or_else(|| ErreurRendu::Aspect("not an object".into()))?;
    let type_corps = objet
        .get("type")
        .and_then(Value::as_str)
        .ok_or_else(|| ErreurRendu::Aspect("`type` is missing".into()))?;
    let mut asp = catalogue::defaut(type_corps).ok_or_else(|| ErreurRendu::TypeInconnu(type_corps.to_string()))?;
    let propre = match objet.get("aspect") {
        None | Some(Value::Null) => json!({}),
        Some(v) if v.is_object() => v.clone(),
        Some(_) => return Err(ErreurRendu::Aspect("`aspect` is not an object".into())),
    };
    // A variant of the catalogue by nature (e.g. an arid or an oceanic telluric world), then the body's own aspect.
    if let Some(n) = propre.get("nature").and_then(Value::as_str) {
        if let Some(v) = asp.get("variantes").and_then(|v| v.get(n)).cloned() {
            fusion(&mut asp, &v);
        }
    }
    if let Value::Object(o) = &mut asp {
        o.remove("variantes");
    }
    fusion(&mut asp, &propre);

    let pal: Vec<V3> = match asp.get("palette") {
        Some(Value::Array(l)) if !l.is_empty() && l.len() <= 16 => l
            .iter()
            .map(|c| c.as_str().and_then(hex).ok_or_else(|| ErreurRendu::Aspect("colour of the palette".into())))
            .collect::<Result<_, _>>()?,
        _ => return Err(ErreurRendu::Aspect("`palette` is not a list of 1 to 16 colours".into())),
    };
    for k in CLES_COULEUR {
        match asp.get(k) {
            None | Some(Value::Null) => {}
            Some(Value::String(s)) if hex(s).is_some() => {}
            Some(_) => return Err(ErreurRendu::Aspect(format!("colour `{k}`"))),
        }
    }

    // `taille` is the body's size on the map: it scales the craters (AD-crateres-1) but stays out of the seed, so the same
    // body at another size has the same craters in the same places.
    // The keys of `NOUVELLES` change how the body is drawn, never which body it is: they are left out of the seed,
    // so a neutral value draws the bytes of a body without the key (AD-aspects-reliefs-1).
    let mut sans_nouvelles = asp.clone();
    if let Value::Object(o) = &mut sans_nouvelles {
        o.retain(|k, _| !crate::edition::est_nouvelle(k));
        // The sign of `courbure` only mirrors the tail: the seed reads its magnitude, so −c is +c flipped.
        if let Some(c) = o.get("courbure").and_then(Value::as_f64).filter(|c| *c < 0.0) {
            o.insert("courbure".into(), json!(-c));
        }
        // A planet's ring is part of its picture, not of which planet it is (render version 4, carte-allure): its settings
        // stay out of the seed, so a ring recoloured, made fainter or turned leaves the same bands, seas and craters behind
        // it. `true` and an object both draw a ring from the same defaults.
        if matches!(catalogue::famille(type_corps), Some(catalogue::Famille::Planete(_))) && o.get("anneau").is_some_and(Value::is_object) {
            o.insert("anneau".into(), json!(true));
        }
    }
    let canon = json!({ "type": type_corps, "aspect": sans_nouvelles }).to_string();
    let ctx = Ctx {
        cote: cote as usize,
        demi: cote as f32 / 2.0,
        bruit: Bruit { g: hache(utile_hash(&canon)) },
        flux: utile_hash(&format!("{canon}|{cote}")),
        graine: utile_hash(&canon),
        taille: objet.get("taille").and_then(Value::as_f64),
        pal,
        asp,
    };
    let mut ctx = ctx;
    if let Some(a) = angle {
        if let Value::Object(o) = &mut ctx.asp {
            o.insert("lumiere".into(), json!(a));
        }
    }
    if let Some(demande) = lumiere_octets {
        let base = ctx.asp.get("lumiere_couleur").and_then(Value::as_str).and_then(octets_hex).unwrap_or([255, 255, 255]);
        let mix: Vec<u8> = (0..3)
            .map(|i| (base[i] as f32 + (demande[i] as f32 - base[i] as f32) * TEINTE_LUMIERE).round().clamp(0.0, 255.0) as u8)
            .collect();
        if let Value::Object(o) = &mut ctx.asp {
            o.insert("lumiere_couleur".into(), json!(format!("#{:02x}{:02x}{:02x}", mix[0], mix[1], mix[2])));
        }
    }
    // The bands of a gas giant read `bandes_couleurs` in place of the palette.
    if matches!(catalogue::famille(type_corps), Some(catalogue::Famille::Planete(catalogue::Kind::Gazeuse))) {
        if let Some(l) = ctx.asp.get("bandes_couleurs").and_then(Value::as_array) {
            let b: Option<Vec<V3>> = l.iter().map(|c| c.as_str().and_then(hex)).collect();
            match b {
                Some(b) if (1..=16).contains(&b.len()) => ctx.pal = b,
                _ => return Err(ErreurRendu::Aspect("`bandes_couleurs` is not a list of 1 to 16 colours".into())),
            }
        }
    }
    Ok((ctx, type_corps.to_string()))
}

fn utile_hash(s: &str) -> u32 {
    crate::generation::hash32(s)
}

/// Soft clip above 0.8, then back to sRGB, with the grain of the side-seeded stream.
fn vers_octets(ctx: &Ctx, px: &[Px]) -> Vec<u8> {
    let mut out = Vec::with_capacity(px.len() * 4);
    let mut flux = utile::Flux(ctx.flux);
    for p in px {
        let a = p[3].clamp(0.0, 1.0);
        if a <= 0.0 {
            out.extend_from_slice(&[0, 0, 0, 0]);
            continue;
        }
        let grain = (flux.suivant() - 0.5) * (1.6 / 255.0);
        for c in &p[..3] {
            let l = (c / a).max(0.0);
            let l = if l > 0.8 {
                let x = (l - 0.8) / 0.2;
                0.8 + 0.2 * x / (1.0 + x)
            } else {
                l
            };
            out.push(((l.sqrt() + grain).clamp(0.0, 1.0) * 255.0 + 0.5) as u8);
        }
        out.push((a * 255.0 + 0.5) as u8);
    }
    out
}

// Flat exports (AD-etoiles-3): strings, numbers, bytes.

/// The picture of a body: `cote * cote * 4` RGBA bytes (`angle` and `lumiere` optional). Throws for an unknown type, version or a side out of [16, 2048].
#[wasm_bindgen]
pub fn dessiner_astre(
    aspect_json: &str,
    cote: u32,
    version_rendu: u32,
    angle: Option<f64>,
    lumiere: Option<String>,
) -> Result<Vec<u8>, JsError> {
    dessiner_avec(aspect_json, cote, version_rendu, angle, lumiere.as_deref()).map_err(|e| JsError::new(&e.to_string()))
}

/// The sheet of sixteen stones of a material, for the belts, clouds and fields of the system map (`rochers::planche_rochers`):
/// `(4 · case)²` RGBA bytes. Throws for an unknown material or version, or a cell side out of [16, 256].
#[wasm_bindgen]
pub fn dessiner_rochers(materiau: &str, case: u32, version_rendu: u32) -> Result<Vec<u8>, JsError> {
    if version_rendu != VERSION_RENDU {
        return Err(JsError::new(&ErreurRendu::Version(version_rendu).to_string()));
    }
    planche_rochers(materiau, case).map_err(|e| JsError::new(&e.to_string()))
}

/// Seed of a body from its system key and its own key (AD-aspects-socle-2): same pair, same seed.
pub fn graine_de(cle_systeme: &str, cle_corps: &str) -> u32 {
    utile_hash(&format!("{cle_systeme}\u{1f}{cle_corps}"))
}

/// Seed of a body, see `graine_de`.
#[wasm_bindgen(js_name = graine_de)]
pub fn graine_de_wasm(cle_systeme: &str, cle_corps: &str) -> u32 {
    graine_de(cle_systeme, cle_corps)
}

/// Version of the renderer.
#[wasm_bindgen]
pub fn version_rendu() -> u32 {
    VERSION_RENDU
}

/// The default catalogue of aspects, as JSON: `{"version", "types": {<type>: <aspect>}}`.
#[wasm_bindgen]
pub fn catalogue_aspects() -> String {
    catalogue_defaut().to_string()
}
