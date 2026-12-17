//! The photograph of a formation, as the reference's photographic engine takes it: a belt or a field of asteroids (astres.py
//! `scene_asteroides`), a nebula or an anomaly (`scene_nebuleuse`, and its `lentille`). Opaque, in the reference's own (sRGB)
//! space and finish. The reference's pictures are square; a photograph here may be wider than high, its sky widened and its
//! subject placed as in the reference's square, centred.
//!
//! What the reference reads from its catalogue is read from the formation's `parametres.photo` (`mode`, `nombre`,
//! `poussiere`, `brume`, `couleurs`, `irise`, `rideaux`, `eclat`, `jeunes`, `lentille`, `coeur`, `couleur_lentille`,
//! `teinte`, `echelle`); what it does not fix is drawn from the formation's seed, one draw per setting, as the reference's
//! `Reglages`. The map's own keys serve where the reference has none: the stones' `materiaux`, a cloud's `brume`, `voile`
//! (its colour, and its strength for the gas's brightness) and `lentille`.
use super::corps::tirage;
use super::rochers;
use super::corps::Lumiere;
use super::scene::{bloom, ciel_voile, coller, poser_mere, Sujet};
use super::utile::*;
use serde_json::{Map, Value};

/// How high the reference centres its subject (its `CENTRE_Y`).
const CENTRE_Y: f32 = 0.45;
/// The reference's light of its photographs (`LUMIERE`): from the top left, well toward the viewer.
const LUMIERE: V3 = [-0.62, 0.38, 0.69];

/// What a formation is photographed as.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Genre {
    /// A belt or a field of stones (`scene_asteroides`).
    Asteroides,
    /// A cloud of gas lit from within (`scene_nebuleuse`).
    Nebuleuse,
    /// A nebula, bent round an invisible centre when it has a lens (`scene_nebuleuse` of an `anomalie`).
    Anomalie,
}

impl Genre {
    pub fn lire(s: &str) -> Option<Genre> {
        match s {
            "asteroides" => Some(Genre::Asteroides),
            "nebuleuse" => Some(Genre::Nebuleuse),
            "anomalie" => Some(Genre::Anomalie),
            _ => None,
        }
    }
}

/// The settings of a photograph: a key of `photo` when it is given, else a draw of the formation's seed.
struct Reglages<'a> {
    photo: &'a Map<String, Value>,
    graine: u32,
}

impl Reglages<'_> {
    fn plage(&self, cle: &str, a: f32, b: f32) -> f32 {
        match self.photo.get(cle).and_then(Value::as_f64) {
            Some(v) if v.is_finite() => v as f32,
            _ => tirage(self.graine, cle, a, b),
        }
    }

    fn choix<'b>(&self, cle: &str, options: &[&'b str]) -> &'b str {
        if let Some(v) = self.photo.get(cle).and_then(Value::as_str) {
            if let Some(o) = options.iter().find(|o| **o == v) {
                return o;
            }
        }
        let i = (tirage(self.graine, cle, 0.0, 1.0) * options.len() as f32) as usize;
        options[i.min(options.len() - 1)]
    }

    fn nombre(&self, cle: &str) -> Option<f32> {
        self.photo.get(cle).and_then(Value::as_f64).filter(|v| v.is_finite()).map(|v| v as f32)
    }

    fn oui(&self, cle: &str, defaut: bool) -> bool {
        self.photo.get(cle).and_then(Value::as_bool).unwrap_or(defaut)
    }

    fn couleur(&self, cle: &str) -> Option<V3> {
        self.photo.get(cle).and_then(couleur)
    }
}

/// A colour `#rrggbb` of the reference, read as it is (the reference paints in its own sRGB space).
fn couleur(v: &Value) -> Option<V3> {
    let s = v.as_str()?;
    hex(s).map(|_| srgb_hex(s))
}

/// The veil a cloud's `voile` lays on its sky (`{couleur, force}`, the strength 0.5 by default, the format's).
fn voile_de(p: &Map<String, Value>) -> Option<(V3, f32)> {
    let v = p.get("voile")?;
    let c = couleur(v.get("couleur")?)?;
    let force = v.get("force").and_then(Value::as_f64).map_or(0.5, |f| borne(f as f32, 0.0, 1.0));
    Some((c, force))
}

