//! carte-allure (2026-12-17): the photograph of a formation (`dessiner_formation`), as the reference's photographic engine
//! takes it (astres.py `scene_asteroides`, `scene_nebuleuse` and its `lentille`): a belt's stones and dust along a band across
//! the picture, a nebula's gas in the middle tinted by its haze, an anomaly's lens a ring of its colour round a dark centre.
//! Written from the need: the expected places and values are literal, measured once.
use coeur::rendu::*;
use serde_json::{json, Value};

const L: u32 = 512;
const H: u32 = 384;
/// The reference's subject centre, in shares of the height (its `CENTRE_Y`), the square centred in the wider picture.
const CY: f64 = 0.45;

fn photo(entree: Value) -> Vec<u8> {
    dessiner_formation_avec(&entree.to_string(), L, H, VERSION_RENDU, None).unwrap()
}

fn px(o: &[u8], x: usize, y: usize) -> [f64; 3] {
    let i = (y * L as usize + x) * 4;
    [f64::from(o[i]), f64::from(o[i + 1]), f64::from(o[i + 2])]
}

fn lum(c: [f64; 3]) -> f64 {
    0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
}

/// The mean colour of a rectangle given in shares of the width and the height.
fn moyenne(o: &[u8], x0: f64, x1: f64, y0: f64, y1: f64) -> [f64; 3] {
    let (mut s, mut n) = ([0.0; 3], 0.0);
    for y in (y0 * f64::from(H)) as usize..(y1 * f64::from(H)) as usize {
        for x in (x0 * f64::from(L)) as usize..(x1 * f64::from(L)) as usize {
            let c = px(o, x, y);
            s = [s[0] + c[0], s[1] + c[1], s[2] + c[2]];
            n += 1.0;
        }
    }
    [s[0] / n, s[1] / n, s[2] / n]
}

/// The mean colour on a circle of `rayon` (a share of the height) round the subject's centre.
fn sur_cercle(o: &[u8], rayon: f64) -> [f64; 3] {
    let (h, ox) = (f64::from(H), f64::from(L - H) / 2.0);
    let (mut s, n) = ([0.0; 3], 720);
    for k in 0..n {
        let a = k as f64 / n as f64 * std::f64::consts::TAU;
        let (x, y) = (ox + (0.5 + rayon * a.cos()) * h, (CY + rayon * a.sin()) * h);
        let c = px(o, x as usize, y as usize);
        s = [s[0] + c[0], s[1] + c[1], s[2] + c[2]];
    }
    [s[0] / n as f64, s[1] / n as f64, s[2] / n as f64]
}

/// The radius (a share of the height, by steps of 0.005) where the green of the lens's ring is the brightest.
fn rayon_anneau(o: &[u8]) -> f64 {
    let mut meilleur = (0.0, 0.0);
    for k in 4..80 {
        let r = f64::from(k) * 0.005;
        let c = sur_cercle(o, r);
        let vert = c[1] - (c[0] + c[2]) / 2.0;
        if vert > meilleur.1 {
            meilleur = (r, vert);
        }
    }
    meilleur.0
}

fn ceinture(mode: &str) -> Value {
    json!({ "cle": "ceinture-essai", "genre": "asteroides",
            "parametres": { "de": 2, "a": 3, "materiaux": [["roche", 1]], "photo": { "mode": mode } } })
}

#[test]
fn une_ceinture_pose_ses_pierres_le_long_d_une_bande_au_travers_de_l_image() {
    // A field's band crosses the middle, rising from left to right (the reference's angle of −40° to −15°): its stones and
    // dust light the middle, while the bottom right corner, far below the band, stays sky. Measured 40.1 against 5.3.
    let o = photo(ceinture("champ"));
    let milieu = lum(moyenne(&o, 0.35, 0.65, 0.35, 0.55));
    let coin = lum(moyenne(&o, 0.8, 1.0, 0.8, 1.0));
    assert!(milieu > 25.0, "milieu {milieu}");
    assert!(coin < 10.0, "coin {coin}");
}

