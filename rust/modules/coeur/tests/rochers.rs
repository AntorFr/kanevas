//! carte-allure (2026-12-17): the stone sheets of the system map (after astres.py `rochers_carte`): sixteen irregular stones
//! per material, lit from the left. Written from the need: the expected sizes and places are literal.
use coeur::rendu::*;
use std::sync::OnceLock;

/// The six sheets, drawn once for all the tests (a sheet is about a second in a debug build), side by side.
fn planche(m: &str) -> &'static [u8] {
    static PLANCHES: OnceLock<Vec<Vec<u8>>> = OnceLock::new();
    let toutes = PLANCHES.get_or_init(|| {
        std::thread::scope(|s| {
            let fils: Vec<_> = MATERIAUX.iter().map(|m| s.spawn(move || planche_rochers(m, CASE_ROCHER).unwrap())).collect();
            fils.into_iter().map(|f| f.join().unwrap()).collect()
        })
    });
    &toutes[MATERIAUX.iter().position(|x| *x == m).expect("matière connue")]
}

/// The stone of cell `i`: its opaque pixels as `(x, y, rgba)` in the cell's frame.
fn pierre(o: &[u8], case: usize, i: usize) -> Vec<(usize, usize, [u8; 4])> {
    let cote = 4 * case;
    let (cx, cy) = ((i % 4) * case, (i / 4) * case);
    let mut v = Vec::new();
    for y in 0..case {
        for x in 0..case {
            let j = ((cy + y) * cote + cx + x) * 4;
            if o[j + 3] > 0 {
                v.push((x, y, [o[j], o[j + 1], o[j + 2], o[j + 3]]));
            }
        }
    }
    v
}

#[test]
fn une_planche_tient_seize_pierres_chacune_dans_sa_case_sans_toucher_le_bord() {
    let case = CASE_ROCHER as usize;
    for m in MATERIAUX {
        let o = planche(m);
        assert_eq!(o.len(), 16 * case * case * 4, "{m}");
        for i in 0..16 {
            let p = pierre(&o, case, i);
            // a stone of 60 px across, stretched: at least a fifth of its disc, never past its cell's margin
            assert!(p.len() > 600, "{m} pierre {i} : {} pixels", p.len());
            for (x, y, _) in &p {
                assert!(*x >= 2 && *y >= 2 && *x < case - 2 && *y < case - 2, "{m} pierre {i} touche le bord en ({x},{y})");
            }
        }
    }
}

#[test]
fn chaque_pierre_est_eclairee_par_la_gauche() {
    let case = CASE_ROCHER as usize;
    let o = planche("roche");
    for i in 0..16 {
        let p = pierre(&o, case, i);
        let mx = p.iter().map(|(x, _, _)| *x as f32).sum::<f32>() / p.len() as f32;
        let lum = |c: [u8; 4]| c[0] as f32 + c[1] as f32 + c[2] as f32;
        let (mut g, mut ng, mut d, mut nd) = (0.0, 0, 0.0, 0);
        for (x, _, c) in &p {
            if (*x as f32) < mx { g += lum(*c); ng += 1 } else { d += lum(*c); nd += 1 }
        }
        assert!(g / ng as f32 > 1.3 * (d / nd as f32), "pierre {i} : gauche {} droite {}", g / ng as f32, d / nd as f32);
    }
}

#[test]
fn les_pierres_ne_se_ressemblent_pas_et_la_glace_est_plus_claire_que_la_roche_sombre() {
    let case = CASE_ROCHER as usize;
    let o = planche("roche");
    let formes: Vec<usize> = (0..16).map(|i| pierre(&o, case, i).len()).collect();
    let mut distinctes = formes.clone();
    distinctes.sort();
    distinctes.dedup();
    assert!(distinctes.len() >= 12, "seize pierres, {} silhouettes distinctes : {formes:?}", distinctes.len());
    let moyenne = |m: &str| {
        let o = planche(m);
        let p: Vec<_> = (0..16).flat_map(|i| pierre(&o, case, i)).collect();
        p.iter().map(|(_, _, c)| c[0] as f32 + c[1] as f32 + c[2] as f32).sum::<f32>() / p.len() as f32
    };
    assert!(moyenne("glace") > 1.5 * moyenne("roche_sombre"), "glace {} roche sombre {}", moyenne("glace"), moyenne("roche_sombre"));
}

#[test]
fn meme_matiere_memes_octets_et_ce_qui_est_refuse() {
    assert_eq!(planche("fer"), &planche_rochers("fer", CASE_ROCHER).unwrap()[..]);
    assert_ne!(planche("fer"), planche("metal"));
    assert!(planche_rochers("bois", 96).is_err());
    assert!(planche_rochers("roche", 15).is_err());
    assert!(planche_rochers("roche", 257).is_err());
    assert_eq!(planche_rochers("roche", 16).unwrap().len(), 64 * 64 * 4);
}

#[test]
fn la_marge_d_une_pierre_est_celle_que_lit_la_carte() {
    assert_eq!((CASE_ROCHER, TAILLE_ROCHER), (96, 60));
    assert_eq!(MATERIAUX, ["roche", "roche_sombre", "metal", "fer", "glace", "silicate"]);
}