/// The photograph of a formation, `l × h` opaque RGBA bytes. `parametres` are the formation's (`swn_formations.parametres`),
/// `graine` its seed, `lum` the light of its star (the reference's `lumiere_de`: white mixed with the star's colour, × 1.2),
/// `mere` the planet a field of stones turns round, drawn large in the bottom right corner (the reference's `mere_visible`).
pub(super) fn photo(genre: Genre, parametres: &Map<String, Value>, graine: u32, lum: V3, mere: Option<&Sujet>, l: usize, h: usize) -> Vec<u8> {
    let vide = Map::new();
    let photo = parametres.get("photo").and_then(Value::as_object).unwrap_or(&vide);
    let r = Reglages { photo, graine };
    let img = match genre {
        Genre::Asteroides => asteroides(&r, parametres, lum, mere, l, h),
        Genre::Nebuleuse | Genre::Anomalie => nebuleuse(&r, parametres, genre, l, h),
    };
    let mut sortie = vec![255u8; l * h * 4];
    for (i, p) in img.iter().enumerate() {
        sortie[i * 4] = finir(p[0]);
        sortie[i * 4 + 1] = finir(p[1]);
        sortie[i * 4 + 2] = finir(p[2]);
    }
    sortie
}

/// The stones of a formation, each with its weight; `roche` when none is known.
fn materiaux(p: &Map<String, Value>) -> Vec<(rochers::Materiau, f32)> {
    let mut out: Vec<(rochers::Materiau, f32)> = p
        .get("materiaux")
        .and_then(Value::as_array)
        .map(|l| {
            l.iter()
                .filter_map(|m| {
                    let (nom, poids) = (m.get(0)?.as_str()?, m.get(1)?.as_f64()? as f32);
                    (poids > 0.0 && poids.is_finite()).then_some(())?;
                    Some((rochers::materiau(nom)?, poids))
                })
                .collect()
        })
        .unwrap_or_default();
    if out.is_empty() {
        out.push((rochers::materiau("roche").expect("roche is a material"), 1.0));
    }
    out
}

