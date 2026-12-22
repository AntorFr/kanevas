// The projector of the 3D view (carte-allure): WebGL2 draws a body from the core's maps as the core lights its pictures
// (`corps::calque_sous`, ported line for line in the scene shader), one ray per pixel — the sphere, its ring, its air, the
// sky behind — into a half-float buffer, then the reference's bloom and finish. Where half floats cannot be drawn into, the
// scene is finished in its own pass, without bloom. No rule here that the core does not give: the maps and their settings
// are the core's (AD-139).
import type { Camera, Cartes3D, Parametres3D, V3 } from './vue-3d';
import { CHAMP, COTE_LUNE_3D, COUCHES_LUNES, LUEUR_ANNEAU, LUNES_MAX, OMBRE_ANNEAU, PENOMBRE_ANNEAU } from './vue-3d';

/** A number as GLSL reads a float. */
const flottant = (x: number): string => (Number.isInteger(x) ? x.toFixed(1) : String(x));

const SOMMETS = `#version 300 es
out vec2 v_ndc;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)) * 2.0 - 1.0;
  v_ndc = p;
  gl_Position = vec4(p, 0.0, 1.0);
}`;

/** The scene's fragment shader source: the ring's constants are `vue-3d.ts`'s, written here. */
export const SCENE = `#version 300 es
precision highp float;
precision highp sampler2DArray;
in vec2 v_ndc;
out vec4 sortie;
uniform vec3 u_position, u_avant, u_droite, u_haut;
uniform float u_tan, u_aspect, u_pixel;
uniform mat3 u_r;
uniform samplerCube u_sol, u_relief, u_emis, u_nuit, u_ciel;
uniform sampler2D u_anneau;
uniform vec3 u_ldir, u_lcol, u_nuages, u_brume, u_halo_col;
uniform float u_ambiant, u_env, u_brume_on, u_derive, u_fini;
uniform vec4 u_halo;
uniform vec4 u_ann;
// The moons: how many, their centres and radii (planet radii), their turns, light settings (ambient, wrap) and maps.
uniform int u_nl;
// How many of them are drawn as bodies (none in a moon's view, where they only cast their shadow), the pass (1: the moon of a
// moon's view, no sky, its coverage as alpha, lit as the planet's pass is) and the planet it may be in the shadow of (centre, radius).
uniform int u_nd, u_passe;
uniform vec4 u_mere;
uniform vec4 u_lune[${LUNES_MAX}];
uniform mat3 u_lr[${LUNES_MAX}];
uniform vec2 u_lreg[${LUNES_MAX}];
// The moons' ground and slope maps: one array each, layer 6 × moon + face (WebGL's order).
uniform sampler2DArray u_lsol, u_lrel;
// The plumes of the geysers: how many, each its vent and width, its rise (direction times height) and density, in the body's frame.
uniform int u_np;
uniform vec4 u_pb[8];
uniform vec4 u_pd[8];
const vec3 VAPEUR = vec3(0.93, 0.96, 1.0);

float lisse(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }
vec3 lumiere(vec3 v) { return v * v * 4.0; }
vec3 pente(vec3 v) { vec3 e = v * 2.0 - 1.0; return sign(e) * e * e * 4.0; }
float finir(float v) { return v > 0.82 ? 0.82 + (1.0 - exp(-(v - 0.82) * 4.0)) * 0.18 : v; }
vec3 hache3(vec3 q) {
  return fract(sin(vec3(dot(q, vec3(127.1, 311.7, 74.7)), dot(q, vec3(269.5, 183.3, 246.1)), dot(q, vec3(113.5, 271.9, 124.6)))) * 43758.5453);
}
float bruit(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  vec3 u = f * f * (3.0 - 2.0 * f);
  float a = mix(mix(hache3(i).x, hache3(i + vec3(1, 0, 0)).x, u.x), mix(hache3(i + vec3(0, 1, 0)).x, hache3(i + vec3(1, 1, 0)).x, u.x), u.y);
  float b = mix(mix(hache3(i + vec3(0, 0, 1)).x, hache3(i + vec3(1, 0, 1)).x, u.x), mix(hache3(i + vec3(0, 1, 1)).x, hache3(i + vec3(1, 1, 1)).x, u.x), u.y);
  return mix(a, b, u.z) * 2.0 - 1.0;
}
float fbm3(vec3 p) {
  float s = 0.0, a = 0.5;
  for (int k = 0; k < 4; k++) { s += a * bruit(p); p *= 2.0; a *= 0.5; }
  return s;
}
vec3 tourne(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(c * v.x + s * v.z, v.y, -s * v.x + c * v.z); }
float plein(float r) {
  float u = (r - u_ann.x) / (u_ann.y - u_ann.x);
  if (u <= 0.0 || u >= 1.0) return 0.0;
  return texture(u_anneau, vec2(u, 0.5)).a;
}
float ombreAnneau(vec3 n, vec3 l, vec3 axe) {
  if (u_ann.w < 0.5) return 1.0;
  float la = dot(l, axe);
  if (abs(la) < 1e-4) return 1.0;
  float t = -dot(n, axe) / la;
  if (t <= 0.0) return 1.0;
  return 1.0 - 0.85 * plein(length(n + l * t)) * min(u_ann.z / 0.85, 1.0);
}

// A moon's map read as a cube's: the major axis picks the face, the two others the coordinates, inset by half a texel so a face
// never reads its neighbour. The level is given, as the faces' seams would break the derivatives.
vec4 luneCarte(sampler2DArray t, int i, vec3 v, float niveau) {
  vec3 a = abs(v);
  float f, sc, tc, ma;
  if (a.x >= a.y && a.x >= a.z) { ma = a.x; f = v.x > 0.0 ? 0.0 : 1.0; sc = v.x > 0.0 ? -v.z : v.z; tc = -v.y; }
  else if (a.y >= a.z) { ma = a.y; f = v.y > 0.0 ? 2.0 : 3.0; sc = v.x; tc = v.y > 0.0 ? v.z : -v.z; }
  else { ma = a.z; f = v.z > 0.0 ? 4.0 : 5.0; sc = v.z > 0.0 ? v.x : -v.x; tc = -v.y; }
  const float DEMI = 0.5 / ${flottant(COTE_LUNE_3D)};
  vec2 uv = clamp((vec2(sc, tc) / ma + 1.0) * 0.5, DEMI, 1.0 - DEMI);
  return textureLod(t, vec3(uv, float(6 * i) + f), niveau);
}
/** How much of the light reaches p past a sphere (centre c, radius r): soft over w at the edge of its shadow. */
float ombreSphere(vec3 p, vec3 l, vec3 c, float r, float w) {
  vec3 m = c - p;
  float t = dot(m, l);
  if (t <= 0.0) return 1.0;
  float e = length(m - l * t);
  return lisse(r - w, r + w, e);
}

void main() {
  vec3 o = u_position;
  vec3 d = normalize(u_avant + v_ndc.x * u_tan * u_aspect * u_droite + v_ndc.y * u_tan * u_haut);
  vec3 col = u_passe > 0 ? vec3(0.0) : texture(u_ciel, d).rgb;
  vec3 axe = u_r[1];
  vec3 L = u_ldir;
  vec3 V = -d;

  // The sphere: its cover by the impact of the ray, softened over a pixel at the body's distance.
  float tc = -dot(o, d);
  float dist = sqrt(max(dot(o, o) - tc * tc, 0.0));
  float pw = u_pixel * max(tc, 0.1);
  float aS = tc > 0.0 ? clamp((1.0 - dist) / pw + 0.5, 0.0, 1.0) : 0.0;
  float ts = 1e9;
  vec3 planete = vec3(0.0);
  if (aS > 0.0) {
    float disc = 1.0 - dist * dist;
    ts = disc > 0.0 ? tc - sqrt(disc) : tc;
    vec3 n = normalize(o + d * ts);
    vec3 nb = transpose(u_r) * n;
    vec4 s0 = texture(u_sol, nb);
    vec3 nr = u_r * normalize(nb - pente(texture(u_relief, nb).rgb));
    float nuage = texture(u_relief, tourne(nb, u_derive)).a;
    vec4 e4 = texture(u_emis, nb);
    vec3 emis = lumiere(e4.rgb);
    vec3 nuit = lumiere(texture(u_nuit, nb).rgb);
    float ombreN = 1.0 - 0.35 * nuage;
    vec3 sol = s0.rgb * u_ambiant;
    vec3 haut = u_nuages * u_ambiant;
    float ndl = dot(nr, L);
    float om = ombreAnneau(n, L, axe);
    for (int i = 0; i < ${LUNES_MAX}; i++) {
      if (i >= u_nl) break;
      om *= ombreSphere(n, L, u_lune[i].xyz, u_lune[i].w, 0.02);
    }
    if (u_passe > 0) om *= ombreSphere(n, L, u_mere.xyz, u_mere.w, 0.03 * u_mere.w);
    float diff = pow(clamp((ndl + u_env) / (1.0 + u_env), 0.0, 1.0), 0.9) * om;
    sol += s0.rgb * diff * ombreN * u_lcol;
    if (s0.a > 0.0) {
      vec3 hv = normalize(L + V);
      sol += u_lcol * pow(clamp(dot(nr, hv), 0.0, 1.0), 120.0) * s0.a * diff * ombreN * 0.45;
    }
    // A crystal's facet (the light map's coverage) flashes when its own tilt, drawn from its cell, sends the light to the eye.
    if (e4.a > 0.0) {
      vec3 nf = normalize(nr + 0.8 * (u_r * (hache3(floor(nb * 72.0)) - 0.5)));
      vec3 hv = normalize(L + V);
      float g = pow(clamp(dot(nf, hv), 0.0, 1.0), 60.0) * 3.0 + pow(clamp(dot(nr, hv), 0.0, 1.0), 8.0) * 0.12;
      sol += u_lcol * vec3(0.92, 0.96, 1.0) * g * e4.a * diff * ombreN;
    }
    if (nuage > 0.0) {
      float dn = pow(clamp((dot(n, L) + u_env) / (1.0 + u_env), 0.0, 1.0), 0.9) * om;
      haut += u_nuages * dn * u_lcol;
    }
    // The night's lights, dimmed at the limb where they are seen through the most air.
    planete = mix(sol, haut, nuage) + emis + nuit * lisse(0.05, -0.15, ndl) * lisse(0.1, 0.6, dot(n, V));
    if (u_brume_on > 0.5) {
      float k = (0.25 + 0.75 * pow(max(1.0 - dot(n, V), 0.0), 1.5)) * 0.4 * lisse(-0.35, 0.55, dot(n, L));
      planete = mix(planete, u_brume, k);
    }
  }

  // The ring, in the plane of the equator: lit by the star, in the body's shadow.
  float aR = 0.0;
  float tr = 1e9;
  vec3 anneau = vec3(0.0);
  if (u_ann.w > 0.5) {
    float dd = dot(d, axe);
    if (abs(dd) > 1e-5) {
      tr = -dot(o, axe) / dd;
      if (tr > 0.0) {
        vec3 q = o + d * tr;
        float u = (length(q) - u_ann.x) / (u_ann.y - u_ann.x);
        if (u > 0.0 && u < 1.0) {
          vec4 a = texture(u_anneau, vec2(u, 0.5));
          float pl = dot(q, L);
          float perp = length(q - L * pl);
          float pr = ${flottant(PENOMBRE_ANNEAU)} * u_pixel * tr;
          float ombre = pl < 0.0 ? 1.0 - lisse(1.0 - pr, 1.0 + pr, perp) : 0.0;
          anneau = a.rgb * u_lcol * (0.25 + 0.85 * abs(dot(axe, L))) * (1.0 - ${flottant(OMBRE_ANNEAU)} * ombre) + a.rgb * u_lcol * ${flottant(LUEUR_ANNEAU)};
          aR = clamp(a.a * u_ann.z / 0.85 * 0.95, 0.0, 1.0);
        }
      }
    }
  }
  vec4 couche[${2 + COUCHES_LUNES}];
  float tc6[${2 + COUCHES_LUNES}];
  couche[0] = vec4(planete, aS); tc6[0] = ts;
  couche[1] = vec4(anneau, aR); tc6[1] = tr;
  // The moons the ray meets (the sphere test first), the COUCHES_LUNES nearest kept, then lit as the body's surface is (their ground,
  // its shine and slope), in the planet's shadow.
  int garde[${COUCHES_LUNES}];
  float tg[${COUCHES_LUNES}];
  float ag[${COUCHES_LUNES}];
  int ng = 0;
  for (int i = 0; i < ${LUNES_MAX}; i++) {
    if (i >= u_nd) break;
    vec3 m = o - u_lune[i].xyz;
    float rl = u_lune[i].w;
    float tm = -dot(m, d);
    if (tm <= 0.0) continue;
    float dm = sqrt(max(dot(m, m) - tm * tm, 0.0));
    float am = clamp((rl - dm) / (u_pixel * tm) + 0.5, 0.0, 1.0);
    if (am <= 0.0) continue;
    float dc = rl * rl - dm * dm;
    float th = dc > 0.0 ? tm - sqrt(dc) : tm;
    int k = ng;
    if (ng < ${COUCHES_LUNES}) { ng++; }
    else {
      k = 0;
      for (int j = 1; j < ${COUCHES_LUNES}; j++) if (tg[j] > tg[k]) k = j;
      if (tg[k] <= th) continue;
    }
    garde[k] = i; tg[k] = th; ag[k] = am;
  }
  for (int q = 0; q < ${COUCHES_LUNES}; q++) {
    couche[q + 2] = vec4(0.0); tc6[q + 2] = 1e9;
    if (q >= ng) continue;
    int i = garde[q];
    vec3 c = u_lune[i].xyz;
    float th = tg[q];
    vec3 n = normalize(o + d * th - c);
    vec3 nb = transpose(u_lr[i]) * n;
    float niveau = max(0.0, log2(max(u_pixel * th / u_lune[i].w * 81.0, 1e-3)));
    vec4 s0 = luneCarte(u_lsol, i, nb, niveau);
    vec3 nr = u_lr[i] * normalize(nb - pente(luneCarte(u_lrel, i, nb, niveau).rgb));
    float ombre = ombreSphere(o + d * th, L, vec3(0.0), 1.0, 0.03);
    float diff = pow(clamp((dot(nr, L) + u_lreg[i].y) / (1.0 + u_lreg[i].y), 0.0, 1.0), 0.9) * ombre;
    vec3 cl = s0.rgb * u_lreg[i].x + s0.rgb * diff * u_lcol;
    if (s0.a > 0.0) cl += u_lcol * pow(clamp(dot(nr, normalize(L + V)), 0.0, 1.0), 120.0) * s0.a * diff * 0.45;
    couche[q + 2] = vec4(cl, ag[q]);
    tc6[q + 2] = th;
  }
  // Laid from the farthest to the nearest.
  float acc = 0.0;
  for (int k = 0; k < ${2 + COUCHES_LUNES}; k++) {
    int loin = -1;
    float tmax = -1.0;
    for (int j = 0; j < ${2 + COUCHES_LUNES}; j++) {
      if (couche[j].a > 0.0 && tc6[j] > tmax) { tmax = tc6[j]; loin = j; }
    }
    if (loin < 0) break;
    col = mix(col, couche[loin].rgb, couche[loin].a);
    acc += couche[loin].a * (1.0 - acc);
    couche[loin].a = 0.0;
  }

  // A moon's view: the moons nearer the camera than the moon seen cover it, and leave it what they do not cover.
  if (u_passe > 0 && acc > 0.0) {
    float reste = 1.0;
    for (int i = 0; i < ${LUNES_MAX}; i++) {
      if (i >= u_nl) break;
      vec3 m = o - u_lune[i].xyz;
      float tm = -dot(m, d);
      if (tm <= 0.0) continue;
      float dm = sqrt(max(dot(m, m) - tm * tm, 0.0));
      float rl = u_lune[i].w;
      float dc = rl * rl - dm * dm;
      if (dc > 0.0 && tm - sqrt(dc) < ts) reste *= 1.0 - clamp((rl - dm) / (u_pixel * tm) + 0.5, 0.0, 1.0);
    }
    col *= reste;
    acc *= reste;
  }

  // The plumes of the geysers, as the picture's: columns of vapour from their vents, widening and fading as they rise, never
  // seen through the body, lit by the star they are not hidden from, brightest against the light.
  for (int i = 0; i < 8; i++) {
    if (i >= u_np) break;
    vec3 p0 = u_r * u_pb[i].xyz;
    vec3 a = u_r * u_pd[i].xyz;
    float larg = u_pb[i].w;
    float C = dot(a, a);
    float B = dot(d, a);
    vec3 w0 = o - p0;
    float D = dot(d, w0);
    float den = C - B * B;
    float t = den > 1e-6 * C ? clamp((dot(a, w0) - B * D) / den, 0.0, 1.0) : 0.0;
    float s = t * B - D;
    if (s <= 0.0 || s > ts) continue;
    vec3 pt = p0 + a * t;
    vec3 ecart = o + d * s - pt;
    float w = max(larg * (0.45 + 2.0 * t), 0.7 * u_pixel * s);
    float r2 = dot(ecart, ecart) / (w * w);
    float profil = exp(-r2) + 0.12 * exp(-r2 / 9.0);
    if (profil < 1e-3) continue;
    float incl = 1.0 / clamp(sqrt(max(1.0 - B * B / C, 0.0)), 0.35, 1.0);
    float cote = dot(ecart, normalize(cross(a, d) + vec3(1e-6))) / w;
    float fil = fbm3(vec3(t * 2.5 + float(i) * 7.3, cote * 0.9, float(i) * 3.1 + 11.0)) * 0.5 + 0.5;
    float monte = pow(1.0 - t, 1.4) * (0.55 + 0.45 * lisse(0.0, 0.15, t));
    float tau = 2.6 * u_pd[i].w * monte * pow(min(0.45 * larg / w, 1.0), 0.6) * profil * (0.45 + 1.1 * lisse(0.3, 0.72, fil)) * incl;
    float b = dot(pt, L);
    float cache = b < 0.0 ? 1.0 - lisse(0.97, 1.03, sqrt(max(dot(pt, pt) - b * b, 0.0))) : 0.0;
    float hg = 0.64 / pow(1.36 - 1.2 * dot(L, d), 1.5);
    col = mix(col, VAPEUR * (u_ambiant * 0.5 + u_lcol * (1.0 - cache) * (0.8 + 0.4 * hg)), 1.0 - exp(-tau));
  }

  // The air: a glow of the lit limb, inside the disc and round it, as the picture's.
  if (u_halo.w > 0.5 && tc > 0.0) {
    vec3 pc = o + d * tc;
    vec2 s = vec2(dot(pc, u_droite), dot(pc, u_haut));
    vec2 l2 = vec2(dot(L, u_droite), dot(L, u_haut));
    float eclaire = lisse(-0.45, 0.7, dot(s, l2) / max(length(s), 1e-6) / max(length(l2), 1e-6));
    float dehors = dist >= 1.0 ? exp(-(dist - 1.0) / u_halo.y) : 0.0;
    float dedans = dist < 1.0 ? pow(1.0 - sqrt(max(1.0 - dist * dist, 0.0)), 4.0) * 0.9 * u_halo.z : 0.0;
    col += u_halo_col * (dehors + dedans) * eclaire * u_halo.x;
  }
  sortie = vec4(u_fini > 0.5 ? vec3(finir(col.r), finir(col.g), finir(col.b)) : col, u_passe > 0 ? acc : 1.0);
}`;

