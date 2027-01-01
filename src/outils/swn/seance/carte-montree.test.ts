// What leaves for the players when the GM shows them his map: the proof that nothing hidden is in the MESSAGE, whatever he frames.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { chargerModule } from '../../../wasm/charger.js';
import type { CoeurCarte } from '../carte/coeur.js';
import { CARTE_EXEMPLE, MOTS_CACHES } from '../carte/exemples/carte-exemple.js';
import { lecteurCarte } from '../carte/lecteur.js';
import { elargir, lireTuile, montrerCarte, poseMontrable, schemaCarteMontree, schemaPose, vueCarte, type PoseCarte } from './carte-montree.js';

const coeur = await chargerModule<CoeurCarte>('coeur');
const galaxie = CARTE_EXEMPLE.galaxies[0]!;
const POSE: PoseCarte = {
  galaxie: galaxie.galaxie.id, systeme: null, vue: { x: -12, y: -9, largeur: 24, hauteur: 18 }, choisi: null,
  calques: { noms: true, routes: true, etoiles: true, zones: {} }, pointage: null,
};
const montrer = (plus: Partial<PoseCarte> = {}) => {
  const lu = montrerCarte(coeur, CARTE_EXEMPLE, schemaPose.parse({ ...POSE, ...plus }))!;
  // What is sent is what the schema accepts, as text: that text is what is searched.
  return { ...lu, donnees: schemaCarteMontree.parse(JSON.parse(JSON.stringify(lu.donnees))) };
};
const propre = (x: unknown, quoi: string) => {
  const texte = JSON.stringify(x);
  for (const mot of MOTS_CACHES) assert.ok(!texte.includes(mot), `${quoi}: « ${mot} » left`);
  for (const champ of ['secret', 'publique', 'reserve', 'densite', 'notes', 'description', 'resume', 'peutEcrire', 'version']) assert.ok(!texte.includes(`"${champ}":`), `${quoi}: the field ${champ} left`);
  assert.ok(!texte.includes(galaxie.galaxie.graine), `${quoi}: the seed left`);
};

test('rien de caché n’est dans le message, quoi que le MJ cadre, ouvre ou touche', () => {
  const caches = galaxie.systemes.filter((s) => s.secret === 1), secretes = galaxie.zones.filter((x) => x.secret === 1);
  const privees = galaxie.routes.filter((r) => r.publique === 0), reserves = galaxie.elements.filter((e) => e.reserve === 1);
  assert.ok(caches.length > 0 && secretes.length > 0 && privees.length > 0 && reserves.length > 0, 'the example hides one of each');
  const sysDe = (id: number) => galaxie.systemes.find((s) => s.id === id)!;
  const touches = [
    ...caches.map((s) => `systeme:${s.cle}`), ...caches.map((s) => `etoile:${s.q},${s.r}`), ...secretes.map((x) => `zone:${x.cle}`), ...privees.map((r) => `route:${r.id}`),
    ...reserves.map((e) => `element:${sysDe(e.systeme_id).q},${sysDe(e.systeme_id).r}/${e.cle}`), 'n’importe quoi', 'systeme:inconnu',
  ];
  const zones = Object.fromEntries(galaxie.zones.map((x) => [x.cle, true]));
  for (const systeme of [null, ...galaxie.systemes.map(({ q, r }) => ({ q, r }))]) for (const choisi of touches) {
    const { nom, donnees } = montrer({ systeme, choisi, calques: { ...POSE.calques, zones } });
    propre([nom, donnees], `${JSON.stringify(systeme)} ${choisi}`);
    assert.equal(donnees.choisi, null, choisi);
    for (const x of secretes) assert.ok(!(String(x.id) in donnees.calques.zones) && !donnees.repertoire.zones.some((y) => y.id === x.id));
    for (const r of privees) assert.ok(!donnees.repertoire.routes.some((y) => y.id === r.id));
  }
});

test('un système caché ouvert par le MJ : toute la galaxie, sans rien qui dise où il est', () => {
  const cache = galaxie.systemes.find((s) => s.secret === 1)!;
  const lieu = { systeme: { q: cache.q, r: cache.r } };
  assert.equal(poseMontrable(coeur, CARTE_EXEMPLE, { galaxie: 1, ...lieu }), false);
  const montree = montrer({ ...lieu, vue: { x: 1.25, y: 2.5, largeur: 3, hauteur: 2 }, pointage: { repere: { n: 1, x: 1.25, y: 2.5 }, region: null } });
  assert.deepEqual(montree, montrer({ vue: null }), 'the same message as when nothing is framed');
  // His star is not among those drawn either.
  const etoiles = montree.donnees.tuiles.flatMap(lireTuile).flatMap((b) => b.generes);
  assert.ok(!etoiles.some(([q, r]) => q === cache.q && r === cache.r));
});

