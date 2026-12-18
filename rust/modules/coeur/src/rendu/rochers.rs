//! The stones of belts, clouds and fields (after astres.py `rocher` and `rochers_carte`): irregular asteroids,
//! ray-marched on a stretched sphere whose surface is pushed by noise and dug by craters, lit from the left, sixteen per
//! material on a 4 × 4 sheet the map cuts its stones from (each turned toward its star); and a rocky body drawn as one
//! stone (`forme: "rocher"`). Like the comet's top view, they are drawn in the reference's own (sRGB) space, as straight
//! RGBA.
use super::utile::*;
use super::{corps, Ctx, ErreurRendu};

/// The materials a formation's stones are made of (the `materiaux` of a belt or a cloud).
pub const MATERIAUX: [&str; 6] = ["roche", "roche_sombre", "metal", "fer", "glace", "silicate"];
/// A cell of the sheet and the stone in it, at the reference's sizes: the map reads the margin `CASE / TAILLE` = 1.6
/// (half the side of a cell over the stone's radius).
pub const CASE_ROCHER: u32 = 96;
pub const TAILLE_ROCHER: u32 = 60;
pub const CASE_MIN: u32 = 16;
pub const CASE_MAX: u32 = 256;

/// The colour ramp of a material (stops in `[0, 1]`, sRGB) and how much it shines.
pub(super) struct Materiau {
    pal: Vec<(f32, V3)>,
    brillance: f32,
}

pub(super) fn materiau(nom: &str) -> Option<Materiau> {
    let (pal, brillance): (&[(f32, u32)], f32) = match nom {
        "roche" => (&[(0.0, 0x2f2a25), (0.5, 0x625850), (1.0, 0x988c7e)], 0.08),
        "roche_sombre" => (&[(0.0, 0x1c1b1a), (0.5, 0x3a3836), (1.0, 0x5e5a55)], 0.06),
        "metal" => (&[(0.0, 0x34363b), (0.45, 0x666b73), (0.75, 0x8a857b), (1.0, 0xb3ab9c)], 0.55),
        "fer" => (&[(0.0, 0x2e231d), (0.5, 0x5f4636), (1.0, 0x93745c)], 0.3),
        "glace" => (&[(0.0, 0x6f879d), (0.45, 0xb9cad8), (1.0, 0xf1f6fa)], 0.4),
        "silicate" => (&[(0.0, 0x3a3428), (0.5, 0x7a6a52), (1.0, 0xb5a080)], 0.12),
        _ => return None,
    };
    Some(Materiau { pal: pal.iter().map(|(t, c)| (*t, srgb(*c))).collect(), brillance })
}

fn srgb(c: u32) -> V3 {
    [((c >> 16) & 255) as f32 / 255.0, ((c >> 8) & 255) as f32 / 255.0, (c & 255) as f32 / 255.0]
}

/// Piecewise linear ramp through stops `(t, colour)`, clamped to the first and last.
fn degrade(pal: &[(f32, V3)], t: f32) -> V3 {
    let t = borne(t, pal[0].0, pal[pal.len() - 1].0);
    for w in pal.windows(2) {
        let ((a, ca), (b, cb)) = (w[0], w[1]);
        if t <= b {
            return melange(ca, cb, if b > a { (t - a) / (b - a) } else { 0.0 });
        }
    }
    pal[pal.len() - 1].1
}


/// The shape of one stone: its axes, its turn, the shift of its noise, its bumps and its craters.
pub(super) struct Forme {
    axes: V3,
    rot: [V3; 3],
    off: V3,
    bosses: f32,
    crateres: Vec<(V3, f32)>,
}

impl Forme {
    pub(super) fn tirer(f: &mut Flux, allongement: (f32, f32), bosses: (f32, f32), crat: usize) -> Forme {
        let mut axes = [f.entre(allongement.0, allongement.1), f.entre(allongement.0, allongement.1), f.entre(allongement.0, allongement.1)];
        axes.sort_by(|a, b| b.total_cmp(a));
        let axes = [1.0, axes[1] / axes[0], axes[2] / axes[0]];
        // A uniform random turn, from a unit quaternion of four normal draws.
        let q = {
            let q = [normale(f), normale(f), normale(f), normale(f)];
            let n = (q.iter().map(|v| v * v).sum::<f32>()).sqrt().max(1e-6);
            [q[0] / n, q[1] / n, q[2] / n, q[3] / n]
        };
        let (w, x, y, z) = (q[0], q[1], q[2], q[3]);
        let rot = [
            [1.0 - 2.0 * (y * y + z * z), 2.0 * (x * y - w * z), 2.0 * (x * z + w * y)],
            [2.0 * (x * y + w * z), 1.0 - 2.0 * (x * x + z * z), 2.0 * (y * z - w * x)],
            [2.0 * (x * z - w * y), 2.0 * (y * z + w * x), 1.0 - 2.0 * (x * x + y * y)],
        ];
        let off = [f.entre(-60.0, 60.0), f.entre(-60.0, 60.0), f.entre(-60.0, 60.0)];
        let k1 = f.entre(bosses.0, bosses.1);
        let crateres = (0..crat)
            .map(|_| {
                let c = norme([normale(f), normale(f), normale(f)]);
                (c, f.entre(0.2, 0.45))
            })
            .collect();
        Forme { axes, rot, off, bosses: k1, crateres }
    }

