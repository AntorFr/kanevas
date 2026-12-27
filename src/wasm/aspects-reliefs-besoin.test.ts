// Verification written from the need (B-114, P-27, AD-rendu-3; `docs/donnees.md` table of the core's keys, `livre` and criterion of
// kanevas-carte-rendu-aspects-reliefs), not from the code: every new key of the core changes the picture in the direction the table
// states, a body that carries none draws as before, the draw is deterministic. The door is `dessiner` of the Wasm core, the call the
// illustration route's worker makes. Expected values are literals measured on pictures. Neutral bodies (AD-131).
// Needs `npm run build:wasm` (rust/pkg).
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { catalogueAspects, dessiner, versionRendu } from './coeur.js';

type Aspect = Record<string, unknown>;
const V = await versionRendu();
const dess = (type: string, aspect: Aspect, cote = 128, angle?: number) => dessiner(JSON.stringify({ type, aspect }), cote, V, angle);
const lum = (o: Uint8Array, i: number) => 0.2126 * o[i * 4]! + 0.7152 * o[i * 4 + 1]! + 0.0722 * o[i * 4 + 2]!;
/** A neutral body on a uniform grey ground: no cap, no halo, no sea, no cloud, no rim light. */
const gris = (extra: Aspect = {}): Aspect => ({ graine: 7, palette: Array(7).fill('#808080'), calottes: 0, halo: 0, bord: 0, mer: 0, nuages: 0, ...extra });
const opaques = (o: Uint8Array) => { const r: number[] = []; for (let i = 0; i < o.length / 4; i++) if (o[i * 4 + 3] === 255) r.push(i); return r; };
const egal = (a: Uint8Array, b: Uint8Array) => Buffer.compare(Buffer.from(a), Buffer.from(b)) === 0;

/** Pixels of the disc (opaque in both) that are darker (`signe` -1) or brighter (+1) by more than `seuil` in luminance than in `ref`. */
function changes(o: Uint8Array, ref: Uint8Array, signe: 1 | -1, seuil: number) {
  let n = 0;
  for (let i = 0; i < o.length / 4; i++) if (o[i * 4 + 3] === 255 && ref[i * 4 + 3] === 255 && signe * (lum(o, i) - lum(ref, i)) > seuil) n++;
  return n;
}
/** Pixels of the disc lit in `ref` (luminance above `seuil`). Since render version 4 the night side is dark as in the reference
 *  painting, so a mean over the whole disc mostly measures the share of night: the tests of a colour measure the lit side. */
const eclaires = (ref: Uint8Array, seuil = 100) => opaques(ref).filter((i) => lum(ref, i) > seuil);
/** Ratio of the horizontal to the vertical luminance gradient inside the disc (clouds or bands lying along the parallels give < 1). */
function anisotropie(o: Uint8Array, C: number, rayon: number) {
  let gx = 0, gy = 0, gxy = 0;
  for (let y = 1; y < C - 1; y++) for (let x = 1; x < C - 1; x++) {
    if (Math.hypot(x - C / 2, y - C / 2) > rayon) continue;
    const dx = lum(o, y * C + x + 1) - lum(o, y * C + x), dy = lum(o, (y + 1) * C + x) - lum(o, y * C + x);
    gx += Math.abs(dx); gy += Math.abs(dy); gxy += dx * dy;
  }
  return { rapport: gx / gy, signe: gxy };
}

// ---- a body without any new key draws as before ------------------------------------------------------------------