test('les étoiles et les lieux envoyés sont ceux que les joueurs lisent, et le ciel couvre l’écran seize neuvièmes', () => {
  const l = lecteurCarte(coeur, galaxie, 'joueur')!;
  const { donnees } = montrer();
  assert.deepEqual(donnees.repertoire, JSON.parse(JSON.stringify(l.repertoire())));
  for (const t of donnees.tuiles) {
    const lus = l.blocs({ bx: t.tx * 12, by: t.ty * 12 }, { bx: t.tx * 12 + 11, by: t.ty * 12 + 11 })!.blocs;
    const recus = lireTuile(t);
    assert.deepEqual(recus.map((b) => [b.bx, b.by, b.generes.map(([q, r, , c]) => [q, r, c])]), lus.map((b) => [b.bx, b.by, b.generes.map(([q, r, , c]) => [q, r, c])]));
    recus.forEach((b, i) => b.generes.forEach((e, j) => assert.ok(Math.abs(e[2] - lus[i]!.generes[j]![2]) < 1e-3)));
  }
  const ecran = elargir(donnees.vue!, 16 / 9), tenus = new Set(donnees.tuiles.map((t) => `${t.tx},${t.ty}`));
  assert.ok(Math.abs(ecran.largeur / ecran.hauteur - 16 / 9) < 1e-9 && ecran.hauteur >= 18 && ecran.largeur >= 24);
  for (let i = 0; i <= 20; i++) for (let j = 0; j <= 20; j++) {
    const x = ecran.x + (ecran.largeur * i) / 20, y = ecran.y + (ecran.hauteur * j) / 20;
    const [q, r] = [(Math.sqrt(3) / 3) * x - y / 3, (2 / 3) * y];
    assert.ok(tenus.has(`${Math.floor(q / 60)},${Math.floor(r / 60)}`), `${q},${r}`);
  }
  // Without the drawn stars, none is sent.
  assert.deepEqual(montrer({ calques: { ...POSE.calques, etoiles: false } }).donnees.tuiles, []);
});

test('un système ouvert aux joueurs : son intérieur à leur niveau, le lieu touché, ce que le doigt montre', () => {
  const pointage = { repere: { n: 3, x: 1, y: 2 }, region: [[0, 0], [1, 0], [1, 1]] as [number, number][] };
  const astre = galaxie.astres.find((a) => a.systeme_id === galaxie.systemes[0]!.id && a.genre === 'planete')!;
  const { nom, donnees } = montrer({ systeme: { q: 0, r: 0 }, vue: null, choisi: `astre:0,0/${astre.cle}`, pointage });
  assert.equal(nom, 'Carte de Kestrel');
  assert.equal(donnees.choisi, `astre:0,0/${astre.cle}`);
  assert.deepEqual([donnees.vue, donnees.pointage, donnees.tuiles], [null, pointage, []]);
  const joueur = lecteurCarte(coeur, galaxie, 'joueur')!.interieur(0, 0)!, mj = lecteurCarte(coeur, galaxie, 'mj')!.interieur(0, 0)!;
  assert.deepEqual(donnees.systeme!.interieur.elements.map((e) => e.cle), joueur.elements.map((e) => e.cle));
  assert.ok(mj.elements.length > joueur.elements.length, 'the GM reads one more');
  // A place of the galaxy is not touched from inside a system.
  assert.equal(montrer({ systeme: { q: 0, r: 0 }, choisi: 'systeme:almadine' }).donnees.choisi, null);
  assert.equal(montrer({ choisi: 'systeme:almadine' }).donnees.choisi, 'systeme:almadine');
  const ouverte = galaxie.zones.find((x) => x.secret === 0)!;
  assert.equal(montrer({ choisi: `zone:${ouverte.cle}` }).donnees.choisi, `zone:${ouverte.id}`);
});

test('la galaxie fermée aux joueurs, ou inconnue : rien du tout', () => {
  const fermee = { ...CARTE_EXEMPLE, galaxies: [{ ...galaxie, galaxie: { ...galaxie.galaxie, visible: 0 } }] };
  assert.equal(montrerCarte(coeur, fermee, POSE), null);
  assert.equal(montrerCarte(coeur, CARTE_EXEMPLE, { ...POSE, galaxie: 99 }), null);
  assert.equal(vueCarte(() => coeur).rendre({ carte: fermee }, POSE), null);
  assert.equal(vueCarte(() => coeur).rendre({}, POSE), null);
  assert.throws(() => vueCarte(() => null).rendre({ carte: CARTE_EXEMPLE }, POSE), /not loaded/);
});

test('le message refuse un champ de trop, et reste léger au plus large', () => {
  const { donnees } = montrer();
  assert.equal(schemaCarteMontree.safeParse({ ...donnees, graine: 'x' }).success, false);
  const [s, ...reste] = donnees.repertoire.systemes;
  assert.equal(schemaCarteMontree.safeParse({ ...donnees, repertoire: { ...donnees.repertoire, systemes: [{ ...s, secret: false }, ...reste] } }).success, false);
  const large = montrer({ vue: { x: -390, y: -290, largeur: 780, hauteur: 580 } }).donnees;
  assert.ok(large.tuiles.length <= 120 && JSON.stringify(large).length < 150_000, `${large.tuiles.length} tiles, ${JSON.stringify(large).length} characters`);
  assert.equal(montrer({ vue: { x: -1e6, y: -1e6, largeur: 1e6, hauteur: 1e6 } }).donnees.tuiles.length, 120);
});
