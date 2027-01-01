// What one delta does to one document (session model § 3.3).
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { appliquerEcart, cheminCorrespond, lireChemin, seChevauchent, type Ecart } from './ecarts.js';

const doc = { vie: 6, max: 8, libre: null, sac: { corde: { reste: 1 } }, titres: ['guide'], objets: [{ cle: 'a', n: 1 }, { cle: 'b', n: 1 }] };
const plie = (e: Partial<Ecart>, sur: unknown = doc) => appliquerEcart(sur, { espace: 'x', ...e } as Ecart);
const apres = (e: Partial<Ecart>, sur?: unknown) => { const r = plie(e, sur); assert.ok('doc' in r, JSON.stringify(r)); return r.doc as typeof doc; };
const impossible = (e: Partial<Ecart>, sur?: unknown) => { const r = plie(e, sur); assert.ok('impossible' in r, JSON.stringify(r)); return r.impossible; };

test('un écart nombre ajoute puis borne, la borne étant un entier, rien, ou un chemin lu au moment de plier', () => {
  const n = (delta: number, bornes?: unknown) => apres({ chemin: '/vie', g: 'nombre', delta, bornes } as Partial<Ecart>).vie;
  assert.equal(n(-2), 4);
  assert.equal(n(-8), -2, 'sans borne, rien n\'arrête');
  assert.equal(n(-8, [0, null]), 0);
  assert.equal(n(9, [0, { chemin: '/max' }]), 8);
  assert.equal(n(9, [0, { chemin: '/libre' }]), 15, 'une borne nulle dans le document ne borne pas');
  assert.equal(doc.vie, 6, 'le document reçu n\'est jamais touché');
});

test('un écart nombre ne s\'applique qu\'à un nombre, dans un objet qui existe, avec des bornes qui en sont', () => {
  assert.match(impossible({ chemin: '/sac/lampe/reste', g: 'nombre', delta: 1 }), /lampe/);
  assert.match(impossible({ chemin: '/absent', g: 'nombre', delta: 1 }), /not a number/);
  assert.match(impossible({ chemin: '/libre', g: 'nombre', delta: 1 }), /not a number/);
  assert.match(impossible({ chemin: '/vie', g: 'nombre', delta: 1, bornes: [0, { chemin: '/nulle/part' }] }), /bound/);
  assert.match(impossible({ chemin: '/vie', g: 'nombre', delta: Number.MAX_SAFE_INTEGER }), /integers/);
});

test('un écart valeur pose, retire quand apres est absent, et tient le document entier par un chemin vide', () => {
  assert.deepEqual(apres({ chemin: '/sac/lampe', g: 'valeur', apres: { reste: 3 } }).sac, { corde: { reste: 1 }, lampe: { reste: 3 } });
  assert.deepEqual(apres({ chemin: '/sac/corde', g: 'valeur' }).sac, {});
  assert.equal(apres({ chemin: '/vie', g: 'valeur', apres: null }).vie, null);
  assert.deepEqual(apres({ chemin: '', g: 'valeur', apres: { neuf: 1 } }), { neuf: 1 });
  assert.equal(apres({ chemin: '', g: 'valeur' }), null, 'le document n\'existe plus');
  assert.match(impossible({ chemin: '/sac/lampe/reste', g: 'valeur', apres: 1 }), /lampe/, 'jamais une moitié d\'objet');
});

test('un écart ensemble ôte puis ajoute, sans doublon, les objets reconnus par leur clé', () => {
  assert.deepEqual(apres({ chemin: '/titres', g: 'ensemble', plus: ['guide', 'pilote'] }).titres, ['guide', 'pilote']);
  assert.deepEqual(apres({ chemin: '/titres', g: 'ensemble', moins: ['guide'], plus: ['pilote'] }).titres, ['pilote']);
  assert.deepEqual(apres({ chemin: '/objets', g: 'ensemble', moins: [{ cle: 'a' }], plus: [{ cle: 'b', n: 5 }, { cle: 'c', n: 1 }] }).objets, [{ cle: 'b', n: 5 }, { cle: 'c', n: 1 }]);
  assert.match(impossible({ chemin: '/vie', g: 'ensemble', plus: ['x'] }), /not a set/);
  assert.match(impossible({ chemin: '/objets', g: 'ensemble', plus: [{ n: 1 }] }), /identity/);
});

