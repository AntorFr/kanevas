//! carte-allure (2026-12-17): the maps of a planet or a moon for the 3D view (`dessiner_cartes`) and the sky round it
//! (`dessiner_ciel_cube`). Written from the need: a projector turns the body as its picture shows it, so the maps hold the
//! picture's surface, their faces join as WebGL reads a cube, and each map follows its setting. Values measured once.
use coeur::rendu::*;
use serde_json::{json, Value};

const N: usize = 64;

fn cartes(entree: Value) -> (Value, Vec<u8>) {
    let o = dessiner_cartes_avec(&entree.to_string(), N as u32, VERSION_RENDU, None, None).unwrap();
    let lg = u32::from_le_bytes([o[0], o[1], o[2], o[3]]) as usize;
    let tete: Value = serde_json::from_slice(&o[4..4 + lg]).unwrap();
    (tete, o[4 + lg..].to_vec())
}

/// The texel `(x, y)` of face `f` of map `k`.
fn texel(o: &[u8], k: usize, f: usize, x: usize, y: usize) -> [u8; 4] {
    let i = ((k * 6 + f) * N * N + y * N + x) * 4;
    [o[i], o[i + 1], o[i + 2], o[i + 3]]
}

/// The mean of channel `c` of map `k` over every face.
fn moyenne(o: &[u8], k: usize, c: usize) -> f64 {
    let mut s = 0.0;
    for f in 0..6 {
        for y in 0..N {
            for x in 0..N {
                s += f64::from(texel(o, k, f, x, y)[c]);
            }
        }
    }
    s / (6 * N * N) as f64
}

#[test]
fn la_forme_de_la_reponse() {
    let (tete, o) = cartes(json!({ "type": "gazeuse", "aspect": { "graine": 3, "anneau": true } }));
    assert_eq!(o.len(), 4 * 6 * N * N * 4 + 1024 * 4);
    assert_eq!(tete["cote"], N);
    // the body's turn is a rotation: its rows are unit vectors, two by two orthogonal
    let r: Vec<Vec<f64>> = (0..3).map(|i| (0..3).map(|j| tete["r"][i][j].as_f64().unwrap()).collect()).collect();
    for i in 0..3 {
        for j in 0..3 {
            let p: f64 = (0..3).map(|k| r[i][k] * r[j][k]).sum();
            assert!((p - if i == j { 1.0 } else { 0.0 }).abs() < 1e-4, "{i} {j} {p}");
        }
    }
    assert!(tete["anneau"]["ri"].as_f64().unwrap() > 1.0);
    assert!(tete["lumiere"]["dir"][0].as_f64().unwrap() < 0.0); // the photograph's light, from the left
    let (sans, o2) = cartes(json!({ "type": "gazeuse", "aspect": { "graine": 3 } }));
    assert!(sans["anneau"].is_null());
    assert!(o2[4 * 6 * N * N * 4..].iter().all(|&b| b == 0));
    // same entry, same bytes
    assert_eq!(o, cartes(json!({ "type": "gazeuse", "aspect": { "graine": 3, "anneau": true } })).1);
}

#[test]
fn les_faces_se_raccordent_comme_webgl_lit_un_cube() {
    // the same directions on either side of an edge: +Z's right column and +X's left, +X's right and −Z's left, +Y's bottom
    // row and +Z's top, −Y's top row and +Z's bottom; a wrong orientation would put another part of the planet there
    let (_, o) = cartes(json!({ "type": "tellurique", "aspect": { "graine": 11 } }));
    let ecart = |a: [u8; 4], b: [u8; 4]| (0..3).map(|c| (i32::from(a[c]) - i32::from(b[c])).abs()).sum::<i32>() as f64;
    let (mut joint, mut hasard) = (0.0, 0.0);
    for i in 0..N {
        joint += ecart(texel(&o, 0, 4, N - 1, i), texel(&o, 0, 0, 0, i));
        joint += ecart(texel(&o, 0, 0, N - 1, i), texel(&o, 0, 5, 0, i));
        joint += ecart(texel(&o, 0, 2, i, N - 1), texel(&o, 0, 4, i, 0));
        joint += ecart(texel(&o, 0, 3, i, 0), texel(&o, 0, 4, i, N - 1));
        // against the same edge read upside down
        hasard += ecart(texel(&o, 0, 4, N - 1, i), texel(&o, 0, 0, 0, N - 1 - i));
        hasard += ecart(texel(&o, 0, 0, N - 1, i), texel(&o, 0, 5, 0, N - 1 - i));
        hasard += ecart(texel(&o, 0, 2, i, N - 1), texel(&o, 0, 4, N - 1 - i, 0));
        hasard += ecart(texel(&o, 0, 3, i, 0), texel(&o, 0, 4, N - 1 - i, N - 1));
    }
    // and against two neighbours inside a face, a texel apart as the two sides of an edge are
    let mut voisins = 0.0;
    for i in 0..N {
        voisins += ecart(texel(&o, 0, 4, N - 2, i), texel(&o, 0, 4, N - 1, i));
        voisins += ecart(texel(&o, 0, 0, 0, i), texel(&o, 0, 0, 1, i));
        voisins += ecart(texel(&o, 0, 2, i, N - 2), texel(&o, 0, 2, i, N - 1));
        voisins += ecart(texel(&o, 0, 4, i, N - 2), texel(&o, 0, 4, i, N - 1));
    }
    let (joint, hasard, voisins) = (joint / (4 * N) as f64, hasard / (4 * N) as f64, voisins / (4 * N) as f64);
    // measured: 31.7 across the edges, 34.4 between neighbours, 114.2 upside down
    assert!(joint < voisins * 1.2, "{joint:.1} {voisins:.1}");
    assert!(hasard > joint * 2.5, "{hasard:.1} {joint:.1}");
}

