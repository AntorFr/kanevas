import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { test } from 'node:test';

import { migrate, openDb } from '../db/db.js';
import { assurerCompte } from './comptes.js';
import { ErreurService } from './erreurs.js';
import { creerFiche } from './fiches.js';
import { ajouterMembre } from './membres.js';
import {
  deposerSon,
  importerSon,
  lireSon,
  listerSons,
  lireSonGlobal,
  modifierBibliotheque,
  modifierSon,
  poserSonsDeSection,
  retirerDeBibliotheque,
  sonsDeSection,
} from './sons.js';
import { creerSysteme, rattacherSysteme } from './systemes.js';
import { creerUnivers } from './univers.js';

const MP3 = (n: number) => Buffer.concat([Buffer.from('ID3'), Buffer.alloc(40, n)]);
function err(fn: () => unknown): ErreurService | null {
  try {
    fn();
  } catch (e) {
    if (e instanceof ErreurService) return e;
    throw e;
  }
  return null;
}
async function errA(fn: () => Promise<unknown>): Promise<ErreurService | null> {
  try {
    await fn();
  } catch (e) {
    if (e instanceof ErreurService) return e;
    throw e;
  }
  return null;
}
const nb = (db: ReturnType<typeof openDb>, t: string) => (db.prepare(`SELECT COUNT(*) n FROM ${t}`).get() as { n: number }).n;

// Un système S (MJ : sam) rattaché à deux univers A (MJ : ana, joueuse : lea) et B (MJ : bob) ; un autre système T (MJ : tom).
// `mjA` n'est PAS MJ du système ; `admin` n'est MJ de rien du système ; `etranger` MJ d'un univers hors système.
async function monde() {
  const db = openDb(':memory:');
  migrate(db);
  const racine = mkdtempSync(join(tmpdir(), 'sons-sys-'));
  const sam = assurerCompte(db, 'sam');
  const ana = assurerCompte(db, 'ana');
  const bob = assurerCompte(db, 'bob');
  const lea = assurerCompte(db, 'lea');
  const tom = assurerCompte(db, 'tom');
  const eva = assurerCompte(db, 'eva');
  const U0 = creerUnivers(db, sam.id, { nom: 'Zero' }); // sam doit être MJ quelque part pour créer un système
  const A = creerUnivers(db, ana.id, { nom: 'Alpha' });
  const B = creerUnivers(db, bob.id, { nom: 'Beta' });
  const T0 = creerUnivers(db, tom.id, { nom: 'Tau' });
  const E = creerUnivers(db, eva.id, { nom: 'Epsilon' });
  ajouterMembre(db, ana.id, A.id, 'lea', 'joueur');
  const S = creerSysteme(db, sam.id, { nom: 'Systeme S' });
  const T = creerSysteme(db, tom.id, { nom: 'Systeme T' });
  rattacherSysteme(db, ana.id, A.id, S.id);
  rattacherSysteme(db, bob.id, B.id, S.id);
  const espaceDe = (id: number) => (db.prepare('SELECT id FROM univers WHERE espace_systeme_id = ?').get(id) as { id: number }).id;
  const espaceS = espaceDe(S.id);
  const espaceT = espaceDe(T.id);
  const mjQuelquePart = (esp: number, c: number) =>
    db.prepare("INSERT OR IGNORE INTO membres (univers_id, compte_id, role) VALUES (?, ?, 'mj')").run(esp, c);
  mjQuelquePart(espaceS, sam.id);
  mjQuelquePart(espaceT, tom.id);
  const a = (c: { id: number }) => ({ compteId: c.id });
  const depot = (acteur: { compteId: number }, espace: Parameters<typeof deposerSon>[2], n: number, nom: string, visibilite: 'joueurs' | 'mj' = 'joueurs') =>
    deposerSon(db, acteur, espace, Readable.from([MP3(n)]), nom, { type: 'fond', visibilite }, racine);
  return {
    db, racine, S, T, A, B, E, U0, T0, espaceS, espaceT, depot,
    sam: a(sam), ana: a(ana), bob: a(bob), lea: a(lea), tom: a(tom), eva: a(eva),
  };
}