// SHA-256 of three pictures (64 px) per type, drawn by the code of the epic's base before this slice (version 2), literal. The six
// planet types, the stars and the comet were taken again at render version 4 (carte-allure), when they became the reference's
// photographic painting (AD-carte-1); the other types keep their version-2 hashes.
const AVANT: Record<string, string> = {
  anomalie: '98376ef433335a3cfdd7237eaf8d7c116690090e6450f8d3e6a60cd2e3f332b8',
  asteroides: '2259385c18f80df7786d64d3a2d0db69d7719022fc02e2a63d668027a5a81c52',
  blanche: '4549af50711ddd534f439bec34f01ea83a5f91b0687af7994db97b4935120e0e',
  ceinture: 'ce57b297a3d7c5d86f7db42b02c06e0c439b46751fed888411ee7af61109d6fc',
  comete: 'f799a25a319f4700b82c156990c97085cab89ed1647eb6d7e77db1f92e6f4f60', // version 6 (kanevas-comete-pose-moteur) : la pose (côté, angle, vue) tirée de la graine
  etoile: 'd1181cc2ce320362a32dd330d4c27fe22e06c14d76b90b40f2f8706382c23993',
  gazeuse: 'dfd18db2e7cc7e64dc4a0a53b0c9f7c39fcfb549dfbf417f5d36d31c97e7c6b6',
  geante_bleue: '25e3ef87408e11bf127f5eaf28021c1faebae9c61da575d181311778a26107ff',
  geante_rouge: '891a7216d791298e02b3659d17e479331e255a8f71218a856fce8e80b49fad23',
  glace: 'dd345e52288e284b8281a6d8bf98a0184bf3e25fa7b58b3a0c42b4e634c4ffa2',
  jaune: 'c1b5f104e6e3f1be1e9f98d08f6373624774721585d4c298c96b371a72afc6dd',
  jaune_orange: 'c0a3afb230412720f6e505dc671b43102834af029fd8ee721e1a063178be7172',
  jaune_vert: '553c71492d7d4b27f2bb540a5883d7cee7aaa79d5ed14d84c67c26707c1a7bf2',
  lave: '80286a4af4d7f89cf403053a175ebc67646e97686e45eddd344688c0ef1d74d9',
  naine_blanche: 'e935d6ca0698313dc2b99e3efac2eed615a264396e17f28b6dc4c4380c6db2dc',
  naine_rouge: 'a563de051b6a37ddd961fefb4b98769151c3bca4f5fc31a3870aa86014bf3bc8',
  nebuleuse: 'c81d778ffdac9ab6e927e6c23d7ef241fc384887252587534f9c31d8d2ac89cc',
  orange: '6531cb7c596b7a5fac80beeefdf731ffe4df08c11edc949c97a00863d68d9682',
  rocheux: '865115f2e91070d0c4747f6e965a18ecb968bf04486b3b29d4557cd629045c48', // version 5 (kanevas-moteur-crateres) : les cratères à l'échelle du corps
  tellurique: '0aa27d7c01451f5cfe54f9004a5cfd1329ac47c95578993607d517df72e6a492',
  verrouillee: 'e1282be5a68237ef49af0fc75044e6a15c069b32a7ba9a107a0ce2e5b520ec2d',
};
const VARIANTES: Aspect[] = [
  {},
  { graine: 3 },
  { graine: 9, mer: 0.6, nuages: 0.7, calottes: 0.5, relief: 1.2, halo: 0.4, fissures: 0.5, crateres: 100, turbulence: 1.5, tache: { latitude: 0.3 }, anneau: { opacite: 0.8 } },
];

// Panne : une clé neuve (ou une valeur par défaut déplacée) change l'image d'un corps qui n'en porte aucune.
test('un corps sans clé neuve, de chacun des 21 types, est dessiné à l\'octet près comme avant la tranche', async () => {
  const types = Object.keys(JSON.parse(await catalogueAspects()).types).sort();
  assert.deepEqual(types, Object.keys(AVANT).sort());
  for (const t of types) {
    const h = createHash('sha256');
    for (const a of VARIANTES) h.update(await dess(t, a, 64));
    assert.equal(h.digest('hex'), AVANT[t], t);
  }
});

// Panne : la courbure [0, 1], déjà permise avant, ne dessine plus comme avant depuis que la borne est élargie à [-1, 1].
// Empreinte reprise à la version 4 du rendu (carte-allure), quand la comète est devenue la peinture de la référence.
test('courbure : de 0 à 1 la comète est dessinée comme avant', async () => {
  const h = createHash('sha256');
  for (const c of [0, 0.4, 0.8, 1]) h.update(await dess('comete', { graine: 4, courbure: c }, 64));
  assert.equal(h.digest('hex'), '946b13a81899b7ad2f79c24463020adccb38878684fd99a1ed030ff7460cb79d'); // version 6 : la pose tirée de la graine
});

// ---- the neutral value of each key leaves the picture as the body without the key -----------------------------------

const NEUTRES: Array<[string, string, unknown]> = [
  ['tellurique', 'terre_seche', 0], ['tellurique', 'etirement', 1], ['tellurique', 'opacite_nuages', 1], ['tellurique', 'eclairs', 0],
  ['tellurique', 'inclinaison', 0], ['gazeuse', 'inclinaison', 0], ['tellurique', 'mers', 1], ['tellurique', 'canyons', 0], ['rocheux', 'canyons', 0],
  ['rocheux', 'lave', 0], ['rocheux', 'cristaux', 0], ['glace', 'cristaux', 0], ['rocheux', 'geysers', 0], ['glace', 'geysers', 0],
  ['glace', 'cratere_glace', 0], ['tellurique', 'atmosphere_epaisseur', 0.5], ['jaune', 'activite', 0], ['jaune', 'intensite', 1],
  ['tellurique', 'couleur_nuages', null], ['rocheux', 'couleur_fissures', null],
];
// `vue` of the comet is no longer neutral: it is drawn from the seed unless written (kanevas-comete-pose-moteur), and its absence
// is not `vue: 'profil'`. The default `courbure` written out still is the default.
test('comète : la courbure par défaut écrite redonne les octets de la comète sans la clé', async () => {
  assert.ok(egal(await dess('comete', { graine: 5 }, 64), await dess('comete', { graine: 5, courbure: 0.45 }, 64)));
});

