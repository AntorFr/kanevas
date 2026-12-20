//! carte-allure (2026-12-17): the photograph of a star and of a comet (`dessiner_scene`), as the reference's photographic engine
//! takes them (astres.py `scene_etoile`, `scene_comete`): a starry sky, a star at its class's size with its corona running out
//! into the sky, a comet with its star's glow beyond the top and its tails running off the picture. Written from the need: the
//! expected places, sizes and lights are literal, measured once.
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

/// The brightest channel of a pixel.
fn eclat(o: &[u8], i: usize) -> u8 {
    o[i * 4].max(o[i * 4 + 1]).max(o[i * 4 + 2])
}

/// The centroid and the count of the pixels whose brightest channel exceeds `seuil`, the centroid in shares of the width and
/// the height.
fn tache(o: &[u8], seuil: u8) -> (f64, f64, f64) {
    let (l, h) = (L as usize, H as usize);
    let (mut sx, mut sy, mut n) = (0.0, 0.0, 0.0);
    for y in 0..h {
        for x in 0..l {
            if eclat(o, y * l + x) > seuil {
                sx += x as f64;
                sy += y as f64;
                n += 1.0;
            }
        }
    }
    ((sx / n + 0.5) / l as f64, (sy / n + 0.5) / h as f64, n)
}

/// The radius of the disc, as a share of the height: from the area of what is as bright as a star's face.
fn rayon(o: &[u8]) -> f64 {
    let (_, _, n) = tache(o, 140);
    (n / std::f64::consts::PI).sqrt() / H as f64
}

#[test]
fn une_etoile_au_milieu_a_la_taille_de_sa_classe() {
    // the reference's radius: 0.24 of the height times its class's size, between 0.1 and 0.31 (measured with what of its
    // corona is as bright as its face: a giant's limb runs a little over)
    for (t, attendu) in [("jaune", 0.242), ("naine_rouge", 0.131), ("naine_blanche", 0.108), ("geante_bleue", 0.320)] {
        let o = scene(json!({ "type": t }));
        let (x, y, _) = tache(&o, 140);
        assert!((x - 0.5).abs() < 0.01 && (y - 0.45).abs() < 0.01, "{t}: {x:.3} {y:.3}");
        assert!((rayon(&o) - attendu).abs() < 0.006, "{t}: {:.3}", rayon(&o));
    }
    // `echelle` frames the thumbnail, not the photograph
    assert!((rayon(&scene(json!({ "type": "jaune", "aspect": { "echelle": 0.7 } }))) - 0.242).abs() < 0.006);
}

#[test]
fn sa_couronne_court_dans_le_ciel_sauf_eteinte() {
    // just above the disc (0.03 to 0.06 of the height beyond its radius of 0.24) against the bottom left corner
    let anneau = |o: &[u8]| moyenne(o, 0.5, 0.52, 0.15, 0.18);
    let o = scene(json!({ "type": "jaune" }));
    let (a, coin) = (anneau(&o), moyenne(&o, 0.0, 0.08, 0.9, 1.0));
    assert!(a > coin + 15.0, "{a:.1} {coin:.1}"); // 25.4 against 5.4
    let eteinte = scene(json!({ "type": "jaune", "aspect": { "disparue": true } }));
    assert!(anneau(&eteinte) < coin, "{:.1}", anneau(&eteinte)); // 4.2
}

#[test]
fn une_comete_tete_en_haut_lueur_de_son_etoile_et_queues_jusqu_au_bord() {
    // the head where its illustration puts it, high on the side of `sens`, in the square of the height centred in the width
    let droite = scene(json!({ "type": "comete", "aspect": { "sens": 1 } }));
    let gauche = scene(json!({ "type": "comete", "aspect": { "sens": -1 } }));
    let (x, y, _) = tache(&droite, 230);
    assert!((x - 0.655).abs() < 0.02 && (y - 0.345).abs() < 0.02, "{x:.3} {y:.3}");
    let (x, y, _) = tache(&gauche, 230);
    assert!((x - 0.345).abs() < 0.02 && (y - 0.345).abs() < 0.02, "{x:.3} {y:.3}");
    // its star glows beyond the top, on the head's side, away from the tails: 18.4 against 4.2
    let (hg, hd) = (moyenne(&droite, 0.0, 0.15, 0.0, 0.1), moyenne(&droite, 0.85, 1.0, 0.0, 0.1));
    assert!(hd > hg + 10.0, "{hd:.1} {hg:.1}");
    let (hg, hd) = (moyenne(&gauche, 0.0, 0.15, 0.0, 0.1), moyenne(&gauche, 0.85, 1.0, 0.0, 0.1));
    assert!(hg > hd + 10.0, "{hg:.1} {hd:.1}");
    // the tails still shine near the picture's edge, 0.7 of the square along their axis from the head: 40.0 against the sky's
    // 4.3 (the illustration on transparency lets them die out before)
    let (sx, sy) = ((64.0 + 0.18 * 384.0) / 512.0, 0.74);
    let (q, ciel) = (moyenne(&droite, sx - 0.02, sx + 0.02, sy - 0.02, sy + 0.02), moyenne(&droite, 0.85, 1.0, 0.85, 1.0));
    assert!(q > ciel + 25.0, "{q:.1} {ciel:.1}");
}

#[test]
fn meme_entree_memes_octets_et_ce_qui_est_refuse() {
    assert_eq!(scene(json!({ "type": "orange" })), scene(json!({ "type": "orange" })));
    assert_eq!(scene(json!({ "type": "comete" })), scene(json!({ "type": "comete" })));
    let ok = |e: Value| dessiner_scene_avec(&e.to_string(), L, H, VERSION_RENDU, None, None);
    // a mother is a moon's only; a formation has its own photograph (`dessiner_formation`)
    assert!(ok(json!({ "type": "jaune", "mere": { "type": "gazeuse" } })).is_err());
    assert!(ok(json!({ "type": "comete", "mere": { "type": "gazeuse" } })).is_err());
    assert!(ok(json!({ "type": "nebuleuse" })).is_err());
}