/// The reference's belt or field of asteroids (`scene_asteroides`): the glow of a star off the top left corner, the planet a
/// field turns round in the bottom right one, a band of
/// haze and dust across the picture, then the stones from the farthest (small, veiled) to the nearest, the largest in the
/// middle. `mode` sets their spread: a `champ` (many, along the band), `clairseme` (few), an `amas` (gathered), `seul` (one
/// large stone among a few shards).
fn asteroides(r: &Reglages, p: &Map<String, Value>, lum: V3, mere: Option<&Sujet>, l: usize, h: usize) -> Vec<V3> {
    let (hf, ox) = (h as f32, (l as f32 - h as f32) / 2.0);
    let mut img = ciel_voile(l, h, r.graine, 1.0, voile_de(p));
    for y in 0..h {
        for x in 0..l {
            let (xx, yy) = ((x as f32 + 0.5 - ox) / hf, (y as f32 + 0.5) / hf);
            let d = (xx + 0.12).hypot(yy + 0.08);
            let k = (0.5 * (-d / 0.18).exp() + 0.12 * (-d / 0.6).exp()) * 0.6;
            img[y * l + x] = ajoute(img[y * l + x], mul(lum, k));
        }
    }
    if let Some(m) = mere {
        poser_mere(&mut img, m, &Lumiere { dir: norme(LUMIERE), couleur: lum }, l, h, ox + 0.88 * hf, 0.95 * hf, 0.42 * hf);
    }
    let mode = r.choix("mode", &["champ", "champ", "clairseme", "amas", "seul"]);
    let (amas, seul) = (mode == "amas", mode == "seul");
    let ang = r.plage("angle", -40.0, -15.0).to_radians();
    let dirb = [ang.cos(), ang.sin()];
    let perp = [-dirb[1], dirb[0]];
    let largeur = r.plage("largeur", 0.07, 0.14) * if amas { 0.6 } else { 1.0 };
    let teinte = r.couleur("brume").or_else(|| p.get("brume").and_then(couleur)).unwrap_or_else(|| srgb_hex("#8a7a66"));
    let g = Gradient::new(r.graine);
    if !seul {
        let force = r.plage("poussiere", 0.08, 0.2);
        for y in 0..h {
            for x in 0..l {
                let (xx, yy) = ((x as f32 + 0.5 - ox) / hf, (y as f32 + 0.5) / hf);
                let dist = (xx - 0.5) * perp[0] + (yy - CENTRE_Y) * perp[1];
                let b = (-(dist / (largeur * 1.3)).powi(2)).exp();
                if b < 1e-4 {
                    continue;
                }
                let b = b * (0.5 + 0.5 * g.fbm([xx * 4.0, yy * 4.0, 2.0], 5, false));
                img[y * l + x] = ajoute(img[y * l + x], mul(teinte, b * force));
            }
        }
    }
    // The dust: a pixel each, softened.
    let mut f = Flux(hache(r.graine ^ 0xa57e_2013));
    let base = match mode {
        "champ" => 2500.0,
        "clairseme" => 900.0,
        "amas" => 1500.0,
        _ => 500.0,
    };
    let k = (base * (hf / 1024.0).powi(2)) as usize;
    let mut grains = vec![[0.0f32; 3]; l * h];
    let ecart = largeur * if amas { 0.5 } else { 0.8 };
    for _ in 0..k {
        let (t, o) = if seul {
            (normale(&mut f) * 0.35, normale(&mut f) * 0.35)
        } else {
            let t = f.entre(-0.75, 0.75) * if amas { 0.35 } else { 1.0 };
            (t, normale(&mut f) * ecart)
        };
        let (px, py) = (ox + (0.5 + dirb[0] * t + perp[0] * o) * hf, (CENTRE_Y + dirb[1] * t + perp[1] * o) * hf);
        let v = f.entre(0.15, 0.7);
        if px >= 0.0 && py >= 0.0 && (px as usize) < l && (py as usize) < h {
            let j = py as usize * l + px as usize;
            grains[j] = ajoute(grains[j], mul(teinte, v * 1.6));
        }
    }
    for (q, gr) in img.iter_mut().zip(flou_gaussien_rect(&grains, l, h, 0.6)) {
        *q = ajoute(*q, mul(gr, 2.2));
    }
    // The stones, from the farthest (small) to the nearest (large).
    let mats = materiaux(p);
    let total: f32 = mats.iter().map(|(_, w)| w).sum();
    let allong = (r.plage("allongement", 0.35, 0.8), 1.0);
    let b = r.plage("bosses", 0.08, 0.2);
    let nombre = match r.nombre("nombre") {
        Some(n) => borne(n, 0.0, 200.0) as usize,
        None => {
            let (a, z) = match mode {
                "champ" => (35.0, 70.0),
                "clairseme" => (10.0, 22.0),
                "amas" => (20.0, 40.0),
                _ => (4.0, 10.0),
            };
            r.plage("nombre_tire", a, z) as usize
        }
    };
    let gros = if seul { r.plage("gros", 0.42, 0.52) } else { r.plage("gros", 0.22, 0.34) };
    let mut tailles: Vec<f32> = (0..nombre)
        .map(|_| {
            let t = hf * 0.012 * (0.14f32 / 0.012).powf(f.suivant().powf(2.6));
            if seul { t.min(hf * 0.04) } else { t }
        })
        .collect();
    tailles.push(hf * gros);
    if mode == "champ" || amas {
        tailles.push(hf * gros * f.entre(0.45, 0.65));
    }
    tailles.sort_by(f32::total_cmp);
    let dernier = tailles.len() - 1;
    let dir = norme(LUMIERE);
    for (i, tl) in tailles.into_iter().enumerate() {
        let (cx, cy) = if i == dernier {
            (0.5 + f.entre(-0.06, 0.06), CENTRE_Y + f.entre(-0.04, 0.05))
        } else if seul {
            (f.entre(0.05, 0.95), f.entre(0.05, 0.9))
        } else {
            let tt = f.entre(-0.7, 0.7) * if amas { 0.4 } else { 1.0 };
            let oo = normale(&mut f) * largeur;
            (0.5 + dirb[0] * tt + perp[0] * oo, CENTRE_Y + dirb[1] * tt + perp[1] * oo)
        };
        let mut u = f.suivant() * total;
        let mat = &mats.iter().find(|(_, w)| { u -= w; u < 0.0 }).unwrap_or(&mats[mats.len() - 1]).0;
        let crat = if tl > hf * 0.15 { 2 + (f.suivant() * 4.0) as usize } else { 0 };
        let forme = rochers::Forme::tirer(&mut f, allong, (b, b + 0.14), crat);
        let (m, px) = rochers::rocher(&g, &forme, tl.round().max(2.0) as usize, mat, lum, dir);
        let loin = 1.0 - (tl / (hf * 0.16)).min(1.0);
        coller(&mut img, l, h, &px, m, ox + cx * hf, cy * hf, 0.35 * loin, mul(teinte, 0.15));
    }
    img
}

