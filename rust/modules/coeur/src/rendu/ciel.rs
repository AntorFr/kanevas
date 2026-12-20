//! The sky families: comet, nebula, asteroid belt and field, anomaly.
use super::utile::*;
use super::Ctx;

/// Fade to transparent toward the border of the square, so that no picture is cut by its frame.
fn cadre(dx: f32, dy: f32, demi: f32) -> f32 {
    let m = dx.abs().max(dy.abs()) / demi;
    1.0 - lisse(0.86, 1.0, m)
}

fn tourne(x: f32, y: f32, a: f32) -> (f32, f32) {
    let (c, s) = (a.cos(), a.sin());
    (x * c - y * s, x * s + y * c)
}

/// A comet seen from its side, for its illustration: the reference's layers (astres.py `scene_comete` and
/// `calques_comete`) — a wide dust tail with soft striae, bent by `courbure`, a thin straight gas tail of ridged
/// filaments, the coma and a bright nucleus, a bloom round the head — in the reference's space and finish. The head sits
/// on the side the pose draws from the seed (`pose`), the tails run away from it at the drawn angle; head-on (`vue: "face"`) they are foreshortened and spread as the reference's `vue` 1 does. The sign of
/// `courbure` bends the dust to the other side, its noise mirrored with it; the light fades out inside the square.
/// No sky: its own light only, as straight RGBA whose colour times alpha is that light.
pub fn comete(c: &Ctx) -> Vec<u8> {
    let n = c.cote;
    let nf = n as f32;
    let img = lumiere_comete(c, n, n, false);
    let fort: Vec<V3> = img.iter().map(|p| mul(*p, lisse(0.75, 1.15, p[0].max(p[1]).max(p[2])))).collect();
    let halo = flou_gaussien(&fort, n, nf / 110.0);
    let mut sortie = vec![0u8; n * n * 4];
    for (i, (p, h)) in img.iter().zip(&halo).enumerate() {
        let o = [0, 1, 2].map(|k| finir(p[k] + h[k] * 0.45));
        let a = o[0].max(o[1]).max(o[2]);
        if a == 0 {
            continue;
        }
        // The light must die out inside the square: a round fade about the middle of the picture, through which the
        // tails' axis runs (so the picture stays its own mirror), for what the dust spreads sideways, nothing left at the
        // outer twentieth; then a soft knee that takes away the barely visible alpha.
        let (dx, dy) = ((i % n) as f32 + 0.5 - c.demi, (i / n) as f32 + 0.5 - c.demi);
        let al = f32::from(a) / 255.0 * (1.0 - lisse(0.8, 0.95, (dx * dx + dy * dy).sqrt() / c.demi));
        let al = al * lisse(0.01, 0.06, al);
        if al <= 0.0 {
            continue;
        }
        for k in 0..3 {
            sortie[i * 4 + k] = (f32::from(o[k]) * 255.0 / f32::from(a)).min(255.0) as u8;
        }
        sortie[i * 4 + 3] = (al * 255.0 + 0.5) as u8;
    }
    sortie
}

/// The salt of the comet's pose stream: a flow of its own, so the pose moves neither `stries` and `finesse` nor anything else.
const SEL_POSE: u32 = 0x9053_e1a7;

/// How a comet is posed in its picture (AD-comete-pose-1): drawn from the seed, as the reference draws its scene's pose.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Pose {
    /// `+1`: the tails run to the right, the head on the left; `-1`: the other way.
    pub cote: f32,
    /// Degrees, in [−5, 65]: how far the tails' axis turns toward the bottom (y down).
    pub angle: f32,
    /// In [0, 0.9] drawn, 0 for `vue: "profil"`, 1 for `vue: "face"`: 0 is seen from its side, 1 head-on.
    pub vue: f32,
}

/// The pose of a comet: three draws of a stream of its own, always in this order (side, angle, view), the aspect's `vue`
/// overriding the third without moving the first two.
pub(super) fn pose(c: &Ctx) -> Pose {
    let mut t = Flux(hache(c.graine ^ SEL_POSE));
    let cote = if t.suivant() < 2.0 / 3.0 { 1.0 } else { -1.0 };
    let angle = -5.0 + 70.0 * t.suivant();
    let vue = 0.9 * t.suivant();
    let vue = match c.asp.get("vue").and_then(serde_json::Value::as_str) {
        Some("profil") => 0.0,
        Some("face") => 1.0,
        _ => vue,
    };
    Pose { cote, angle, vue }
}

