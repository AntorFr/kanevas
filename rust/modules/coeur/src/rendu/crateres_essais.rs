//! `kanevas-moteur-crateres-moteur`: the craters at the body's scale (AD-crateres-1 to 4), measured from the criterion, not from
//! the code. Expected values are written by hand. These tests reach the crater list and the cellular layer, which are private
//! to `corps`, so they live inside the crate.
use crate::rendu::catalogue::Kind;
use crate::rendu::{contexte, dessiner_avec, dessiner_cartes_avec, dessiner_scene_avec, VERSION_RENDU};
use super::*;
use serde_json::{json, Value};

fn lum(p: &[u8]) -> f64 {
    0.2126 * f64::from(p[0]) + 0.7152 * f64::from(p[1]) + 0.0722 * f64::from(p[2])
}

struct Mesure {
    pr: Prepare,
    rpx: f32,
    l0: V3,
    cote: u32,
}

fn preparer_corps(entree: &Value, cote: u32, angle: Option<f64>) -> Mesure {
    let (ctx, _) = contexte(entree, cote, angle, None).unwrap();
    let l0 = lumiere_de(&ctx).dir;
    let kind = if entree["type"] == "glace" { Kind::Glace } else { Kind::Rocheux };
    let (pr, rpx) = preparer(&ctx, kind, l0, None);
    Mesure { pr, rpx, l0, cote }
}

fn image(entree: &Value, cote: u32, angle: Option<f64>) -> Vec<u8> {
    dessiner_avec(&entree.to_string(), cote, VERSION_RENDU, angle, None).unwrap()
}

// ---- (1) the law --------------------------------------------------------------------------------------------------

#[test]
fn la_loi_sur_des_valeurs_litterales() {
    for s in [None, Some(0.0), Some(-1.0), Some(f64::NAN), Some(f64::INFINITY), Some(0.04), Some(0.05), Some(1.0)] {
        assert_eq!(rayon_max_crateres(s), 0.07, "{s:?}");
    }
    assert!((rayon_max_crateres(Some(0.02)) - 0.131).abs() < 0.001);
    assert!((rayon_max_crateres(Some(0.01)) - 0.244).abs() < 0.001);
    assert_eq!(rayon_max_crateres(Some(0.005)), 0.30);
    assert_eq!(rayon_max_crateres(Some(0.0001)), 0.30);
    // just under the Moon's size the radius is just over 0.07, and it only grows as the body shrinks
    assert!(rayon_max_crateres(Some(0.0399)) > 0.07);
    assert!(rayon_max_crateres(Some(0.03)) < rayon_max_crateres(Some(0.02)));
}

// ---- (2) the list --------------------------------------------------------------------------------------------------

#[test]
fn la_liste_suit_la_taille_et_garde_ses_centres() {
    let rocheux = |t: Option<f64>| {
        let mut e = json!({ "type": "rocheux", "aspect": {} });
        if let Some(t) = t {
            e["taille"] = json!(t);
        }
        preparer_corps(&e, 128, None)
    };
    let (moyen, petit) = (rocheux(Some(0.05)), rocheux(Some(0.01)));
    assert!(!moyen.pr.pe.liste.is_empty());
    assert_eq!(moyen.pr.pe.liste.len(), petit.pr.pe.liste.len(), "same counts");
    for k in &moyen.pr.pe.liste {
        assert!(k.r <= 0.0700001, "a crater of {} on a body of 0.05", k.r);
        assert!(k.r >= 0.07 / 6.0 - 1e-6, "a crater of {} on a body of 0.05", k.r);
    }
    assert!(petit.pr.pe.liste.iter().any(|k| k.r > 0.2), "a body of 0.01 has a crater over 0.2");
    assert!(petit.pr.pe.liste.iter().all(|k| k.r <= 0.2441 && k.r >= 0.244 / 6.0 - 1e-5));
    for (a, b) in moyen.pr.pe.liste.iter().zip(&petit.pr.pe.liste) {
        for i in 0..3 {
            assert_eq!(a.c[i], b.c[i], "the size is out of the seed: same centres");
        }
    }
    // no size: the bytes of the body at 0.05
    assert_eq!(image(&json!({ "type": "rocheux" }), 96, None), image(&json!({ "type": "rocheux", "taille": 0.05 }), 96, None));
    assert_ne!(image(&json!({ "type": "rocheux" }), 96, None), image(&json!({ "type": "rocheux", "taille": 0.01 }), 96, None));
    // a non-number is the same as none
    assert_eq!(image(&json!({ "type": "rocheux", "taille": "grand" }), 96, None), image(&json!({ "type": "rocheux" }), 96, None));
    // the maps and the photograph read the size too
    let cartes = |e: Value| dessiner_cartes_avec(&e.to_string(), 32, VERSION_RENDU, None, None).unwrap();
    assert_eq!(cartes(json!({ "type": "rocheux" })), cartes(json!({ "type": "rocheux", "taille": 0.05 })));
    assert_ne!(cartes(json!({ "type": "rocheux" })), cartes(json!({ "type": "rocheux", "taille": 0.01 })));
    let scene = |t: Option<f64>| {
        let mut mere = json!({ "type": "rocheux" });
        if let Some(t) = t {
            mere["taille"] = json!(t);
        }
        dessiner_scene_avec(&json!({ "type": "rocheux", "mere": mere }).to_string(), 192, 144, VERSION_RENDU, None, None).unwrap()
    };
    assert_eq!(scene(None), scene(Some(0.05)));
    assert_ne!(scene(None), scene(Some(0.01)), "the mother's size reaches its craters");
}