// ---- a rocky body drawn as one stone (`forme: "rocher"`) ---------------------------------------------------------

fn corps_rocher(forme: Option<&str>, angle: f64) -> Vec<u8> {
    corps_rocher_graine(forme, angle, 7)
}

fn corps_rocher_graine(forme: Option<&str>, angle: f64, graine: u32) -> Vec<u8> {
    let mut a = serde_json::json!({ "palette": ["#2f2a25", "#4f4740", "#776d62", "#988c7e"], "echelle": 0.6, "graine": graine });
    if let Some(f) = forme {
        a["forme"] = serde_json::json!(f);
    }
    dessiner_avec(&serde_json::json!({ "type": "rocheux", "aspect": a }).to_string(), 192, VERSION_RENDU, Some(angle), None).unwrap()
}

/// The opaque pixels' area, their centroid and their farthest reach from it.
fn silhouette(o: &[u8], cote: usize) -> (f64, (f64, f64), f64) {
    let (mut n, mut sx, mut sy) = (0.0, 0.0, 0.0);
    for i in 0..cote * cote {
        if o[i * 4 + 3] > 127 {
            n += 1.0;
            sx += (i % cote) as f64;
            sy += (i / cote) as f64;
        }
    }
    let (cx, cy) = (sx / n, sy / n);
    let mut loin: f64 = 0.0;
    for i in 0..cote * cote {
        if o[i * 4 + 3] > 127 {
            loin = loin.max((((i % cote) as f64 - cx).powi(2) + ((i / cote) as f64 - cy).powi(2)).sqrt());
        }
    }
    (n, (cx, cy), loin)
}

#[test]
fn forme_rocher_dessine_un_rocher_irregulier_et_non_un_disque() {
    let (cote, pi) = (192usize, std::f64::consts::PI);
    // how much of the circle of its farthest reach a shape fills: 1 for a disc
    let remplit = |o: &[u8]| {
        let (n, _, loin) = silhouette(o, cote);
        (n / (pi * loin * loin), loin)
    };
    let (mut somme, mut pire) = (0.0, 0.0f64);
    for graine in 1..=8u32 {
        let (s, _) = remplit(&corps_rocher_graine(None, 135.0, graine));
        let (r, loin) = remplit(&corps_rocher_graine(Some("rocher"), 135.0, graine));
        assert!(s > 0.95, "graine {graine}, sphere: {s}");
        // the stone's unstretched sphere is `echelle` of the picture across: its long axis reaches about that far from its
        // centroid, never off the picture
        assert!(loin > 0.2 * cote as f64 && loin < 0.49 * cote as f64, "graine {graine}, reach {loin}");
        somme += r;
        pire = pire.max(r);
    }
    // a stretched, bumped stone leaves part of its circle: measured 0.76 on average over eight seeds, 0.84 at most (a disc 1.0)
    assert!(somme / 8.0 < 0.85 && pire < 0.9, "stones: {} on average, {pire} at most", somme / 8.0);
}

#[test]
fn forme_rocher_tourne_sa_face_eclairee_vers_la_lumiere() {
    let cote = 192usize;
    let lum = |p: &[u8]| f64::from(p[0]) + f64::from(p[1]) + f64::from(p[2]);
    // the bright half of the stone lies on the side of the light: the light's centroid against the shape's
    let decalage = |angle: f64| {
        let o = corps_rocher(Some("rocher"), angle);
        let (_, (cx, _), _) = silhouette(&o, cote);
        let (mut s, mut w) = (0.0, 0.0);
        for i in 0..cote * cote {
            if o[i * 4 + 3] > 127 {
                let l = lum(&o[i * 4..i * 4 + 4]);
                s += l * (i % cote) as f64;
                w += l;
            }
        }
        s / w - cx
    };
    let (droite, gauche) = (decalage(0.0), decalage(180.0));
    // measured +19.4 and −20.4 px at 192 px
    assert!(droite > 4.0 && gauche < -4.0, "light from the right: {droite}, from the left: {gauche}");
}

#[test]
fn forme_sphere_dessine_le_corps_d_avant_et_le_rocher_reste_le_meme_a_chaque_dessin() {
    assert_eq!(corps_rocher(Some("sphere"), 135.0), corps_rocher(None, 135.0));
    assert_eq!(corps_rocher(Some("rocher"), 135.0), corps_rocher(Some("rocher"), 135.0));
    assert_ne!(corps_rocher(Some("rocher"), 135.0), corps_rocher(None, 135.0));
}

#[test]
fn forme_n_est_que_pour_un_rocheux_et_ne_prend_que_ses_deux_mots() {
    use coeur::edition::valider_aspect;
    assert!(valider_aspect("rocheux", r#"{"forme":"rocher"}"#).is_ok());
    assert!(valider_aspect("rocheux", r#"{"forme":"sphere"}"#).is_ok());
    assert!(valider_aspect("rocheux", r#"{"forme":"cube"}"#).is_err());
    assert!(valider_aspect("gazeuse", r#"{"forme":"rocher"}"#).is_err());
    assert!(valider_aspect("glace", r#"{"forme":"rocher"}"#).is_err());
}