/// The comet's light, `l × h` linear pixels in the reference's space, before its bloom: the picture's units are its height, its
/// square of `h` centred in the width. `ouvert` (a photograph, on its sky) lets the tails run off the picture and the coma spread,
/// as the reference does; otherwise both die out inside the square.
fn lumiere_comete(c: &Ctx, l: usize, h: usize, ouvert: bool) -> Vec<V3> {
    let Pose { cote, angle, vue } = pose(c);
    let courbure = borne(c.f("courbure", 0.45), -1.0, 1.0);
    let signe = if courbure < 0.0 { -1.0f32 } else { 1.0 };
    let longueur = borne(c.f("longueur", 0.55), 0.05, 2.0) * (1.0 - 0.65 * vue);
    let ouverture = borne(c.f("ouverture", 0.25), 0.01, 1.0) * (1.0 + 1.6 * vue);
    let tete = borne(c.f("tete", 1.2), 0.1, 5.0) * (1.0 + 0.5 * vue);
    let fp = borne(c.f("force_poussiere", 0.7), 0.0, 2.0);
    let fg = borne(c.f("force_gaz", 0.8), 0.0, 2.0);
    // The same draws as the top view: the illustration and the map show one comet.
    let mut tirage = Flux(hache(c.graine ^ 0xc0e7_e7e5));
    let stries = tirage.entre(0.5, 1.5);
    let finesse = tirage.entre(0.12, 0.3);
    let col_t = vers_srgb(c.col("couleur", c.pal_i(0)));
    let col_g = mul(vers_srgb(c.col("gaz", c.pal_i(1))), fg);
    let col_p = mul(vers_srgb(c.col("poussiere", c.pal_i(2))), fp);
    let g = Gradient::new(c.graine);
    // The head and the way of the tails, in the picture's units (y down): the drawn pose; the head backs off from the middle
    // against the tails along the axis, the more as the comet is seen from its side: the axis keeps running through the middle.
    let (ax, ay) = (cote * angle.to_radians().cos(), angle.to_radians().sin());
    let recul = 0.12 + 0.18 * (1.0 - vue);
    let (hx, hy) = (0.5 - ax * recul, 0.5 - ay * recul);
    let hf = h as f32;
    let ox = (l as f32 - hf) / 2.0;
    let mut img = vec![[0.0f32; 3]; l * h];
    for y in 0..h {
        let yy = (y as f32 + 0.5) / hf - hy;
        for x in 0..l {
            let xx = (x as f32 + 0.5 - ox) / hf - hx;
            let a = xx * ax + yy * ay;
            // Across the axis, turned so that the other side and the other sign of `courbure` are mirror images.
            let cc = (-xx * ay + yy * ax) * -cote * signe;
            let ap = a.max(0.0);
            // The reference lets its tails run off the picture; here they thin out along the axis, from beyond the head to the
            // edge of the round fade, as a tail fading into the sky does.
            let debut = lisse(-0.02, 0.04, a) * if ouvert { 1.0 } else { 1.0 - lisse(0.3, 0.74, a) };
            let mut v = [0.0f32; 3];
            if debut > 0.0 {
                let cb = cc + courbure.abs() * ap * ap;
                let w = 0.014 * tete + ap * ouverture;
                let mut pous = (-(cb / w) * (cb / w)).exp() * (-ap / longueur).exp() * debut;
                if pous > 1e-5 {
                    pous *= 0.7 + 0.3 * g.fbm([cb / w * 2.5, ap * 1.5, 0.0], 4, false) * stries;
                    v = ajoute(v, mul(col_p, pous));
                }
                let wi = 0.005 * tete + ap * ouverture * finesse;
                if cc.abs() - 0.03 * ap < 5.0 * wi {
                    let ci = cc + 0.03 * ap * g.fbm([ap * 2.0, 0.5, 0.0], 3, false);
                    let mut ion = (-(ci / wi) * (ci / wi)).exp() * (-ap / (longueur * 1.8)).exp() * debut;
                    if ion > 1e-5 {
                        ion *= 0.35 + 0.9 * lisse(0.35, 0.95, g.fbm([ci / wi * 1.2, ap * 0.6, 2.0], 4, true));
                        v = ajoute(v, mul(col_g, ion));
                    }
                }
            }
            let rr = (xx * xx + yy * yy).sqrt();
            // The reference lets a big coma run off its picture; here it dies out round the head, before the fade.
            let chev = ((-rr / (0.022 * tete)).exp() * 0.9 + (-rr / (0.07 * tete)).exp() * 0.22) * if ouvert { 1.0 } else { 1.0 - lisse(0.0, 0.135, rr) };
            let noyau = (-(rr / 0.0035) * (rr / 0.0035)).exp() * 2.5;
            img[y * l + x] = ajoute(ajoute(v, mul(col_t, chev)), [noyau; 3]);
        }
    }
    img
}

