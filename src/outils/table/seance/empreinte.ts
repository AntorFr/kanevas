/**
 * The print of a document (session model § 11.2): 32 hexadecimal characters, the start of the SHA-256 of its canonical JSON.
 *
 * Written in plain JavaScript because the same file runs on the server and in the page of the app, where neither the hash
 * of Node nor the one of the browser can be counted on. The server has the same two functions over Node's hash
 * (`src/services/empreintes.ts`): the test holds both to the same result.
 */

/** Canonical JSON: keys sorted at every level, no space, `undefined` members dropped as JSON does. */
export function jsonCanonique(valeur: unknown): string {
  if (valeur === null || typeof valeur !== 'object') return JSON.stringify(valeur) ?? 'null';
  if (Array.isArray(valeur)) return `[${valeur.map((v) => jsonCanonique(v)).join(',')}]`;
  const o = valeur as Record<string, unknown>;
  return `{${Object.keys(o).filter((k) => o[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${jsonCanonique(o[k])}`).join(',')}}`;
}

/** The UTF-8 bytes of a text; half a surrogate pair becomes U+FFFD, as every encoder does. */
function octets(texte: string): number[] {
  const out: number[] = [];
  for (const caractere of texte) {
    let c = caractere.codePointAt(0)!;
    if (c >= 0xd800 && c <= 0xdfff) c = 0xfffd;
    if (c < 0x80) out.push(c);
    else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
    else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
  }
  return out;
}

/** The constants of SHA-256 (FIPS 180-4), written out: a root computed by the engine could differ in its last bit. */
const DEPART = [
  0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
];
const K = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
];

const tourner = (x: number, n: number): number => (x >>> n) | (x << (32 - n));

/** The SHA-256 of a text (its UTF-8 bytes), in 64 hexadecimal characters. */
export function sha256(texte: string): string {
  const donnees = octets(texte);
  const taille = donnees.length;
  const total = (((taille + 8) >> 6) + 1) << 6;
  const bloc = new Uint8Array(total);
  bloc.set(donnees);
  bloc[taille] = 0x80;
  const vue = new DataView(bloc.buffer);
  vue.setUint32(total - 8, Math.floor(taille / 0x20000000));
  vue.setUint32(total - 4, (taille << 3) >>> 0);
  const h = [...DEPART];
  const w = new Int32Array(64);
  for (let debut = 0; debut < total; debut += 64) {
    for (let i = 0; i < 16; i++) w[i] = vue.getInt32(debut + i * 4);
    for (let i = 16; i < 64; i++) {
      const x = w[i - 15]!;
      const y = w[i - 2]!;
      const s0 = tourner(x, 7) ^ tourner(x, 18) ^ (x >>> 3);
      const s1 = tourner(y, 17) ^ tourner(y, 19) ^ (y >>> 10);
      w[i] = (w[i - 16]! + s0 + w[i - 7]! + s1) | 0;
    }
    let [a, b, c, d, e, f, g, z] = h as [number, number, number, number, number, number, number, number];
    for (let i = 0; i < 64; i++) {
      const t1 = (z + (tourner(e, 6) ^ tourner(e, 11) ^ tourner(e, 25)) + ((e & f) ^ (~e & g)) + K[i]! + w[i]!) | 0;
      const t2 = ((tourner(a, 2) ^ tourner(a, 13) ^ tourner(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      z = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    [a, b, c, d, e, f, g, z].forEach((v, i) => { h[i] = (h[i]! + v) | 0; });
  }
  return h.map((v) => (v >>> 0).toString(16).padStart(8, '0')).join('');
}

/** The print of a document (§ 11.2): two documents that differ only by the order of their keys have the same. */
export const empreinte = (valeur: unknown): string => sha256(jsonCanonique(valeur)).slice(0, 32);
