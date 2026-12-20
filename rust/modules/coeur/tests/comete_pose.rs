//! `kanevas-comete-pose-moteur` (AD-comete-pose-1 to 3): the pose of a comet — side, angle, view — is drawn from its seed and read
//! by its illustration and its photograph. Written from the need: the ranges, shares and hashes are literal, none comes from the
//! renderer; the comets differ only by their seed (`perihelie`, which the drawings do not read, enters the seed).
use coeur::rendu::*;
use serde_json::{json, Value};

fn sha256(data: &[u8]) -> String {
    const K: [u32; 64] = [
        0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
        0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
        0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
        0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
        0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
        0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
    ];
    let mut h: [u32; 8] = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    let mut m = data.to_vec();
    m.push(0x80);
    while m.len() % 64 != 56 {
        m.push(0);
    }
    m.extend_from_slice(&((data.len() as u64) * 8).to_be_bytes());
    for bloc in m.chunks(64) {
        let mut w = [0u32; 64];
        for i in 0..16 {
            w[i] = u32::from_be_bytes([bloc[4 * i], bloc[4 * i + 1], bloc[4 * i + 2], bloc[4 * i + 3]]);
        }
        for i in 16..64 {
            let s0 = w[i - 15].rotate_right(7) ^ w[i - 15].rotate_right(18) ^ (w[i - 15] >> 3);
            let s1 = w[i - 2].rotate_right(17) ^ w[i - 2].rotate_right(19) ^ (w[i - 2] >> 10);
            w[i] = w[i - 16].wrapping_add(s0).wrapping_add(w[i - 7]).wrapping_add(s1);
        }
        let mut v = h;
        for i in 0..64 {
            let s1 = v[4].rotate_right(6) ^ v[4].rotate_right(11) ^ v[4].rotate_right(25);
            let ch = (v[4] & v[5]) ^ (!v[4] & v[6]);
            let t1 = v[7].wrapping_add(s1).wrapping_add(ch).wrapping_add(K[i]).wrapping_add(w[i]);
            let s0 = v[0].rotate_right(2) ^ v[0].rotate_right(13) ^ v[0].rotate_right(22);
            let maj = (v[0] & v[1]) ^ (v[0] & v[2]) ^ (v[1] & v[2]);
            let t2 = s0.wrapping_add(maj);
            v = [t1.wrapping_add(t2), v[0], v[1], v[2], v[3].wrapping_add(t1), v[4], v[5], v[6]];
        }
        for i in 0..8 {
            h[i] = h[i].wrapping_add(v[i]);
        }
    }
    h.iter().map(|x| format!("{x:08x}")).collect()
}


fn graine(k: usize) -> Value {
    json!({ "perihelie": 1.0 + k as f64 * 0.37 })
}

fn entree(a: &Value) -> String {
    json!({ "type": "comete", "aspect": a }).to_string()
}

fn avec(a: &Value, cle: &str, v: Value) -> Value {
    let mut b = a.clone();
    b[cle] = v;
    b
}

fn pose(a: &Value) -> Pose {
    pose_comete(&entree(a)).unwrap()
}

fn poses(n: usize) -> Vec<Pose> {
    (0..n).map(|k| pose(&graine(k))).collect()
}

/// The k-th comet drawn on the given side, `sens` 1 for all (the drawings must not read it).
fn du_cote(cote: f32, k: usize) -> Value {
    (0..100_000).map(graine).filter(|a| pose(a).cote == cote).nth(k).map(|a| avec(&a, "sens", json!(1))).unwrap()
}

// ---- (1) the draw -----------------------------------------------------------------------------------------------------

/// Panne : la part de côté +1 n'est plus 2/3 (seuil, signe), un angle sort de [−5°, 65°] (échelle, décalage), une vue de [0, 0,9].
#[test]
fn trois_cents_graines_donnent_les_plages_et_les_parts_de_la_pose() {
    let p = poses(300);
    let part = p.iter().filter(|x| x.cote == 1.0).count() as f64 / 300.0;
    assert!((0.60..=0.73).contains(&part), "share of side +1: {part}");
    assert!(p.iter().all(|x| x.cote == 1.0 || x.cote == -1.0));
    assert!(p.iter().all(|x| (-5.0..=65.0).contains(&x.angle)), "angles out of range");
    assert!(p.iter().any(|x| x.angle < 10.0) && p.iter().any(|x| x.angle > 50.0));
    assert!(p.iter().all(|x| (0.0..=0.9).contains(&x.vue)), "views out of range");
    assert!(p.iter().map(|x| x.vue).fold(1.0, f32::min) < 0.15);
    assert!(p.iter().map(|x| x.vue).fold(0.0, f32::max) > 0.75);
}

