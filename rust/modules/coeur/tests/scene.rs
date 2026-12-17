//! carte-allure (2026-12-17): the photograph of a planet or a moon (`dessiner_scene`), as the reference's photographic engine
//! takes it (astres.py `scene_corps`, `scene_asteroides` for a lone asteroid): a starry sky, the body at the reference's size
//! and place, a moon's planet large in the corner behind it. Written from the need: the expected places and counts are
//! literal, measured once.
use coeur::rendu::*;
use serde_json::{json, Value};

const L: u32 = 512;
const H: u32 = 384;

fn scene(entree: Value) -> Vec<u8> {
    dessiner_scene_avec(&entree.to_string(), L, H, VERSION_RENDU, None, None).unwrap()
}

fn lum(o: &[u8], i: usize) -> f64 {
    0.2126 * f64::from(o[i * 4]) + 0.7152 * f64::from(o[i * 4 + 1]) + 0.0722 * f64::from(o[i * 4 + 2])
}

/// The mean light of a rectangle given in shares of the width and the height.
fn moyenne(o: &[u8], x0: f64, x1: f64, y0: f64, y1: f64) -> f64 {
    let (l, h) = (L as usize, H as usize);
    let (mut s, mut n) = (0.0, 0.0);
    for y in (y0 * h as f64) as usize..(y1 * h as f64) as usize {
        for x in (x0 * l as f64) as usize..(x1 * l as f64) as usize {
            s += lum(o, y * l + x);
            n += 1.0;
        }
    }
    s / n
}

/// Where the body is: the centroid of the pixels brighter than the sky's stars ever are over a wide patch, in shares.
fn centre_du_corps(o: &[u8]) -> (f64, f64) {
    let (l, h) = (L as usize, H as usize);
    let (mut sx, mut sy, mut n) = (0.0, 0.0, 0.0);
    for y in 0..h {
        for x in 0..l {
            if lum(o, y * l + x) > 40.0 {
                sx += x as f64;
                sy += y as f64;
                n += 1.0;
            }
        }
    }
    (sx / n / l as f64, sy / n / h as f64)
}

fn planete() -> Value {
    json!({ "type": "tellurique", "aspect": { "graine": 7 } })
}

#[test]
fn une_photo_est_opaque_a_la_taille_demandee_et_la_meme_a_chaque_fois() {
    let o = scene(planete());
    assert_eq!(o.len(), (L * H * 4) as usize);
    assert!(o.chunks(4).all(|p| p[3] == 255), "every pixel opaque");
    assert_eq!(o, scene(planete()));
}

#[test]
fn le_ciel_est_etoile() {
    let o = scene(planete());
    // away from the body (the right fifth of the picture, above its lower edge), stars stand out of the black sky: the
    // reference's dust of 1 600 stars a megapixel and its 300 larger ones; measured 23 at 512 × 384, none without them
    let (l, h) = (L as usize, H as usize);
    let mut etoiles = 0;
    for y in 0..h {
        for x in (l * 4 / 5)..l {
            if lum(&o, y * l + x) > 25.0 {
                etoiles += 1;
            }
        }
    }
    assert!(etoiles > 10, "{etoiles} bright pixels in the right fifth");
    // and the sky is the reference's black, not a grey: measured 4.3 on average there
    assert!(moyenne(&o, 0.85, 1.0, 0.0, 0.3) < 10.0);
}

#[test]
fn seul_le_corps_est_au_milieu_un_peu_haut_et_une_lune_se_tient_devant_sa_planete() {
    let seul = scene(planete());
    let (cx, cy) = centre_du_corps(&seul);
    // the reference's place of a body alone: the middle, at 0.45 of the height (the lit side pulls the centroid toward the
    // top left: measured 0.44, 0.40)
    assert!((cx - 0.5).abs() < 0.08 && (cy - 0.45).abs() < 0.08, "alone: {cx}, {cy}");
    // nothing in the bottom right corner (measured 4.3)
    assert!(moyenne(&seul, 0.8, 1.0, 0.85, 1.0) < 12.0);

    let lune = scene(json!({ "type": "rocheux", "aspect": { "graine": 7 }, "mere": { "type": "gazeuse", "aspect": { "graine": 3 } } }));
    // the planet fills the bottom right corner (measured 122)…
    assert!(moyenne(&lune, 0.8, 1.0, 0.85, 1.0) > 30.0, "mother: {}", moyenne(&lune, 0.8, 1.0, 0.85, 1.0));
    // …and the moon stands before it, left of the middle and higher (the reference's 0.42, 0.40 of its square, here
    // centred in a wider picture: 0.44 of the width): its own top left quarter is lit (measured 151), the top right of the
    // picture is sky (measured 4.2)
    assert!(moyenne(&lune, 0.36, 0.44, 0.22, 0.36) > 40.0);
    assert!(moyenne(&lune, 0.75, 1.0, 0.0, 0.3) < 12.0);
    assert_ne!(lune, scene(json!({ "type": "rocheux", "aspect": { "graine": 7 } })));
}

#[test]
fn un_rocher_seul_a_sa_photo_d_asteroide() {
    let o = scene(json!({ "type": "rocheux", "aspect": { "graine": 7, "forme": "rocher" } }));
    assert!(o.chunks(4).all(|p| p[3] == 255));
    // the glow of a star off the top left corner (measured 64 there, 6.6 in the top right one)
    assert!(moyenne(&o, 0.0, 0.1, 0.0, 0.1) > moyenne(&o, 0.9, 1.0, 0.0, 0.1) + 15.0);
    assert_ne!(o, scene(json!({ "type": "rocheux", "aspect": { "graine": 7 } })));
}

#[test]
fn ce_qui_est_refuse() {
    let ok = |e: Value, l: u32, h: u32| dessiner_scene_avec(&e.to_string(), l, h, VERSION_RENDU, None, None);
    assert!(ok(planete(), 512, 512).is_ok());
    // a star's or a comet's photograph is its own (`photo_etoile_comete.rs`); neither is a moon's mother
    assert!(ok(json!({ "type": "rocheux", "mere": { "type": "jaune" } }), L, H).is_err());
    assert!(ok(json!({ "type": "rocheux", "mere": { "type": "comete" } }), L, H).is_err());
    // higher than wide, sides out of [16, 2048], another version
    assert!(ok(planete(), 384, 512).is_err());
    assert!(ok(planete(), 2731, 2048).is_err());
    assert!(ok(planete(), 15, 15).is_err());
    assert!(dessiner_scene_avec(&planete().to_string(), L, H, VERSION_RENDU + 1, None, None).is_err());
}
