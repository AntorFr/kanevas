//! Stars, after the reference's photographic engine (astres.py `calque_etoile` and `vignette`), in its (sRGB) space and
//! with its finish: a turned sphere whose colour goes from the limb's to the centre's (the palette: centre, middle,
//! limb), darker toward the limb, with a fine granulation, wide mottles and dark spots on its gradient noise, and a
//! corona of three glows of the limb's colour, the two outer ones streaked along the angle. Kanevas's own settings
//! stay on top (AD-149): `rayons` (streamers in the corona), `activite` (prominences at the limb), `halo` (a wide
//! glow), `intensite` (the brightness of disc and corona, the reference's `eclat`) and a star gone (`disparue`).
use super::corps::{mm, rx, ry, rz, vers_corps};
use super::utile::*;
use super::Ctx;

/// A star's settings and noises, read once: the thumbnail and the photograph paint the same star.
struct Peintre {
    couronne: f32,
    gran: f32,
    taches: f32,
    rayons: f32,
    halo: f32,
    activite: f32,
    intensite: f32,
    eclat: f32,
    centre: V3,
    milieu: V3,
    limbe: V3,
    g: Gradient,
    phase: f32,
    rot: f32,
    r: [[f32; 3]; 3],
}

impl Peintre {
    fn de(c: &Ctx) -> Peintre {
        // A star gone is a dull remnant: no corona, no rays, no halo, the disc at a fifth of its brightness and less.
        let disparue = c.asp.get("disparue").and_then(serde_json::Value::as_bool).unwrap_or(false);
        let intensite = borne(c.f("intensite", 1.0), 0.0, 2.0);
        let mut f = Flux(c.graine);
        let phase = f.entre(0.0, 40.0);
        let rot = f.entre(0.0, core::f32::consts::TAU);
        Peintre {
            couronne: if disparue { 0.0 } else { borne(c.f("couronne", 0.7), 0.0, 2.0) },
            gran: borne(c.f("granulation", 1.0), 0.0, 3.0),
            taches: borne(c.f("taches", 0.5), 0.0, 1.0),
            rayons: if disparue { 0.0 } else { borne(c.f("rayons", 7.0), 0.0, 24.0) },
            halo: if disparue { 0.0 } else { borne(c.f("halo", 0.0), 0.0, 2.0) },
            activite: if disparue { 0.0 } else { borne(c.f("activite", 0.0), 0.0, 1.0) },
            intensite,
            eclat: intensite * if disparue { 0.15 } else { 1.0 },
            centre: vers_srgb(c.pal_i(0)),
            milieu: vers_srgb(c.pal_i(1)),
            limbe: vers_srgb(c.pal_i(2)),
            g: Gradient::new(c.graine),
            phase,
            rot,
            // The reference's `Disque` of a star: tilted and leaned by 0.35, turned by its seed.
            r: mm(&mm(&rz(0.35), &rx(0.35)), &ry((c.graine % 7) as f32)),
        }
    }

    /// The light at `(sx, sy)`, in radii of the disc from its centre (y up), the disc `rpx` pixels wide: the disc's own light
    /// times its coverage, the light it gives off outside times `bord` (1 where nothing fades it), and the coverage.
    fn pixel(&self, c: &Ctx, sx: f32, sy: f32, rpx: f32, oct: u32, bord: f32) -> (V3, V3, f32) {
        let (g, br) = (&self.g, &c.bruit);
        let d = (sx * sx + sy * sy).sqrt();
        let a_disque = borne((1.0 - d) * rpx + 0.5, 0.0, 1.0);
        let mut prem = [0.0f32; 3];
        if d < 1.0 + 1.5 / rpx {
            let nv = norme([sx, sy, (1.0 - sx * sx - sy * sy).max(0.0).sqrt()]);
            let mu = nv[2].max(0.0);
            let b = vers_corps(&self.r, nv);
            let grain = g.fbm(mul(b, 14.0), oct, false);
            let larges = g.fbm(mul(b, 3.0), 4, false);
            let tache = lisse(0.42, 0.55, g.fbm([b[0] * 4.0 + 9.0, b[1] * 4.0, b[2] * 4.0], 3, false)) * self.taches;
            // The colour runs from the limb's to the centre's along mu^0.8, through the middle's halfway.
            let s = mu.powf(0.8);
            let col = if s < 0.5 { melange(self.limbe, self.milieu, s * 2.0) } else { melange(self.milieu, self.centre, (s - 0.5) * 2.0) };
            let i = (0.72 + 0.28 * mu.sqrt()) * (1.0 + self.gran * (0.14 * grain + 0.07 * larges)) * (1.0 - 0.6 * tache);
            prem = mul(col, i * self.eclat * a_disque);
        }
        let mut ajout = [0.0f32; 3];
        if a_disque < 1.0 && bord > 0.0 {
            let dehors = (d - 1.0).max(0.0);
            let th = sy.atan2(sx);
            if self.couronne > 0.0 {
                let fil = 0.65 + 0.35 * g.fbm([th.cos() * 2.5, th.sin() * 2.5, d.max(1e-6).ln() * 1.2], 4, false);
                let mut cour = 0.55 * (-dehors / 0.05).exp() + 0.35 * (-dehors / 0.25).exp() * fil + 0.1 * (-dehors).exp() * fil;
                // Streamers: rays that wander with the angle, `rayons` of them about.
                if self.rayons > 0.0 {
                    let t = th + self.rot;
                    let fl = br.valeur([t.cos() * self.rayons * 0.5 + self.phase, t.sin() * self.rayons * 0.5, d * 0.35]);
                    cour += 0.3 * (-dehors / 0.6).exp() * lisse(0.45, 0.85, fl);
                }
                ajout = mul(self.limbe, cour * (1.0 - a_disque) * self.couronne * self.intensite * bord);
            }
            // Prominences: arcs of the hot colours rising from the limb where a noise of the angle is high.
            if self.activite > 0.0 {
                let t = th + self.rot;
                let m = lisse(0.5, 0.8, br.fbm([t.cos() * 2.2 + self.phase, t.sin() * 2.2, 7.5], 3));
                let h = self.activite * 0.5 * m;
                if h > 0.0 && d < 1.0 + h {
                    let k = dehors / h;
                    let i = (1.0 - k * k) * m * (0.5 + 0.5 * self.activite) * bord * (1.0 - a_disque);
                    ajout = ajoute(ajout, mul(melange(self.centre, self.milieu, k), i * self.intensite));
                }
            }
            if self.halo > 0.0 {
                ajout = ajoute(ajout, mul(self.milieu, self.intensite * self.halo * (-dehors * 1.6).exp() * 0.4 * bord * (1.0 - a_disque)));
            }
        }
        (prem, ajout, a_disque)
    }
}