    /// The point in the stone's own frame (turned, then stretched back to the unit sphere).
    fn coords(&self, p: V3) -> V3 {
        let r = &self.rot;
        [
            (p[0] * r[0][0] + p[1] * r[1][0] + p[2] * r[2][0]) / self.axes[0],
            (p[0] * r[0][1] + p[1] * r[1][1] + p[2] * r[2][1]) / self.axes[1],
            (p[0] * r[0][2] + p[1] * r[1][2] + p[2] * r[2][2]) / self.axes[2],
        ]
    }

    /// Signed distance (approximate) to the stone's surface, without its fine noise when `fin` is false: the fine noise moves
    /// the surface by at most `FIN_MAX`, so the coarse distance minus that is a safe step far from the stone.
    fn sdf(&self, g: &Gradient, p: V3, fin: bool) -> f32 {
        let q = self.coords(p);
        let rr = (q[0] * q[0] + q[1] * q[1] + q[2] * q[2]).sqrt() + 1e-9;
        let o = self.off;
        let mut disp = self.bosses * g.fbm([q[0] * 1.1 + o[0], q[1] * 1.1 + o[1], q[2] * 1.1 + o[2]], 3, false);
        if fin {
            disp += 0.05 * g.fbm([q[0] * 4.0 + o[1], q[1] * 4.0 + o[2], q[2] * 4.0 + o[0]], 3, false);
        }
        for (c, rk) in &self.crateres {
            let a = borne(scal(q, *c) / rr, -1.0, 1.0).acos() / rk;
            if a < 1.0 {
                disp -= (1.0 - a * a) * rk * 0.35;
            }
            disp += (-((a - 1.0) / 0.25).powi(2)).exp() * rk * 0.06;
        }
        (rr - 1.0 - disp) * self.axes[2]
    }
}

/// The fine noise's largest push of the surface (0.05 × the largest fractal value, with a margin).
const FIN_MAX: f32 = 0.06;

/// Where the ray through `(x, y)` (toward −z) meets the stone, if it does. The stone lies inside its ellipsoid grown by its
/// largest push (`1 + bosses + 0.08` in its own frame): a ray that misses it is done at once, one that crosses it is marched
/// between its two walls only, coarse steps while far, full distance near, two secant steps once the ray has gone in.
fn toucher(g: &Gradient, forme: &Forme, x: f32, y: f32) -> Option<f32> {
    let q0 = forme.coords([x, y, 0.0]);
    let qz = forme.coords([0.0, 0.0, 1.0]);
    let r = 1.0 + forme.bosses + 0.08;
    let (a, b, c) = (scal(qz, qz), scal(q0, qz), scal(q0, q0) - r * r);
    let delta = b * b - a * c;
    if delta <= 0.0 {
        return None;
    }
    let (fond, mut z) = ((-b - delta.sqrt()) / a, (-b + delta.sqrt()) / a);
    let (mut avant, mut fa) = (z, 0.0f32);
    for _ in 0..40 {
        let grossier = forme.sdf(g, [x, y, z], false) - FIN_MAX * forme.axes[2];
        let fv = if grossier > 0.01 { grossier } else { forme.sdf(g, [x, y, z], true) };
        if fv < 0.0 {
            // Gone in between `avant` (outside, distance `fa`) and `z`: two secant steps (the surface is smooth at this scale).
            let (mut dehors, mut dedans, mut fd, mut fi) = (avant, z, fa, fv);
            for _ in 0..2 {
                let mi = dehors + (dedans - dehors) * fd / (fd - fi);
                let fm = forme.sdf(g, [x, y, mi], true);
                if fm < 0.0 {
                    dedans = mi;
                    fi = fm;
                } else {
                    dehors = mi;
                    fd = fm;
                }
            }
            return Some(dehors + (dedans - dehors) * fd / (fd - fi));
        }
        if fv < 0.002 {
            return Some(z);
        }
        avant = z;
        fa = fv;
        z -= fv.max(0.004) * 0.9;
        if z < fond {
            return None;
        }
    }
    None
}