test('un document absent ne reçoit que son document entier', () => {
  assert.match(impossible({ chemin: '/vie', g: 'valeur', apres: 1 }, null), /does not exist/);
  assert.deepEqual(apres({ chemin: '', g: 'valeur', apres: { vie: 1 } }, null), { vie: 1 });
});

test('un chemin ne traverse ni une liste, ni ce que l\'objet hérite', () => {
  assert.equal(lireChemin(doc, '/titres/0'), undefined);
  assert.equal(lireChemin(doc, '/constructor'), undefined);
  assert.match(impossible({ chemin: '/titres/0', g: 'valeur', apres: 'x' }), /nothing holds/);
  assert.match(impossible({ chemin: '/__proto__/x', g: 'valeur', apres: 1 }), /does not exist/);
  assert.equal(({} as Record<string, unknown>).x, undefined);
  assert.equal(lireChemin({ 'a/b': { '~': 1 } }, '/a~1b/~0'), 1, 'un pointeur JSON');
});

test('deux écarts se chevauchent sur le même champ, ou quand l\'un tient l\'autre, dans le même espace', () => {
  const e = (chemin: string, espace = 'x'): Ecart => ({ espace, chemin, g: 'valeur', apres: 1 });
  assert.equal(seChevauchent(e('/sac/corde'), e('/sac/corde')), true);
  assert.equal(seChevauchent(e('/sac/corde/reste'), e('/sac/corde')), true);
  assert.equal(seChevauchent(e(''), e('/sac/corde')), true, 'le document entier tient tout');
  assert.equal(seChevauchent(e('/sac/corde'), e('/sac/cordelette')), false);
  assert.equal(seChevauchent(e('/sac/corde'), e('/sac/corde', 'y')), false);
});

test('un pli change sur place ce qu\'il a fait lui-même, et rien d\'autre ; une clé « __proto__ » n\'est qu\'une clé', () => {
  const propres = new WeakSet<object>();
  const pose = Object.freeze({ reste: 3 });
  const jouer = (sur: unknown, e: object): Record<string, Record<string, unknown>> => {
    const r = appliquerEcart(sur, { espace: 'x', ...e } as Ecart, propres);
    assert.ok('doc' in r, JSON.stringify(r));
    return r.doc as Record<string, Record<string, unknown>>;
  };
  const un = jouer(doc, { chemin: '/sac/lampe', g: 'valeur', apres: pose });
  const deux = jouer(un, { chemin: '/sac/lampe/reste', g: 'nombre', delta: -1 });
  assert.equal(deux, un, 'le document qu\'il a fait ne se recopie pas');
  assert.deepEqual([deux.sac!.lampe, pose, Object.keys(doc.sac)], [{ reste: 2 }, { reste: 3 }, ['corde']], 'ni l\'écart ni le document reçu ne bougent');
  const r = appliquerEcart(deux, { espace: 'x', chemin: '/sac/lampe/x/y', g: 'valeur', apres: 1 }, propres);
  assert.ok('impossible' in r);
  assert.deepEqual(deux.sac!.lampe, { reste: 2 }, 'un écart sans effet ne laisse rien à moitié fait');
  const trois = jouer(deux, { chemin: '/sac/__proto__', g: 'valeur', apres: { piege: 1 } });
  assert.deepEqual([Object.keys(trois.sac!), trois.sac!.piege], [['corde', 'lampe', '__proto__'], undefined]);
});

test('un chemin ouvert se compare segment par segment, l\'étoile valant un seul segment', () => {
  assert.equal(cheminCorrespond('/sac/*/reste', '/sac/corde/reste'), true);
  assert.equal(cheminCorrespond('/sac/*', '/sac/corde/reste'), false);
  assert.equal(cheminCorrespond('/sac', '/sac/corde'), false);
  assert.equal(cheminCorrespond('/sac/*/reste', ''), false);
});
