//! The photograph of a body, as the reference's photographic engine takes it (astres.py `scene_corps`, and
//! `scene_asteroides` for a lone asteroid): its starry sky (`ciel`), the mother planet large in the bottom right corner when
//! the body is a moon, the body itself, a bloom. Opaque, in the reference's own (sRGB) space and finish. The reference's
//! pictures are square; a scene here may be wider than high, its sky widened and its bodies placed as in the reference's
//! square, centred.
use super::catalogue::Kind;
use super::corps::{self, Calque, Lumiere};
use super::rochers;
use super::utile::*;
use super::Ctx;
use serde_json::Value;

/// How high the reference centres a body alone (its `CENTRE_Y`).
const CENTRE_Y: f32 = 0.45;

/// The radius of a body alone, as a share of the picture's height (astres.py `RAYONS`; 0.165 with a ring).
fn rayon_seul(kind: Kind, anneau: bool) -> f32 {
    if anneau {
        return 0.165;
    }
    match kind {
        Kind::Tellurique | Kind::Verrouillee | Kind::Gazeuse => 0.33,
        Kind::Glace | Kind::Lave => 0.31,
        Kind::Rocheux => 0.29,
    }
}

/// Does the aspect ask for a ring (as `corps` reads it)?
fn a_anneau(c: &Ctx) -> bool {
    matches!(c.asp.get("anneau"), Some(Value::Bool(true)) | Some(Value::Object(_)))
}

/// The side of the square a body of `rayon` pixels is painted in: its air, and its ring when it has one, fit inside.
fn cote_calque(c: &Ctx, rayon: f32) -> usize {
    let portee = if a_anneau(c) {
        let ext = c.asp.get("anneau").and_then(|a| a.get("exterieur")).and_then(Value::as_f64).map_or(2.3, |v| v as f32);
        ext.max(2.3) + 0.15
    } else {
        1.25
    };
    ((2.0 * rayon * portee).ceil() as usize).max(16)
}

/// A body to lay in a scene: its kind and its context (at any side: a scene paints it again at the side it needs).
pub(super) struct Sujet<'a> {
    pub kind: Kind,
    pub ctx: &'a Ctx,
}

/// The photograph of a body, `l × h` opaque RGBA bytes: the reference's `scene_corps`, or its `scene_asteroides` for a rocky
/// body drawn as one stone. `mere` is the planet a moon turns round, drawn large in the corner behind it.
pub(super) fn photo(corps: &Sujet, mere: Option<&Sujet>, angle: Option<f64>, l: usize, h: usize) -> Vec<u8> {
    let rocher = corps.kind == Kind::Rocheux && corps.ctx.asp.get("forme").and_then(Value::as_str) == Some("rocher");
    let mut img = ciel(l, h, corps.ctx.graine, 1.0);
    let lumiere = lumiere_photo(corps.ctx, angle);
    let ox = (l as f32 - h as f32) / 2.0;
    let hf = h as f32;
    if rocher {
        asteroide_seul(&mut img, corps, mere, &lumiere, l, h);
    } else {
        let (cx, cy, rayon) = if let Some(m) = mere {
            poser_mere(&mut img, m, &lumiere, l, h, ox + 0.98 * hf, 0.99 * hf, 0.46 * hf);
            (0.42, 0.40, 0.22)
        } else {
            (0.5, CENTRE_Y, rayon_seul(corps.kind, a_anneau(corps.ctx)))
        };
        poser_corps(&mut img, corps, &lumiere, l, h, ox + cx * hf, cy * hf, rayon * hf);
        // The reference's bloom (`bloom(img, force=0.3)`), its radius of 6 pixels being that of its 1024-pixel pictures.
        bloom(&mut img, l, h, 0.85, 6.0 * hf / 1024.0, 0.3);
    }
    let mut sortie = vec![255u8; l * h * 4];
    for (i, p) in img.iter().enumerate() {
        sortie[i * 4] = finir(p[0]);
        sortie[i * 4 + 1] = finir(p[1]);
        sortie[i * 4 + 2] = finir(p[2]);
    }
    sortie
}

/// The reference's light of its photographs (`LUMIERE`: from the top left, well toward the viewer), coloured as the body's
/// light; a given `angle` turns it about the view, at the same height.
pub(super) fn lumiere_photo(c: &Ctx, angle: Option<f64>) -> Lumiere {
    let dir = match angle {
        None => norme([-0.62, 0.38, 0.69]),
        Some(a) => {
            let (a, el) = ((a as f32).to_radians(), 0.69f32.asin());
            norme([a.cos() * el.cos(), a.sin() * el.cos(), el.sin()])
        }
    };
    Lumiere { dir, couleur: corps::lumiere_de(c).couleur }
}