#[test]
fn un_champ_autour_d_une_planete_la_montre_en_grand_dans_le_coin() {
    // The reference's `mere_visible`: a field round a planet shows it large in the bottom right corner, behind the stones; a
    // field without one leaves that corner sky. Measured 84.1 against 5.4.
    let mut avec = ceinture("clairseme");
    avec["mere"] = json!({ "type": "tellurique", "aspect": {} });
    let coin = |o: &[u8]| lum(moyenne(o, 0.78, 0.95, 0.8, 1.0));
    let (c_avec, c_sans) = (coin(&photo(avec)), coin(&photo(ceinture("clairseme"))));
    assert!(c_avec > c_sans + 25.0, "avec {c_avec}, sans {c_sans}");
    let mut etoile = ceinture("clairseme");
    etoile["mere"] = json!({ "type": "jaune" });
    assert!(dessiner_formation_avec(&etoile.to_string(), 64, 48, VERSION_RENDU, None).is_err(), "une étoile n'est pas une mère");
}

#[test]
fn les_pierres_d_une_ceinture_sont_de_ses_materiaux() {
    // Ice stones are pale, iron ones dark brown: the middle (the largest stone), under the same yellow light, is brighter and
    // less red with ice. Measured: light 105.0 against 42.2, b − r −9.3 against −29.2.
    let avec = |m: &str| {
        let mut e = ceinture("champ");
        e["parametres"]["materiaux"] = json!([[m, 1]]);
        moyenne(&photo(e), 0.4, 0.6, 0.35, 0.55)
    };
    let (glace, fer) = (avec("glace"), avec("fer"));
    assert!(lum(glace) > lum(fer) * 1.8, "glace {glace:?}, fer {fer:?}");
    assert!((glace[2] - glace[0]) - (fer[2] - fer[0]) > 12.0, "glace {glace:?}, fer {fer:?}");
}

#[test]
fn une_nebuleuse_est_du_gaz_au_milieu_teinte_de_sa_brume() {
    // A cloud with a blue haze and no colours of its own: its gas, in the middle, is blue (b well above r), and brighter than
    // the corners, where the round outline has faded to sky. Measured: middle (r 9.3, b 40.7), corner 4.3.
    let o = photo(json!({ "cle": "nebuleuse-essai", "genre": "nebuleuse",
                          "parametres": { "centres": [[3, 2, 1]], "brume": "#3060ff" } }));
    let milieu = moyenne(&o, 0.35, 0.65, 0.3, 0.6);
    let coin = lum(moyenne(&o, 0.0, 0.12, 0.85, 1.0));
    assert!(milieu[2] > milieu[0] + 20.0, "milieu {milieu:?}");
    assert!(lum(milieu) > coin + 8.0, "milieu {milieu:?}, coin {coin}");
    assert!(coin < 12.0, "coin {coin}");
}

#[test]
fn un_voile_plus_fort_fait_briller_davantage_le_gaz() {
    // The map's `voile` strength, with no `eclat` of its own: 0.2 < 0.5 < 0.9 light the middle more and more, and 0.5 is the
    // reference's brightness (the same bytes as no strength). Measured 12.6 < 24.5 < 41.2.
    let milieu = |force: Option<f64>| {
        let mut voile = json!({ "couleur": "#5a6cff" });
        if let Some(f) = force {
            voile["force"] = json!(f);
        }
        let o = photo(json!({ "cle": "nebuleuse-voile", "genre": "nebuleuse", "parametres": { "voile": voile } }));
        (lum(moyenne(&o, 0.3, 0.7, 0.25, 0.65)), o)
    };
    let ((faible, _), (moyen, o5), (fort, _), (_, od)) = (milieu(Some(0.2)), milieu(Some(0.5)), milieu(Some(0.9)), milieu(None));
    assert!(faible + 3.0 < moyen && moyen + 3.0 < fort, "{faible} {moyen} {fort}");
    assert_eq!(o5, od, "0,5 est le défaut");
}