test('MJ du système : lit et écrit les deux parties d’un son de sa bibliothèque', async () => {
  const m = await monde();
  const s = await m.depot(m.sam, { systeme: m.S.id }, 1, 'Orage', 'mj');
  assert.equal(s.origine, 'systeme');
  assert.equal(s.mjSeul, true);
  assert.equal(lireSon(m.db, m.sam, { systeme: m.S.id }, s.cle).nom, 'Orage');
  const v = modifierSon(m.db, m.sam, { systeme: m.S.id }, s.cle, { version: s.version, description: 'Grondement' });
  assert.equal(v.description, 'Grondement');
  const b = modifierBibliotheque(m.db, m.sam, { systeme: m.S.id }, s.cle, { visibilite: 'joueurs', notes: 'Note du système', etiquettesPropres: ['pluie'] });
  assert.equal(b.visibilite, 'joueurs');
  assert.equal(b.mjSeul, false);
  assert.deepEqual(b.etiquettesPropres, ['pluie']);
  assert.equal(b.notes, 'Note du système');
  assert.deepEqual(listerSons(m.db, m.sam, { systeme: m.S.id }).map((x) => x.nom), ['Orage']);
});

test('MJ d’univers rattaché : lit « MJ seul » compris, marqué ; joueur : seulement l’ouvert, sans signe de l’autre', async () => {
  const m = await monde();
  const ouvert = await m.depot(m.sam, { systeme: m.S.id }, 1, 'Ouvert', 'joueurs');
  const ferme = await m.depot(m.sam, { systeme: m.S.id }, 2, 'Fermé secret', 'mj');
  const mjA = listerSons(m.db, m.ana, { univers: m.A.id });
  assert.deepEqual(mjA.map((x) => [x.nom, x.origine, x.mjSeul, x.propre]), [['Fermé secret', 'systeme', true, false], ['Ouvert', 'systeme', false, false]]);
  assert.equal(lireSon(m.db, m.ana, { univers: m.A.id }, ferme.cle).mjSeul, true);
  // l'autre univers du système aussi
  assert.equal(listerSons(m.db, m.bob, { univers: m.B.id }).length, 2);
  const lj = listerSons(m.db, m.lea, { univers: m.A.id });
  assert.deepEqual(lj.map((x) => x.nom), ['Ouvert']);
  assert.ok(!JSON.stringify(lj).includes('Fermé'));
  assert.equal(lireSon(m.db, m.lea, { univers: m.A.id }, ouvert.cle).origine, 'systeme');
  const e = err(() => lireSon(m.db, m.lea, { univers: m.A.id }, ferme.cle));
  const inconnu = err(() => lireSon(m.db, m.lea, { univers: m.A.id }, 'cle-inconnue-xyz'));
  assert.equal(e?.code, 'introuvable');
  assert.deepEqual([e?.code, e?.message, e?.detail], [inconnu?.code, inconnu?.message, inconnu?.detail]);
});

test('MJ d’univers : corrige la partie commune (le MJ du système la lit corrigée) ; la partie bibliothèque est refusée entière, rien d’écrit', async () => {
  const m = await monde();
  const s = await m.depot(m.sam, { systeme: m.S.id }, 1, 'Vent', 'joueurs');
  const v = modifierSon(m.db, m.ana, { univers: m.A.id }, s.cle, { version: s.version, description: 'Corrigé par Ana', ecoute: true });
  assert.equal(v.description, 'Corrigé par Ana');
  assert.equal(lireSon(m.db, m.sam, { systeme: m.S.id }, s.cle).description, 'Corrigé par Ana');
  const avant = JSON.stringify([
    m.db.prepare('SELECT * FROM sons_bibliotheques ORDER BY son_id, univers_id').all(),
    m.db.prepare('SELECT * FROM sons_tags_locaux').all(),
  ]);
  for (const m1 of [{ visibilite: 'mj' as const }, { notes: 'Notes d’Ana' }, { etiquettesPropres: ['x'] }, { visibilite: 'mj' as const, notes: 'z' }]) {
    const e = err(() => modifierBibliotheque(m.db, m.ana, { univers: m.A.id }, s.cle, m1));
    assert.equal(e?.code, 'refuse', JSON.stringify(m1));
    assert.equal(e?.detail, 'bibliotheque_systeme');
  }
  const eR = err(() => retirerDeBibliotheque(m.db, m.ana, { univers: m.A.id }, s.cle));
  assert.equal(eR?.code, 'refuse');
  assert.equal(eR?.detail, 'bibliotheque_systeme');
  const eI = err(() => importerSon(m.db, m.ana, { univers: m.A.id }, s.cle));
  assert.equal(eI?.code, 'refuse');
  assert.equal(eI?.detail, 'bibliotheque_systeme');
  assert.equal(
    JSON.stringify([m.db.prepare('SELECT * FROM sons_bibliotheques ORDER BY son_id, univers_id').all(), m.db.prepare('SELECT * FROM sons_tags_locaux').all()]),
    avant,
  );
  assert.equal(lireSon(m.db, m.sam, { systeme: m.S.id }, s.cle).visibilite, 'joueurs');
  assert.equal(nb(m.db, 'sons_bibliotheques'), 1);
});