// Panne : une valeur neutre (ou la clé nulle) déplace un octet, ou entre dans la graine du corps.
test('la valeur neutre de chaque clé redonne les octets du corps sans la clé', async () => {
  for (const [t, k, v] of NEUTRES) {
    for (const base of [{ graine: 5 }, { graine: 5, fissures: 0.6, relief: 1, calottes: 0.4, halo: 0.5, nuages: 0.5 }]) {
      assert.ok(egal(await dess(t, base, 64), await dess(t, { ...base, [k]: v }, 64)), `${t} ${k}=${JSON.stringify(v)}`);
    }
  }
});

// Panne : le tirage dépend de l'heure, de l'ordre d'appel ou d'un état gardé d'un appel à l'autre.
test('le tirage est déterministe : un corps portant toutes les clés d\'un type est dessiné deux fois aux mêmes octets', async () => {
  const cas: Array<[string, Aspect]> = [
    ['tellurique', { graine: 2, nuages: 0.6, couleur_nuages: '#d04020', opacite_nuages: 0.5, terre_seche: 0.4, etirement: 2, eclairs: 0.7, inclinaison: 30, mers: 4, canyons: 0.5, atmosphere_epaisseur: 0.8, halo: 0.5 }],
    ['rocheux', { graine: 2, canyons: 0.5, lave: 0.5, cristaux: 0.5, geysers: 0.5, couleur_fissures: '#ff8800', fissures: 0.5 }],
    ['glace', { graine: 2, cristaux: 0.5, geysers: 0.5, cratere_glace: 0.7, crateres_nombre: 60 }],
    ['jaune', { graine: 2, activite: 0.8, intensite: 1.4 }],
    ['comete', { graine: 2, vue: 'face', courbure: -0.5 }],
  ];
  for (const [t, a] of cas) assert.ok(egal(await dess(t, a), await dess(t, a)), t);
});

// ---- one measured test per key ----------------------------------------------------------------------------------

// Panne : la couleur des nuages est ignorée (le blanc d'aujourd'hui reste), ou la clé n'est pas lue sur le monde verrouillé.
test('couleur_nuages : des nuages rouges font tomber le bleu moyen du disque ; sur un monde verrouillé à nuages aussi', async () => {
  const nu = (t: string, e: Aspect = {}) => dess(t, gris({ nuages: 1, ...e }));
  const sans = await nu('tellurique');
  const jour = eclaires(sans); // the lit side of the white-clouded body (version 4)
  const moy = (o: Uint8Array, c: number, px = jour) => px.reduce((s, i) => s + o[i * 4 + c]!, 0) / px.length;
  assert.ok(moy(sans, 2) > 150, `bleu moyen sans la clé : ${moy(sans, 2)}`); // white clouds, today's picture
  const rouge = await nu('tellurique', { couleur_nuages: '#ff0000' });
  assert.ok(moy(rouge, 2) < 60, `bleu moyen avec nuages rouges : ${moy(rouge, 2)}`);
  assert.ok(moy(rouge, 0) > 150, `rouge moyen avec nuages rouges : ${moy(rouge, 0)}`);
  const bleu = await nu('tellurique', { couleur_nuages: '#0000ff' });
  assert.ok(moy(bleu, 0) < 60 && moy(bleu, 2) > 150, 'nuages bleus');
  const verrou = await nu('verrouillee', { couleur_nuages: '#ff0000' });
  const jourVerrou = eclaires(await nu('verrouillee'));
  assert.ok(moy(verrou, 2, jourVerrou) < 60, `monde verrouillé, bleu moyen : ${moy(verrou, 2, jourVerrou)}`);
});

// Panne : opacite_nuages sans effet, ou non monotone (0 = nuages visibles, 1 = voile entier).
test('opacite_nuages : plus elle baisse, plus la mer sous le voile se voit (luminance moyenne 0 < 0.5 < 1)', async () => {
  const corps = (op: number) => dess('tellurique', { graine: 5, nuages: 1, mer: 0.5, calottes: 0, halo: 0, bord: 0, couleur_nuages: '#ffffff', opacite_nuages: op });
  const jour = eclaires(await corps(1)); // the lit side of the fully veiled body (version 4)
  const moyenne = async (op: number) => { const o = await corps(op); return jour.reduce((s, i) => s + lum(o, i), 0) / jour.length; };
  const [a, b, c] = [await moyenne(0), await moyenne(0.5), await moyenne(1)];
  assert.ok(a < 100 && b > 110 && b < 160 && c > 160, `${a} ${b} ${c}`);
});