/// The photograph of a comet, `l × h` opaque RGBA bytes (astres.py `scene_comete`): its sky (1.1 the reference's density), the
/// glow of its star beyond the picture's top, on the side opposite its tails, in `lumiere` (the star's light), the comet's light
/// running off the picture, a bloom. The same comet as its illustration: its head and tails in the same place, at the height.
pub(super) fn comete_photo(c: &Ctx, lumiere: V3, l: usize, h: usize) -> Vec<u8> {
    let hf = h as f32;
    let ox = (l as f32 - hf) / 2.0;
    let cote = pose(c).cote;
    let mut img = super::scene::ciel(l, h, c.graine, 1.1);
    let lueur = mul(lumiere, 0.25 * 0.5);
    let (gx, gy) = (0.5 - 0.65 * cote, -0.12);
    for (i, (p, q)) in img.iter_mut().zip(lumiere_comete(c, l, h, true)).enumerate() {
        let (x, y) = (((i % l) as f32 + 0.5 - ox) / hf, ((i / l) as f32 + 0.5) / hf);
        let d = ((x - gx) * (x - gx) + (y - gy) * (y - gy)).sqrt();
        *p = ajoute(ajoute(*p, mul(lueur, (-d / 0.2).exp())), q);
    }
    // The reference's bloom of a comet (`bloom(img, seuil=0.75, rayon=n / 110, force=0.45)`).
    super::scene::bloom(&mut img, l, h, 0.75, hf / 110.0, 0.45);
    let mut sortie = vec![255u8; l * h * 4];
    for (i, p) in img.iter().enumerate() {
        sortie[i * 4] = finir(p[0]);
        sortie[i * 4 + 1] = finir(p[1]);
        sortie[i * 4 + 2] = finir(p[2]);
    }
    sortie
}


/// Where the head sits in the top view, as a share of its width, at mid-height (the map reads it: astres.py `TETE_COMETE`).
pub const TETE_COMETE: f32 = 0.1;