test('joueur d’un univers rattaché : ne peut rien écrire de la partie commune', async () => {
  const m = await monde();
  const s = await m.depot(m.sam, { systeme: m.S.id }, 1, 'Vent', 'joueurs');
  assert.equal(err(() => modifierSon(m.db, m.lea, { univers: m.A.id }, s.cle, { version: s.version, description: 'x' }))?.code, 'refuse');
  assert.equal(lireSon(m.db, m.sam, { systeme: m.S.id }, s.cle).description, '');
});

test('la porte du système : membre, joueur, admin non MJ, MJ étranger, MJ d’un autre système reçoivent introuvable, identique à un système inconnu', async () => {
  const m = await monde();
  const s = await m.depot(m.sam, { systeme: m.S.id }, 1, 'Vent', 'joueurs');
  const admin = assurerCompte(m.db, 'root'); // l'administrateur de l'instance n'est MJ d'aucun espace
  const acteurs = { ana: m.ana, bob: m.bob, lea: m.lea, eva: m.eva, tom: m.tom, admin: { compteId: admin.id } };
  const inconnu = err(() => listerSons(m.db, m.sam, { systeme: 99999 }));
  assert.equal(inconnu?.code, 'introuvable');
  const sig = (e: ErreurService | null) => [e?.code, e?.message, e?.detail, e?.champ];
  const ops: [string, (a: { compteId: number }, sys: number) => unknown][] = [
    ['lister', (a, sys) => listerSons(m.db, a, { systeme: sys })],
    ['lire', (a, sys) => lireSon(m.db, a, { systeme: sys }, s.cle)],
    ['modifier', (a, sys) => modifierSon(m.db, a, { systeme: sys }, s.cle, { version: s.version, description: 'x' })],
    ['bibliotheque', (a, sys) => modifierBibliotheque(m.db, a, { systeme: sys }, s.cle, { visibilite: 'mj' })],
    ['retirer', (a, sys) => retirerDeBibliotheque(m.db, a, { systeme: sys }, s.cle)],
  ];
  for (const [nom, a] of Object.entries(acteurs)) {
    for (const [op, f] of ops) {
      const e = err(() => f(a, m.S.id));
      assert.equal(e?.code, 'introuvable', `${nom} ${op}`);
      assert.deepEqual(sig(e), sig(err(() => f(a, 99999))), `${nom} ${op} = inconnu`);
    }
    assert.equal((await errA(() => m.depot(a, { systeme: m.S.id }, 9, 'Intrus')))?.code, 'introuvable', `${nom} dépôt`);
    assert.equal(err(() => importerSon(m.db, a, { systeme: m.S.id }, s.cle))?.code, 'introuvable', `${nom} import`);
  }
  assert.equal(nb(m.db, 'sons'), 1);
  // un identifiant non entier
  assert.equal(err(() => listerSons(m.db, m.sam, { systeme: Number.NaN }))?.code, 'introuvable');
  assert.equal(err(() => listerSons(m.db, m.sam, { systeme: 1.5 }))?.code, 'introuvable');
});

test('un MJ du système qui est joueur d’un univers rattaché n’y garde pas de droit de MJ ; le mode joueur ne vaut pas sur la porte du système', async () => {
  const m = await monde();
  const s = await m.depot(m.sam, { systeme: m.S.id }, 1, 'Vent', 'mj');
  // la porte du système : le droit est celui du compte, pas du mode joueur
  assert.equal(lireSon(m.db, { ...m.sam, modeJoueur: true }, { systeme: m.S.id }, s.cle).nom, 'Vent');
  // le droit de MJ du système ne se transporte pas dans un univers où il n'est que joueur
  ajouterMembre(m.db, m.ana.compteId, m.A.id, 'sam', 'joueur');
  assert.equal(err(() => lireSon(m.db, m.sam, { univers: m.A.id }, s.cle)) ?.code, 'introuvable');
});