// ---- (3), (4) relief only ------------------------------------------------------------------------------------------

/// For each crater of the list seen well from the front and (when `lumiere` asks) in full light, the luminance of its floor
/// (under half a radius from the centre) and of the ring just outside (1.15 to 1.45 radii), pixel by pixel.
fn fonds_et_anneaux(e: &Value, cote: u32, ndl_min: f32, ndl_max: f32) -> (f64, f64, usize) {
    let m = preparer_corps(e, cote, None);
    let img = image(e, cote, None);
    let demi = cote as f32 / 2.0;
    let (mut fond, mut nf, mut ring, mut nr, mut n) = (0.0, 0usize, 0.0, 0usize, 0usize);
    for k in &m.pr.pe.liste {
        let v = vers_vue(&m.pr.r, k.c);
        let ndl = scal(v, m.l0);
        if v[2] < 0.5 || ndl < ndl_min || ndl > ndl_max || k.r * m.rpx < 5.0 {
            continue;
        }
        n += 1;
        let reach = (1.5 * k.r * m.rpx).ceil() as i32 + 1;
        let (cx, cy) = ((demi + v[0] * m.rpx) as i32, (demi - v[1] * m.rpx) as i32);
        for y in cy - reach..=cy + reach {
            for x in cx - reach..=cx + reach {
                let (sx, sy) = ((x as f32 + 0.5 - demi) / m.rpx, -(y as f32 + 0.5 - demi) / m.rpx);
                let d2 = sx * sx + sy * sy;
                if d2 >= 0.97 {
                    continue;
                }
                let nv = norme([sx, sy, (1.0 - d2).sqrt()]);
                let a = scal(nv, v).clamp(-1.0, 1.0).acos() / k.r;
                let p = &img[((y as usize) * cote as usize + x as usize) * 4..];
                if a < 0.5 {
                    fond += lum(p);
                    nf += 1;
                } else if (1.15..1.45).contains(&a) {
                    ring += lum(p);
                    nr += 1;
                }
            }
        }
    }
    (fond / nf.max(1) as f64, ring / nr.max(1) as f64, n)
}

/// Panne : un fond de cratère assombri dans la couleur (le relief seul ne doit plus toucher la rampe).
#[test]
fn les_fonds_ne_sont_pas_assombris_a_pleine_lumiere_sur_rocheux_et_sur_glace() {
    for e in [
        json!({ "type": "rocheux", "taille": 0.01, "aspect": { "lumiere": 90 } }),
        // a ramp from dark to light: the ground's colour would show a bowl painted darker much more
        json!({ "type": "rocheux", "taille": 0.01, "aspect": { "lumiere": 90, "palette": ["#101010", "#303030", "#505050", "#707070", "#909090", "#b0b0b0", "#d0d0d0"] } }),
        json!({ "type": "glace", "taille": 0.01, "aspect": { "cratere_glace": 1, "lumiere": 90 } }),
    ] {
        // the light comes from the viewer's side (angle 90, elevation 0.5): full light where the normal faces it
        let (fond, anneau, n) = fonds_et_anneaux(&e, 512, 0.75, 1.0);
        assert!(n >= 2, "{e}: {n} craters measured");
        assert!(fond >= 0.85 * anneau, "{e}: floors {fond:.1} against ring {anneau:.1}");
    }
}