/// Paints a body as a sphere of `rayon` pixels centred at `(cx, cy)` and lays it over the image (astres.py `composer`).
#[allow(clippy::too_many_arguments)]
fn poser_corps(img: &mut [V3], s: &Sujet, lumiere: &Lumiere, l: usize, h: usize, cx: f32, cy: f32, rayon: f32) {
    let cote = cote_calque(s.ctx, rayon);
    let ctx = s.ctx.a_cote(cote);
    poser_calque(img, s.kind, &ctx, lumiere, l, h, cx, cy, rayon, cote);
}

/// The mother planet behind a moon: leant away from the viewer, as the reference leans it (`bascule` −0.25).
#[allow(clippy::too_many_arguments)]
pub(super) fn poser_mere(img: &mut [V3], s: &Sujet, lumiere: &Lumiere, l: usize, h: usize, cx: f32, cy: f32, rayon: f32) {
    let cote = cote_calque(s.ctx, rayon);
    let mut ctx = s.ctx.a_cote(cote);
    if let Value::Object(o) = &mut ctx.asp {
        o.insert("_bascule".into(), serde_json::json!(-0.25));
    }
    poser_calque(img, s.kind, &ctx, lumiere, l, h, cx, cy, rayon, cote);
}

#[allow(clippy::too_many_arguments)]
fn poser_calque(img: &mut [V3], kind: Kind, ctx: &Ctx, lumiere: &Lumiere, l: usize, h: usize, cx: f32, cy: f32, rayon: f32, cote: usize) {
    let cq = corps::calque_sous(ctx, kind, std::slice::from_ref(lumiere), Some(rayon));
    composer(img, l, h, &cq, cote, cx, cy);
}

/// `sky × (1 − alpha) + prem + ajout`, the layer's square centred at `(cx, cy)`; what falls outside the image is dropped.
fn composer(img: &mut [V3], l: usize, h: usize, cq: &Calque, cote: usize, cx: f32, cy: f32) {
    let (dx, dy) = ((cx - cote as f32 / 2.0).round() as isize, (cy - cote as f32 / 2.0).round() as isize);
    for y in 0..cote {
        let yy = y as isize + dy;
        if yy < 0 || yy >= h as isize {
            continue;
        }
        for x in 0..cote {
            let xx = x as isize + dx;
            if xx < 0 || xx >= l as isize {
                continue;
            }
            let i = y * cote + x;
            let (a, p, aj) = (cq.alpha[i], cq.prem[i], cq.ajout[i]);
            if a <= 0.0 && aj == [0.0; 3] {
                continue;
            }
            let j = yy as usize * l + xx as usize;
            img[j] = ajoute(ajoute(mul(img[j], 1.0 - a), p), aj);
        }
    }
}

/// Lays a stone (straight RGBA floats of side `m`) centred at `(cx, cy)`, veiled toward `teinte` by `voile` (astres.py
/// `coller`).
#[allow(clippy::too_many_arguments)]
pub(super) fn coller(img: &mut [V3], l: usize, h: usize, px: &[[f32; 4]], m: usize, cx: f32, cy: f32, voile: f32, teinte: V3) {
    let (x0, y0) = ((cx - m as f32 / 2.0).round() as isize, (cy - m as f32 / 2.0).round() as isize);
    for y in 0..m {
        let yy = y as isize + y0;
        if yy < 0 || yy >= h as isize {
            continue;
        }
        for x in 0..m {
            let xx = x as isize + x0;
            if xx < 0 || xx >= l as isize {
                continue;
            }
            let p = px[y * m + x];
            if p[3] <= 0.0 {
                continue;
            }
            let col = melange([p[0], p[1], p[2]], teinte, voile);
            let j = yy as usize * l + xx as usize;
            img[j] = ajoute(mul(img[j], 1.0 - p[3]), mul(col, p[3]));
        }
    }
}

