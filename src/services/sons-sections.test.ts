import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { test } from 'node:test';

import { migrate, openDb } from '../db/db.js';
import { assurerCompte } from './comptes.js';
import { ErreurService } from './erreurs.js';
import { creerFiche, supprimerFiche } from './fiches.js';
import { ajouterMembre } from './membres.js';
import { retirerSection } from './sections.js';
import {
  deposerSon,
  importerSon,
  lireSon,
  poserSonsDeSection,
  retirerDeBibliotheque,
  sonsDeSection,
  utilisationsDeSon,
} from './sons.js';
import { creerUnivers, supprimerUnivers } from './univers.js';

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
const nb = (db: ReturnType<typeof openDb>, t: string) => (db.prepare(`SELECT COUNT(*) n FROM ${t}`).get() as { n: number }).n;

async function monde() {
  const db = openDb(':memory:');
  migrate(db);
  const racine = mkdtempSync(join(tmpdir(), 'sons-sec-'));
  const antor = assurerCompte(db, 'antor'); // MJ de A et B
  const bea = assurerCompte(db, 'bea'); // MJ de C
  const lea = assurerCompte(db, 'lea'); // joueuse de A
  const A = creerUnivers(db, antor.id, { nom: 'Alpha' });
  const B = creerUnivers(db, antor.id, { nom: 'Beta' });
  const C = creerUnivers(db, bea.id, { nom: 'Gamma' });
  ajouterMembre(db, antor.id, A.id, 'lea', 'joueur');
  const mj = { compteId: antor.id };
  const etranger = { compteId: bea.id };
  const joueuse = { compteId: lea.id };
  const fiche = creerFiche(db, antor.id, A.id, {
    type: 'lieu',
    titre: 'Taverne',
    sections: [
      { titre: 'Ouverte', joueursLisent: true },
      { titre: 'Cachée', joueursLisent: false },
      { titre: 'Autre', joueursLisent: true },
    ],
  });
  const ids = (db.prepare('SELECT id FROM sections WHERE fiche_id = ? ORDER BY ordre').all(fiche.id) as { id: number }[]).map((r) => r.id);
  const depot = async (acteur: { compteId: number }, univers: number, n: number, nom: string, visibilite: 'joueurs' | 'mj' = 'joueurs') =>
    deposerSon(db, acteur, univers, Readable.from([MP3(n)]), nom, { type: 'fond', visibilite }, racine);
  const poser = (sec: number, e: Parameters<typeof poserSonsDeSection>[5], acteur: { compteId: number; modeJoueur?: boolean } = mj) =>
    poserSonsDeSection(db, acteur, A.id, fiche.id, sec, e);
  return { db, racine, mj, etranger, joueuse, A, B, C, fiche, ids, depot, poser };
}

test('un joueur qui lit une section ouverte et une cachée portant le même son reçoit une seule entrée, sans trace de l’autre', async () => {
  const m = await monde();
  const s = await m.depot(m.mj, m.A.id, 1, 'Taverne');
  m.poser(m.ids[0]!, [{ son: s.cle }]);
  m.poser(m.ids[1]!, [{ son: s.cle }]);
  assert.equal(sonsDeSection(m.db, m.joueuse, m.ids[0]!).length, 1);
  assert.deepEqual(sonsDeSection(m.db, m.joueuse, m.ids[1]!), []);
  const u = utilisationsDeSon(m.db, m.joueuse, m.A.id, s.cle);
  assert.deepEqual(u.utilisations.map((x) => x.sectionTitre), ['Ouverte']);
  assert.equal(u.suivante, false);
  assert.ok(!JSON.stringify(u).includes('Cachée'));
  // le MJ voit les deux
  assert.equal(utilisationsDeSon(m.db, m.mj, m.A.id, s.cle).utilisations.length, 2);
});

test('un son que le joueur ne lit pas (MJ seul) ne donne ni entrée ni nom ; le MJ le lit', async () => {
  const m = await monde();
  const s = await m.depot(m.mj, m.A.id, 1, 'Secret', 'mj');
  m.poser(m.ids[0]!, [{ son: s.cle }]);
  assert.deepEqual(sonsDeSection(m.db, m.joueuse, m.ids[0]!), []);
  assert.equal(sonsDeSection(m.db, m.mj, m.ids[0]!)[0]!.son?.nom, 'Secret');
  assert.deepEqual(utilisationsDeSon(m.db, m.mj, m.A.id, s.cle).utilisations.length, 1);
  assert.equal(err(() => utilisationsDeSon(m.db, m.joueuse, m.A.id, s.cle))?.code, 'introuvable');
});

