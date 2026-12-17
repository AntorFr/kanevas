// The projector of the 3D view (carte-allure): WebGL2 draws a body from the core's maps as the core lights its pictures
// (`corps::calque_sous`, ported line for line in the scene shader), one ray per pixel — the sphere, its ring, its air, the
// sky behind — into a half-float buffer, then the reference's bloom and finish. Where half floats cannot be drawn into, the
// scene is finished in its own pass, without bloom. No rule here that the core does not give: the maps and their settings
// are the core's (AD-139).
import type { Camera, Cartes3D, Parametres3D, V3 } from './vue-3d';
import { CHAMP } from './vue-3d';

const SOMMETS = `#version 300 es
out vec2 v_ndc;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)) * 2.0 - 1.0;
  v_ndc = p;
  gl_Position = vec4(p, 0.0, 1.0);
}`;

const SCENE = `#version 300 es
precision highp float;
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
uniform vec4 u_lune[4];
uniform mat3 u_lr[4];
uniform vec2 u_lreg[4];
uniform samplerCube u_lsol0, u_lsol1, u_lsol2, u_lsol3, u_lrel0, u_lrel1, u_lrel2, u_lrel3;

float lisse(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }
vec3 lumiere(vec3 v) { return v * v * 4.0; }
vec3 pente(vec3 v) { vec3 e = v * 2.0 - 1.0; return sign(e) * e * e * 4.0; }
float finir(float v) { return v > 0.82 ? 0.82 + (1.0 - exp(-(v - 0.82) * 4.0)) * 0.18 : v; }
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

// Sampler arrays take constant indices only in GLSL ES 3.00: one branch per moon.
vec4 luneSol(int i, vec3 v) { return i == 0 ? texture(u_lsol0, v) : i == 1 ? texture(u_lsol1, v) : i == 2 ? texture(u_lsol2, v) : texture(u_lsol3, v); }
vec3 luneRel(int i, vec3 v) { return (i == 0 ? texture(u_lrel0, v) : i == 1 ? texture(u_lrel1, v) : i == 2 ? texture(u_lrel2, v) : texture(u_lrel3, v)).rgb; }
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
  vec3 col = texture(u_ciel, d).rgb;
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
    vec3 emis = lumiere(texture(u_emis, nb).rgb);
    vec3 nuit = lumiere(texture(u_nuit, nb).rgb);
    float ombreN = 1.0 - 0.35 * nuage;
    vec3 sol = s0.rgb * u_ambiant;
    vec3 haut = u_nuages * u_ambiant;
    float ndl = dot(nr, L);
    float om = ombreAnneau(n, L, axe);
    for (int i = 0; i < 4; i++) {
      if (i >= u_nl) break;
      om *= ombreSphere(n, L, u_lune[i].xyz, u_lune[i].w, 0.02);
    }
    float diff = pow(clamp((ndl + u_env) / (1.0 + u_env), 0.0, 1.0), 0.9) * om;
    sol += s0.rgb * diff * ombreN * u_lcol;
    if (s0.a > 0.0) {
      vec3 hv = normalize(L + V);
      sol += u_lcol * pow(clamp(dot(nr, hv), 0.0, 1.0), 120.0) * s0.a * diff * ombreN * 0.45;
    }
    if (nuage > 0.0) {
      float dn = pow(clamp((dot(n, L) + u_env) / (1.0 + u_env), 0.0, 1.0), 0.9) * om;
      haut += u_nuages * dn * u_lcol;
    }
    planete = mix(sol, haut, nuage) + emis + nuit * lisse(0.05, -0.15, ndl);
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
          float pr = u_pixel * tr;
          float ombre = pl < 0.0 ? 1.0 - lisse(1.0 - pr, 1.0 + pr, perp) : 0.0;
          anneau = a.rgb * u_lcol * (0.25 + 0.85 * abs(dot(axe, L))) * (1.0 - 0.92 * ombre);
          aR = clamp(a.a * u_ann.z / 0.85 * 0.95, 0.0, 1.0);
        }
      }
    }
  }
  // The moons: lit by the star as the body's surface is (their ground, its shine and slope), in the planet's shadow.
  vec4 couche[6];
  float tc6[6];
  couche[0] = vec4(planete, aS); tc6[0] = ts;
  couche[1] = vec4(anneau, aR); tc6[1] = tr;
  for (int i = 0; i < 4; i++) {
    couche[i + 2] = vec4(0.0); tc6[i + 2] = 1e9;
    if (i >= u_nl) continue;
    vec3 c = u_lune[i].xyz;
    float rl = u_lune[i].w;
    vec3 m = o - c;
    float tm = -dot(m, d);
    if (tm <= 0.0) continue;
    float dm = sqrt(max(dot(m, m) - tm * tm, 0.0));
    float am = clamp((rl - dm) / (u_pixel * tm) + 0.5, 0.0, 1.0);
    if (am <= 0.0) continue;
    float dc = rl * rl - dm * dm;
    float th = dc > 0.0 ? tm - sqrt(dc) : tm;
    vec3 n = normalize(o + d * th - c);
    vec3 nb = transpose(u_lr[i]) * n;
    vec4 s0 = luneSol(i, nb);
    vec3 nr = u_lr[i] * normalize(nb - pente(luneRel(i, nb)));
    float ombre = ombreSphere(o + d * th, L, vec3(0.0), 1.0, 0.03);
    float diff = pow(clamp((dot(nr, L) + u_lreg[i].y) / (1.0 + u_lreg[i].y), 0.0, 1.0), 0.9) * ombre;
    vec3 cl = s0.rgb * u_lreg[i].x + s0.rgb * diff * u_lcol;
    if (s0.a > 0.0) cl += u_lcol * pow(clamp(dot(nr, normalize(L + V)), 0.0, 1.0), 120.0) * s0.a * diff * 0.45;
    couche[i + 2] = vec4(cl, am);
    tc6[i + 2] = th;
  }
  // Laid from the farthest to the nearest.
  for (int k = 0; k < 6; k++) {
    int loin = -1;
    float tmax = -1.0;
    for (int j = 0; j < 6; j++) {
      if (couche[j].a > 0.0 && tc6[j] > tmax) { tmax = tc6[j]; loin = j; }
    }
    if (loin < 0) break;
    col = mix(col, couche[loin].rgb, couche[loin].a);
    couche[loin].a = 0.0;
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
  sortie = vec4(u_fini > 0.5 ? vec3(finir(col.r), finir(col.g), finir(col.b)) : col, 1.0);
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

/** Whether a face of a light map is dark everywhere. */
function sansLumiere(f: Uint8Array): boolean {
  for (let i = 0; i < f.length; i += 4) if (f[i] !== 0 || f[i + 1] !== 0 || f[i + 2] !== 0) return false;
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
  private lunes: { sol: WebGLTexture; relief: WebGLTexture; centre: V3; rayon: number; r: number[]; ambiant: number; enveloppe: number }[] = [];
  private noir: WebGLTexture | null = null;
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
    // A map with no light at all (no lava, no city) is one black texel: most bodies use two maps of four.
    const noir = [0, 1, 2, 3, 4, 5].map(() => new Uint8Array([0, 0, 0, 255]));
    this.cubes = c.cubes.map((faces, k) => (k >= 2 && faces.every(sansLumiere) ? this.cube(noir, 1) : this.cube(faces, c.cote)));
    if (this.anneau) gl.deleteTexture(this.anneau);
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, c.anneau.byteLength / 4, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, c.anneau);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.anneau = t;
    this.parametres = c.parametres;
  }

  /** Takes the moons round the planet (at most four: the first ones), each its maps and its place (`placerLunes`). */
  chargerLunes(lunes: { cartes: Cartes3D; centre: V3; rayon: number }[]): void {
    const gl = this.gl;
    for (const l of this.lunes) { gl.deleteTexture(l.sol); gl.deleteTexture(l.relief); }
    this.lunes = lunes.slice(0, 4).map(({ cartes, centre, rayon }) => {
      const r = cartes.parametres.r;
      return {
        sol: this.cube(cartes.cubes[0]!, cartes.cote),
        relief: this.cube(cartes.cubes[1]!, cartes.cote),
        centre,
        rayon,
        r: [r[0]![0]!, r[1]![0]!, r[2]![0]!, r[0]![1]!, r[1]![1]!, r[2]![1]!, r[0]![2]!, r[1]![2]!, r[2]![2]!],
        ambiant: cartes.parametres.ambiant,
        enveloppe: cartes.parametres.enveloppe,
      };
    });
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
    // The core's rows, as WebGL's columns: the matrix takes the body's frame to the view's.
    const r = p.r;
    gl.uniformMatrix3fv(s.u('u_r'), false, [r[0]![0]!, r[1]![0]!, r[2]![0]!, r[0]![1]!, r[1]![1]!, r[2]![1]!, r[0]![2]!, r[1]![2]!, r[2]![2]!]);
    gl.uniform3fv(s.u('u_ldir'), p.lumiere.dir);
    gl.uniform3fv(s.u('u_lcol'), p.lumiere.couleur);
    gl.uniform3fv(s.u('u_nuages'), p.ciel);
    gl.uniform3fv(s.u('u_brume'), p.brume ?? [0, 0, 0]);
    gl.uniform1f(s.u('u_brume_on'), p.brume ? 1 : 0);
    gl.uniform1f(s.u('u_ambiant'), p.ambiant);
    gl.uniform1f(s.u('u_env'), p.enveloppe);
    gl.uniform1f(s.u('u_derive'), derive);
    gl.uniform1f(s.u('u_fini'), this.flottant ? 0 : 1);
    gl.uniform3fv(s.u('u_halo_col'), p.halo?.couleur ?? [0, 0, 0]);
    gl.uniform4f(s.u('u_halo'), p.halo?.force ?? 0, p.halo?.epaisseur ?? 1, p.halo?.bord ?? 0, p.halo ? 1 : 0);
    gl.uniform4f(s.u('u_ann'), p.anneau?.ri ?? 0, p.anneau?.ro ?? 1, p.anneau?.opacite ?? 0, p.anneau ? 1 : 0);
    const noms = ['u_sol', 'u_relief', 'u_emis', 'u_nuit'];
    this.cubes.forEach((t, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_CUBE_MAP, t);
      gl.uniform1i(s.u(noms[i]!), i);
    });
    gl.activeTexture(gl.TEXTURE4);
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, this.ciel);
    gl.uniform1i(s.u('u_ciel'), 4);
    gl.activeTexture(gl.TEXTURE5);
    gl.bindTexture(gl.TEXTURE_2D, this.anneau);
    gl.uniform1i(s.u('u_anneau'), 5);
    // The moons' maps on units 6 to 13; an absent moon's samplers on a black texel, never read.
    this.noir ??= this.cube([0, 1, 2, 3, 4, 5].map(() => new Uint8Array([0, 0, 0, 255])), 1);
    gl.uniform1i(s.u('u_nl'), this.lunes.length);
    for (let i = 0; i < 4; i++) {
      const l = this.lunes[i];
      gl.uniform4f(s.u(`u_lune[${i}]`), l?.centre[0] ?? 0, l?.centre[1] ?? 0, l?.centre[2] ?? 0, l?.rayon ?? 0);
      gl.uniformMatrix3fv(s.u(`u_lr[${i}]`), false, l?.r ?? [1, 0, 0, 0, 1, 0, 0, 0, 1]);
      gl.uniform2f(s.u(`u_lreg[${i}]`), l?.ambiant ?? 0, l?.enveloppe ?? 0);
      gl.activeTexture(gl.TEXTURE6 + i);
      gl.bindTexture(gl.TEXTURE_CUBE_MAP, l?.sol ?? this.noir);
      gl.uniform1i(s.u(`u_lsol${i}`), 6 + i);
      gl.activeTexture(gl.TEXTURE10 + i);
      gl.bindTexture(gl.TEXTURE_CUBE_MAP, l?.relief ?? this.noir);
      gl.uniform1i(s.u(`u_lrel${i}`), 10 + i);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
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

  /** Lets go of everything WebGL holds. */
  detruire(): void {
    const gl = this.gl;
    for (const t of this.cubes) gl.deleteTexture(t);
    for (const l of this.lunes) { gl.deleteTexture(l.sol); gl.deleteTexture(l.relief); }
    if (this.noir) gl.deleteTexture(this.noir);
    if (this.ciel) gl.deleteTexture(this.ciel);
    if (this.anneau) gl.deleteTexture(this.anneau);
    if (this.cibles) for (const c of Object.values(this.cibles)) { gl.deleteFramebuffer(c.fb); gl.deleteTexture(c.tex); }
    for (const pr of [this.scene, this.clair, this.flou, this.fin]) gl.deleteProgram(pr.p);
    gl.deleteVertexArray(this.vao);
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