/// The comet seen from above, for the system map: the reference's top view (astres.py `vignette_comete` and
/// `calques_comete`). The head at `TETE_COMETE` of the width and mid-height, the tails toward +x: a wide dust tail bending
/// toward −y (the top) for a positive `courbure`, with soft striae; a thin straight gas tail of ridged filaments; the coma
/// and a bright nucleus; a bloom round the head. No sky and no frame: its own light only, in the reference's space, as
/// straight RGBA whose colour times alpha is the light to add (the map draws it with an additive blend). The map asks it
/// with `vue: "dessus"`, a view of its own the editor does not offer.
pub fn comete_dessus(c: &Ctx) -> Vec<u8> {
    let n = c.cote;
    let longueur = borne(c.f("longueur", 0.55), 0.05, 2.0);
    let ouverture = borne(c.f("ouverture", 0.25), 0.01, 1.0);
    let tete = borne(c.f("tete", 1.2), 0.1, 5.0);
    let courbure = borne(c.f("courbure", 0.45), -1.0, 1.0);
    let fp = borne(c.f("force_poussiere", 0.7), 0.0, 2.0);
    let fg = borne(c.f("force_gaz", 0.8), 0.0, 2.0);
    // The reference draws these two from its seed when the body does not set them; Kanevas has no key for them.
    let mut tirage = Flux(hache(c.graine ^ 0xc0e7_e7e5));
    let stries = tirage.entre(0.5, 1.5);
    let finesse = tirage.entre(0.12, 0.3);
    // The reference adds light in its own (sRGB) space: the colours are read back from the linear ones.
    let srgb = |v: V3| [v[0].sqrt(), v[1].sqrt(), v[2].sqrt()];
    let col_t = srgb(c.col("couleur", c.pal_i(0)));
    let col_g = mul(srgb(c.col("gaz", c.pal_i(1))), fg);
    let col_p = mul(srgb(c.col("poussiere", c.pal_i(2))), fp);
    let g = Gradient::new(c.graine);
    let mut img = vec![[0.0f32; 3]; n * n];
    for y in 0..n {
        let yy = ((y as f32 + 0.5) / n as f32 - 0.5) * 1.5;
        for x in 0..n {
            let xx = (x as f32 + 0.5) / n as f32 * 1.5 - 1.5 * TETE_COMETE;
            let fondu = lisse(1.35, 1.15, xx) * lisse(0.75, 0.6, yy.abs());
            if fondu <= 0.0 {
                continue;
            }
            let ap = xx.max(0.0);
            let debut = lisse(-0.02, 0.04, xx);
            let mut v = [0.0f32; 3];
            if debut > 0.0 {
                // Dust: wide, curved, fading with the distance, soft striae across it.
                let cb = yy + courbure * ap * ap;
                let w = 0.014 * tete + ap * ouverture;
                let mut pous = (-(cb / w) * (cb / w)).exp() * (-ap / longueur).exp() * debut;
                if pous > 1e-5 {
                    pous *= 0.7 + 0.3 * g.fbm([cb / w * 2.5, ap * 1.5, 0.0], 4, false) * stries;
                    v = ajoute(v, mul(col_p, pous));
                }
                // Gas: thin, straight but for a slow wave, in ridged filaments.
                let wi = 0.005 * tete + ap * ouverture * finesse;
                if yy.abs() - 0.03 * ap < 5.0 * wi {
                    let ci = yy + 0.03 * ap * g.fbm([ap * 2.0, 0.5, 0.0], 3, false);
                    let mut ion = (-(ci / wi) * (ci / wi)).exp() * (-ap / (longueur * 1.8)).exp() * debut;
                    if ion > 1e-5 {
                        ion *= 0.35 + 0.9 * lisse(0.35, 0.95, g.fbm([ci / wi * 1.2, ap * 0.6, 2.0], 4, true));
                        v = ajoute(v, mul(col_g, ion));
                    }
                }
            }
            // Coma and nucleus. The coma is pressed toward the star (behind the head here), as a real one is: it dies out before
            // the left edge of the picture, where the reference cuts the coma of a big head into a straight edge of light.
            let rr = (xx * xx + yy * yy).sqrt();
            let xc = if xx < 0.0 { xx * 2.5 } else { xx };
            let rc = (xc * xc + yy * yy).sqrt();
            let chev = ((-rc / (0.022 * tete)).exp() * 0.9 + (-rc / (0.07 * tete)).exp() * 0.22) * (1.0 - lisse(-0.11, -0.148, xx));
            let noyau = (-(rr / 0.0035) * (rr / 0.0035)).exp() * 2.5;
            v = ajoute(ajoute(v, mul(col_t, chev)), [noyau; 3]);
            img[y * n + x] = mul(v, fondu);
        }
    }
    // Bloom: what is brighter than 0.75 spreads round itself (astres.py `bloom`).
    let fort: Vec<V3> = img.iter().map(|p| mul(*p, lisse(0.75, 1.15, p[0].max(p[1]).max(p[2])))).collect();
    let halo = flou_gaussien(&fort, n, n as f32 / 110.0);
    let mut sortie = Vec::with_capacity(n * n * 4);
    for (p, h) in img.iter().zip(&halo) {
        // Soft shoulder above 0.82, then 8 bits; alpha is the brightest channel, the colour divided by it (astres.py `finir`).
        let o = [0, 1, 2].map(|i| {
            let v = p[i] + h[i] * 0.45;
            let v = if v > 0.82 { 0.82 + (1.0 - (-(v - 0.82) * 4.0).exp()) * 0.18 } else { v };
            (borne(v, 0.0, 1.0) * 255.0) as u8
        });
        let a = o[0].max(o[1]).max(o[2]);
        if a == 0 {
            sortie.extend_from_slice(&[0, 0, 0, 0]);
            continue;
        }
        for v in o {
            sortie.push((v as f32 * 255.0 / a as f32).min(255.0) as u8);
        }
        sortie.push(a);
    }
    sortie
}