/// Panne : la vue fixée déplace le côté ou l'angle (le tirage change d'ordre), ou n'est pas 0 / 1.
#[test]
fn profil_donne_la_vue_0_et_face_la_vue_1_avec_le_meme_cote_et_le_meme_angle() {
    for k in 0..300 {
        let a = graine(k);
        let (libre, profil, face) = (pose(&a), pose(&avec(&a, "vue", json!("profil"))), pose(&avec(&a, "vue", json!("face"))));
        assert_eq!((profil.vue, face.vue), (0.0, 1.0), "{k}");
        assert_eq!((profil.cote, profil.angle), (libre.cote, libre.angle), "{k}");
        assert_eq!((face.cote, face.angle), (libre.cote, libre.angle), "{k}");
    }
}

/// Panne : la pose lit le signe de `courbure`, ou le tirage n'est pas stable d'un appel à l'autre.
#[test]
fn la_pose_ne_depend_pas_du_signe_de_la_courbure_et_se_redonne() {
    for k in 0..40 {
        let a = graine(k);
        let p = pose(&a);
        assert_eq!(p, pose(&a));
        // the sign leaves the seed, the magnitude stays in it
        assert_eq!(pose(&avec(&a, "courbure", json!(-0.6))), pose(&avec(&a, "courbure", json!(0.6))));
    }
}

/// Panne : `pose_comete` rend une pose pour autre chose qu'une comète, ou accepte un JSON faux.
#[test]
fn pose_comete_refuse_ce_qui_n_est_pas_une_comete_ni_du_json() {
    assert!(pose_comete(&json!({ "type": "jaune" }).to_string()).is_err());
    assert!(pose_comete(&json!({ "type": "tellurique" }).to_string()).is_err());
    assert!(pose_comete("pas du json").is_err());
    assert!(pose_comete(&json!({ "type": "comete" }).to_string()).is_ok());
}

/// Panne : l'exemple `poses_cometes` lit autre chose que `pose_comete` (une ligne par entrée, `cote angle vue`).
#[test]
fn l_exemple_poses_cometes_rend_les_memes_valeurs() {
    let exe = std::env::current_exe().unwrap();
    let chemin = exe.parent().unwrap().parent().unwrap().join("examples").join("poses_cometes");
    assert!(chemin.exists(), "{chemin:?} is built by `cargo test`");
    let mut entrees = Vec::new();
    let mut attendu = Vec::new();
    for k in 0..300 {
        let a = match k % 3 {
            0 => graine(k),
            1 => avec(&graine(k), "vue", json!("profil")),
            _ => avec(&graine(k), "vue", json!("face")),
        };
        entrees.push(entree(&a));
        attendu.push(pose(&a));
    }
    use std::io::Write;
    let mut enfant = std::process::Command::new(chemin)
        .stdin(std::process::Stdio::piped())
        .stdout(std::process::Stdio::piped())
        .spawn()
        .unwrap();
    enfant.stdin.take().unwrap().write_all((entrees.join("\n") + "\n").as_bytes()).unwrap();
    let sortie = enfant.wait_with_output().unwrap();
    assert!(sortie.status.success());
    let texte = String::from_utf8(sortie.stdout).unwrap();
    let lignes: Vec<&str> = texte.lines().collect();
    assert_eq!(lignes.len(), 300);
    for (l, p) in lignes.iter().zip(&attendu) {
        let v: Vec<f32> = l.split(' ').map(|x| x.parse().unwrap()).collect();
        assert_eq!(v, vec![p.cote, p.angle, p.vue], "{l}");
    }
}

// ---- (2) the head follows the side, not `sens` ------------------------------------------------------------------------

/// The light a pixel adds: colour times alpha.
fn lumiere(p: &[u8]) -> f32 {
    (p[0] as f32 + p[1] as f32 + p[2] as f32) * p[3] as f32 / 255.0
}

/// The centroid, in shares of the width and of the height, of the pixels at 90 % of the picture's brightest light.
fn tete_de(o: &[u8], l: usize, h: usize, ox: f32) -> (f32, f32) {
    let max = o.chunks(4).map(lumiere).fold(0.0, f32::max);
    let (mut sx, mut sy, mut n) = (0.0, 0.0, 0.0);
    for (i, p) in o.chunks(4).enumerate() {
        if lumiere(p) >= 0.9 * max {
            sx += (i % l) as f32 + 0.5;
            sy += (i / l) as f32 + 0.5;
            n += 1.0;
        }
    }
    ((sx / n - ox) / h as f32, sy / n / h as f32)
}

fn illustration(a: &Value, c: u32) -> Vec<u8> {
    dessiner(&entree(a), c, VERSION_RENDU).unwrap()
}