// Panne : terre_seche sans effet, ou qui sèche aussi la mer.
test('terre_seche : la part de terre changée croît avec la valeur, la mer n\'est pas touchée', async () => {
  // No halo: since version 4 the inner haze at the limb tints the land blue, which the colour test below would take for sea.
  const base = { graine: 5, nuages: 0, calottes: 0, mer: 0.5, halo: 0 };
  const b = await dess('tellurique', base);
  const mesure = async (v: number) => {
    const o = await dess('tellurique', { ...base, terre_seche: v });
    let change = 0, merTouchee = 0;
    for (const i of opaques(b)) {
      const d = o[i * 4] !== b[i * 4] || o[i * 4 + 1] !== b[i * 4 + 1] || o[i * 4 + 2] !== b[i * 4 + 2];
      if (d) change++;
      const eau = b[i * 4 + 2]! > b[i * 4]! + 60 && b[i * 4 + 2]! > b[i * 4 + 1]! + 30;
      if (d && eau) merTouchee++;
    }
    return { change, merTouchee };
  };
  const m5 = await mesure(0.5), m10 = await mesure(1);
  assert.ok(m5.change > 1500, `à 0.5 : ${m5.change}`);
  assert.ok(m10.change > m5.change + 300, `à 1 : ${m10.change} contre ${m5.change}`);
  assert.equal(m10.merTouchee, 0, 'la mer est intacte');
});

// Panne : etirement sans effet, ou dans le mauvais sens (les nuages s'allongent le long des parallèles quand il monte).
test('etirement : 0.25 des taches verticales, 1 d\'aujourd\'hui, 4 de longues traînées horizontales (gradient horizontal sur vertical)', async () => {
  const r = async (e: number) => anisotropie(await dess('tellurique', { graine: 5, nuages: 0.5, mer: 1, calottes: 0, halo: 0, bord: 0, etirement: e }, 192), 192, 55).rapport;
  const [a, b, c] = [await r(0.25), await r(1), await r(4)];
  assert.ok(a > 1.2, `0.25 : ${a}`);
  assert.ok(b > 0.6 && b < 0.9, `1 : ${b}`);
  assert.ok(c < 0.6, `4 : ${c}`);
});
// Panne : la clé n'est lue que sur le tellurique, pas sur le monde verrouillé et le géant gazeux que la table nomme.
test('etirement : change aussi l\'image d\'un monde verrouillé à nuages et d\'un géant gazeux', async () => {
  for (const [t, a] of [['verrouillee', { graine: 5, nuages: 0.6 }], ['gazeuse', { graine: 5 }]] as Array<[string, Aspect]>) {
    assert.ok(!egal(await dess(t, a), await dess(t, { ...a, etirement: 4 })), t);
  }
});

// Panne : des éclairs sur le côté jour, ou sur un ciel sans nuages, ou leur nombre indépendant de la valeur.
test('eclairs : des points lumineux isolés apparaissent sur la face nuit, plus nombreux avec la valeur, aucun sans nuages', async () => {
  const C = 192, ANGLE = 45; // the star is toward the upper right of the picture (x right, y up)
  const base = { graine: 5, nuages: 0.6, mer: 0.5, calottes: 0, halo: 0, bord: 0 };
  const compte = async (e: number, b: Aspect = base) => {
    const o = await dess('tellurique', { ...b, eclairs: e }, C, ANGLE), ref = await dess('tellurique', b, C, ANGLE);
    let n = 0, jour = 0;
    for (let i = 0; i < C * C; i++) {
      if (o[i * 4] === ref[i * 4] && o[i * 4 + 1] === ref[i * 4 + 1] && o[i * 4 + 2] === ref[i * 4 + 2]) continue;
      n++;
      const x = (i % C) - C / 2 + 0.5, y = -(Math.floor(i / C) - C / 2 + 0.5);
      if (x * Math.cos(Math.PI / 4) + y * Math.sin(Math.PI / 4) > 0) jour++; // on the half turned toward the star
    }
    return { n, jour };
  };
  const [q, h, p] = [await compte(0.25), await compte(0.5), await compte(1)];
  assert.ok(q.n >= 1 && q.n < h.n && h.n < p.n, `${q.n} ${h.n} ${p.n}`);
  assert.equal(p.jour, 0, 'aucun éclair sur la face éclairée');
  assert.equal((await compte(1, { ...base, nuages: 0 })).n, 0, 'sans nuages, pas d\'éclair');
});