/// The reference's lone asteroid (`scene_asteroides`, mode `seul`): the glow of a star off the top left corner, the mother
/// planet in the bottom right one, a light dust, a few shards far off, and the stone itself large in the middle — the
/// stone of the body's own picture.
fn asteroide_seul(img: &mut [V3], corps: &Sujet, mere: Option<&Sujet>, lumiere: &Lumiere, l: usize, h: usize) {
    let c = corps.ctx;
    let (hf, ox) = (h as f32, (l as f32 - h as f32) / 2.0);
    let lum = lumiere.couleur;
    for y in 0..h {
        for x in 0..l {
            let (xx, yy) = ((x as f32 + 0.5 - ox) / hf, (y as f32 + 0.5) / hf);
            let r = (xx + 0.12).hypot(yy + 0.08);
            let k = (0.5 * (-r / 0.18).exp() + 0.12 * (-r / 0.6).exp()) * 0.6;
            img[y * l + x] = ajoute(img[y * l + x], mul(lum, k));
        }
    }
    if let Some(m) = mere {
        poser_mere(img, m, lumiere, l, h, ox + 0.88 * hf, 0.95 * hf, 0.42 * hf);
    }
    let teinte = vers_srgb(c.col("brume", hex("#8a7a66").unwrap_or([0.3; 3])));
    let mut f = Flux(hache(c.graine ^ 0xa57e_2012));
    // A light dust round the middle, a pixel each, softened.
    let k = (500.0 * (l * h) as f32 / (1024.0 * 1024.0)) as usize;
    let mut grains = vec![[0.0f32; 3]; l * h];
    for _ in 0..k {
        let (t, o) = (normale(&mut f) * 0.35, normale(&mut f) * 0.35);
        let (px, py) = (ox + (0.5 + t) * hf, (CENTRE_Y + o) * hf);
        let v = f.entre(0.15, 0.7);
        if px >= 0.0 && py >= 0.0 && (px as usize) < l && (py as usize) < h {
            let j = py as usize * l + px as usize;
            grains[j] = ajoute(grains[j], mul(teinte, v * 1.6));
        }
    }
    for (p, g) in img.iter_mut().zip(flou_gaussien_rect(&grains, l, h, 0.6)) {
        *p = ajoute(*p, mul(g, 2.2));
    }
    // The shards, from the farthest (small, veiled) to the nearest, then the stone.
    let mat = rochers::rampe(c);
    let g = Gradient::new(c.graine);
    let nombre = 4 + (f.suivant() * 7.0) as usize;
    let allong = (f.entre(0.35, 0.8), 1.0);
    let b = f.entre(0.08, 0.2);
    let mut tailles: Vec<f32> = (0..nombre).map(|_| (hf * 0.012 * (0.14f32 / 0.012).powf(f.suivant().powf(2.6))).min(hf * 0.04)).collect();
    tailles.sort_by(f32::total_cmp);
    for tl in tailles {
        let (cx, cy) = (f.entre(0.05, 0.95), f.entre(0.05, 0.9));
        let forme = rochers::Forme::tirer(&mut f, allong, (b, b + 0.14), 0);
        let (m, px) = rochers::rocher(&g, &forme, tl.round().max(2.0) as usize, &mat, lum, lumiere.dir);
        let loin = 1.0 - (tl / (hf * 0.16)).min(1.0);
        coller(img, l, h, &px, m, ox + cx * hf, cy * hf, 0.35 * loin, mul(teinte, 0.15));
    }
    let gros = f.entre(0.42, 0.52);
    let (cx, cy) = (0.5 + f.entre(-0.06, 0.06), CENTRE_Y + f.entre(-0.04, 0.05));
    let (m, px) = rochers::rocher(&g, &rochers::forme_seule(c), (hf * gros).round() as usize, &mat, lum, lumiere.dir);
    coller(img, l, h, &px, m, ox + cx * hf, cy * hf, 0.0, teinte);
}

/// The reference's starry sky (astres.py `ciel`), `l × h`: a dust of one-pixel stars, then small, middling and bright ones
/// of two to four pixels that stay visible once the picture is shrunk, of the galaxy map's classes (the bigger toward the
/// warm ones), a little grouped as on a true photograph; on the reference's black (`#03040a`). Its sizes and counts are
/// those of the reference at 1024 pixels high, scaled.
pub(super) fn ciel(l: usize, h: usize, graine: u32, densite: f32) -> Vec<V3> {
    ciel_voile(l, h, graine, densite, None)
}