/// A nebula: warped clouds of the palette, dust lanes, a few embedded stars, a soft round edge.
pub fn nebuleuse(c: &Ctx) -> Vec<Px> {
    let n = c.cote;
    let densite = borne(c.f("densite", 0.6), 0.1, 1.0);
    let etoiles = borne(c.f("etoiles", 0.5), 0.0, 1.0);
    let (c0, c1, c2) = (c.pal_i(0), c.pal_i(1), c.pal_i(2));
    let c0 = c.col("brume", c0);
    let br = c.bruit;
    let oct = if c.cote <= 32 { 3 } else if c.cote <= 128 { 4 } else { 5 };
    let mut sortie = vec![[0.0f32; 4]; n * n];
    let (ox, oy) = (alea(c.graine) * 20.0, alea(hache(c.graine)) * 20.0);
    for y in 0..n {
        for x in 0..n {
            let (dx, dy) = (x as f32 + 0.5 - c.demi, y as f32 + 0.5 - c.demi);
            let (u, v) = (dx / c.demi, dy / c.demi);
            let r = (u * u + v * v).sqrt();
            let masque = 1.0 - lisse(0.55, 1.0, r);
            let mut px: Px = [0.0; 4];
            if masque > 0.0 {
                let p = [u * 1.6 + ox, v * 1.6 + oy, 0.7];
                let q = br.fbm(p, oct);
                let w = br.fbm([p[0] * 1.4 + q * 2.2, p[1] * 1.4 - q * 1.8, 2.3], oct);
                let nuage = lisse(0.5 - 0.25 * densite, 0.85, w);
                let veine = lisse(0.55, 0.8, br.crete([p[0] * 1.8 + 9.0, p[1] * 1.8, 4.1], 3));
                let t = borne(q * 0.9 + (w - 0.5) * 0.8, 0.0, 1.0);
                let mut col = melange(c0, c1, t);
                col = melange(col, c2, lisse(0.62, 0.95, w) * 0.85);
                let chaud = lisse(0.7, 1.0, w);
                col = mul(col, 0.7 + 0.9 * chaud);
                let vide = 1.0 - 0.6 * lisse(0.6, 0.85, br.fbm([p[0] * 2.4 - 5.0, p[1] * 2.4, 1.9], 3)) * (1.0 - chaud);
                let a = borne(nuage * masque * vide * (0.7 + 0.5 * densite) + veine * 0.05 * masque, 0.0, 1.0);
                px = [col[0] * a, col[1] * a, col[2] * a, a];
            }
            sortie[y * n + x] = px;
        }
    }
    // Stars on a coarse grid, a few per picture, each one a small bright point with a halo.
    if etoiles > 0.0 {
        let mut g = Flux(hache(c.graine ^ 0x5eed));
        let nb = (4.0 + 22.0 * etoiles) as usize;
        for _ in 0..nb {
            let (sx, sy) = (g.entre(-0.8, 0.8), g.entre(-0.8, 0.8));
            let (rayon, teinte) = (g.entre(0.5, 1.6), g.suivant());
            if sx * sx + sy * sy > 0.75 {
                continue;
            }
            let col = melange([1.0, 0.95, 0.85], [0.8, 0.9, 1.0], teinte);
            ajoute_point(&mut sortie, n, c.demi + sx * c.demi, c.demi + sy * c.demi, rayon * (c.cote as f32 / 128.0).max(0.7), col, 1.0);
        }
    }
    sortie
}

/// A round soft point, added over the buffer.
fn ajoute_point(buf: &mut [Px], n: usize, cx: f32, cy: f32, r: f32, col: V3, i: f32) {
    let ext = (r * 12.0).ceil() as i32 + 1;
    for y in (cy as i32 - ext).max(0)..=(cy as i32 + ext).min(n as i32 - 1) {
        for x in (cx as i32 - ext).max(0)..=(cx as i32 + ext).min(n as i32 - 1) {
            let d = (((x as f32 + 0.5 - cx).powi(2) + (y as f32 + 0.5 - cy).powi(2)) as f32).sqrt();
            let g = (-(d / r).powi(2) * 1.2).exp() * 0.9 + (-(d / (r * 3.0)).powi(2)).exp() * 0.25;
            let p = lueur(col, g * i);
            let b = &mut buf[y as usize * n + x as usize];
            *b = dessus(p, *b);
        }
    }
}