// Panne : inclinaison sans effet sur les bandes, ou sans signe (les bandes tournent du même côté pour ±45).
test('inclinaison : les bandes d\'un géant gazeux tournent avec l\'angle, de part et d\'autre pour un signe opposé', async () => {
  const mesure = async (i: number) => anisotropie(await dess('gazeuse', { graine: 5, halo: 0, bord: 0, turbulence: 0, inclinaison: i }, 192), 192, 50);
  const [z, p, m, q] = [await mesure(0), await mesure(45), await mesure(-45), await mesure(90)];
  // 0° adds nothing to the body's own tilt, which the reference draws between 9° and 29° since version 4 (once a few degrees):
  // the bands lie well off the vertical, and closer to the horizontal than at +45°.
  assert.ok(z.rapport < 0.6 && z.rapport < p.rapport, `0° : la seule inclinaison du corps, ${z.rapport} (+45° : ${p.rapport})`);
  assert.ok(p.rapport > 0.35 && m.rapport > 0.35, `±45° : ${p.rapport} ${m.rapport}`);
  assert.ok(q.rapport > 0.9, `90° : ${q.rapport}`);
  assert.ok(p.signe * m.signe < 0, `+45° et −45° inclinent les bandes en sens contraires : ${p.signe} ${m.signe}`);
});
// Panne : inclinaison lue sur les seuls géants gazeux.
test('inclinaison : change l\'image de chaque type de planète que la table nomme', async () => {
  for (const t of ['tellurique', 'verrouillee', 'glace', 'rocheux', 'lave', 'gazeuse']) {
    const a: Aspect = { graine: 5, calottes: 0.6 };
    assert.ok(!egal(await dess(t, a), await dess(t, { ...a, inclinaison: 60 })), t);
    assert.ok(!egal(await dess(t, { ...a, inclinaison: -60 }), await dess(t, { ...a, inclinaison: 60 })), `${t} : le signe compte`);
  }
});

// Panne : mers sans effet, ou qui change la part d'eau totale.
test('mers : plus de bassins séparés (moyenne sur 8 graines) et la part d\'eau tient à quelques points', async () => {
  const C = 128;
  const mesure = async (m: number) => {
    let bassins = 0, part = 0;
    for (let g = 1; g <= 8; g++) {
      const o = await dess('tellurique', { graine: g, nuages: 0, calottes: 0, mer: 0.4, halo: 0, bord: 0, mers: m });
      const eau = new Uint8Array(C * C); let tot = 0, nb = 0;
      for (const i of opaques(o)) { tot++; if (o[i * 4 + 2]! > o[i * 4]! + 40 && o[i * 4 + 2]! > o[i * 4 + 1]! + 20) { eau[i] = 1; nb++; } }
      const vu = new Uint8Array(C * C);
      for (let i = 0; i < C * C; i++) {
        if (!eau[i] || vu[i]) continue;
        let taille = 0; const pile = [i]; vu[i] = 1;
        while (pile.length) {
          const j = pile.pop()!; taille++;
          for (const k of [j + 1, j - 1, j + C, j - C]) if (k >= 0 && k < C * C && eau[k] && !vu[k] && Math.abs((k % C) - (j % C)) <= 1) { vu[k] = 1; pile.push(k); }
        }
        if (taille >= 25) bassins++;
      }
      part += nb / tot;
    }
    return { bassins: bassins / 8, part: part / 8 };
  };
  const [un, trois, six] = [await mesure(1), await mesure(3), await mesure(6)];
  assert.ok(trois.bassins > un.bassins + 3 && six.bassins > trois.bassins + 1, `${un.bassins} ${trois.bassins} ${six.bassins}`);
  assert.ok(Math.abs(trois.part - un.part) < 0.04 && Math.abs(six.part - un.part) < 0.04, `${un.part} ${trois.part} ${six.part}`);
});

// Panne : canyons sans effet, ou plus clairs que sombres.
test('canyons : des entailles sombres, plus de pixels assombris à mesure que la valeur monte (rocheux et tellurique)', async () => {
  for (const t of ['rocheux', 'tellurique']) {
    const b = await dess(t, gris());
    const [m, h, u] = [await changes(await dess(t, gris({ canyons: 0.25 })), b, -1, 20), changes(await dess(t, gris({ canyons: 0.5 })), b, -1, 20), changes(await dess(t, gris({ canyons: 1 })), b, -1, 20)];
    assert.ok(m <= 3 && h >= 10 && u >= 40 && u > h, `${t} : ${m} ${h} ${u}`);
    assert.equal(changes(await dess(t, gris({ canyons: 1 })), b, 1, 20), 0, `${t} : un canyon n'éclaircit rien`);
  }
});

// Panne : lave sans effet sur un rocheux, ou qui ne rougeoie pas.
test('lave sur un rocheux : des veines incandescentes (rouge vif, orangé), de plus en plus de pixels', async () => {
  const incandescents = async (v: number) => { const o = await dess('rocheux', gris({ lave: v })); return opaques(o).filter((i) => o[i * 4]! > 200 && o[i * 4]! > o[i * 4 + 2]! + 60).length; };
  const [z, h, u] = [await incandescents(0), await incandescents(0.5), await incandescents(1)];
  assert.equal(z, 0);
  assert.ok(h > 100 && u > h + 50, `${h} ${u}`);
});