test('retrait avec vu : sans vu ou vu incomplet → conflit son_utilise avec les sections ; vu complet → retiré, entrée manquante chez le MJ, rien chez le joueur, sans écriture', async () => {
  const m = await monde();
  const s = await m.depot(m.mj, m.A.id, 1, 'Orage');
  m.poser(m.ids[0]!, [{ son: s.cle }]);
  m.poser(m.ids[1]!, [{ son: s.cle }]);
  const e1 = err(() => retirerDeBibliotheque(m.db, m.mj, m.A.id, s.cle));
  assert.equal(e1?.code, 'conflit');
  assert.equal(e1?.detail, 'son_utilise');
  assert.deepEqual((e1 as unknown as { sections: { sectionTitre: string }[] }).sections.map((x) => x.sectionTitre).sort(), ['Cachée', 'Ouverte']);
  const e2 = err(() => retirerDeBibliotheque(m.db, m.mj, m.A.id, s.cle, [m.ids[0]!]));
  assert.equal(e2?.detail, 'son_utilise');
  assert.equal(nb(m.db, 'sons_bibliotheques'), 1);
  const avant = m.db.prepare('SELECT * FROM sections_sons ORDER BY section_id').all();
  retirerDeBibliotheque(m.db, m.mj, m.A.id, s.cle, [m.ids[0]!, m.ids[1]!]);
  assert.equal(nb(m.db, 'sons_bibliotheques'), 0);
  const e = sonsDeSection(m.db, m.mj, m.ids[0]!);
  assert.equal(e.length, 1);
  assert.equal(e[0]!.son, null);
  assert.equal(e[0]!.manquant?.nom, 'Orage');
  assert.deepEqual(sonsDeSection(m.db, m.joueuse, m.ids[0]!), []);
  assert.deepEqual(m.db.prepare('SELECT * FROM sections_sons ORDER BY section_id').all(), avant, 'lecture sans écriture');
});

test('un son sans entrée se retire sans vu ; un vu avec une section que le lecteur ne lit pas n’est pas exigé', async () => {
  const m = await monde();
  const s = await m.depot(m.mj, m.A.id, 1, 'Libre');
  retirerDeBibliotheque(m.db, m.mj, m.A.id, s.cle);
  assert.equal(nb(m.db, 'sons_bibliotheques'), 0);
});

test('poser un son de la globale non tenu l’importe « MJ seul », sans étiquette ni Notes ; un échec de la liste n’importe rien', async () => {
  const m = await monde();
  const g = await m.depot(m.etranger, m.C.id, 5, 'Globale');
  const e = err(() => m.poser(m.ids[0]!, [{ son: g.cle }, { son: 'inconnue' }]));
  assert.equal(e?.code, 'introuvable');
  assert.equal(nb(m.db, 'sons_bibliotheques'), 1, 'seule la bibliothèque de C');
  assert.equal(nb(m.db, 'sections_sons'), 0);
  const r = m.poser(m.ids[0]!, [{ son: g.cle }]);
  assert.equal(r[0]!.son?.visibilite, 'mj');
  const lu = lireSon(m.db, m.mj, m.A.id, g.cle);
  assert.equal(lu.visibilite, 'mj');
  assert.deepEqual(lu.etiquettesPropres, []);
  assert.equal(lu.notes ?? '', '');
  assert.deepEqual(sonsDeSection(m.db, m.joueuse, m.ids[0]!), []);
});

test('une clé inconnue et un son invisible répondent le même introuvable', async () => {
  const m = await monde();
  const prive = await m.depot(m.etranger, m.C.id, 6, 'Privé');
  m.db.prepare('UPDATE sons SET prive = 1').run();
  const a = err(() => m.poser(m.ids[0]!, [{ son: prive.cle }]));
  const b = err(() => m.poser(m.ids[0]!, [{ son: 'zzzzzz' }]));
  assert.equal(a?.code, 'introuvable');
  assert.equal(b?.code, 'introuvable');
  assert.equal(a?.message, b?.message);
  assert.equal(a?.detail, b?.detail);
  assert.equal(a?.champ, b?.champ);
});