/// The lit colour of the stone where the ray through `(x, y)` meets it at `z`.
fn teinte(g: &Gradient, forme: &Forme, mat: &Materiau, lum: V3, l: V3, h: V3, x: f32, y: f32, z: f32) -> V3 {
    // The gradient from four samples on a tetrahedron (in place of six on the axes).
    let e = 0.004;
    let d = |dx: f32, dy: f32, dz: f32| forme.sdf(g, [x + dx * e, y + dy * e, z + dz * e], true);
    let (a, b, c, k) = (d(1.0, -1.0, -1.0), d(-1.0, -1.0, 1.0), d(-1.0, 1.0, -1.0), d(1.0, 1.0, 1.0));
    let n = norme([a - b - c + k, -a - b + c + k, -a + b - c + k]);
    let q = forme.coords([x, y, z]);
    let o = forme.off;
    let t = g.fbm([q[0] * 2.2 + o[2], q[1] * 2.2, q[2] * 2.2], 4, false) * 0.5 + 0.5
        + 0.15 * g.fbm([q[0] * 9.0, q[1] * 9.0 + o[0], q[2] * 9.0], 3, false);
    let col = degrade(&mat.pal, t);
    let diff = borne(scal(n, l), 0.0, 1.0);
    let spec = borne(scal(n, h), 0.0, 1.0).powi(35) * mat.brillance * diff;
    let bord = (1.0 - borne(n[2], 0.0, 1.0)).powi(3) * 0.05;
    [0, 1, 2].map(|i| col[i] * (0.025 + diff * lum[i]) + spec * lum[i] * 0.6 + bord * lum[i])
}

/// One stone of `taille` pixels across (its unstretched sphere), lit by `lum` from `l`: `(side, straight RGBA)`. One ray a
/// pixel inside, a 2 × 2 grid on the outline (where a pixel and a neighbour disagree): the reference supersamples every
/// pixel, and only the outline shows the difference.
pub(super) fn rocher(g: &Gradient, forme: &Forme, taille: usize, mat: &Materiau, lum: V3, l: V3) -> (usize, Vec<[f32; 4]>) {
    let s = taille as f32;
    let lim = 1.0 + forme.bosses + 0.12;
    let k = (s * lim).ceil() as usize + 1;
    let h = norme([l[0], l[1], l[2] + 1.0]);
    let place = |ix: f32, iy: f32| ((ix - k as f32 / 2.0) / (s / 2.0), -((iy - k as f32 / 2.0) / (s / 2.0)));
    let mut z = vec![None; k * k];
    for iy in 0..k {
        for ix in 0..k {
            let (x, y) = place(ix as f32 + 0.5, iy as f32 + 0.5);
            z[iy * k + ix] = toucher(g, forme, x, y);
        }
    }
    let mut out = vec![[0.0f32; 4]; k * k];
    for iy in 0..k {
        for ix in 0..k {
            let ici = z[iy * k + ix].is_some();
            let bord = [(-1i32, 0i32), (1, 0), (0, -1), (0, 1)].iter().any(|(dx, dy)| {
                let (nx, ny) = (ix as i32 + dx, iy as i32 + dy);
                let la = nx >= 0 && ny >= 0 && (nx as usize) < k && (ny as usize) < k && z[ny as usize * k + nx as usize].is_some();
                la != ici
            });
            if !bord {
                if let Some(zz) = z[iy * k + ix] {
                    let (x, y) = place(ix as f32 + 0.5, iy as f32 + 0.5);
                    let c = teinte(g, forme, mat, lum, l, h, x, y, zz);
                    out[iy * k + ix] = [c[0], c[1], c[2], 1.0];
                }
                continue;
            }
            let mut acc = [0.0f32; 4];
            for (sx, sy) in [(0.25, 0.25), (0.75, 0.25), (0.25, 0.75), (0.75, 0.75)] {
                let (x, y) = place(ix as f32 + sx, iy as f32 + sy);
                if let Some(zz) = toucher(g, forme, x, y) {
                    let c = teinte(g, forme, mat, lum, l, h, x, y, zz);
                    acc = [acc[0] + c[0], acc[1] + c[1], acc[2] + c[2], acc[3] + 1.0];
                }
            }
            if acc[3] > 0.0 {
                out[iy * k + ix] = [acc[0] / acc[3], acc[1] / acc[3], acc[2] / acc[3], acc[3] / 4.0];
            }
        }
    }
    (k, out)
}