// Panne : cristaux sans effet, ou qui assombrissent.
test('cristaux : des facettes brillantes, de plus en plus de pixels éclaircis (rocheux et glace)', async () => {
  for (const t of ['rocheux', 'glace']) {
    const b = await dess(t, gris());
    const n = async (v: number) => changes(await dess(t, gris({ cristaux: v })), b, 1, 30);
    const [a, c, d] = [await n(0.25), await n(0.5), await n(1)];
    assert.ok(a >= 8 && c > a && d > c, `${t} : ${a} ${c} ${d}`);
    assert.equal(changes(await dess(t, gris({ cristaux: 1 })), b, -1, 30), 0, `${t} : un cristal n'assombrit rien`);
  }
});

// Panne : geysers sans effet, ou dessinés à l'intérieur du disque seulement (le texte dit : et, au limbe, au-delà du disque).
test('geysers : des panaches au-delà du disque, de plus en plus de pixels hors du disque (rocheux et glace)', async () => {
  for (const t of ['rocheux', 'glace']) {
    const hors = async (v: number) => { const o = await dess(t, gris({ geysers: v })); let n = 0; for (let i = 0; i < o.length / 4; i++) if (o[i * 4 + 3]! > 0 && o[i * 4 + 3]! < 255) n++; return n; };
    const [z, h, u] = [await hors(0), await hors(0.5), await hors(1)];
    assert.ok(h > z && u > h, `${t} : pixels translucides ${z} ${h} ${u}`);
    assert.ok(u - z >= 80, `${t} : au moins 80 pixels de panache de plus à 1 qu'à 0 (${u - z})`);
  }
});

// Panne : couleur_fissures ignorée (la couleur d'aujourd'hui reste).
test('couleur_fissures : les pixels de fissure prennent la couleur donnée (rocheux, glace, lave)', async () => {
  for (const t of ['rocheux', 'glace', 'lave']) {
    const teinte = async (c: string) => {
      const o = await dess(t, gris({ fissures: 1, couleur_fissures: c })); const ref = await dess(t, gris({ fissures: 1 }));
      let r = 0, b = 0, n = 0;
      for (const i of opaques(o)) if (o[i * 4] !== ref[i * 4] || o[i * 4 + 2] !== ref[i * 4 + 2]) { r += o[i * 4]!; b += o[i * 4 + 2]!; n++; }
      return { r: r / Math.max(n, 1), b: b / Math.max(n, 1), n };
    };
    const rouge = await teinte('#ff0000'), bleu = await teinte('#0000ff');
    assert.ok(rouge.n > 100 && bleu.n > 100, `${t} : ${rouge.n} ${bleu.n}`);
    assert.ok(rouge.r > rouge.b + 40, `${t} rouge : ${rouge.r} ${rouge.b}`);
    assert.ok(bleu.b > bleu.r + 40, `${t} bleu : ${bleu.r} ${bleu.b}`);
  }
});

// Panne : cratere_glace sans effet sur la glace.
test('cratere_glace : plus de cuvettes sombres sur un corps de glace (part de pixels sombres 0 < 0.5 < 1)', async () => {
  // Since version 5 the craters move the height only: « darker » is the light's shading of the slope, not a dark floor.
  const zero = await dess('glace', gris({ cratere_glace: 0 }));
  const jour = eclaires(zero, 99); // version 4: the night side is dark already
  const part = async (v: number) => { const o = await dess('glace', gris({ cratere_glace: v })); return jour.filter((i) => Math.abs(lum(o, i) - lum(zero, i)) > 1).length / jour.length; };
  const [a, b, c] = [await part(0), await part(0.5), await part(1)];
  assert.ok(b > a + 0.005 && c > b + 0.003, `${a} ${b} ${c}`);
});

// Panne : atmosphere_epaisseur sans effet, ou qui change la force du halo plutôt que sa largeur.
test('atmosphere_epaisseur : la bande du halo s\'élargit avec la valeur (pixels translucides 0 < 0.5 < 1) ; 0.5 est l\'image d\'aujourd\'hui', async () => {
  const bande = async (e?: number) => { const o = await dess('tellurique', { graine: 5, halo: 0.6, ...(e === undefined ? {} : { atmosphere_epaisseur: e }) }); let n = 0; for (let i = 0; i < o.length / 4; i++) if (o[i * 4 + 3]! > 0 && o[i * 4 + 3]! < 255) n++; return n; };
  const [z, d, u, sans] = [await bande(0), await bande(0.5), await bande(1), await bande()];
  assert.ok(z < d && d < u && u - z > 3000, `${z} ${d} ${u}`);
  assert.equal(d, sans);
});

// Panne : activite sans effet à la lisière d'une étoile.
test('activite : des éruptions et protubérances à la lisière d\'une étoile, plus de lumière hors du disque (0 < 0.5 < 1)', async () => {
  for (const t of ['jaune', 'orange', 'geante_bleue', 'naine_rouge']) {
    const lumHors = async (a: number) => { const o = await dess(t, { graine: 5, activite: a }, 256); let s = 0; for (let i = 0; i < 256 * 256; i++) { if (Math.hypot((i % 256) - 127.5, Math.floor(i / 256) - 127.5) > 30) s += lum(o, i) * o[i * 4 + 3]! / 255; } return s; };
    const [a, b, c] = [await lumHors(0), await lumHors(0.5), await lumHors(1)];
    assert.ok(b > a && c > b, `${t} : ${a} ${b} ${c}`);
  }
});