/// The reference's palette of a nebula when none is given: rose to turquoise.
const DEFAUT_NEBULEUSE: [(f32, &str); 6] =
    [(0.0, "#3a0f3f"), (0.3, "#b0285e"), (0.5, "#f0607a"), (0.7, "#f4b27a"), (0.85, "#6fd3c9"), (1.0, "#2f8fb8")];

/// The colours of a nebula: `photo.couleurs` (colours read evenly spaced, or `[stop, colour]` pairs), else a ramp from black
/// to its haze (`brume`, or its `voile`'s colour) as the reference's own brown nebula is built round its haze, else the
/// reference's rose to turquoise.
fn palette_nebuleuse(r: &Reglages, p: &Map<String, Value>) -> Vec<(f32, V3)> {
    let defaut = || DEFAUT_NEBULEUSE.iter().map(|(t, c)| (*t, srgb_hex(c))).collect::<Vec<_>>();
    if let Some(l) = r.photo.get("couleurs").and_then(Value::as_array) {
        let cs: Vec<V3> = l.iter().filter_map(couleur).collect();
        if cs.len() >= 2 && cs.len() == l.len() {
            let d = (cs.len() - 1) as f32;
            return cs.into_iter().enumerate().map(|(i, c)| (i as f32 / d, c)).collect();
        }
        let arrets: Vec<(f32, V3)> = l
            .iter()
            .filter_map(|a| Some((borne(a.get(0)?.as_f64()? as f32, 0.0, 1.0), couleur(a.get(1)?)?)))
            .collect();
        if arrets.len() >= 2 && arrets.len() == l.len() && arrets.windows(2).all(|w| w[0].0 <= w[1].0) {
            return arrets;
        }
    }
    let teinte = p.get("brume").and_then(couleur).or_else(|| voile_de(p).map(|(c, _)| c));
    match teinte {
        Some(c) => vec![(0.0, mul(c, 0.16)), (1.0 / 3.0, mul(c, 0.45)), (2.0 / 3.0, mul(c, 0.85)), (1.0, melange(c, [1.0; 3], 0.25))],
        None => defaut(),
    }
}

/// The reference's `teinte_tsv`: hue, saturation, value to colour.
fn teinte_tsv(h: f32, s: f32, v: f32) -> V3 {
    let h = h.rem_euclid(1.0) * 6.0;
    let i = h.floor() as i32 % 6;
    let f = h - h.floor();
    let (p, q, t) = (v * (1.0 - s), v * (1.0 - s * f), v * (1.0 - s * (1.0 - f)));
    match i {
        0 => [v, t, p],
        1 => [q, v, p],
        2 => [p, v, t],
        3 => [p, q, v],
        4 => [t, p, v],
        _ => [v, p, q],
    }
}