/// The sheet of sixteen stones of `materiau`, cells of `case` pixels (the stone `case × 60 / 96` across), lit from the left
/// by a yellow star: `(4 · case)²` RGBA bytes, straight alpha, stone `i` in cell `(i mod 4, i div 4)`. Same material,
/// same case, same bytes. Refuses an unknown material or a case out of [16, 256].
pub fn planche_rochers(nom: &str, case: u32) -> Result<Vec<u8>, ErreurRendu> {
    let mat = materiau(nom).ok_or_else(|| ErreurRendu::Aspect(format!("unknown material `{nom}`")))?;
    if !(CASE_MIN..=CASE_MAX).contains(&case) {
        return Err(ErreurRendu::Aspect(format!("cell side {case} is out of [{CASE_MIN}, {CASE_MAX}]")));
    }
    let case = case as usize;
    let cote = 4 * case;
    let taille = ((case * TAILLE_ROCHER as usize) as f32 / CASE_ROCHER as f32).round().max(4.0) as usize;
    // The light of a yellow star (astres.py `lumiere_de('jaune')`) from the left and a little toward the viewer.
    let jaune = srgb(0xffc35a);
    let lum = [0, 1, 2].map(|i| lerp(1.0, jaune[i], 0.35) * 1.2);
    let l = norme([-0.95, 0.0, 0.32]);
    let graine = crate::generation::hash32(&format!("rochers|{nom}"));
    let mut sortie = vec![0u8; cote * cote * 4];
    for i in 0..16usize {
        let mut f = Flux(hache(graine ^ hache(i as u32 + 1)));
        let crat = (f.suivant() * 4.0) as usize;
        let forme = Forme::tirer(&mut f, (0.45, 1.0), (0.12, 0.3), crat.min(3));
        let g = Gradient::new(hache(graine.wrapping_add(i as u32)));
        let (m, px) = rocher(&g, &forme, taille, &mat, lum, l);
        let (cx, cy) = ((i % 4) * case, (i / 4) * case);
        let decal = case.saturating_sub(m) / 2;
        for y in 0..m.min(case) {
            for x in 0..m.min(case) {
                let p = px[y * m + x];
                if p[3] <= 0.0 {
                    continue;
                }
                let j = ((cy + decal + y) * cote + cx + decal + x) * 4;
                sortie[j] = finir(p[0]);
                sortie[j + 1] = finir(p[1]);
                sortie[j + 2] = finir(p[2]);
                sortie[j + 3] = (borne(p[3], 0.0, 1.0) * 255.0) as u8;
            }
        }
    }
    Ok(sortie)
}

/// A rocky body drawn as one irregular stone (`forme: "rocher"` of a `rocheux`), as the reference draws a lone asteroid on
/// its map (astres.py `vignette` of an `asteroides` body: its `rocher` with three craters, stretched 0.55 to 1, bumps of 0.18
/// to 0.32). The stone's unstretched sphere is `echelle` of the picture across, as a sphere's disc is, smaller only where
/// its bumps would leave the picture; centred, turned and shaped by the body's seed. Its colours are the body's palette
/// read as a material's ramp, its colours evenly spaced from dark to light (the atlas samples a material of the reference
/// so); it shines as rock does and is lit by the aspect's light (`lumiere`, `elevation`, `lumiere_couleur`). Straight
/// RGBA bytes, transparent around the stone.
pub fn rocher_seul(c: &Ctx) -> Vec<u8> {
    let n = c.cote;
    let forme = forme_seule(c);
    let lim = 1.0 + forme.bosses + 0.12;
    let echelle = borne(c.f("echelle", 0.78), 0.2, 0.95);
    let taille = (n as f32 * echelle).min((n as f32 - 2.0) / lim).round().max(4.0) as usize;
    let lu = corps::lumiere_de(c);
    let (m, px) = rocher(&Gradient::new(c.graine), &forme, taille, &rampe(c), lu.couleur, lu.dir);
    let mut sortie = vec![0u8; n * n * 4];
    let decal = n.saturating_sub(m) / 2;
    for y in 0..m.min(n) {
        for x in 0..m.min(n) {
            let p = px[y * m + x];
            if p[3] <= 0.0 {
                continue;
            }
            let j = ((decal + y) * n + decal + x) * 4;
            sortie[j] = finir(p[0]);
            sortie[j + 1] = finir(p[1]);
            sortie[j + 2] = finir(p[2]);
            sortie[j + 3] = (borne(p[3], 0.0, 1.0) * 255.0) as u8;
        }
    }
    sortie
}

/// The shape of a body drawn as one stone, from its seed: its picture and its scene show the same stone.
pub(super) fn forme_seule(c: &Ctx) -> Forme {
    Forme::tirer(&mut Flux(hache(c.graine ^ 0x5e01_0c4e)), (0.55, 1.0), (0.18, 0.32), 3)
}

/// The body's palette read as a material's ramp, its colours evenly spaced from dark to light; it shines as rock does.
pub(super) fn rampe(c: &Ctx) -> Materiau {
    let dernier = (c.pal.len().max(2) - 1) as f32;
    Materiau { pal: c.pal.iter().enumerate().map(|(i, v)| (i as f32 / dernier, vers_srgb(*v))).collect(), brillance: 0.08 }
}