// Panne : intensite sans effet sur la luminosité de l'astre, ou dans le mauvais sens.
test('intensite : la luminosité du disque et de la couronne croît avec la valeur (0 presque noir, 1 d\'aujourd\'hui, 2 plus clair)', async () => {
  const total = async (v?: number) => { const o = await dess('jaune', { graine: 5, ...(v === undefined ? {} : { intensite: v }) }, 256); let s = 0; for (let i = 0; i < 256 * 256; i++) s += lum(o, i) * o[i * 4 + 3]! / 255; return s; };
  const [z, u, d, sans] = [await total(0), await total(1), await total(2), await total()];
  assert.ok(z < 0.01 * u && u * 1.25 < d, `${z} ${u} ${d}`);
  assert.equal(u, sans);
});

// Panne : vue sans effet, ou la queue vue de face reste étendue comme de profil. La vue de face de la référence (carte-allure, sa
// `vue` 1) raccourcit les queues mais les élargit : la lumière se tient plus près de la tête (distance moyenne à la tête, pondérée
// par l'alpha, mesurée à 0,66 de celle du profil) et l'étendue baisse (mesurée à 0,74). Le nombre de pixels allumés ne départage
// plus les deux vues (0,98) : la queue de profil s'efface dans le cadre, la poussière de face s'élargit.
/** Head and axis of a drawn pose, in the units of the picture's side (y down): `d = (cote cos angle, sin angle)`, the head `0.12 + 0.18 (1 - vue)`
 *  from the middle against the tails, on the axis through the middle (AD-comete-pose-2). The poses are the literals `poses_cometes` prints. */
const geometrie = (cote: number, angle: number, vue: number) => {
  const r = angle * Math.PI / 180, ax = cote * Math.cos(r), ay = Math.sin(r), recul = 0.12 + 0.18 * (1 - vue);
  return { tete: [0.5 - ax * recul, 0.5 - ay * recul] as [number, number], ax, ay };
};

test('vue : une comète de face raccourcit la queue en halo autour du noyau (lumière plus près de la tête, étendue plus basse)', async () => {
  const C = 192;
  // `vue` leaves the seed: graine 5 draws side +1 at 35.47788 degrees, for `profil` (vue 0) and for `face` (vue 1); the head is
  // nearer the middle for the head-on view
  const profilImg = await dess('comete', { graine: 5, vue: 'profil' }, C), faceImg = await dess('comete', { graine: 5, vue: 'face' }, C);
  const etendue = (o: Uint8Array, g: ReturnType<typeof geometrie>) => {
    const hx = g.tete[0] * C, hy = g.tete[1] * C;
    let n = 0, y0 = C, y1 = 0, sd = 0, sw = 0;
    for (let i = 0; i < C * C; i++) {
      const a = o[i * 4 + 3]!;
      if (a > 20) { n++; const y = Math.floor(i / C), x = i % C; y0 = Math.min(y0, y); y1 = Math.max(y1, y); sd += a * Math.hypot(x + 0.5 - hx, y + 0.5 - hy); sw += a; }
    }
    return { n, h: y1 - y0, d: sd / sw };
  };
  const profil = etendue(profilImg, geometrie(1, 35.47788, 0)), face = etendue(faceImg, geometrie(1, 35.47788, 1));
  assert.ok(profil.n > 3000 && face.d < 0.8 * profil.d, `${profil.d} ${face.d}`);
  assert.ok(!egal(profilImg, faceImg));
  // a comet without `vue` draws the one its seed gives, never the side view by default
  assert.ok(!egal(await dess('comete', { graine: 5 }, C), profilImg));
});

// Panne : courbure négative traitée comme positive, ou sans effet (la queue reste du même côté). Peinte comme la référence
// (carte-allure), une poussière courbée à ±1 file hors de l'image, où le fondu des bords l'efface : elle reste de son côté, sans
// aller plus loin qu'à ±0,8 (la référence ne tire ses courbures qu'entre −0,6 et 0,7).
test('courbure : un signe négatif courbe la queue de l\'autre côté de l\'axe', async () => {
  const C = 192;
  // the sign leaves the seed: graine 5 at +-0.8 draws side -1, 45.824844 degrees, vue 0.5780752 (`poses_cometes`). The axis of the tails
  // runs through the middle and the head; `u` is the signed distance across it, of the tail's light beyond a quarter of the picture.
  const g = geometrie(-1, 45.824844, 0.5780752);
  const ax = g.ax, ay = g.ay;
  const u = (o: Uint8Array) => {
    let s = 0, w = 0;
    for (let i = 0; i < C * C; i++) {
      const a = o[i * 4 + 3]!;
      if (a <= 20) continue;
      const x = i % C + 0.5 - g.tete[0] * C, y = Math.floor(i / C) + 0.5 - g.tete[1] * C;
      if (x * ax + y * ay < 0.25 * C) continue;
      s += a * (x * -ay + y * ax); w += a;
    }
    return s / w;
  };
  const plus = u(await dess('comete', { graine: 5, courbure: 0.8 }, C)), moins = u(await dess('comete', { graine: 5, courbure: -0.8 }, C));
  assert.ok(moins * plus < 0 && Math.abs(plus) > 4 && Math.abs(moins) > 4, `${moins} ${plus}`);
  assert.ok(Math.abs(Math.abs(moins) - Math.abs(plus)) < 0.3 * Math.abs(plus), `${moins} ${plus}`);
});