/// A belt (seen as an oblique band of rocks) or a field of asteroids (a loose cloud with a few big ones).
pub fn roches(c: &Ctx, ceinture: bool) -> Vec<Px> {
    let n = c.cote;
    let cote = c.cote as f32;
    let densite = borne(c.f("rochers", 0.8), 0.1, 1.5);
    let mut g = Flux(hache(c.graine ^ 0xa57e));
    let br = c.bruit;
    let ang = g.entre(-0.55, -0.15);
    let a = c.f("lumiere", 135.0).to_radians();
    let l = norme([a.cos() * 0.8, -a.sin() * 0.8, 0.6]);
    let (rx, ry) = (0.78, g.entre(0.26, 0.36));
    let mut sortie = vec![[0.0f32; 4]; n * n];
    let teinte = |i: f32| -> V3 { rampe(&c.pal, i) };
    // A haze of dust under the rocks: the band exists even where the rocks are sub-pixel.
    for y in 0..n {
        for x in 0..n {
            let (dx, dy) = (x as f32 + 0.5 - c.demi, y as f32 + 0.5 - c.demi);
            let (u, v) = (dx / c.demi, dy / c.demi);
            let m = if ceinture {
                let (bx, by) = tourne(u, v, -ang);
                let re = ((bx / rx / 2.0).powi(2) + (by / ry / 2.0).powi(2)).sqrt() * 2.0;
                (-((re - 1.0) / 0.2).powi(2)).exp() * 0.5
            } else {
                (-((u * u + v * v) / 0.22)).exp() * 0.4
            };
            if m > 0.01 {
                let f = br.fbm([u * 3.0, v * 3.0, 0.4], 3);
                let a = m * (0.45 + 0.9 * f) * cadre(dx, dy, c.demi);
                let col = teinte(0.5 + 0.3 * f);
                sortie[y * n + x] = [col[0] * a * 0.55, col[1] * a * 0.55, col[2] * a * 0.55, a * 0.55];
            }
        }
    }
    let nb = (180.0 + 260.0 * densite) as usize;
    let mut roches: Vec<(f32, f32, f32, f32, f32)> = Vec::with_capacity(nb);
    for _ in 0..nb {
        let (cx, cy, rr) = if ceinture {
            let t = g.entre(0.0, 6.2832);
            let ecart = (g.suivant() + g.suivant() + g.suivant() - 1.5) * 0.3;
            let (bx, by) = ((1.0 + ecart) * rx * t.cos(), (1.0 + ecart) * ry * t.sin());
            let (px, py) = tourne(bx, by, ang);
            (px, py, g.entre(0.0, 1.0))
        } else {
            let (a1, a2) = (g.suivant() * 6.2832, (g.suivant() + g.suivant() + g.suivant()) / 3.0);
            (a1.cos() * a2 * 0.8, a1.sin() * a2 * 0.8, g.entre(0.0, 1.0))
        };
        // Sizes follow a power law: many pebbles, few boulders.
        let taille = 0.006 + 0.04 * rr.powi(if ceinture { 4 } else { 3 });
        roches.push((cx, cy, taille, g.suivant(), g.suivant()));
    }
    roches.sort_by(|a, b| a.1.partial_cmp(&b.1).unwrap_or(std::cmp::Ordering::Equal));
    for (cx, cy, t, h1, h2) in roches {
        let (px, py) = (c.demi + cx * c.demi, c.demi + cy * c.demi);
        let r = (t * c.demi).max(0.75);
        let ext = (r * 1.5).ceil() as i32 + 1;
        let col0 = teinte(h1);
        let phase = h2 * 6.28;
        for y in (py as i32 - ext).max(0)..=(py as i32 + ext).min(n as i32 - 1) {
            for x in (px as i32 - ext).max(0)..=(px as i32 + ext).min(n as i32 - 1) {
                let (dx, dy) = (x as f32 + 0.5 - px, y as f32 + 0.5 - py);
                let th = dy.atan2(dx);
                let forme = 1.0 + 0.22 * (3.0 * th + phase).sin() + 0.12 * (5.0 * th + phase * 2.0).sin();
                let d = (dx * dx + dy * dy).sqrt() / forme;
                let cov = borne(r - d + 0.5, 0.0, 1.0);
                if cov <= 0.0 {
                    continue;
                }
                let (nx, ny) = (dx / (r * forme), dy / (r * forme));
                let nz = (1.0 - nx * nx - ny * ny).max(0.0).sqrt();
                let dif = lisse(-0.15, 0.5, nx * l[0] + ny * l[1] + nz * l[2]);
                let tex = if r > 3.0 { 0.75 + 0.5 * br.valeur([x as f32 * 0.4, y as f32 * 0.4, h1 * 9.0]) } else { 1.0 };
                let k = (0.12 + 0.95 * dif) * tex * (0.8 + 0.2 * nz);
                let col = mul(col0, k);
                let cov = cov * cadre(px - c.demi, py - c.demi, c.demi);
                let b = &mut sortie[y as usize * n + x as usize];
                *b = dessus([col[0] * cov, col[1] * cov, col[2] * cov, cov], *b);
            }
        }
    }
    let _ = cote;
    sortie
}