#[test]
fn la_lentille_d_une_anomalie_est_un_anneau_de_sa_couleur_autour_d_un_centre_noir() {
    // A lens of radius 0.15 of the height, green: the ring is the brightest green at 0.15, the centre is dark (no young star).
    // Measured: ring at 0.150, centre 0.2.
    let o = photo(json!({ "cle": "anomalie-essai", "genre": "anomalie",
                          "parametres": { "photo": { "lentille": 0.15, "couleur_lentille": "#00ff40", "jeunes": 0 } } }));
    let r = rayon_anneau(&o);
    assert!((r - 0.15).abs() <= 0.01, "anneau à {r}");
    let centre = lum(moyenne(&o, 0.47, 0.53, CY - 0.04, CY + 0.04));
    assert!(centre < 3.0, "centre {centre}");
}

#[test]
fn une_lentille_plus_forte_sur_la_carte_courbe_plus_large() {
    // The map's `lentille` (`{force, couleur}`) with no `photo`: its colour tints the ring, and twice the strength makes a ring
    // twice as wide. Measured: 0.065 at force 0.5, 0.130 at force 1.
    let anneau = |force: f64| {
        rayon_anneau(&photo(json!({ "cle": "anomalie-carte", "genre": "anomalie",
                                    "parametres": { "lentille": { "force": force, "couleur": "#00ff40" } } })))
    };
    let (faible, forte) = (anneau(0.5), anneau(1.0));
    assert!(faible > 0.03 && forte > faible * 1.6, "faible {faible}, forte {forte}");
}

#[test]
fn une_nebuleuse_n_a_pas_de_lentille() {
    // The same lens asked of a nebula is not drawn: no green ring (measured: the greenest circle −9.4, red haze).
    let o = photo(json!({ "cle": "nebuleuse-essai", "genre": "nebuleuse",
                          "parametres": { "lentille": { "force": 1, "couleur": "#00ff40" }, "brume": "#ff3030" } }));
    let pire = (4..80).map(|k| { let c = sur_cercle(&o, f64::from(k) * 0.005); c[1] - (c[0] + c[2]) / 2.0 }).fold(f64::MIN, f64::max);
    assert!(pire < 5.0, "vert {pire}");
}

#[test]
fn meme_entree_memes_octets_autre_cle_autre_photo() {
    let a = photo(ceinture("amas"));
    assert_eq!(a, photo(ceinture("amas")));
    let mut autre = ceinture("amas");
    autre["cle"] = json!("ceinture-autre");
    assert_ne!(a, photo(autre));
    assert_eq!(a.len(), (L * H * 4) as usize);
    assert!(a.chunks(4).all(|p| p[3] == 255), "opaque");
}

#[test]
fn refus() {
    let ok = |e: Value, l: u32, h: u32| dessiner_formation_avec(&e.to_string(), l, h, VERSION_RENDU, None);
    assert!(ok(ceinture("champ"), 64, 48).is_ok());
    assert!(ok(ceinture("champ"), 48, 64).is_err(), "plus haute que large");
    assert!(ok(ceinture("champ"), 4096, 2048).is_err(), "trop grande");
    assert!(ok(json!({ "genre": "asteroides" }), 64, 48).is_err(), "sans clé");
    assert!(ok(json!({ "cle": "x", "genre": "planete" }), 64, 48).is_err(), "genre inconnu");
    assert!(ok(json!({ "cle": "x", "genre": "nebuleuse", "parametres": 3 }), 64, 48).is_err(), "paramètres");
    assert!(dessiner_formation_avec(&ceinture("champ").to_string(), 64, 48, VERSION_RENDU + 1, None).is_err());
    assert!(dessiner_formation_avec(&ceinture("champ").to_string(), 64, 48, VERSION_RENDU, Some("jaune")).is_err());
    // Values of the wrong type take their default: the photograph is still drawn.
    assert!(ok(json!({ "cle": "x", "genre": "nebuleuse", "parametres": { "photo": { "jeunes": "six", "couleurs": 4 } } }), 64, 48).is_ok());
}