/// The reference's nebula (`scene_nebuleuse`): a gas warped into folds, bright where it is dense, threaded with bright
/// filaments and crossed by dark dust, in a soft round outline; a few young stars inside it; the sky dimmed behind it. An
/// anomaly is a nebula too, and its lens bends the picture round an invisible centre. The gas is computed at half the
/// size and enlarged, as the reference does.
fn nebuleuse(r: &Reglages, p: &Map<String, Value>, genre: Genre, l: usize, h: usize) -> Vec<V3> {
    let (hf, ox) = (h as f32, (l as f32 - h as f32) / 2.0);
    let g = Gradient::new(r.graine);
    let f_ = r.plage("echelle", 1.6, 2.6);
    let (sx, sy) = if r.oui("rideaux", false) { (0.7, 2.4) } else { (1.0, 1.0) };
    let irise = r.oui("irise", false);
    let teinte0 = if irise { r.plage("teinte", 0.0, 1.0) } else { 0.0 };
    let pal = palette_nebuleuse(r, p);
    // A cloud's `voile` strength is how much its haze shows on the map: with no `eclat` of its own, the gas shines as much,
    // the format's default strength (0.5) giving the reference's brightness.
    let eclat = r.nombre("eclat").map_or_else(|| voile_de(p).map_or(1.0, |(_, f)| 2.0 * f), |v| borne(v, 0.0, 3.0));
    let pou = r.nombre("poussiere").map_or(0.8, |v| borne(v, 0.0, 1.0));
    let brun = srgb_hex("#2a1a12");
    let (ml, mh) = (l.div_ceil(2), h.div_ceil(2));
    let mut em = vec![[0.0f32; 3]; ml * mh];
    let mut dens = vec![0.0f32; ml * mh];
    for j in 0..mh {
        for i in 0..ml {
            let (xx, yy) = (((i as f32 + 0.5) * 2.0 - ox) / hf, (j as f32 + 0.5) * 2.0 / hf);
            let (x, y) = (xx * f_ * sx, yy * f_ * sy);
            let wx = g.fbm([x + 3.1, y + 1.7, 0.0], 5, false);
            let wy = g.fbm([x + 8.3, y + 2.9, 0.0], 5, false);
            let (x2, y2) = (x + 1.1 * wx, y + 1.1 * wy);
            let rr = ((xx - 0.5) / 0.52).hypot((yy - CENTRE_Y) / 0.46);
            let forme = lisse(1.1, 0.25, rr + 0.45 * g.fbm([xx * 2.5, yy * 2.5, 5.0], 4, false));
            if forme <= 0.0 {
                continue;
            }
            let d = lisse(0.3, 0.85, g.fbm([x2, y2, 1.3], 7, false) * 0.5 + 0.5) * forme;
            let fil = lisse(0.6, 0.97, g.fbm([x2 * 2.2, y2 * 2.2, 2.2], 5, true)) * forme;
            let t = g.fbm([x2 * 0.7 + 4.0, y2 * 0.7, 3.0], 4, false) * 0.5 + 0.5;
            let col = if irise { teinte_tsv(t * 1.6 + fil * 0.25 + teinte0, 0.5, 1.0) } else { degrade(&pal, lisse(0.2, 0.8, t)) };
            let mut e = mul(col, (d * 0.95 + fil * 0.55) * eclat);
            if pou > 0.0 {
                let q = lisse(0.62, 0.93, g.fbm([x2 * 1.3 + 7.0, y2 * 1.3, 4.0], 6, true)) * lisse(1.0, 0.4, rr);
                e = ajoute(mul(e, 1.0 - pou * q), mul(brun, q * d * 0.3));
            }
            em[j * ml + i] = e;
            dens[j * ml + i] = d;
        }
    }
    let em = agrandir(&em, ml, mh, l, h);
    let dens: Vec<f32> = agrandir(&dens.iter().map(|d| [*d, 0.0, 0.0]).collect::<Vec<_>>(), ml, mh, l, h).iter().map(|v| v[0]).collect();
    let mut img = ciel_voile(l, h, r.graine, 1.2, None);
    for ((q, e), d) in img.iter_mut().zip(&em).zip(&dens) {
        *q = ajoute(mul(*q, 1.0 - 0.5 * borne(*d, 0.0, 1.0)), *e);
    }
    // The young stars, each where the gas is dense (forty tries, the last one kept).
    let mut f = Flux(hache(r.graine ^ 0x0e60_7a11));
    let jeunes = r.nombre("jeunes").map_or(6, |v| borne(v, 0.0, 20.0) as usize);
    let bleu = srgb_hex("#cfe0ff");
    for _ in 0..jeunes {
        let (mut px, mut py) = (0.5, 0.5);
        for _ in 0..40 {
            (px, py) = (f.entre(0.15, 0.85), f.entre(0.12, 0.78));
            let (x, y) = (((ox + px * hf) as usize).min(l - 1), ((py * hf) as usize).min(h - 1));
            if dens[y * l + x] > 0.35 {
                break;
            }
        }
        let e = f.entre(0.5, 1.6);
        let portee = (0.1 * hf) as isize;
        let (cx, cy) = ((ox + px * hf) as isize, (py * hf) as isize);
        for y in (cy - portee).max(0)..(cy + portee).min(h as isize) {
            for x in (cx - portee).max(0)..(cx + portee).min(l as isize) {
                let (xx, yy) = ((x as f32 + 0.5 - ox) / hf, (y as f32 + 0.5) / hf);
                let d2 = (xx - px).powi(2) + (yy - py).powi(2);
                let k = (-d2 / 2e-6).exp() * 2.5 * e + (-d2 / 4e-4).exp() * 0.25 * e;
                let j = y as usize * l + x as usize;
                img[j] = ajoute(img[j], mul(bleu, k));
            }
        }
    }
    if let Some(lentille) = lentille_de(r, p, genre) {
        img = lentille.courber(&img, l, h);
    }
    bloom(&mut img, l, h, 0.7, hf / 100.0, 0.5);
    img
}

