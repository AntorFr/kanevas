//! carte-allure (2026-12-17): the comet seen from above, for the system map (AD-carte-1 amended, after astres.py
//! `vignette_comete`). Written from the need: the expected places and bounds are literal, none comes from the renderer.
use coeur::rendu::*;
use serde_json::{json, Value};

fn dessus(aspect: Value, cote: u32) -> Vec<u8> {
    let mut a = aspect;
    a["vue"] = json!("dessus");
    dessiner(&json!({ "type": "comete", "aspect": a }).to_string(), cote, VERSION_RENDU).unwrap()
}

fn px(o: &[u8], n: usize, x: usize, y: usize) -> [u8; 4] {
    let i = (y * n + x) * 4;
    [o[i], o[i + 1], o[i + 2], o[i + 3]]
}

/// The light a pixel adds to the map: colour times alpha (the map draws it with an additive blend).
fn lumiere(p: [u8; 4]) -> f32 {
    (p[0] as f32 + p[1] as f32 + p[2] as f32) * p[3] as f32 / 255.0
}

#[test]
fn la_tete_est_a_un_dixieme_de_la_largeur_et_a_mi_hauteur() {
    let n = 320;
    let o = dessus(json!({ "tete": 1.2 }), n as u32);
    let mut meilleur = (0.0f32, 0, 0);
    for y in 0..n {
        for x in 0..n {
            let l = lumiere(px(&o, n, x, y));
            if l > meilleur.0 {
                meilleur = (l, x, y);
            }
        }
    }
    let (_, x, y) = meilleur;
    assert!((30..=34).contains(&x), "tête en x = {x}, attendue vers 32 (10 % de 320)");
    assert!((158..=161).contains(&y), "tête en y = {y}, attendue vers 160");
}

#[test]
fn rien_ne_touche_les_bords_meme_une_grosse_tete() {
    for tete in [0.5, 2.045, 5.0] {
        let n = 256;
        let o = dessus(json!({ "tete": tete, "longueur": 2.0, "ouverture": 1.0 }), n as u32);
        for k in 0..2 {
            for i in 0..n {
                for (x, y) in [(i, k), (i, n - 1 - k), (k, i), (n - 1 - k, i)] {
                    assert!(px(&o, n, x, y)[3] <= 4, "tête {tete} : alpha {} en ({x},{y})", px(&o, n, x, y)[3]);
                }
            }
        }
    }
}

#[test]
fn une_courbure_positive_plie_la_poussiere_vers_le_haut_et_negative_vers_le_bas() {
    let n = 256;
    let somme = |o: &[u8], haut: bool| -> f32 {
        let mut s = 0.0;
        for y in 0..n {
            if (haut && y >= n / 2 - 10) || (!haut && y <= n / 2 + 10) {
                continue;
            }
            for x in n / 2..n * 7 / 8 {
                s += lumiere(px(o, n, x, y));
            }
        }
        s
    };
    let base = json!({ "force_gaz": 0.0, "force_poussiere": 1.0, "ouverture": 0.15, "longueur": 0.8 });
    let mut plus = base.clone();
    plus["courbure"] = json!(0.6);
    let mut moins = base;
    moins["courbure"] = json!(-0.6);
    let (p, m) = (dessus(plus, n as u32), dessus(moins, n as u32));
    assert!(somme(&p, true) > 4.0 * somme(&p, false), "courbure 0,6 : haut {} bas {}", somme(&p, true), somme(&p, false));
    assert!(somme(&m, false) > 4.0 * somme(&m, true), "courbure −0,6 : bas {} haut {}", somme(&m, false), somme(&m, true));
}

#[test]
fn la_queue_de_gaz_a_la_couleur_du_gaz() {
    let n = 256;
    let o = dessus(json!({ "force_poussiere": 0.0, "gaz": "#2040ff", "couleur": "#2040ff", "longueur": 0.8 }), n as u32);
    // Along the axis, past the coma, the light is blue.
    let (mut r, mut b) = (0.0f32, 0.0f32);
    for x in n / 3..n * 3 / 4 {
        for y in n / 2 - 3..n / 2 + 3 {
            let p = px(&o, n, x, y);
            r += p[0] as f32 * p[3] as f32;
            b += p[2] as f32 * p[3] as f32;
        }
    }
    assert!(b > 0.0 && b > 3.0 * r, "bleu {b}, rouge {r}");
}

#[test]
fn meme_aspect_memes_octets_autre_graine_autre_comete() {
    let a = json!({ "graine": 12, "tete": 1.4 });
    assert_eq!(dessus(a.clone(), 128), dessus(a.clone(), 128));
    // Another seed is another comet: the striae and filaments move.
    assert_ne!(dessus(a, 128), dessus(json!({ "graine": 13, "tete": 1.4 }), 128));
}

#[test]
fn la_vue_de_profil_fixe_seulement_la_vue_et_la_vue_de_dessus_est_un_autre_dessin() {
    // `vue: "profil"` fixes the view at 0 and moves neither the side nor the angle drawn from the seed; the top view is another drawing
    let entree = |a: Value| json!({ "type": "comete", "aspect": a }).to_string();
    let libre = pose_comete(&entree(json!({}))).unwrap();
    let profil = pose_comete(&entree(json!({ "vue": "profil" }))).unwrap();
    assert_eq!((profil.cote, profil.angle, profil.vue), (libre.cote, libre.angle, 0.0));
    let sans = dessiner(&entree(json!({ "vue": "profil" })), 64, VERSION_RENDU).unwrap();
    assert_ne!(sans, dessus(json!({}), 64));
}

#[test]
fn la_tete_de_comete_est_la_constante_que_lit_la_carte() {
    assert_eq!(TETE_COMETE, 0.1);
}