/** What is brighter than 0.85 (the photograph's threshold), at half the size. */
const CLAIR = `#version 300 es
precision highp float;
in vec2 v_ndc;
out vec4 sortie;
uniform sampler2D u_image;
float lisse(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }
void main() {
  vec3 c = texture(u_image, v_ndc * 0.5 + 0.5).rgb;
  sortie = vec4(c * lisse(0.85, 1.25, max(c.r, max(c.g, c.b))), 1.0);
}`;

/** One direction of a Gaussian blur of deviation `u_sigma` texels. */
const FLOU = `#version 300 es
precision highp float;
in vec2 v_ndc;
out vec4 sortie;
uniform sampler2D u_image;
uniform vec2 u_pas;
uniform float u_sigma;
void main() {
  vec2 uv = v_ndc * 0.5 + 0.5;
  vec3 s = vec3(0.0);
  float w = 0.0;
  int n = int(min(ceil(u_sigma * 3.0), 24.0));
  for (int i = -24; i <= 24; i++) {
    if (i < -n || i > n) continue;
    float k = exp(-0.5 * float(i * i) / (u_sigma * u_sigma));
    s += texture(u_image, uv + u_pas * float(i)).rgb * k;
    w += k;
  }
  sortie = vec4(s / w, 1.0);
}`;