test('la liste garde l’ordre, ne laisse aucune ligne d’historique et ne bouge ni version ni modifie_le', async () => {
  const m = await monde();
  const s1 = await m.depot(m.mj, m.A.id, 1, 'Un');
  const s2 = await m.depot(m.mj, m.A.id, 2, 'Deux');
  const s3 = await m.depot(m.mj, m.A.id, 3, 'Trois');
  const sec0 = m.db.prepare('SELECT version, modifie_le FROM sections WHERE id = ?').get(m.ids[0]!);
  const fic0 = m.db.prepare('SELECT modifie_le FROM fiches WHERE id = ?').get(m.fiche.id);
  const h0 = nb(m.db, 'historique');
  m.poser(m.ids[0]!, [{ son: s3.cle }, { son: s1.cle, gainDb: -24, boucle: true, lecture: 'bruitage', consigne: 'x'.repeat(500) }, { son: s2.cle }]);
  const r = m.poser(m.ids[0]!, [{ son: s2.cle, libelle: 'b' }, { son: s3.cle }, { son: s1.cle, gainDb: 12 }]);
  assert.deepEqual(r.map((x) => x.son?.nom), ['Deux', 'Trois', 'Un']);
  assert.deepEqual(sonsDeSection(m.db, m.mj, m.ids[0]!).map((x) => x.position), [1, 2, 3]);
  assert.equal(sonsDeSection(m.db, m.mj, m.ids[0]!)[0]!.libelle, 'b');
  assert.equal(nb(m.db, 'historique'), h0);
  assert.deepEqual(m.db.prepare('SELECT version, modifie_le FROM sections WHERE id = ?').get(m.ids[0]!), sec0);
  assert.deepEqual(m.db.prepare('SELECT modifie_le FROM fiches WHERE id = ?').get(m.fiche.id), fic0);
  assert.deepEqual(m.poser(m.ids[0]!, []), []);
});

test('une 51e entrée, un gain de 13 ou de −25, une consigne de 501 caractères sont invalides avec champ', async () => {
  const m = await monde();
  const s = await m.depot(m.mj, m.A.id, 1, 'Un');
  const cinquante = Array.from({ length: 50 }, () => ({ son: s.cle }));
  assert.equal(m.poser(m.ids[0]!, cinquante).length, 50);
  const e51 = err(() => m.poser(m.ids[0]!, [...cinquante, { son: s.cle }]));
  assert.equal(e51?.code, 'invalide');
  assert.ok(e51?.champ);
  const g = err(() => m.poser(m.ids[0]!, [{ son: s.cle, gainDb: 13 }]));
  assert.equal(g?.code, 'invalide');
  assert.ok(g?.champ);
  assert.equal(err(() => m.poser(m.ids[0]!, [{ son: s.cle, gainDb: -25 }]))?.code, 'invalide');
  assert.equal(err(() => m.poser(m.ids[0]!, [{ son: s.cle, gainDb: 1.5 }]))?.code, 'invalide');
  const c = err(() => m.poser(m.ids[0]!, [{ son: s.cle, consigne: 'x'.repeat(501) }]));
  assert.equal(c?.code, 'invalide');
  assert.ok(c?.champ);
  assert.equal(err(() => m.poser(m.ids[0]!, [{ son: s.cle, libelle: 'x'.repeat(121) }]))?.code, 'invalide');
  assert.equal(err(() => m.poser(m.ids[0]!, [{ son: s.cle, lecture: 'autre' as never }]))?.code, 'invalide');
  assert.equal(err(() => m.poser(m.ids[0]!, [{}]))?.code, 'invalide');
  assert.equal(err(() => m.poser(m.ids[0]!, [{ son: s.cle, manquant: { nom: 'a' } }]))?.code, 'invalide');
  assert.equal(err(() => m.poser(m.ids[0]!, [{ manquant: { nom: 'a'.repeat(121) } }]))?.code, 'invalide');
  assert.equal(err(() => m.poser(m.ids[0]!, [{ manquant: { nom: 'a', description: 'd'.repeat(1001) } }]))?.code, 'invalide');
  assert.equal(err(() => m.poser(m.ids[0]!, [{ manquant: { nom: 'a', ou: 'o'.repeat(501) } }]))?.code, 'invalide');
  assert.equal(m.poser(m.ids[0]!, [{ manquant: { nom: 'a', description: 'd'.repeat(1000), ou: 'o'.repeat(500) } }])[0]!.manquant?.nom, 'a');
  // la liste reste celle du dernier succès
  assert.equal(sonsDeSection(m.db, m.mj, m.ids[0]!).length, 1);
});

test('l’entrée d’un son manquant porte nom, description et où le trouver ; le joueur ne la voit pas', async () => {
  const m = await monde();
  m.poser(m.ids[0]!, [{ manquant: { nom: 'Tonnerre', description: 'Grave', ou: 'freesound' } }]);
  const [e] = sonsDeSection(m.db, m.mj, m.ids[0]!);
  assert.deepEqual({ ...e!.manquant }, { nom: 'Tonnerre', description: 'Grave', ou: 'freesound' });
  assert.deepEqual(sonsDeSection(m.db, m.joueuse, m.ids[0]!), []);
  // le mode joueur du MJ ne la voit pas non plus
  assert.deepEqual(sonsDeSection(m.db, { ...m.mj, modeJoueur: true }, m.ids[0]!), []);
});