test('retrait d’un son du système : les sections d’univers qui le portent donnent un son manquant au nom au MJ, rien au joueur', async () => {
  const m = await monde();
  const s = await m.depot(m.sam, { systeme: m.S.id }, 1, 'Cloche', 'joueurs');
  const fiche = creerFiche(m.db, m.ana.compteId, m.A.id, { type: 'lieu', titre: 'Tour', sections: [{ titre: 'Ouverte', joueursLisent: true }] });
  const sec = (m.db.prepare('SELECT id FROM sections WHERE fiche_id = ?').get(fiche.id) as { id: number }).id;
  poserSonsDeSection(m.db, m.ana, { univers: m.A.id }, fiche.id, sec, [{ son: s.cle }]);
  assert.equal(sonsDeSection(m.db, m.lea, sec)[0]!.son?.nom, 'Cloche');
  retirerDeBibliotheque(m.db, m.sam, { systeme: m.S.id }, s.cle);
  const mj = sonsDeSection(m.db, m.ana, sec);
  assert.equal(mj.length, 1);
  assert.equal(mj[0]!.son, null);
  assert.equal(mj[0]!.manquant?.nom, 'Cloche');
  assert.deepEqual(sonsDeSection(m.db, m.lea, sec), []);
});

async function sectionSysteme(m: Awaited<ReturnType<typeof monde>>) {
  const fiche = creerFiche(m.db, m.sam.compteId, m.espaceS, { type: 'lieu', titre: 'Élément', sections: [{ titre: 'Sec', joueursLisent: true }] });
  const sec = (m.db.prepare('SELECT id FROM sections WHERE fiche_id = ?').get(fiche.id) as { id: number }).id;
  return { fiche, sec };
}

test('section d’un espace de système : accepte un son de sa bibliothèque et en garde la liste quand un autre est refusé', async () => {
  const m = await monde();
  const { fiche, sec } = await sectionSysteme(m);
  const propre = await m.depot(m.sam, { systeme: m.S.id }, 1, 'Du système');
  const sU = await m.depot(m.sam, { univers: m.U0.id }, 2, 'D’un univers');
  assert.equal(poserSonsDeSection(m.db, m.sam, { systeme: m.S.id }, fiche.id, sec, [{ son: propre.cle }]).length, 1);
  const e = err(() => poserSonsDeSection(m.db, m.sam, { systeme: m.S.id }, fiche.id, sec, [{ son: propre.cle }, { son: sU.cle }]));
  assert.equal(e?.detail, 'section_systeme');
  assert.equal(nb(m.db, 'sections_sons'), 1);
  assert.equal(sonsDeSection(m.db, m.sam, sec).length, 1);
});

test('section d’un espace de système : le son d’un univers du MJ, tenu par lui, est refusé section_systeme (invalide, champ son)', async () => {
  const m = await monde();
  const { fiche, sec } = await sectionSysteme(m);
  const sU = await m.depot(m.sam, { univers: m.U0.id }, 2, 'D’un univers');
  const e = err(() => poserSonsDeSection(m.db, m.sam, { systeme: m.S.id }, fiche.id, sec, [{ son: sU.cle }]));
  assert.equal(e?.code, 'invalide');
  assert.equal(e?.detail, 'section_systeme');
  assert.equal(e?.champ, 'son');
  assert.equal(nb(m.db, 'sections_sons'), 0);
  assert.equal(nb(m.db, 'sons_bibliotheques'), 1); // pas importé en passant dans le système
});

test('section d’un espace de système : le son d’un autre système (que le MJ écrit aussi) est refusé section_systeme', async () => {
  const m = await monde();
  const { fiche, sec } = await sectionSysteme(m);
  const sT = await m.depot(m.tom, { systeme: m.T.id }, 3, 'Du système T');
  // sam devient aussi MJ du système T
  m.db.prepare("INSERT INTO membres (univers_id, compte_id, role) VALUES (?, ?, 'mj')").run(m.espaceT, m.sam.compteId);
  const e = err(() => poserSonsDeSection(m.db, m.sam, { systeme: m.S.id }, fiche.id, sec, [{ son: sT.cle }]));
  assert.equal(e?.code, 'invalide');
  assert.equal(e?.detail, 'section_systeme');
  assert.equal(e?.champ, 'son');
  assert.equal(nb(m.db, 'sections_sons'), 0);
  assert.equal(nb(m.db, 'sons_bibliotheques'), 1);
});