/// The starry sky, and over it, when given, a coloured veil of gas `(colour, strength)` in soft patches (astres.py `ciel`
/// with its `voile`).
pub(super) fn ciel_voile(l: usize, h: usize, graine: u32, densite: f32, voile: Option<(V3, f32)>) -> Vec<V3> {
    let mut img = vec![srgb_hex("#03040a"); l * h];
    let e = h as f32 / 1024.0;
    let aire = (l * h) as f32 / (1024.0 * 1024.0);
    let teintes = ["#ff6e3c", "#ffaa50", "#ffd76e", "#ffeeaf", "#b9d2ff", "#78a0ff"].map(srgb_hex);
    const SEUILS: [f32; 5] = [0.30, 0.55, 0.75, 0.88, 0.96];
    let g = Gradient::new(graine.wrapping_add(11));
    let amas = |x: f32, y: f32| 0.3 + 0.7 * lisse(-0.35, 0.45, g.fbm([x / h as f32 * 2.2, y / h as f32 * 2.2, 0.3], 4, false));
    let mut f = Flux(hache(graine.wrapping_add(999)));
    // numpy's `pareto`: a Lomax draw.
    let pareto = |f: &mut Flux, a: f32| (1.0 - f.suivant()).max(1e-7).powf(-1.0 / a) - 1.0;
    let mut semer = |f: &mut Flux, k: f32, lum: &dyn Fn(&mut Flux) -> f32, sigma: f32, chaud: f32| {
        let k = (k * densite * aire) as usize;
        let s = sigma * e;
        let r = (4.0 * s + 0.5) as isize;
        let noyau: Vec<f32> = if sigma > 0.0 {
            let w: Vec<f32> = (-r..=r).map(|i| (-((i * i) as f32) / (2.0 * s * s)).exp()).collect();
            let somme: f32 = w.iter().sum();
            w.into_iter().map(|v| v / somme).collect()
        } else {
            vec![1.0]
        };
        let pic = if sigma > 0.0 { core::f32::consts::TAU * s * s } else { 1.0 };
        let r = if sigma > 0.0 { r } else { 0 };
        for _ in 0..k {
            let (x, y) = ((f.suivant() * l as f32) as usize, (f.suivant() * h as f32) as usize);
            let (x, y) = (x.min(l - 1), y.min(h - 1));
            let garde = f.suivant() < amas(x as f32, y as f32);
            let v = lum(f);
            let classe = SEUILS.iter().filter(|&&t| t <= (f.suivant() + chaud).clamp(0.0, 0.999)).count();
            if !garde {
                continue;
            }
            let col = mul(teintes[classe], v * pic);
            for (dj, wj) in noyau.iter().enumerate() {
                let yy = y as isize + dj as isize - r;
                if yy < 0 || yy >= h as isize {
                    continue;
                }
                for (di, wi) in noyau.iter().enumerate() {
                    let xx = x as isize + di as isize - r;
                    if xx < 0 || xx >= l as isize {
                        continue;
                    }
                    let j = yy as usize * l + xx as usize;
                    img[j] = ajoute(img[j], mul(col, wi * wj));
                }
            }
        }
    };
    semer(&mut f, 1600.0, &|f| borne(0.04 + pareto(f, 2.6) * 0.18, 0.0, 0.6), 0.0, 0.0);
    semer(&mut f, 260.0, &|f| borne(0.22 + pareto(f, 2.5) * 0.18, 0.0, 0.7), 0.9, 0.0);
    semer(&mut f, 50.0, &|f| f.entre(0.45, 0.9), 1.5, 0.05);
    semer(&mut f, 7.0, &|f| f.entre(0.9, 1.2), 2.2, 0.12);
    if let Some((c, force)) = voile {
        let bz = Gradient::new(graine.wrapping_add(7));
        let ox = (l as f32 - h as f32) / 2.0;
        for y in 0..h {
            for x in 0..l {
                let (xx, yy) = ((x as f32 + 0.5 - ox) / h as f32 * 3.0, (y as f32 + 0.5) / h as f32 * 3.0);
                let v = lisse(-0.1, 0.6, bz.fbm([xx, yy, 0.5], 5, false));
                img[y * l + x] = ajoute(img[y * l + x], mul(c, v * force));
            }
        }
    }
    img
}

/// What is brighter than `seuil` spreads round itself (astres.py `bloom`).
pub(super) fn bloom(img: &mut [V3], l: usize, h: usize, seuil: f32, rayon: f32, force: f32) {
    let fort: Vec<V3> = img.iter().map(|p| mul(*p, lisse(seuil, seuil + 0.4, p[0].max(p[1]).max(p[2])))).collect();
    for (p, b) in img.iter_mut().zip(flou_gaussien_rect(&fort, l, h, rayon)) {
        *p = ajoute(*p, mul(b, force));
    }
}