/// Panne : le dessin lit encore `sens` pour placer la tête (faux avant : tête toujours du côté de `sens`).
#[test]
fn cent_cometes_toutes_a_sens_1_les_deux_cotes_et_la_tete_du_cote_oppose_aux_queues() {
    let tous: Vec<Value> = (0..100).map(|k| avec(&graine(k), "sens", json!(1))).collect();
    assert!(tous.iter().any(|a| pose(a).cote == 1.0) && tous.iter().any(|a| pose(a).cote == -1.0));
    for cote in [-1.0f32, 1.0] {
        for k in 0..6 {
            let a = du_cote(cote, k);
            let (x, _) = tete_de(&illustration(&a, 256), 256, 256, 0.0);
            // side +1: the tails run to the right, the head is in the left half
            assert!(if cote == 1.0 { x < 0.5 } else { x > 0.5 }, "side {cote}, head at {x}, {a}");
        }
    }
}

// ---- (3) determinism, the same pose in the illustration and the photograph --------------------------------------------

fn photo(a: &Value) -> Vec<u8> {
    dessiner_scene_avec(&entree(a), 1024, 768, VERSION_RENDU, None, None).unwrap()
}

/// Panne : un tirage non déterministe (horloge, ordre de hachage) dans l'illustration ou la photo.
#[test]
fn deux_rendus_de_la_meme_comete_donnent_les_memes_octets_illustration_et_photo() {
    let a = du_cote(1.0, 0);
    assert_eq!(illustration(&a, 128), illustration(&a, 128));
    assert_eq!(photo(&a), photo(&a));
    let b = du_cote(-1.0, 0);
    assert_eq!(photo(&b), photo(&b));
}

/// Panne : la photo pose la tête ailleurs que l'illustration (une pose pour l'une, une autre pour l'autre).
#[test]
fn la_tete_de_la_photo_est_a_moins_de_0_02_de_celle_de_l_illustration_en_hauteurs() {
    for k in 0..5 {
        for cote in [-1.0f32, 1.0] {
            let a = du_cote(cote, k);
            let (xi, yi) = tete_de(&illustration(&a, 256), 256, 256, 0.0);
            let (xp, yp) = tete_de(&photo(&a), 1024, 768, 128.0);
            assert!((xi - xp).abs() < 0.02 && (yi - yp).abs() < 0.02, "side {cote} #{k}: illustration ({xi:.3} {yi:.3}), photograph ({xp:.3} {yp:.3})");
        }
    }
}

// ---- (4) the star's glow sits on the head's side ----------------------------------------------------------------------

fn moyenne_haut(o: &[u8], l: usize, h: usize, x0: f32, x1: f32) -> f32 {
    let (mut s, mut n) = (0.0, 0.0);
    for y in 0..h / 10 {
        for x in (x0 * l as f32) as usize..(x1 * l as f32) as usize {
            let p = &o[(y * l + x) * 4..];
            s += 0.2126 * p[0] as f32 + 0.7152 * p[1] as f32 + 0.0722 * p[2] as f32;
            n += 1.0;
        }
    }
    s / n
}

/// Panne : la lueur de l'étoile est du mauvais côté (signe de `cote` dans `0,5 − 0,65 · cote`), ou lit `sens`.
#[test]
fn dans_la_photo_le_haut_du_cote_de_la_tete_est_plus_clair() {
    for k in 0..3 {
        let a = du_cote(1.0, k); // tails to the right, head and glow on the left
        let o = photo(&a);
        let (g, d) = (moyenne_haut(&o, 1024, 768, 0.0, 0.15), moyenne_haut(&o, 1024, 768, 0.85, 1.0));
        assert!(g > d + 3.0, "side +1: left {g:.1}, right {d:.1}");
        let a = du_cote(-1.0, k);
        let o = photo(&a);
        let (g, d) = (moyenne_haut(&o, 1024, 768, 0.0, 0.15), moyenne_haut(&o, 1024, 768, 0.85, 1.0));
        assert!(d > g + 3.0, "side -1: left {g:.1}, right {d:.1}");
    }
}

// ---- (5) the top view is untouched ------------------------------------------------------------------------------------

/// Panne : la pose (ou son flux) atteint `comete_dessus`. The hashes were taken on the code of `main`, before the pose, at 64 px.
#[test]
fn la_vue_de_dessus_garde_les_octets_d_avant_la_pose() {
    let attendu = [
        (json!({}), "f1bfb7fb4c88c50dfa25e99e0203cda623d83972fb342ec97d88e379fd54a58a"),
        (json!({ "graine": 12, "tete": 1.4 }), "3baea68bcf4c22fe66827a50fb42761f64edb4f13dcf989fbe3d9cd10c5f8a94"),
        (json!({ "courbure": -0.6, "longueur": 0.9, "gaz": "#2040ff" }), "30e3772ca259169bbef2f86a536bb99dbe5a4f3c368fe801f6fc35fcf0d91070"),
    ];
    for (a, sha) in attendu {
        assert_eq!(sha256(&illustration(&avec(&a, "vue", json!("dessus")), 64)), sha);
    }
}