test('section d’un espace de système : un son de la globale (tenu par personne d’autre) placé au passage va dans la bibliothèque du système', async () => {
  const m = await monde();
  const { fiche, sec } = await sectionSysteme(m);
  const g = await m.depot(m.eva, { univers: m.E.id }, 5, 'Globale');
  // eva retire sa copie : le son devient orphelin public, lisible de tout MJ
  retirerDeBibliotheque(m.db, m.eva, { univers: m.E.id }, g.cle);
  assert.equal(nb(m.db, 'sons_bibliotheques'), 0);
  const r = poserSonsDeSection(m.db, m.sam, { systeme: m.S.id }, fiche.id, sec, [{ son: g.cle }]);
  assert.equal(r.length, 1);
  const lignes = m.db.prepare('SELECT univers_id u, visibilite v FROM sons_bibliotheques').all() as { u: number; v: string }[];
  assert.deepEqual(lignes, [{ u: m.espaceS, v: 'mj' }]);
  assert.equal(lireSon(m.db, m.sam, { systeme: m.S.id }, g.cle).nom, 'Globale');
});

test('section d’un espace de système : un MJ qui n’est pas MJ du système n’y pose rien (introuvable), sans rien d’écrit ni importé', async () => {
  const m = await monde();
  const { fiche, sec } = await sectionSysteme(m);
  const g = await m.depot(m.eva, { univers: m.E.id }, 5, 'Globale');
  retirerDeBibliotheque(m.db, m.eva, { univers: m.E.id }, g.cle);
  for (const [qui, porte] of [
    [m.ana, { systeme: m.S.id }],
    [m.ana, { univers: m.espaceS }],
    [m.eva, { univers: m.espaceS }],
    [m.tom, { systeme: m.S.id }],
  ] as const) {
    const e = err(() => poserSonsDeSection(m.db, qui, porte, fiche.id, sec, [{ son: g.cle }]));
    assert.ok(e && (e.code === 'introuvable' || e.code === 'refuse'), JSON.stringify([qui, porte, e?.code, e?.detail, e?.message]));
  }
  assert.equal(nb(m.db, 'sons_bibliotheques'), 0);
  assert.equal(nb(m.db, 'sections_sons'), 0);
});

test('import d’un son de la globale dans la bibliothèque d’un système : réussit pour son MJ (dejaDans, prive_reserve, liste), refusé à un autre', async () => {
  const m = await monde();
  const g = await m.depot(m.eva, { univers: m.E.id }, 5, 'Globale');
  const r = importerSon(m.db, m.sam, { systeme: m.S.id }, g.cle);
  assert.equal(r.inchange, false);
  assert.equal(r.son.origine, 'systeme');
  assert.equal(r.son.visibilite, 'mj');
  const dj = lireSonGlobal(m.db, m.sam.compteId, g.cle).dejaDans;
  assert.deepEqual(dj.map((x) => [x.id, x.systeme]), [[m.espaceS, true]]);
  // second import : inchangé
  assert.equal(importerSon(m.db, m.sam, { systeme: m.S.id }, g.cle).inchange, true);
  // un autre MJ : refusé, rien d'écrit
  const avant = nb(m.db, 'sons_bibliotheques');
  assert.equal(err(() => importerSon(m.db, m.tom, { systeme: m.S.id }, g.cle))?.code, 'introuvable');
  assert.equal(err(() => importerSon(m.db, m.ana, { systeme: m.S.id }, g.cle))?.code, 'introuvable');
  assert.equal(nb(m.db, 'sons_bibliotheques'), avant);
});

test('prive_reserve : un son privé tenu seulement par la bibliothèque du système est vu par le MJ du système, pas par un autre MJ', async () => {
  const m = await monde();
  const p = await deposerSon(m.db, m.sam, { systeme: m.S.id }, Readable.from([MP3(7)]), 'Privé', { type: 'fond' }, m.racine);
  m.db.prepare('UPDATE sons SET prive = 1 WHERE id = (SELECT id FROM sons WHERE cle = ?)').run(p.cle);
  assert.equal(lireSonGlobal(m.db, m.sam.compteId, p.cle).dejaDans.length, 1);
  assert.equal(err(() => lireSonGlobal(m.db, m.tom.compteId, p.cle))?.code, 'introuvable');
  assert.equal(err(() => lireSonGlobal(m.db, m.ana.compteId, p.cle))?.code, 'introuvable');
});