/// An anomaly: a dark core ringed by a bright photon ring, spiral arms of light that bend around it, a lens halo.
pub fn anomalie(c: &Ctx) -> Vec<Px> {
    let n = c.cote;
    let bras = borne(c.f("bras", 3.0), 1.0, 8.0).round();
    let torsion = borne(c.f("torsion", 0.8), 0.0, 3.0);
    let halo = borne(c.f("halo", 0.7), 0.0, 2.0);
    let (c0, c1, c2) = (c.pal_i(0), c.pal_i(1), c.pal_i(2));
    let br = c.bruit;
    let oct = if c.cote <= 64 { 3 } else { 4 };
    let phase = alea(c.graine) * 6.28;
    let mut sortie = vec![[0.0f32; 4]; n * n];
    for y in 0..n {
        for x in 0..n {
            let (dx, dy) = (x as f32 + 0.5 - c.demi, y as f32 + 0.5 - c.demi);
            let (u, v) = (dx / c.demi, dy / c.demi);
            let r = (u * u + v * v).sqrt().max(1e-4);
            let th = v.atan2(u);
            let m = cadre(dx, dy, c.demi) * (1.0 - lisse(0.8, 1.0, r));
            // Three samples of the arms at slightly different phases give the chromatic fringe.
            let bras_a = |dec: f32| -> f32 {
                let tors = torsion * 3.0 * (r + 0.12).ln();
                let ph = bras * (th + dec) + tors * bras * 0.5 + phase;
                let w = br.fbm([r * 3.0, (th + dec).cos() * 1.4, (th + dec).sin() * 1.4], oct);
                let arme = 0.5 + 0.5 * (ph + (w - 0.5) * 2.4).cos();
                lisse(0.35, 1.0, arme).powf(1.4)
            };
            let (ar, ag, ab) = (bras_a(0.05), bras_a(0.0), bras_a(-0.05));
            let chute = (-(r - 0.12).max(0.0) * 3.4).exp() * lisse(0.1, 0.2, r);
            let mut px: Px = [0.0; 4];
            let col = [
                (c0[0] * ar * 1.2 + c2[0] * ar * ag * 0.7) * chute,
                (c1[1] * ag * 1.1 + c0[1] * ag * 0.3) * chute,
                (c1[2] * ab + c2[2] * ar * 0.5 + c0[2] * ab * 0.4) * chute,
            ];
            let a = borne(col[0].max(col[1]).max(col[2]), 0.0, 1.0);
            px = dessus([col[0], col[1], col[2], a], px);
            // Lens halo.
            px = dessus(px, lueur(melange(c0, c1, 0.5), halo * (-(r * 3.4)).exp() * 0.5));
            // Photon ring and the black core.
            let anneau = (-((r - 0.125) / 0.013).powi(2)).exp();
            px = dessus(lueur(melange(c1, [1.0, 1.0, 1.0], 0.55), anneau * 1.5 * (0.7 + 0.3 * (th * 2.0 + phase).sin())), px);
            let noyau = borne((0.115 - r) * c.demi + 0.5, 0.0, 1.0);
            px = dessus([0.0, 0.0, 0.0, noyau], px);
            sortie[y * n + x] = [px[0] * m, px[1] * m, px[2] * m, px[3] * m];
        }
    }
    sortie
}