/** The scene plus its bloom (force 0.3, the photograph's), finished as the reference finishes. */
const FIN = `#version 300 es
precision highp float;
in vec2 v_ndc;
out vec4 sortie;
uniform sampler2D u_image, u_eclat;
float finir(float v) { return v > 0.82 ? 0.82 + (1.0 - exp(-(v - 0.82) * 4.0)) * 0.18 : v; }
void main() {
  vec2 uv = v_ndc * 0.5 + 0.5;
  vec3 c = texture(u_image, uv).rgb + 0.3 * texture(u_eclat, uv).rgb;
  sortie = vec4(finir(c.r), finir(c.g), finir(c.b), 1.0);
}`;

/** Whether a face of a light map is dark everywhere (and, for the light given, without a crystal: its fourth channel). */
function sansLumiere(f: Uint8Array, cristaux: boolean): boolean {
  for (let i = 0; i < f.length; i += 4) if (f[i] !== 0 || f[i + 1] !== 0 || f[i + 2] !== 0 || (cristaux && f[i + 3] !== 0)) return false;
  return true;
}

interface Programme { p: WebGLProgram; u: (nom: string) => WebGLUniformLocation | null }
interface Cible { fb: WebGLFramebuffer; tex: WebGLTexture; l: number; h: number }

/** The WebGL2 projector of one canvas. Throws at construction where WebGL2 cannot run. */
export class Rendu3D {
  private gl: WebGL2RenderingContext;
  private vao: WebGLVertexArrayObject;
  private scene: Programme;
  private clair: Programme;
  private flou: Programme;
  private fin: Programme;
  private flottant: boolean;
  private cubes: WebGLTexture[] = [];
  private ciel: WebGLTexture | null = null;
  private anneau: WebGLTexture | null = null;
  private parametres: Parametres3D | null = null;
  /** The moons round the planet: their ground and slope maps, place, size, turn and light settings. */
  private lunes: { centre: V3; rayon: number; r: number[]; ambiant: number; enveloppe: number }[] = [];
  /** Their ground and slope maps: two texture arrays of `6 × LUNES_MAX` layers, made at the first need. */
  private tableaux: { sol: WebGLTexture; relief: WebGLTexture } | null = null;
  /** A moon's view: the moon in front of the planet, its own maps (the second set), its place and radius in the planet's scene. */
  private corps: { cubes: WebGLTexture[]; anneau: WebGLTexture; parametres: Parametres3D; centre: V3; rayon: number } | null = null;
  private cibles: { scene: Cible; a: Cible; b: Cible } | null = null;