/// A gravitational lens (astres.py `lentille`): the picture bent round an invisible centre, a bright ring at its edge, the
/// centre itself dark unless `coeur` is false.
struct Lentille {
    rayon: f32,
    couleur: V3,
    coeur: bool,
}

/// The lens of an anomaly: `photo.lentille` (a radius, as a share of the picture's height, or `true` for a drawn one) when
/// given, else the map's `lentille` (`{force, couleur}`: the drawn radius times its strength, its colour). A nebula has none.
fn lentille_de(r: &Reglages, p: &Map<String, Value>, genre: Genre) -> Option<Lentille> {
    if genre != Genre::Anomalie {
        return None;
    }
    let carte = p.get("lentille").and_then(Value::as_object);
    let tire = || r.plage("rayon_lentille", 0.1, 0.16);
    let rayon = match r.photo.get("lentille") {
        Some(Value::Bool(false)) => return None,
        Some(Value::Bool(true)) => tire(),
        Some(Value::Number(n)) => borne(n.as_f64().unwrap_or(0.13) as f32, 0.02, 0.4),
        _ => {
            let force = carte?.get("force").and_then(Value::as_f64).map_or(1.0, |f| f as f32);
            borne(tire() * force, 0.02, 0.4)
        }
    };
    let couleur = r
        .couleur("couleur_lentille")
        .or_else(|| carte.and_then(|c| c.get("couleur")).and_then(couleur))
        .unwrap_or_else(|| srgb_hex("#b48aff"));
    Some(Lentille { rayon, couleur, coeur: r.oui("coeur", true) })
}

impl Lentille {
    fn courber(&self, img: &[V3], l: usize, h: usize) -> Vec<V3> {
        let (hf, ox) = (h as f32, (l as f32 - h as f32) / 2.0);
        let te = self.rayon;
        let mut out = vec![[0.0f32; 3]; l * h];
        for y in 0..h {
            for x in 0..l {
                let (xx, yy) = ((x as f32 + 0.5 - ox) / hf, (y as f32 + 0.5) / hf);
                let (dx, dy) = (xx - 0.5, yy - CENTRE_Y);
                let r2 = (dx * dx + dy * dy).max(1e-6);
                let (sx, sy) = (xx - te * te * dx / r2, yy - te * te * dy / r2);
                let ix = ((ox + sx * hf) as isize).clamp(0, l as isize - 1) as usize;
                let iy = ((sy * hf) as isize).clamp(0, h as isize - 1) as usize;
                let mut c = img[iy * l + ix];
                let rr = r2.sqrt();
                let anneau = (-((rr - te) / (te * 0.06)).powi(2)).exp() * 0.5 + (-((rr - te) / (te * 0.4)).powi(2)).exp() * 0.12;
                if self.coeur {
                    c = mul(c, lisse(te * 0.55, te * 0.9, rr));
                }
                out[y * l + x] = ajoute(c, mul(self.couleur, anneau));
            }
        }
        out
    }
}

/// A picture of `ml × mh` enlarged to `l × h`, bilinear, pixel centres aligned.
fn agrandir(src: &[V3], ml: usize, mh: usize, l: usize, h: usize) -> Vec<V3> {
    let mut out = vec![[0.0f32; 3]; l * h];
    let (kx, ky) = (ml as f32 / l as f32, mh as f32 / h as f32);
    for y in 0..h {
        let fy = ((y as f32 + 0.5) * ky - 0.5).max(0.0);
        let (y0, ty) = ((fy as usize).min(mh - 1), fy.fract());
        let y1 = (y0 + 1).min(mh - 1);
        for x in 0..l {
            let fx = ((x as f32 + 0.5) * kx - 0.5).max(0.0);
            let (x0, tx) = ((fx as usize).min(ml - 1), fx.fract());
            let x1 = (x0 + 1).min(ml - 1);
            let haut = melange(src[y0 * ml + x0], src[y0 * ml + x1], tx);
            let bas = melange(src[y1 * ml + x0], src[y1 * ml + x1], tx);
            out[y * l + x] = melange(haut, bas, ty);
        }
    }
    out
}