/// Panne : un cratère qui touche encore la couleur (rampe de la roche, teinte de la glace) : sans relief à modeler, le fond
/// et l'anneau d'un cratère sont du même sol.
#[test]
fn sans_relief_le_fond_est_de_la_couleur_du_sol_autour() {
    let rampe = json!(["#101010", "#303030", "#505050", "#707070", "#909090", "#b0b0b0", "#d0d0d0"]);
    for e in [
        json!({ "type": "rocheux", "taille": 0.01, "aspect": { "relief": 0, "lumiere": 90, "palette": rampe } }),
        json!({ "type": "glace", "taille": 0.01, "aspect": { "relief": 0, "cratere_glace": 1, "lumiere": 90 } }),
    ] {
        let (fond, anneau, n) = fonds_et_anneaux(&e, 512, 0.4, 1.0);
        assert!(n >= 4, "{e}: {n} craters measured");
        assert!(fond >= 0.97 * anneau && fond <= 1.07 * anneau, "{e}: floors {fond:.1} against ring {anneau:.1}");
    }
}

/// Panne : la lumière rasante ne modèle plus la cuvette (le côté tourné vers la lumière doit être le plus sombre).
#[test]
fn pres_du_terminateur_la_moitie_cote_lumiere_des_grands_cratères_est_plus_sombre() {
    let e = json!({ "type": "rocheux", "taille": 0.01 });
    let cote = 512u32;
    let m = preparer_corps(&e, cote, Some(0.0));
    let img = image(&e, cote, Some(0.0));
    let demi = cote as f32 / 2.0;
    let (mut vers, mut loin) = (0.0, 0.0);
    let (mut nv, mut nl, mut mesures, mut plus_sombres) = (0usize, 0usize, 0usize, 0usize);
    for k in &m.pr.pe.liste {
        let v = vers_vue(&m.pr.r, k.c);
        let ndl = scal(v, m.l0);
        // large bowls near the terminator, on the lit side of it
        if k.r < 0.08 || v[2] < 0.15 || !(0.02..0.45).contains(&ndl) || k.r * m.rpx < 8.0 {
            continue;
        }
        let dir = norme([m.l0[0], m.l0[1], 0.0]);
        let (mut s1, mut n1, mut s2, mut n2) = (0.0, 0usize, 0.0, 0usize);
        let reach = (k.r * m.rpx).ceil() as i32;
        let (cx, cy) = ((demi + v[0] * m.rpx) as i32, (demi - v[1] * m.rpx) as i32);
        for y in cy - reach..=cy + reach {
            for x in cx - reach..=cx + reach {
                let (sx, sy) = ((x as f32 + 0.5 - demi) / m.rpx, -(y as f32 + 0.5 - demi) / m.rpx);
                let d2 = sx * sx + sy * sy;
                if d2 >= 0.97 {
                    continue;
                }
                let nrm = norme([sx, sy, (1.0 - d2).sqrt()]);
                let a = scal(nrm, v).clamp(-1.0, 1.0).acos() / k.r;
                if a >= 0.9 {
                    continue;
                }
                let p = &img[((y as usize) * cote as usize + x as usize) * 4..];
                // which half: the side of the centre toward the light, on the picture
                let cote_lumiere = (sx - v[0]) * dir[0] + (sy - v[1]) * dir[1] > 0.0;
                if cote_lumiere {
                    s1 += lum(p);
                    n1 += 1;
                } else {
                    s2 += lum(p);
                    n2 += 1;
                }
            }
        }
        if n1 > 10 && n2 > 10 {
            mesures += 1;
            vers += s1 / n1 as f64;
            nv += 1;
            loin += s2 / n2 as f64;
            nl += 1;
            if s1 / (n1 as f64) < s2 / (n2 as f64) {
                plus_sombres += 1;
            }
        }
    }
    assert!(mesures >= 2, "{mesures} large bowls near the terminator");
    assert!(vers / (nv as f64) < loin / (nl as f64), "light half {} against far half {}", vers / nv as f64, loin / nl as f64);
    assert!(plus_sombres * 2 > mesures, "{plus_sombres} of {mesures} bowls darker on the light's side");
}

// ---- (5) the layer -----------------------------------------------------------------------------------------------

