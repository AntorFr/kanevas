//! Stars, after the reference's photographic engine (astres.py `calque_etoile` and `vignette`), in its (sRGB) space and
//! with its finish: a turned sphere whose colour goes from the limb's to the centre's (the palette: centre, middle,
//! limb), darker toward the limb, with a fine granulation, wide mottles and dark spots on its gradient noise, and a
//! corona of three glows of the limb's colour, the two outer ones streaked along the angle. Kanevas's own settings
//! stay on top (AD-149): `rayons` (streamers in the corona), `activite` (prominences at the limb), `halo` (a wide
//! glow), `intensite` (the brightness of disc and corona, the reference's `eclat`) and a star gone (`disparue`).
use super::corps::{mm, rx, ry, rz, vers_corps};
use super::utile::*;
use super::Ctx;

pub fn rendre(c: &Ctx) -> Vec<u8> {
    let n = c.cote;
    let echelle = borne(c.f("echelle", 0.4), 0.15, 0.7);
    let rpx = c.demi * echelle;
    // A star gone is a dull remnant: no corona, no rays, no halo, the disc at a fifth of its brightness and less.
    let disparue = c.asp.get("disparue").and_then(serde_json::Value::as_bool).unwrap_or(false);
    let couronne = if disparue { 0.0 } else { borne(c.f("couronne", 0.7), 0.0, 2.0) };
    let gran = borne(c.f("granulation", 1.0), 0.0, 3.0);
    let taches = borne(c.f("taches", 0.5), 0.0, 1.0);
    let rayons = if disparue { 0.0 } else { borne(c.f("rayons", 7.0), 0.0, 24.0) };
    let halo = if disparue { 0.0 } else { borne(c.f("halo", 0.0), 0.0, 2.0) };
    let activite = if disparue { 0.0 } else { borne(c.f("activite", 0.0), 0.0, 1.0) };
    let intensite = borne(c.f("intensite", 1.0), 0.0, 2.0);
    let eclat = intensite * if disparue { 0.15 } else { 1.0 };
    let (centre, milieu, limbe) = (vers_srgb(c.pal_i(0)), vers_srgb(c.pal_i(1)), vers_srgb(c.pal_i(2)));
    let g = Gradient::new(c.graine);
    let br = c.bruit;
    let mut f = Flux(c.graine);
    let phase = f.entre(0.0, 40.0);
    let rot = f.entre(0.0, core::f32::consts::TAU);
    // The reference's `Disque` of a star: tilted and leaned by 0.35, turned by its seed.
    let r = mm(&mm(&rz(0.35), &rx(0.35)), &ry((c.graine % 7) as f32));
    let oct = if rpx < 24.0 { 2 } else if rpx < 64.0 { 3 } else { 4 };

    let mut sortie = vec![0u8; n * n * 4];
    for y in 0..n {
        for x in 0..n {
            let (dx, dy) = (x as f32 + 0.5 - c.demi, y as f32 + 0.5 - c.demi);
            let (sx, sy) = (dx / rpx, -dy / rpx);
            let d = (sx * sx + sy * sy).sqrt();
            let a_disque = borne((1.0 - d) * rpx + 0.5, 0.0, 1.0);
            let mut prem = [0.0f32; 3];
            if d < 1.0 + 1.5 / rpx {
                let nv = norme([sx, sy, (1.0 - sx * sx - sy * sy).max(0.0).sqrt()]);
                let mu = nv[2].max(0.0);
                let b = vers_corps(&r, nv);
                let grain = g.fbm(mul(b, 14.0), oct, false);
                let larges = g.fbm(mul(b, 3.0), 4, false);
                let tache = lisse(0.42, 0.55, g.fbm([b[0] * 4.0 + 9.0, b[1] * 4.0, b[2] * 4.0], 3, false)) * taches;
                // The colour runs from the limb's to the centre's along mu^0.8, through the middle's halfway.
                let s = mu.powf(0.8);
                let col = if s < 0.5 { melange(limbe, milieu, s * 2.0) } else { melange(milieu, centre, (s - 0.5) * 2.0) };
                let i = (0.72 + 0.28 * mu.sqrt()) * (1.0 + gran * (0.14 * grain + 0.07 * larges)) * (1.0 - 0.6 * tache);
                prem = mul(col, i * eclat * a_disque);
            }
            // Outside the disc, the light it gives off, fading before the edge of the picture.
            let mut ajout = [0.0f32; 3];
            let bord = 1.0 - lisse(0.7, 0.95, (dx * dx + dy * dy).sqrt() / c.demi);
            if a_disque < 1.0 && bord > 0.0 {
                let dehors = (d - 1.0).max(0.0);
                let th = sy.atan2(sx);
                if couronne > 0.0 {
                    let fil = 0.65 + 0.35 * g.fbm([th.cos() * 2.5, th.sin() * 2.5, d.max(1e-6).ln() * 1.2], 4, false);
                    let mut cour = 0.55 * (-dehors / 0.05).exp() + 0.35 * (-dehors / 0.25).exp() * fil + 0.1 * (-dehors).exp() * fil;
                    // Streamers: rays that wander with the angle, `rayons` of them about.
                    if rayons > 0.0 {
                        let t = th + rot;
                        let fl = br.valeur([t.cos() * rayons * 0.5 + phase, t.sin() * rayons * 0.5, d * 0.35]);
                        cour += 0.3 * (-dehors / 0.6).exp() * lisse(0.45, 0.85, fl);
                    }
                    ajout = mul(limbe, cour * (1.0 - a_disque) * couronne * intensite * bord);
                }
                // Prominences: arcs of the hot colours rising from the limb where a noise of the angle is high.
                if activite > 0.0 {
                    let t = th + rot;
                    let m = lisse(0.5, 0.8, br.fbm([t.cos() * 2.2 + phase, t.sin() * 2.2, 7.5], 3));
                    let h = activite * 0.5 * m;
                    if h > 0.0 && d < 1.0 + h {
                        let k = dehors / h;
                        let i = (1.0 - k * k) * m * (0.5 + 0.5 * activite) * bord * (1.0 - a_disque);
                        ajout = ajoute(ajout, mul(melange(centre, milieu, k), i * intensite));
                    }
                }
                if halo > 0.0 {
                    ajout = ajoute(ajout, mul(milieu, intensite * halo * (-dehors * 1.6).exp() * 0.4 * bord * (1.0 - a_disque)));
                }
            }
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