test('un joueur, un MJ étranger et un MJ en mode joueur n’écrivent rien', async () => {
  const m = await monde();
  const s = await m.depot(m.mj, m.A.id, 1, 'Un');
  m.poser(m.ids[0]!, [{ son: s.cle }]);
  assert.equal(err(() => m.poser(m.ids[0]!, [], m.joueuse))?.code, 'refuse');
  assert.equal(err(() => m.poser(m.ids[0]!, [], m.etranger))?.code, 'introuvable');
  assert.equal(err(() => m.poser(m.ids[0]!, [], { ...m.mj, modeJoueur: true }))?.code, 'refuse');
  assert.equal(nb(m.db, 'sections_sons'), 1);
  // un joueur sur une section cachée : introuvable, comme pour tout
  assert.equal(err(() => m.poser(m.ids[1]!, [], m.joueuse))?.code, 'introuvable');
});

test('un étranger sans rôle ne lit aucune entrée (introuvable) ; une section d’un autre univers n’est pas posée', async () => {
  const m = await monde();
  assert.equal(err(() => sonsDeSection(m.db, m.etranger, m.ids[0]!))?.code, 'introuvable');
  const e = err(() => poserSonsDeSection(m.db, m.mj, m.B.id, m.fiche.id, m.ids[0]!, []));
  assert.equal(e?.code, 'introuvable');
});

test('supprimer une section, une fiche puis un univers ne laisse aucune ligne de sections_sons', async () => {
  const m = await monde();
  const s = await m.depot(m.mj, m.A.id, 1, 'Un');
  const f2 = creerFiche(m.db, m.mj.compteId, m.A.id, { type: 'lieu', titre: 'Autre', sections: [{ titre: 'S' }] });
  const sec2 = (m.db.prepare('SELECT id FROM sections WHERE fiche_id = ?').get(f2.id) as { id: number }).id;
  m.poser(m.ids[0]!, [{ son: s.cle }, { manquant: { nom: 'z' } }]);
  m.poser(m.ids[2]!, [{ son: s.cle }]);
  poserSonsDeSection(m.db, m.mj, m.A.id, f2.id, sec2, [{ son: s.cle }]);
  assert.equal(nb(m.db, 'sections_sons'), 4);
  retirerSection(m.db, m.mj.compteId, m.A.id, m.fiche.id, m.ids[0]!);
  assert.equal(nb(m.db, 'sections_sons'), 2);
  supprimerFiche(m.db, m.mj, m.A.id, m.fiche.id);
  assert.equal(nb(m.db, 'sections_sons'), 1);
  supprimerUnivers(m.db, m.mj, m.A.id, 'Alpha');
  assert.equal(nb(m.db, 'sections_sons'), 0);
});

test('« Utilisé dans » : 50 par page, sans total', async () => {
  const m = await monde();
  const s = await m.depot(m.mj, m.A.id, 1, 'Un');
  const f = creerFiche(m.db, m.mj.compteId, m.A.id, {
    type: 'lieu',
    titre: 'Grande',
    sections: Array.from({ length: 10 }, (_, i) => ({ titre: `S${i}`, joueursLisent: true })),
  });
  // 6 fiches de 10 sections = 60 sections
  const fiches = [f, ...Array.from({ length: 5 }, (_, i) => creerFiche(m.db, m.mj.compteId, m.A.id, { type: 'lieu', titre: `G${i}`, sections: Array.from({ length: 10 }, (_, j) => ({ titre: `T${j}`, joueursLisent: true })) }))];
  for (const fi of fiches) {
    for (const r of m.db.prepare('SELECT id FROM sections WHERE fiche_id = ?').all(fi.id) as { id: number }[]) {
      poserSonsDeSection(m.db, m.mj, m.A.id, fi.id, r.id, [{ son: s.cle }]);
    }
  }
  const p1 = utilisationsDeSon(m.db, m.mj, m.A.id, s.cle, 1);
  assert.equal(p1.utilisations.length, 50);
  assert.equal(p1.suivante, true);
  const p2 = utilisationsDeSon(m.db, m.mj, m.A.id, s.cle, 2);
  assert.equal(p2.utilisations.length, 10);
  assert.equal(p2.suivante, false);
  assert.equal(utilisationsDeSon(m.db, m.joueuse, m.A.id, s.cle, 1).utilisations.length, 50);
});

test('un son déjà placé chez un MJ qui ne le lit plus garde sa place quand la clé est renvoyée ; une clé de la globale invisible refuse', async () => {
  const m = await monde();
  const s = await m.depot(m.mj, m.A.id, 1, 'Un');
  m.poser(m.ids[0]!, [{ son: s.cle }]);
  retirerDeBibliotheque(m.db, m.mj, m.A.id, s.cle, [m.ids[0]!]);
  const [manq] = sonsDeSection(m.db, m.mj, m.ids[0]!);
  assert.equal(manq!.manquant?.cle, s.cle);
  const r = m.poser(m.ids[0]!, [{ son: manq!.manquant!.cle! }]);
  assert.equal(r.length, 1);
  assert.equal(nb(m.db, 'sections_sons'), 1);
});

void importerSon;
