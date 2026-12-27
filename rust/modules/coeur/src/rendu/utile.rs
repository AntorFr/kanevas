//! Small tools of the renderer: hashing, noise on the sphere, colours (AD-carte-1).
//! Everything here is a pure function of its arguments: no file, no clock, no global state.

pub type V3 = [f32; 3];
/// A premultiplied linear pixel: `[r, g, b, a]`.
pub type Px = [f32; 4];

#[inline(always)]
pub fn hache(mut h: u32) -> u32 {
    h ^= h >> 16;
    h = h.wrapping_mul(0x7feb_352d);
    h ^= h >> 15;
    h = h.wrapping_mul(0x846c_a68b);
    h ^ (h >> 16)
}

/// A real in `[0, 1)` from a hash.
#[inline(always)]
pub fn alea(h: u32) -> f32 {
    (h >> 8) as f32 / 16_777_216.0
}

pub fn borne(v: f32, a: f32, b: f32) -> f32 {
    v.max(a).min(b)
}
pub fn lerp(a: f32, b: f32, t: f32) -> f32 {
    a + (b - a) * t
}
pub fn lisse(a: f32, b: f32, x: f32) -> f32 {
    let t = borne((x - a) / (b - a), 0.0, 1.0);
    t * t * (3.0 - 2.0 * t)
}
pub fn melange(a: V3, b: V3, t: f32) -> V3 {
    [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]
}
pub fn mul(a: V3, k: f32) -> V3 {
    [a[0] * k, a[1] * k, a[2] * k]
}
pub fn ajoute(a: V3, b: V3) -> V3 {
    [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
}
pub fn produit(a: V3, b: V3) -> V3 {
    [a[0] * b[0], a[1] * b[1], a[2] * b[2]]
}
pub fn norme(v: V3) -> V3 {
    let n = (v[0] * v[0] + v[1] * v[1] + v[2] * v[2]).sqrt().max(1e-6);
    [v[0] / n, v[1] / n, v[2] / n]
}
pub fn scal(a: V3, b: V3) -> f32 {
    a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}

/// `#rgb` or `#rrggbb` into linear light (gamma 2 approximation, exact inverse at output).
pub fn hex(s: &str) -> Option<V3> {
    let t = s.strip_prefix('#')?;
    let v: Vec<u32> = t.chars().map(|c| c.to_digit(16)).collect::<Option<Vec<_>>>()?;
    let (r, g, b) = match v.len() {
        3 => (v[0] * 17, v[1] * 17, v[2] * 17),
        6 => (v[0] * 16 + v[1], v[2] * 16 + v[3], v[4] * 16 + v[5]),
        _ => return None,
    };
    let c = |x: u32| {
        let f = x as f32 / 255.0;
        f * f
    };
    Some([c(r), c(g), c(b)])
}

/// Piecewise linear ramp through a palette, `t` in `[0, 1]`.
pub fn rampe(pal: &[V3], t: f32) -> V3 {
    if pal.len() == 1 {
        return pal[0];
    }
    let x = borne(t, 0.0, 1.0) * (pal.len() - 1) as f32;
    let i = (x.floor() as usize).min(pal.len() - 2);
    melange(pal[i], pal[i + 1], x - i as f32)
}

/// `a` over `b`, both premultiplied.
pub fn dessus(a: Px, b: Px) -> Px {
    let k = 1.0 - a[3];
    [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k, a[3] + b[3] * k]
}

/// A glow of colour `c` and intensity `i` as a premultiplied pixel (alpha follows the brightest channel, clamped).
pub fn lueur(c: V3, i: f32) -> Px {
    let (r, g, b) = (c[0] * i, c[1] * i, c[2] * i);
    [r, g, b, borne(r.max(g).max(b), 0.0, 1.0)]
}

/// Value noise on a lattice of hashed corners, seeded.
#[derive(Clone, Copy)]
pub struct Bruit {
    pub g: u32,
}

impl Bruit {
    fn pt(&self, x: i32, y: i32, z: i32) -> f32 {
        alea(hache(
            self.g
                ^ hache(
                    (x as u32).wrapping_mul(0x9E37_79B1)
                        ^ hache((y as u32).wrapping_mul(0x85EB_CA77) ^ hache((z as u32).wrapping_mul(0xC2B2_AE3D))),
                ),
        ))
    }

    pub fn valeur(&self, p: V3) -> f32 {
        let (fx, fy, fz) = (p[0].floor(), p[1].floor(), p[2].floor());
        let (x, y, z) = (fx as i32, fy as i32, fz as i32);
        let s = |t: f32| t * t * (3.0 - 2.0 * t);
        let (tx, ty, tz) = (s(p[0] - fx), s(p[1] - fy), s(p[2] - fz));
        let c = |dx, dy, dz| self.pt(x + dx, y + dy, z + dz);
        let x00 = lerp(c(0, 0, 0), c(1, 0, 0), tx);
        let x10 = lerp(c(0, 1, 0), c(1, 1, 0), tx);
        let x01 = lerp(c(0, 0, 1), c(1, 0, 1), tx);
        let x11 = lerp(c(0, 1, 1), c(1, 1, 1), tx);
        lerp(lerp(x00, x10, ty), lerp(x01, x11, ty), tz)
    }

    /// Fractal sum, normalised to `[0, 1]`.
    pub fn fbm(&self, mut p: V3, oct: u32) -> f32 {
        let (mut a, mut s, mut n) = (0.5, 0.0, 0.0);
        for _ in 0..oct {
            s += a * self.valeur(p);
            n += a;
            p = [p[0] * 2.03 + 1.7, p[1] * 2.03 + 9.2, p[2] * 2.03 + 3.1];
            a *= 0.5;
        }
        s / n
    }

    /// Ridged fractal: bright thin crests, in `[0, 1]`.
    pub fn crete(&self, mut p: V3, oct: u32) -> f32 {
        let (mut a, mut s, mut n) = (0.5, 0.0, 0.0);
        for _ in 0..oct {
            let v = 1.0 - (2.0 * self.valeur(p) - 1.0).abs();
            s += a * v * v;
            n += a;
            p = [p[0] * 2.07 + 4.3, p[1] * 2.07 + 0.7, p[2] * 2.07 + 8.9];
            a *= 0.5;
        }
        s / n
    }

    /// Cellular noise: distance to the nearest and second nearest feature point, and the hash of the nearest cell.
    pub fn cellules(&self, p: V3) -> (f32, f32, u32) {
        let (fx, fy, fz) = (p[0].floor(), p[1].floor(), p[2].floor());
        let (x, y, z) = (fx as i32, fy as i32, fz as i32);
        let (mut f1, mut f2, mut id) = (9.0f32, 9.0f32, 0u32);
        for dx in -1..=1 {
            for dy in -1..=1 {
                for dz in -1..=1 {
                    let h = hache(self.g ^ hache((x + dx) as u32 ^ hache((y + dy) as u32 ^ hache((z + dz) as u32))));
                    let q = [
                        (x + dx) as f32 + alea(h),
                        (y + dy) as f32 + alea(hache(h ^ 0x68bc_21eb)),
                        (z + dz) as f32 + alea(hache(h ^ 0x02e5_be93)),
                    ];
                    let d = ((q[0] - p[0]).powi(2) + (q[1] - p[1]).powi(2) + (q[2] - p[2]).powi(2)).sqrt();
                    if d < f1 {
                        f2 = f1;
                        f1 = d;
                        id = h;
                    } else if d < f2 {
                        f2 = d;
                    }
                }
            }
        }
        (f1, f2, id)
    }
}

/// A small sequential generator of its own (mulberry32 flavour), seeded by a hash.
pub struct Flux(pub u32);
impl Flux {
    pub fn suivant(&mut self) -> f32 {
        self.0 = self.0.wrapping_add(0x6D2B_79F5);
        alea(hache(self.0))
    }
    pub fn entre(&mut self, a: f32, b: f32) -> f32 {
        a + (b - a) * self.suivant()
    }
}

/// The twelve edges of the cube (Perlin's improved noise), four repeated to fill sixteen.
const GRADIENTS: [V3; 16] = [
    [1.0, 1.0, 0.0],
    [-1.0, 1.0, 0.0],
    [1.0, -1.0, 0.0],
    [-1.0, -1.0, 0.0],
    [1.0, 0.0, 1.0],
    [-1.0, 0.0, 1.0],
    [1.0, 0.0, -1.0],
    [-1.0, 0.0, -1.0],
    [0.0, 1.0, 1.0],
    [0.0, -1.0, 1.0],
    [0.0, 1.0, -1.0],
    [0.0, -1.0, -1.0],
    [1.0, 1.0, 0.0],
    [-1.0, 1.0, 0.0],
    [0.0, -1.0, 1.0],
    [0.0, -1.0, -1.0],
];

/// Brings the gradient noise to the spread of the reference engine's (astres.py `Bruit.perlin`: standard deviation 0.30).
const ECHELLE_GRADIENT: f32 = 1.125;

/// Gradient (Perlin) noise in 3D, seeded: the soft, isotropic grain of the reference's photographic engine (astres.py
/// `Bruit`), which value noise does not have. Centred on 0, it reads like the reference's: `perlin` has a standard
/// deviation of about 0.3, `fbm` sums octaves the way the reference does (gain 0.5, lacunarity 2, each octave shifted).
#[derive(Clone)]
pub struct Gradient {
    perm: [u8; 512],
    decalage: V3,
}

impl Gradient {
    pub fn new(graine: u32) -> Self {
        let mut f = Flux(hache(graine ^ 0x5bd1_e995));
        let mut p: [u8; 256] = core::array::from_fn(|i| i as u8);
        for i in (1..256).rev() {
            let j = ((f.suivant() * (i + 1) as f32) as usize).min(i);
            p.swap(i, j);
        }
        let perm = core::array::from_fn(|i| p[i & 255]);
        let decalage = [f.entre(-50.0, 50.0), f.entre(-50.0, 50.0), f.entre(-50.0, 50.0)];
        Gradient { perm, decalage }
    }

    pub fn perlin(&self, p: V3) -> f32 {
        let (x0, y0, z0) = (p[0].floor(), p[1].floor(), p[2].floor());
        let (fx, fy, fz) = (p[0] - x0, p[1] - y0, p[2] - z0);
        let (xi, yi, zi) = ((x0 as i32 & 255) as usize, (y0 as i32 & 255) as usize, (z0 as i32 & 255) as usize);
        let s = |t: f32| t * t * t * (t * (t * 6.0 - 15.0) + 10.0);
        let (u, v, w) = (s(fx), s(fy), s(fz));
        // Every index is masked to the table: the bounds are then known and no check is left in the loop.
        let pm = &self.perm;
        let p = |i: usize| pm[i & 511];
        let a = p(xi) as usize + yi;
        let b = p(xi + 1) as usize + yi;
        let (aa, ab) = (p(a) as usize + zi, p(a + 1) as usize + zi);
        let (ba, bb) = (p(b) as usize + zi, p(b + 1) as usize + zi);
        let g = |h: u8, dx: f32, dy: f32, dz: f32| {
            let v = GRADIENTS[(h & 15) as usize];
            v[0] * dx + v[1] * dy + v[2] * dz
        };
        let n000 = g(p(aa), fx, fy, fz);
        let n100 = g(p(ba), fx - 1.0, fy, fz);
        let n010 = g(p(ab), fx, fy - 1.0, fz);
        let n110 = g(p(bb), fx - 1.0, fy - 1.0, fz);
        let n001 = g(p(aa + 1), fx, fy, fz - 1.0);
        let n101 = g(p(ba + 1), fx - 1.0, fy, fz - 1.0);
        let n011 = g(p(ab + 1), fx, fy - 1.0, fz - 1.0);
        let n111 = g(p(bb + 1), fx - 1.0, fy - 1.0, fz - 1.0);
        let x00 = lerp(n000, n100, u);
        let x10 = lerp(n010, n110, u);
        let x01 = lerp(n001, n101, u);
        let x11 = lerp(n011, n111, u);
        lerp(lerp(x00, x10, v), lerp(x01, x11, v), w) * ECHELLE_GRADIENT
    }

    /// Fractal sum of `oct` octaves, normalised by the sum of their weights; `crete` folds each octave into a ridge,
    /// `(1 − |n|)²`, for thin bright filaments.
    pub fn fbm(&self, p: V3, oct: u32, crete: bool) -> f32 {
        let (mut tot, mut amp, mut f, mut norme) = (0.0f32, 1.0f32, 1.0f32, 0.0f32);
        let d = self.decalage;
        for o in 0..oct {
            let k = o as f32;
            let mut n = self.perlin([p[0] * f + 31.7 * k + d[0], p[1] * f + 17.1 * k + d[1], p[2] * f + 7.3 * k + d[2]]);
            if crete {
                n = (1.0 - n.abs()) * (1.0 - n.abs());
            }
            tot += amp * n;
            norme += amp;
            amp *= 0.5;
            f *= 2.0;
        }
        tot / norme
    }

    /// The point pushed by three fractal sums (astres.py `Bruit.deforme`): domain warping, the folded, natural
    /// outlines of the reference's continents, crusts and bands.
    pub fn deforme(&self, p: V3, force: f32, freq: f32, oct: u32) -> V3 {
        let q = mul(p, freq);
        let qx = self.fbm([q[0] + 5.2, q[1] + 1.3, q[2]], oct, false);
        let qy = self.fbm([q[0] + 1.7, q[1] + 9.2, q[2] + 3.1], oct, false);
        let qz = self.fbm([q[0] + 8.3, q[1] + 2.8, q[2] + 6.6], oct, false);
        [p[0] + force * qx, p[1] + force * qy, p[2] + force * qz]
    }
}

/// A colour of the reference's space (`#rrggbb` read as is, no gamma), black for a malformed one: for the constants of
/// the painters, all well formed.
pub fn srgb_hex(s: &str) -> V3 {
    hex(s).map_or([0.0; 3], |v| [v[0].sqrt(), v[1].sqrt(), v[2].sqrt()])
}

/// A linear colour back in the reference's space.
pub fn vers_srgb(v: V3) -> V3 {
    [v[0].max(0.0).sqrt(), v[1].max(0.0).sqrt(), v[2].max(0.0).sqrt()]
}

/// The colour at `t` along stops `(position, colour)` in increasing positions, held at both ends (astres.py `degrade`).
pub fn degrade(stops: &[(f32, V3)], t: f32) -> V3 {
    let t = borne(t, stops[0].0, stops[stops.len() - 1].0);
    for w in stops.windows(2) {
        let ((a, ca), (b, cb)) = (w[0], w[1]);
        if t <= b {
            return melange(ca, cb, if b > a { (t - a) / (b - a) } else { 0.0 });
        }
    }
    stops[stops.len() - 1].1
}

/// The reference's finish (astres.py `finir`): a soft shoulder above 0.82, then eight bits.
pub fn finir(v: f32) -> u8 {
    let v = if v > 0.82 { 0.82 + (1.0 - (-(v - 0.82) * 4.0).exp()) * 0.18 } else { v };
    (borne(v, 0.0, 1.0) * 255.0) as u8
}

/// A standard normal draw (Box–Muller).
pub fn normale(f: &mut Flux) -> f32 {
    let u = f.suivant().max(1e-7);
    let v = f.suivant();
    (-2.0 * u.ln()).sqrt() * (core::f32::consts::TAU * v).cos()
}

/// Gaussian blur of an RGB image of side `n`, standard deviation `sigma` pixels, cut at four deviations; outside the
/// image it mirrors (half-sample symmetric, as scipy's `gaussian_filter`). Only the rectangle where the image is not
/// black, grown by the kernel, is computed: everything else stays black, which is what the blur gives there.
pub fn flou_gaussien(img: &[V3], n: usize, sigma: f32) -> Vec<V3> {
    flou_gaussien_rect(img, n, n, sigma)
}

/// `flou_gaussien` of an image `l` pixels wide and `h` high (rows of `l`).
pub fn flou_gaussien_rect(img: &[V3], l: usize, h: usize, sigma: f32) -> Vec<V3> {
    let mut sortie = vec![[0.0f32; 3]; l * h];
    if sigma <= 0.0 {
        sortie.copy_from_slice(img);
        return sortie;
    }
    let r = (4.0 * sigma + 0.5) as usize;
    let noyau: Vec<f32> = {
        let k: Vec<f32> = (0..=2 * r).map(|i| (-((i as f32 - r as f32).powi(2)) / (2.0 * sigma * sigma)).exp()).collect();
        let s: f32 = k.iter().sum();
        k.into_iter().map(|v| v / s).collect()
    };
    let (mut x0, mut x1, mut y0, mut y1) = (l, 0usize, h, 0usize);
    for y in 0..h {
        for x in 0..l {
            let p = img[y * l + x];
            if p[0] != 0.0 || p[1] != 0.0 || p[2] != 0.0 {
                x0 = x0.min(x);
                x1 = x1.max(x);
                y0 = y0.min(y);
                y1 = y1.max(y);
            }
        }
    }
    if x0 > x1 {
        return sortie;
    }
    let miroir = |i: isize, n: usize| -> usize {
        let n = n as isize;
        let mut i = i;
        loop {
            if i < 0 {
                i = -i - 1;
            } else if i >= n {
                i = 2 * n - i - 1;
            } else {
                return i as usize;
            }
        }
    };
    let (gx0, gx1) = (x0.saturating_sub(r), (x1 + r).min(l - 1));
    let (gy0, gy1) = (y0.saturating_sub(r), (y1 + r).min(h - 1));
    // Rows that hold light, blurred along x over the grown columns; the mirror may bring back light from past the edge.
    let mut ligne = vec![[0.0f32; 3]; l * h];
    for y in y0..=y1 {
        for x in gx0..=gx1 {
            let mut acc = [0.0f32; 3];
            for (k, w) in noyau.iter().enumerate() {
                let p = img[y * l + miroir(x as isize + k as isize - r as isize, l)];
                acc[0] += p[0] * w;
                acc[1] += p[1] * w;
                acc[2] += p[2] * w;
            }
            ligne[y * l + x] = acc;
        }
    }
    for x in gx0..=gx1 {
        for y in gy0..=gy1 {
            let mut acc = [0.0f32; 3];
            for (k, w) in noyau.iter().enumerate() {
                let p = ligne[miroir(y as isize + k as isize - r as isize, h) * l + x];
                acc[0] += p[0] * w;
                acc[1] += p[1] * w;
                acc[2] += p[2] * w;
            }
            sortie[y * l + x] = acc;
        }
    }
    sortie
}

#[cfg(test)]
mod tests {
    use super::*;

    /// The spread of the reference engine's noise (astres.py `Bruit`, measured on 400 000 points): perlin σ 0.30, its
    /// 1st and 99th percentiles ±0.66; four ridged octaves average 0.60 (σ 0.15).
    #[test]
    fn le_bruit_a_gradient_a_l_etalement_de_celui_de_la_reference() {
        let g = Gradient::new(849_287_860);
        let mut f = Flux(7);
        let (mut v, mut c) = (Vec::new(), Vec::new());
        for _ in 0..200_000 {
            let p = [f.entre(-20.0, 20.0), f.entre(-20.0, 20.0), f.entre(-20.0, 20.0)];
            v.push(g.perlin(p));
            c.push(g.fbm(p, 4, true));
        }
        let moy = |x: &[f32]| x.iter().sum::<f32>() / x.len() as f32;
        let ecart = |x: &[f32]| {
            let m = moy(x);
            (x.iter().map(|a| (a - m) * (a - m)).sum::<f32>() / x.len() as f32).sqrt()
        };
        let (m, s) = (moy(&v), ecart(&v));
        let (mc, sc) = (moy(&c), ecart(&c));
        eprintln!("perlin moyenne {m:.3} écart {s:.3} ; crête moyenne {mc:.3} écart {sc:.3}");
        assert!(m.abs() < 0.02, "moyenne {m}");
        assert!((0.27..0.34).contains(&s), "écart {s}");
        assert!((0.54..0.66).contains(&mc), "crête moyenne {mc}");
    }
}