/// How fine the granulation is drawn for a disc of `rpx` pixels.
fn octaves(rpx: f32) -> u32 {
    if rpx < 24.0 {
        2
    } else if rpx < 64.0 {
        3
    } else {
        4
    }
}

/// Draws a star (a disc, its limb and its corona) as straight RGBA bytes, from the aspect carried by `c`.
pub fn rendre(c: &Ctx) -> Vec<u8> {
    let n = c.cote;
    let echelle = borne(c.f("echelle", 0.4), 0.15, 0.7);
    let rpx = c.demi * echelle;
    let p = Peintre::de(c);
    let oct = octaves(rpx);
    let mut sortie = vec![0u8; n * n * 4];
    for y in 0..n {
        for x in 0..n {
            let (dx, dy) = (x as f32 + 0.5 - c.demi, y as f32 + 0.5 - c.demi);
            // Outside the disc, the light it gives off fades before the edge of the picture.
            let bord = 1.0 - lisse(0.7, 0.95, (dx * dx + dy * dy).sqrt() / c.demi);
            let (prem, ajout, a_disque) = p.pixel(c, dx / rpx, -dy / rpx, rpx, oct, bord);
            // As the reference's thumbnails: the light's brightest channel sets the alpha where it outshines the disc.
            let a = borne(a_disque.max(ajout[0].max(ajout[1]).max(ajout[2]) * 1.4), 0.0, 1.0);
            if a > 0.0 {
                let droit = mul(ajoute(prem, ajout), 1.0 / a);
                let j = (y * n + x) * 4;
                sortie[j] = finir(droit[0]);
                sortie[j + 1] = finir(droit[1]);
                sortie[j + 2] = finir(droit[2]);
                sortie[j + 3] = (a * 255.0 + 0.5) as u8;
            }
        }
    }
    sortie
}

/// The size of a star of type `t` in the reference's photographs (astres.py `CLASSES`), a yellow star's being 1.
fn taille_classe(t: &str) -> f32 {
    match t {
        "naine_rouge" => 0.55,
        "orange" | "blanche" => 0.85,
        "naine_blanche" => 0.45,
        "geante_rouge" | "geante_bleue" => 1.5,
        _ => 1.0,
    }
}

/// The photograph of a star of type `t`, `l × h` opaque RGBA bytes (astres.py `scene_etoile`): its sky (`etoiles`, 0.7 by
/// default, of the reference), the star at the middle, 0.45 of the height down, its radius 0.24 of the height times its class's
/// size (between 0.1 and 0.31; `echelle`, the share of its thumbnail the disc fills, frames the thumbnail only), its corona
/// running out into the sky, a bloom. The same star as its thumbnail: Kanevas's own settings hold.
pub(super) fn photo(c: &Ctx, t: &str, l: usize, h: usize) -> Vec<u8> {
    let hf = h as f32;
    let rayon = borne(0.24 * taille_classe(t), 0.1, 0.31) * hf;
    let densite = borne(c.f("etoiles", 0.7), 0.0, 2.0);
    let mut img = super::scene::ciel(l, h, c.graine, densite);
    let p = Peintre::de(c);
    let oct = octaves(rayon);
    let (cx, cy) = (l as f32 / 2.0, 0.45 * hf);
    for y in 0..h {
        for x in 0..l {
            let (prem, ajout, a_disque) = p.pixel(c, (x as f32 + 0.5 - cx) / rayon, -(y as f32 + 0.5 - cy) / rayon, rayon, oct, 1.0);
            let i = y * l + x;
            img[i] = ajoute(ajoute(mul(img[i], 1.0 - a_disque), prem), ajout);
        }
    }
    // The reference's bloom of a star (`bloom(img, seuil=0.9, rayon=n / 120, force=0.3)`).
    super::scene::bloom(&mut img, l, h, 0.9, hf / 120.0, 0.3);
    let mut sortie = vec![255u8; l * h * 4];
    for (i, q) in img.iter().enumerate() {
        sortie[i * 4] = finir(q[0]);
        sortie[i * 4 + 1] = finir(q[1]);
        sortie[i * 4 + 2] = finir(q[2]);
    }
    sortie
}