// Panne : au bout de ses bornes, la poussière courbée passe de l'autre côté de l'axe, ou disparaît.
test('courbure : à −1 et à +1 la poussière reste du côté de son signe', async () => {
  const C = 192;
  const g = geometrie(-1, 45.824844, 0.5780752); // the pose of the test above
  const u = async (courbure: number) => {
    const o = await dess('comete', { graine: 5, courbure }, C);
    let s = 0, w = 0;
    for (let i = 0; i < C * C; i++) {
      const a = o[i * 4 + 3]!;
      if (a <= 20) continue;
      const x = i % C + 0.5 - g.tete[0] * C, y = Math.floor(i / C) + 0.5 - g.tete[1] * C;
      if (x * g.ax + y * g.ay < 0.25 * C) continue;
      s += a * (x * -g.ay + y * g.ax); w += a;
    }
    assert.ok(w > 0, `courbure ${courbure} : plus de queue dans l'image`);
    return s / w;
  };
  const [moinsUn, moins, plus, plusUn] = [await u(-1), await u(-0.8), await u(0.8), await u(1)];
  assert.ok(moinsUn * moins > 0 && plusUn * plus > 0 && moinsUn * plusUn < 0, `${moinsUn} ${moins} ${plus} ${plusUn}`);
});

// Panne : la couleur de l'anneau reste celle du moteur, ou son opacité n'a pas d'effet.
test('anneaux : la couleur donnée teinte les pixels de l\'anneau ; l\'opacité décide de ce qu\'on voit du corps derrière', async () => {
  const C = 192;
  const geo = { interieur: 1.5, exterieur: 2.3, inclinaison: 0.5, angle: 20 };
  const dessAnneau = (a: Aspect) => dess('gazeuse', { graine: 5, halo: 0, bord: 0, anneau: { ...geo, ...a } }, C);
  const corps = await dessAnneau({ opacite: 0 });
  const horsCorps = (o: Uint8Array) => { let r = 0, b = 0, n = 0; for (let i = 0; i < C * C; i++) if (o[i * 4 + 3]! > 0 && corps[i * 4 + 3] === 0) { r += o[i * 4]!; b += o[i * 4 + 2]!; n++; } return { r: r / n, b: b / n, n }; };
  const rouge = horsCorps(await dessAnneau({ couleur: '#ff0000', couleur2: '#ff0000' })), bleu = horsCorps(await dessAnneau({ couleur: '#0000ff', couleur2: '#0000ff' }));
  // Version 4: the ring is lit as in the reference, by the height of the star over its plane, so its pixels are darker than the
  // full colour; the tint is what is measured.
  assert.ok(rouge.n > 2000 && rouge.r > rouge.b + 40, `rouge : ${rouge.r} ${rouge.b}`);
  assert.ok(bleu.n > 2000 && bleu.b > bleu.r + 40, `bleu : ${bleu.r} ${bleu.b}`);
  // Where the ring crosses the body: the more opaque, the more of the ring's red and the less of the body.
  const rougeur = async (op: number) => { const o = await dessAnneau({ couleur: '#ff0000', couleur2: '#ff0000', opacite: op }); let s = 0, n = 0; for (const i of opaques(corps)) if (o[i * 4] !== corps[i * 4] || o[i * 4 + 2] !== corps[i * 4 + 2]) { s += o[i * 4]! - o[i * 4 + 2]! - (corps[i * 4]! - corps[i * 4 + 2]!); n++; } return { n, moyenne: s / Math.max(n, 1) }; };
  const [a, b, c] = [await rougeur(0.2), await rougeur(0.6), await rougeur(1)];
  // Since version 4 a planet's ring settings stay out of its seed: the body behind is the same, and only the pixels the ring
  // covers or shades change (before, the whole body was redrawn from another seed).
  assert.ok(a.n > 400 && a.moyenne < b.moyenne && b.moyenne < c.moyenne, `${JSON.stringify(a)} ${JSON.stringify(b)} ${JSON.stringify(c)}`);
});
