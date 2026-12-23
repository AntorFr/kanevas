//! kanevas-carte-normes-moteur: what the review of the renderer found no test for. No reference image: properties, bounds and
//! determinism at an equal seed, each written from the need it names.
use coeur::rendu::*;
use serde_json::json;

fn formation(cle: &str) -> String {
    json!({ "cle": cle, "genre": "asteroides", "parametres": { "mode": "ceinture" } }).to_string()
}

/// The six faces of the sky are drawn from `graine + 7919 · face`: if the offset were lost the cube would show one face six times.
#[test]
fn les_six_faces_du_ciel_se_distinguent_et_les_bornes_du_cote_sont_tenues() {
    let n = 32usize;
    let c = dessiner_ciel_cube_avec(5, n as u32, VERSION_RENDU).unwrap();
    let face = |k: usize| &c[k * n * n * 4..(k + 1) * n * n * 4];
    for a in 0..6 {
        for b in a + 1..6 {
            assert_ne!(face(a), face(b), "faces {a} and {b} are the same sky");
        }
    }
    assert_eq!(dessiner_ciel_cube_avec(5, 16, VERSION_RENDU).unwrap().len(), 6 * 16 * 16 * 4);
    assert!(dessiner_ciel_cube_avec(5, 15, VERSION_RENDU).is_err());
    assert!(dessiner_ciel_cube_avec(5, 1025, VERSION_RENDU).is_err());
    assert!(dessiner_ciel_cube_avec(5, 32, VERSION_RENDU + 1).is_err());
}

/// Every type the catalogue names is drawn at the side asked, the same bytes at each call, and no pixel is half-defined.
#[test]
fn chaque_type_du_catalogue_se_dessine_a_la_taille_demandee_et_a_l_identique() {
    for t in types() {
        let e = json!({ "type": t }).to_string();
        let a = dessiner(&e, 32, VERSION_RENDU).unwrap_or_else(|er| panic!("{t}: {er}"));
        assert_eq!(a.len(), 32 * 32 * 4, "{t}");
        assert_eq!(a, dessiner(&e, 32, VERSION_RENDU).unwrap(), "{t}");
        assert!(a.chunks(4).any(|p| p[3] > 0), "{t} draws nothing");
    }
    assert!(dessiner(r#"{"type":"licorne"}"#, 32, VERSION_RENDU).is_err());
}

/// The key of a formation is its seed: 1 to 200 characters (characters, not bytes), the same photograph for the same key.
#[test]
fn la_cle_d_une_formation_tient_en_un_a_deux_cents_caracteres() {
    let ok = |cle: &str| dessiner_formation_avec(&formation(cle), 48, 32, VERSION_RENDU, None);
    assert!(ok("x").is_ok());
    assert!(ok(&"x".repeat(200)).is_ok());
    assert!(ok(&"é".repeat(200)).is_ok(), "200 characters of two bytes");
    assert!(ok(&"x".repeat(201)).is_err());
    assert!(ok("").is_err());
    assert_eq!(ok(&"k".repeat(200)).unwrap(), ok(&"k".repeat(200)).unwrap());
    assert_ne!(ok(&"k".repeat(200)).unwrap(), ok(&"k".repeat(199)).unwrap(), "the whole key is the seed");
}

/// A photograph of a body may be as high as it is wide (a square), never higher.
#[test]
fn une_photo_carree_est_permise_et_garde_ses_octets_opaques() {
    let e = json!({ "type": "tellurique" }).to_string();
    let o = dessiner_scene_avec(&e, 48, 48, VERSION_RENDU, None, None).unwrap();
    assert_eq!(o.len(), 48 * 48 * 4);
    assert!(o.chunks(4).all(|p| p[3] == 255));
    assert!(dessiner_scene_avec(&e, 48, 49, VERSION_RENDU, None, None).is_err());
}

/// Each material has a sheet of its own, the same at each call, stones on a clear ground; the biggest cell is drawn, one more is refused.
#[test]
fn chaque_materiau_a_sa_planche_et_elle_ne_change_pas() {
    let mut vues: Vec<Vec<u8>> = Vec::new();
    for m in MATERIAUX {
        let a = planche_rochers(m, 24).unwrap_or_else(|e| panic!("{m}: {e}"));
        assert_eq!(a.len(), 96 * 96 * 4, "{m}");
        assert_eq!(a, planche_rochers(m, 24).unwrap(), "{m}");
        assert!(a.chunks(4).any(|p| p[3] == 255) && a.chunks(4).any(|p| p[3] == 0), "{m}: stones on a clear sheet");
        assert!(!vues.contains(&a), "{m} looks like another material");
        vues.push(a);
    }
    assert_eq!(planche_rochers("roche", 256).unwrap().len(), 1024 * 1024 * 4);
    assert!(planche_rochers("roche", 257).is_err());
}

/// The largest crater never leaves [0.07, 0.30] of the diameter, whatever the size, and only grows as the body gets smaller.
#[test]
fn le_plus_grand_cratere_reste_dans_ses_bornes_et_grandit_quand_le_corps_rapetisse() {
    let mut avant = 0.0f32;
    let mut t = 0.5f64;
    while t > 0.0005 {
        let r = rayon_max_crateres(Some(t));
        assert!((0.07..=0.30).contains(&r), "taille {t}: {r}");
        assert!(r >= avant, "taille {t}: {r} < {avant}");
        avant = r;
        t *= 0.9;
    }
    for pas in [None, Some(f64::NAN), Some(-1.0), Some(f64::INFINITY)] {
        assert!((0.07..=0.30).contains(&rayon_max_crateres(pas)), "{pas:?}");
    }
}