  constructor(private canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, premultipliedAlpha: false, preserveDrawingBuffer: true });
    if (!gl) throw new Error('webgl2');
    this.gl = gl;
    this.flottant = gl.getExtension('EXT_color_buffer_float') !== null || gl.getExtension('EXT_color_buffer_half_float') !== null;
    this.vao = gl.createVertexArray()!;
    this.scene = this.programme(SCENE);
    this.clair = this.programme(CLAIR);
    this.flou = this.programme(FLOU);
    this.fin = this.programme(FIN);
  }

  /** Whether it has maps to draw. */
  get pret(): boolean {
    return this.parametres !== null && this.ciel !== null;
  }

  /** Takes a body's maps (a sharper set replaces the former). */
  chargerCartes(c: Cartes3D): void {
    const gl = this.gl;
    for (const t of this.cubes) gl.deleteTexture(t);
    this.cubes = this.cubesDe(c);
    if (this.anneau) gl.deleteTexture(this.anneau);
    this.anneau = this.texAnneau(c);
    this.parametres = c.parametres;
  }

  /** Takes the moon of a moon's view, in front of the planet of `chargerCartes`: its own maps (a sharper set replaces the former),
   *  its centre and radius in the planet's scene. Null puts it away. */
  chargerCorps(c: { cartes: Cartes3D; centre: V3; rayon: number } | null): void {
    const gl = this.gl;
    if (this.corps) { for (const t of this.corps.cubes) gl.deleteTexture(t); gl.deleteTexture(this.corps.anneau); }
    this.corps = c ? { cubes: this.cubesDe(c.cartes), anneau: this.texAnneau(c.cartes), parametres: c.cartes.parametres, centre: c.centre, rayon: c.rayon } : null;
  }

  private cubesDe(c: Cartes3D): WebGLTexture[] {
    // A map with no light at all (no lava, no crystal, no city) is one black texel: most bodies use two maps of four.
    const noir = (k: number) => [0, 1, 2, 3, 4, 5].map(() => new Uint8Array([0, 0, 0, k === 2 ? 0 : 255]));
    return c.cubes.map((faces, k) => (k >= 2 && faces.every((f) => sansLumiere(f, k === 2)) ? this.cube(noir(k), 1) : this.cube(faces, c.cote)));
  }

  private texAnneau(c: Cartes3D): WebGLTexture {
    const gl = this.gl;
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, c.anneau.byteLength / 4, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, c.anneau);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  /** Takes the moons round the planet (at most `LUNES_MAX`: the first ones), each its maps (side `COTE_LUNE_3D`) and its place
   *  (`placerLunes`); the moon `i` has the layers `6 × i` to `6 × i + 5` of the two arrays. */
  chargerLunes(lunes: { cartes: Cartes3D; centre: V3; rayon: number }[]): void {
    const gl = this.gl;
    const t = this.tableauxLunes();
    const prises = lunes.slice(0, LUNES_MAX).filter((l) => l.cartes.cote === COTE_LUNE_3D);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    const verser = (tex: WebGLTexture, carte: number) => {
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
      prises.forEach((l, i) => l.cartes.cubes[carte]!.forEach((f, face) => gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, 6 * i + face, COTE_LUNE_3D, COTE_LUNE_3D, 1, gl.RGBA, gl.UNSIGNED_BYTE, f)));
      if (prises.length > 0) gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    };
    verser(t.sol, 0);
    verser(t.relief, 1);
    this.lunes = prises.map(({ cartes, centre, rayon }) => {
      const r = cartes.parametres.r;
      return {
        centre,
        rayon,
        r: [r[0]![0]!, r[1]![0]!, r[2]![0]!, r[0]![1]!, r[1]![1]!, r[2]![1]!, r[0]![2]!, r[1]![2]!, r[2]![2]!],
        ambiant: cartes.parametres.ambiant,
        enveloppe: cartes.parametres.enveloppe,
      };
    });
  }

  private tableauxLunes(): { sol: WebGLTexture; relief: WebGLTexture } {
    if (this.tableaux) return this.tableaux;
    const gl = this.gl;
    const faire = () => {
      const t = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, t);
      gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.log2(COTE_LUNE_3D) + 1, gl.RGBA8, COTE_LUNE_3D, COTE_LUNE_3D, 6 * LUNES_MAX);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    };
    this.tableaux = { sol: faire(), relief: faire() };
    return this.tableaux;
  }

  /** Takes the sky round the body: six faces of `cote²` RGBA texels. */
  chargerCiel(octets: Uint8Array, cote: number): void {
    if (this.ciel) this.gl.deleteTexture(this.ciel);
    const f = cote * cote * 4;
    this.ciel = this.cube([0, 1, 2, 3, 4, 5].map((i) => octets.subarray(i * f, (i + 1) * f)), cote);
  }

  /** Draws the body seen from `cam`, its clouds turned by `derive` radians round its axis. */
  dessiner(cam: Camera, derive: number): void {
    const p = this.parametres;
    if (!p || !this.ciel || !this.anneau) return;
    const gl = this.gl;
    const { width: l, height: h } = this.canvas;
    gl.bindVertexArray(this.vao);
    if (this.flottant) {
      try {
        this.cibles = this.preparerCibles(l, h);
      } catch {
        // Half floats cannot be drawn into here after all: the scene is finished in its own pass, without bloom.
        this.flottant = false;
        this.cibles = null;
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      }
    }
    const s = this.scene;
    gl.useProgram(s.p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.flottant ? this.cibles!.scene.fb : null);
    gl.viewport(0, 0, l, h);
    const tan = Math.tan(CHAMP / 2);
    gl.uniform3fv(s.u('u_position'), cam.position);
    gl.uniform3fv(s.u('u_avant'), cam.avant);
    gl.uniform3fv(s.u('u_droite'), cam.droite);
    gl.uniform3fv(s.u('u_haut'), cam.haut);
    gl.uniform1f(s.u('u_tan'), tan);
    gl.uniform1f(s.u('u_aspect'), l / h);
    gl.uniform1f(s.u('u_pixel'), (2 * tan) / h);
    gl.uniform3fv(s.u('u_ldir'), p.lumiere.dir);
    gl.uniform3fv(s.u('u_lcol'), p.lumiere.couleur);
    gl.uniform1f(s.u('u_derive'), derive);
    gl.uniform1f(s.u('u_fini'), this.flottant ? 0 : 1);
    gl.uniform1i(s.u('u_passe'), 0);
    gl.uniform4f(s.u('u_mere'), 0, 0, 0, 1);
    this.lierCorps(s, p, this.cubes, this.anneau);
    gl.activeTexture(gl.TEXTURE4);
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, this.ciel);
    gl.uniform1i(s.u('u_ciel'), 4);
    // The moons' maps, two arrays on units 6 and 7. In the planet's pass the moons are the slots 0 to n − 1; in a moon's view the
    // moon seen is the slot n, only to cast its shadow (it is drawn by the second pass).
    const corps = this.corps;
    const t = this.tableauxLunes();
    const n = this.lunes.length;
    this.poserLunes(s, this.lunes, corps ? { centre: corps.centre, rayon: corps.rayon } : null, [0, 0, 0], 1);
    gl.uniform1i(s.u('u_nl'), corps ? n + 1 : n);
    gl.uniform1i(s.u('u_nd'), n);
    gl.activeTexture(gl.TEXTURE6);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, t.sol);
    gl.uniform1i(s.u('u_lsol'), 6);
    gl.activeTexture(gl.TEXTURE7);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, t.relief);
    gl.uniform1i(s.u('u_lrel'), 7);
    const panaches = (p.panaches ?? []).slice(0, 8);
    gl.uniform1i(s.u('u_np'), panaches.length);
    panaches.forEach((pl, i) => {
      gl.uniform4f(s.u(`u_pb[${i}]`), pl.base[0]!, pl.base[1]!, pl.base[2]!, pl.larg);
      gl.uniform4f(s.u(`u_pd[${i}]`), pl.dir[0]! * pl.haut, pl.dir[1]! * pl.haut, pl.dir[2]! * pl.haut, pl.force);
    });
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (corps) {
      // The second pass: the moon by the same shader on its own maps, the camera taken into its frame (the moon at the origin, its
      // radius 1), no sky, its coverage as alpha over the planet's picture, the planet as the sphere whose shadow it may fall in.
      const k = 1 / corps.rayon;
      const rel = [(cam.position[0] - corps.centre[0]) * k, (cam.position[1] - corps.centre[1]) * k, (cam.position[2] - corps.centre[2]) * k];
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniform1i(s.u('u_passe'), 1);
      gl.uniform3fv(s.u('u_position'), rel);
      gl.uniform4f(s.u('u_mere'), -corps.centre[0] * k, -corps.centre[1] * k, -corps.centre[2] * k, k);
      // The sister moons in the moon's frame: they cover it where they are nearer, and shade it, but are not drawn again.
      this.poserLunes(s, this.lunes, null, corps.centre, k);
      gl.uniform1i(s.u('u_nl'), this.lunes.length);
      gl.uniform1i(s.u('u_nd'), 0);
      gl.uniform1i(s.u('u_np'), 0);
      this.lierCorps(s, corps.parametres, corps.cubes, corps.anneau);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.disable(gl.BLEND);
    }
    if (!this.flottant) return;

    // The bloom: what is bright, at half the size, blurred as the photograph's (6 pixels at 1024), added at 0.3.
    const { scene, a, b } = this.cibles!;
    const passe = (pr: Programme, vers: Cible | null, source: Cible) => {
      gl.useProgram(pr.p);
      gl.bindFramebuffer(gl.FRAMEBUFFER, vers ? vers.fb : null);
      gl.viewport(0, 0, vers ? vers.l : l, vers ? vers.h : h);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, source.tex);
      gl.uniform1i(pr.u('u_image'), 0);
    };
    passe(this.clair, a, scene);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const sigma = Math.max(0.5, ((6 / 1024) * h) / 2);
    passe(this.flou, b, a);
    gl.uniform2f(this.flou.u('u_pas'), 1 / a.l, 0);
    gl.uniform1f(this.flou.u('u_sigma'), sigma);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    passe(this.flou, a, b);
    gl.uniform2f(this.flou.u('u_pas'), 0, 1 / b.h);
    gl.uniform1f(this.flou.u('u_sigma'), sigma);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    passe(this.fin, null, scene);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, a.tex);
    gl.uniform1i(this.fin.u('u_eclat'), 1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /** The moons' places, radii, turns and light settings on the scene program, taken from `origine` and scaled by `echelle` (the
   *  scene's frame, or a moon's); `ombre` is one more body that only casts its shadow, after them. */
  private poserLunes(s: Programme, lunes: { centre: V3; rayon: number; r: number[]; ambiant: number; enveloppe: number }[], ombre: { centre: V3; rayon: number } | null, origine: V3, echelle: number): void {
    const gl = this.gl;
    const lune = new Float32Array(4 * LUNES_MAX);
    const mats = new Float32Array(9 * LUNES_MAX);
    const reg = new Float32Array(2 * LUNES_MAX);
    for (let i = 0; i < LUNES_MAX; i++) mats.set([1, 0, 0, 0, 1, 0, 0, 0, 1], 9 * i);
    const corps = ombre && lunes.length < LUNES_MAX ? [...lunes, { ...ombre, r: [1, 0, 0, 0, 1, 0, 0, 0, 1], ambiant: 0, enveloppe: 0 }] : lunes;
    corps.forEach((l, i) => {
      lune.set([(l.centre[0] - origine[0]) * echelle, (l.centre[1] - origine[1]) * echelle, (l.centre[2] - origine[2]) * echelle, l.rayon * echelle], 4 * i);
      mats.set(l.r, 9 * i);
      reg.set([l.ambiant, l.enveloppe], 2 * i);
    });
    gl.uniform4fv(s.u('u_lune'), lune);
    gl.uniformMatrix3fv(s.u('u_lr'), false, mats);
    gl.uniform2fv(s.u('u_lreg'), reg);
  }

  /** A body's own settings and maps on the scene program: its turn, ambient light, clouds, air, ring, and the maps on units 0 to 3
   *  and 5 (the light — direction, colour — is the scene's, set once). */
  private lierCorps(s: Programme, p: Parametres3D, cubes: WebGLTexture[], anneau: WebGLTexture): void {
    const gl = this.gl;
    // The core's rows, as WebGL's columns: the matrix takes the body's frame to the view's.
    const r = p.r;
    gl.uniformMatrix3fv(s.u('u_r'), false, [r[0]![0]!, r[1]![0]!, r[2]![0]!, r[0]![1]!, r[1]![1]!, r[2]![1]!, r[0]![2]!, r[1]![2]!, r[2]![2]!]);
    gl.uniform3fv(s.u('u_nuages'), p.ciel);
    gl.uniform3fv(s.u('u_brume'), p.brume ?? [0, 0, 0]);
    gl.uniform1f(s.u('u_brume_on'), p.brume ? 1 : 0);
    gl.uniform1f(s.u('u_ambiant'), p.ambiant);
    gl.uniform1f(s.u('u_env'), p.enveloppe);
    gl.uniform3fv(s.u('u_halo_col'), p.halo?.couleur ?? [0, 0, 0]);
    gl.uniform4f(s.u('u_halo'), p.halo?.force ?? 0, p.halo?.epaisseur ?? 1, p.halo?.bord ?? 0, p.halo ? 1 : 0);
    gl.uniform4f(s.u('u_ann'), p.anneau?.ri ?? 0, p.anneau?.ro ?? 1, p.anneau?.opacite ?? 0, p.anneau ? 1 : 0);
    const noms = ['u_sol', 'u_relief', 'u_emis', 'u_nuit'];
    cubes.forEach((t, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_CUBE_MAP, t);
      gl.uniform1i(s.u(noms[i]!), i);
    });
    gl.activeTexture(gl.TEXTURE5);
    gl.bindTexture(gl.TEXTURE_2D, anneau);
    gl.uniform1i(s.u('u_anneau'), 5);
  }

  /** Lets go of everything WebGL holds. */
  detruire(): void {
    const gl = this.gl;
    for (const t of this.cubes) gl.deleteTexture(t);
    if (this.tableaux) { gl.deleteTexture(this.tableaux.sol); gl.deleteTexture(this.tableaux.relief); }
    this.chargerCorps(null);
    if (this.ciel) gl.deleteTexture(this.ciel);
    if (this.anneau) gl.deleteTexture(this.anneau);
    if (this.cibles) for (const c of Object.values(this.cibles)) { gl.deleteFramebuffer(c.fb); gl.deleteTexture(c.tex); }
    for (const pr of [this.scene, this.clair, this.flou, this.fin]) gl.deleteProgram(pr.p);
    gl.deleteVertexArray(this.vao);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }

  private cube(faces: Uint8Array[], cote: number): WebGLTexture {
    const gl = this.gl;
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, t);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    faces.forEach((f, i) => gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + i, 0, gl.RGBA8, cote, cote, 0, gl.RGBA, gl.UNSIGNED_BYTE, f));
    gl.generateMipmap(gl.TEXTURE_CUBE_MAP);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  private cible(l: number, h: number): Cible {
    const gl = this.gl;
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, l, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const fb = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('cible');
    return { fb, tex, l, h };
  }

  private preparerCibles(l: number, h: number) {
    if (this.cibles && this.cibles.scene.l === l && this.cibles.scene.h === h) return this.cibles;
    const gl = this.gl;
    if (this.cibles) for (const c of Object.values(this.cibles)) { gl.deleteFramebuffer(c.fb); gl.deleteTexture(c.tex); }
    const [dl, dh] = [Math.max(1, l >> 1), Math.max(1, h >> 1)];
    return { scene: this.cible(l, h), a: this.cible(dl, dh), b: this.cible(dl, dh) };
  }

  private programme(fragment: string): Programme {
    const gl = this.gl;
    const compile = (type: number, src: string) => {
      const sh = gl.createShader(type)!;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) ?? 'shader');
      return sh;
    };
    const p = gl.createProgram()!;
    gl.attachShader(p, compile(gl.VERTEX_SHADER, SOMMETS));
    gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fragment));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'programme');
    const cache = new Map<string, WebGLUniformLocation | null>();
    return { p, u: (nom) => { if (!cache.has(nom)) cache.set(nom, gl.getUniformLocation(p, nom)); return cache.get(nom)!; } };
  }
}