#[test]
fn les_octaves_suivent_les_pixels() {
    let rocheux = |cote| preparer_corps(&json!({ "type": "rocheux" }), cote, None).pr.pe.octaves;
    assert_eq!(rocheux(64), 0, "a thumbnail of 64 px draws no octave");
    assert_eq!(rocheux(1024), 3, "a photograph of 1024 draws three (PIXELS_MIN 1.5, OCTAVES_MAX 3: the sheet's time ceiling)");
    assert!(rocheux(256) <= rocheux(512) && rocheux(512) <= rocheux(1024));
    assert!(rocheux(512) >= 1);
}

#[test]
fn la_couche_est_nulle_a_densite_zero_et_couvre_la_sphere_a_densite_un() {
    let rmin = 0.07 / 6.0;
    let points: Vec<V3> = (0..10_000)
        .map(|i| {
            // a Fibonacci sphere: 10 000 points spread on the sphere
            let z = 1.0 - 2.0 * (i as f32 + 0.5) / 10_000.0;
            let r = (1.0 - z * z).sqrt();
            let t = i as f32 * 2.399_963;
            [r * t.cos(), r * t.sin(), z]
        })
        .collect();
    assert!(points.iter().all(|b| detail_crateres(7, rmin, 4, 0.0, *b) == 0.0), "density 0: flat everywhere");
    assert!(points.iter().all(|b| detail_crateres(7, rmin, 0, 1.0, *b) == 0.0), "no octave: flat everywhere");
    let non_nuls = points.iter().filter(|b| detail_crateres(7, rmin, 4, 1.0, **b) != 0.0).count();
    assert!(non_nuls >= 2_000, "{non_nuls} of 10000 points carry the layer at density 1");
    // the layer is the seed's: another seed, another ground; the same seed, the same
    let h = |g: u32| points.iter().take(500).map(|b| detail_crateres(g, rmin, 4, 1.0, *b)).collect::<Vec<_>>();
    assert_eq!(h(7), h(7));
    assert_ne!(h(7), h(8));
    // half the density, fewer cells hold a crater
    let moitie = points.iter().filter(|b| detail_crateres(7, rmin, 4, 0.3, **b) != 0.0).count();
    assert!(moitie < non_nuls);
}

// ---- (6) no craters ------------------------------------------------------------------------------------------------

#[test]
fn zero_cratere_laisse_un_sol_sans_creux_couche_comprise() {
    for e in [
        json!({ "type": "rocheux", "taille": 0.01, "aspect": { "crateres_nombre": 0 } }),
        json!({ "type": "rocheux", "taille": 0.01, "aspect": { "cratere": 0 } }),
        json!({ "type": "glace", "taille": 0.01, "aspect": { "cratere_glace": 1, "crateres_nombre": 0 } }),
        json!({ "type": "glace", "taille": 0.01, "aspect": { "cratere_glace": 0 } }),
    ] {
        let m = preparer_corps(&e, 1024, None);
        assert!(m.pr.pe.liste.is_empty(), "{e}");
        assert_eq!(m.pr.pe.densite, 0.0, "{e}");
        assert_eq!(m.pr.pe.octaves, 0, "{e}");
        let _ = m.cote;
    }
    // the picture is the same as the one of the body at any other size: nothing of the craters is left to scale
    for t in ["rocheux"] {
        let a = |tl: f64| image(&json!({ "type": t, "taille": tl, "aspect": { "crateres_nombre": 0 } }), 256, None);
        assert_eq!(a(0.01), a(0.05));
        let b = |tl: f64| image(&json!({ "type": t, "taille": tl, "aspect": { "cratere": 0 } }), 256, None);
        assert_eq!(b(0.01), b(0.05));
    }
}

#[test]
fn la_densite_de_la_couche_suit_la_liste_et_la_glace() {
    let d = |e: Value| preparer_corps(&e, 512, None).pr.pe.densite;
    assert!((d(json!({ "type": "rocheux", "aspect": { "crateres_nombre": 110 } })) - 0.5).abs() < 1e-6);
    assert_eq!(d(json!({ "type": "rocheux", "aspect": { "crateres_nombre": 400 } })), 1.0);
    // 60 craters on ice, scaled by `cratere_glace`
    assert!((d(json!({ "type": "glace", "aspect": { "cratere_glace": 0.5 } })) - 60.0 / 220.0 * 0.5).abs() < 1e-6);
    assert_eq!(d(json!({ "type": "glace" })), 0.0);
}