#[test]
fn chaque_carte_suit_son_reglage() {
    let base = |a: Value| cartes(json!({ "type": "tellurique", "aspect": a })).1;
    // the sea shines (the ground map's shine): 41.6 for a fifth of sea, 172.0 for four fifths
    let (peu, beaucoup) = (moyenne(&base(json!({ "graine": 4, "mer": 0.2 })), 0, 3), moyenne(&base(json!({ "graine": 4, "mer": 0.8 })), 0, 3));
    assert!(beaucoup > peu * 3.0, "{peu:.1} {beaucoup:.1}");
    // clouds (the slope map's fourth channel): none, then 84.2
    assert_eq!(moyenne(&base(json!({ "graine": 4, "nuages": 0 })), 1, 3), 0.0);
    assert!(moyenne(&base(json!({ "graine": 4, "nuages": 0.8 })), 1, 3) > 50.0);
    // the night lights: none without cities, some with (1.5: the cities are sparse)
    assert_eq!(moyenne(&base(json!({ "graine": 4, "villes": 0 })), 3, 0), 0.0);
    assert!(moyenne(&base(json!({ "graine": 4, "villes": 0.8 })), 3, 0) > 0.5);
    // the relief's slope, how far its bytes are from flat: 1.5 (the rounding of flat) without relief, 46.5 with
    let pente = |o: &[u8]| {
        let mut s = 0.0;
        for i in (0..6 * N * N).map(|t| (6 * N * N + t) * 4) {
            s += (0..3).map(|c| (f64::from(o[i + c]) - 127.5).abs()).sum::<f64>();
        }
        s / (6 * N * N) as f64
    };
    let roc = |r: f64| cartes(json!({ "type": "rocheux", "aspect": { "graine": 4, "relief": r } })).1;
    assert!(pente(&roc(0.0)) <= 1.5);
    assert!(pente(&roc(0.8)) > 20.0);
    // a lava world gives light (32.5), an ice world none
    assert!(moyenne(&cartes(json!({ "type": "lave", "aspect": { "graine": 4 } })).1, 2, 0) > 10.0);
    assert_eq!(moyenne(&cartes(json!({ "type": "glace", "aspect": { "graine": 4 } })).1, 2, 0), 0.0);
}

#[test]
fn ce_qui_est_refuse_et_le_ciel() {
    let ok = |e: Value, n: u32| dessiner_cartes_avec(&e.to_string(), n, VERSION_RENDU, None, None);
    // a star, a comet, a formation have no maps; sides out of [16, 1024]; another version
    assert!(ok(json!({ "type": "jaune" }), 64).is_err());
    assert!(ok(json!({ "type": "comete" }), 64).is_err());
    assert!(ok(json!({ "type": "nebuleuse" }), 64).is_err());
    assert!(ok(json!({ "type": "glace" }), 15).is_err());
    assert!(ok(json!({ "type": "glace" }), 1025).is_err());
    assert!(dessiner_cartes_avec(r#"{"type":"glace"}"#, 64, VERSION_RENDU + 1, None, None).is_err());
    // the sky: six faces, opaque, starry, the same for the same seed, another for another
    let c = dessiner_ciel_cube_avec(9, 64, VERSION_RENDU).unwrap();
    assert_eq!(c.len(), 6 * 64 * 64 * 4);
    assert!(c.chunks(4).all(|p| p[3] == 255));
    assert!(c.chunks(4).any(|p| p[0] > 60));
    assert_eq!(c, dessiner_ciel_cube_avec(9, 64, VERSION_RENDU).unwrap());
    assert_ne!(c, dessiner_ciel_cube_avec(10, 64, VERSION_RENDU).unwrap());
    assert!(dessiner_ciel_cube_avec(9, 2048, VERSION_RENDU).is_err());
}

#[test]
fn les_panaches_et_les_cristaux_vont_a_la_vue_3d() {
    // the plumes of the geysers, in the body's frame: none without geysers nor on a world that has none, three at least,
    // more as the value rises; each vent on the sphere, its jet rising away from it
    let panaches = |t: &str, g: f64| cartes(json!({ "type": t, "aspect": { "graine": 5, "geysers": g } })).0["panaches"].as_array().unwrap().clone();
    assert!(panaches("glace", 0.0).is_empty());
    assert!(panaches("tellurique", 1.0).is_empty());
    let (peu, beaucoup) = (panaches("glace", 0.2), panaches("rocheux", 1.0));
    assert!(peu.len() >= 3 && beaucoup.len() > peu.len() && beaucoup.len() <= 8, "{} {}", peu.len(), beaucoup.len());
    for p in &beaucoup {
        let v = |k: &str| -> Vec<f64> { (0..3).map(|i| p[k][i].as_f64().unwrap()).collect() };
        let (b, d) = (v("base"), v("dir"));
        assert!((b.iter().map(|x| x * x).sum::<f64>() - 1.0).abs() < 1e-3, "a vent on the sphere: {b:?}");
        assert!(b.iter().zip(&d).map(|(x, y)| x * y).sum::<f64>() > 0.8, "a jet rising: {b:?} {d:?}");
        assert!(p["haut"].as_f64().unwrap() > 0.05 && p["larg"].as_f64().unwrap() > 0.0 && p["force"].as_f64().unwrap() > 0.0);
    }
    // the crystals' cover, in the fourth channel of the light map: none without, some with
    let cristaux = |c: f64| moyenne(&cartes(json!({ "type": "rocheux", "aspect": { "graine": 5, "cristaux": c } })).1, 2, 3);
    assert_eq!(cristaux(0.0), 0.0);
    assert!(cristaux(1.0) > 1.0, "{}", cristaux(1.0));
}
