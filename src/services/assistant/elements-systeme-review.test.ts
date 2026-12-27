// Review tests of the exit criterion of the system import (B-142, B-148, AD-sourcesys-1, -3), through the service.
import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';

async function monde() {
  const { openDb, migrate } = await import('../../db/db.js');
  const { assurerCompte } = await import('../comptes.js');
  const { creerUnivers } = await import('../univers.js');
  const { ajouterMembreNoyau } = await import('../membres.js');
  const { rattacherSysteme, creerEtRattacherSysteme } = await import('../systemes.js');
  const { catalogueDe } = await import('./catalogue.js');
  const el = await import('./elements.js');
  const db = openDb(':memory:');
  migrate(db);
  const admin = assurerCompte(db, 'admin').id;
  const mj1 = assurerCompte(db, 'mj1').id;
  const mj2 = assurerCompte(db, 'mj2').id;
  const mj3 = assurerCompte(db, 'mj3').id;
  const jo1 = assurerCompte(db, 'jo1').id;
  const ua = creerUnivers(db, mj1, { nom: 'UA' }).id;
  const ub = creerUnivers(db, mj2, { nom: 'UB' }).id;
  const uc = creerUnivers(db, mj3, { nom: 'UC' }).id;
  ajouterMembreNoyau(db, ua, 'jo1', 'joueur');
  const A = creerEtRattacherSysteme(db, mj1, ua, { nom: 'Sys A' }).id;
  const B = creerEtRattacherSysteme(db, mj2, ub, { nom: 'Sys B' }).id;
  const lire = async (compte: number, u: number, nom: string) => {
    const o = catalogueDe(db, compte, u).outils.find((x) => x.nom === 'lire_skill');
    if (!o) return 'absent';
    return JSON.stringify(await o.executer({ nom }));
  };
  const a = (nom = 'Zeta') => el.ajouterElement(db, admin, { sorte: 'skill', contenu: `---\nname: ${nom}\ndescription: D ${nom}\n---\nCorps de ${nom}` });
  return { db, el, admin, mj1, mj2, mj3, jo1, ua, ub, uc, A, B, lire, rattacherSysteme, comp: el.compositionAssistant };
}
const code = (f: () => unknown) => {
  try { f(); } catch (e) { const x = e as { code?: string; detail?: string }; return `${x.code}/${x.detail}`; }
  return 'aucune erreur';
};
const vu = (w: Awaited<ReturnType<typeof monde>>, u: number, mj: boolean) => w.comp(w.db, u, { mj }).includes('Zeta');

test('tous dans A : MJ et joueur de A, aucun de B ni sans système ; rattachement relu', async () => {
  const w = await monde();
  const s = (await import('./elements.js')).ajouterElement(w.db, w.admin, { sorte: 'skill', contenu: '---\nname: Zeta\ndescription: D\n---\nCorps de Zeta' });
  assert.equal(w.el.importerElement(w.db, w.admin, s.id, { systeme: w.A }, 'tous').cree, true);
  assert.equal(w.el.importerElement(w.db, w.admin, s.id, { systeme: w.A }, 'tous').cree, false);
  assert.ok(vu(w, w.ua, true)); assert.ok(vu(w, w.ua, false));
  assert.match(await w.lire(w.mj1, w.ua, 'Zeta'), /Corps de Zeta/);
  assert.match(await w.lire(w.jo1, w.ua, 'Zeta'), /Corps de Zeta/);
  assert.ok(!vu(w, w.ub, true)); assert.ok(!vu(w, w.uc, true));
  assert.doesNotMatch(await w.lire(w.mj2, w.ub, 'Zeta'), /Corps de Zeta/);
  assert.doesNotMatch(await w.lire(w.mj3, w.uc, 'Zeta'), /Corps de Zeta/);
  // UC rattaché à A : apparaît ; vers B : disparaît ; détaché : disparaît
  w.rattacherSysteme(w.db, w.mj3, w.uc, w.A);
  assert.ok(vu(w, w.uc, true));
  w.rattacherSysteme(w.db, w.mj3, w.uc, w.B);
  assert.ok(!vu(w, w.uc, true));
  w.rattacherSysteme(w.db, w.mj1, w.ua, w.B);
  assert.ok(!vu(w, w.ua, true)); assert.ok(!vu(w, w.ua, false));
  w.el.importerElement(w.db, w.admin, s.id, { systeme: w.B }, 'tous');
  assert.ok(vu(w, w.ua, false));
  w.rattacherSysteme(w.db, w.mj1, w.ua, null);
  assert.ok(!vu(w, w.ua, true));
  assert.equal(w.db.prepare('SELECT COUNT(*) n FROM elements_agentiques_imports').get()!.n, 2);
});

test('mj seul dans A : pas pour le joueur ; plus large entre univers et système, dans les deux sens', async () => {
  const w = await monde();
  const s = w.el.ajouterElement(w.db, w.admin, { sorte: 'skill', contenu: '---\nname: Zeta\ndescription: D\n---\nCorps de Zeta' });
  w.el.importerElement(w.db, w.admin, s.id, { systeme: w.A }, 'mj');
  assert.ok(vu(w, w.ua, true)); assert.ok(!vu(w, w.ua, false));
  assert.equal(await w.lire(w.jo1, w.ua, 'Zeta'), 'absent');
  w.el.importerElement(w.db, w.admin, s.id, w.ua, 'tous');
  assert.ok(vu(w, w.ua, false));
  // inverse : système tous, univers mj
  w.el.importerElement(w.db, w.admin, s.id, { systeme: w.A }, 'tous');
  w.el.importerElement(w.db, w.admin, s.id, w.ua, 'mj');
  assert.ok(vu(w, w.ua, false));
  // retirer le système : l'import mj d'univers reste, joueur ne voit plus
  w.el.retirerImport(w.db, s.id, { systeme: w.A });
  assert.ok(!vu(w, w.ua, false)); assert.ok(vu(w, w.ua, true));
});

test('refus : système inconnu, import absent, global, livré (livré d’abord)', async () => {
  const w = await monde();
  const s = w.el.ajouterElement(w.db, w.admin, { sorte: 'skill', contenu: '---\nname: Zeta\ndescription: D\n---\nC' });
  assert.equal(code(() => w.el.importerElement(w.db, w.admin, s.id, { systeme: 9999 }, 'tous')), 'introuvable/introuvable');
  assert.equal(code(() => w.el.importerElement(w.db, w.admin, s.id, { systeme: 0 }, 'tous')), 'introuvable/introuvable');
  assert.equal(code(() => w.el.importerElement(w.db, w.admin, '99999', { systeme: w.A }, 'tous')), 'introuvable/introuvable');
  assert.equal(code(() => w.el.retirerImport(w.db, s.id, { systeme: w.A })), 'introuvable/introuvable');
  assert.equal(code(() => w.el.retirerImport(w.db, s.id, { systeme: 9999 })), 'introuvable/introuvable');
  assert.equal(code(() => w.el.importerElement(w.db, w.admin, s.id, { systeme: w.A }, 'x' as never)), 'invalide/visibilite_invalide');
  const g = w.el.ajouterElement(w.db, w.admin, { sorte: 'instruction', nom: 'Ton', contenu: 'x', global: true });
  assert.equal(code(() => w.el.importerElement(w.db, w.admin, g.id, { systeme: w.A }, 'tous')), 'conflit/element_global');
  assert.match(code(() => w.el.importerElement(w.db, w.admin, 'livre:base', { systeme: 9999 }, 'tous')), /element_livre/);
  assert.match(code(() => w.el.importerElement(w.db, w.admin, 'livre:base', { systeme: w.A }, 'tous')), /element_livre/);
  assert.match(code(() => w.el.retirerImport(w.db, 'livre:base', { systeme: w.A })), /element_livre/);
});

test('chip : nbUnivers ; ouEstActif nomme le système ; cascade à la suppression de la ligne', async () => {
  const w = await monde();
  const s = w.el.ajouterElement(w.db, w.admin, { sorte: 'skill', contenu: '---\nname: Zeta\ndescription: D\n---\nC' });
  const autre = w.el.ajouterElement(w.db, w.admin, { sorte: 'skill', contenu: '---\nname: Autre\ndescription: D\n---\nC' });
  w.rattacherSysteme(w.db, w.mj3, w.uc, w.A);
  w.el.importerElement(w.db, w.admin, s.id, { systeme: w.A }, 'mj');
  w.el.importerElement(w.db, w.admin, s.id, { systeme: w.B }, 'tous');
  w.el.importerElement(w.db, w.admin, s.id, w.ub, 'tous');
  w.el.importerElement(w.db, w.admin, autre.id, { systeme: w.A }, 'tous');
  assert.deepEqual(w.el.importsSysteme(w.db, s.id), [
    { systeme: { id: w.A, nom: 'Sys A', nbUnivers: 2 }, visibilite: 'mj' },
    { systeme: { id: w.B, nom: 'Sys B', nbUnivers: 1 }, visibilite: 'tous' },
  ]);
  assert.equal(code(() => w.el.importsSysteme(w.db, '99999')), 'introuvable/introuvable');
  const lv = w.el.elementsLivres()[0]!;
  const ou = w.el.ouEstActif(w.db, { ...lv, ajoute: { id: Number(s.id), global: false } });
  assert.match(ou, /Sys A/);
  const fiches = w.db.prepare('SELECT COUNT(*) n FROM fiches').get()!.n;
  const sections = w.db.prepare('SELECT COUNT(*) n FROM sections').get()!.n;
  assert.equal(w.db.pragma('foreign_keys', { simple: true }), 1);
  // a system created by the service owns a system-space universe: the cascade is proved on a bare row (as `main` has it)
  const C = Number(w.db.prepare("INSERT INTO systemes_jeu (nom, cree_le) VALUES ('Sys C', '2026-01-01')").run().lastInsertRowid);
  w.el.importerElement(w.db, w.admin, s.id, { systeme: C }, 'tous');
  w.el.importerElement(w.db, w.admin, autre.id, { systeme: C }, 'tous');
  w.el.importerElement(w.db, w.admin, autre.id, w.ub, 'tous');
  w.db.prepare('DELETE FROM systemes_jeu WHERE id = ?').run(C);
  assert.deepEqual(w.el.importsSysteme(w.db, s.id).map((i) => i.systeme.id), [w.A, w.B]);
  assert.equal(w.el.importsSysteme(w.db, autre.id).length, 1);
  assert.equal(w.el.importsUnivers(w.db, autre.id).length, 1);
  assert.equal(w.el.importsUnivers(w.db, s.id).length, 1);
  assert.equal(w.el.lireElementAjoute(w.db, s.id).nom, 'Zeta');
  assert.equal(w.el.lireElementAjoute(w.db, autre.id).nom, 'Autre');
  assert.equal(w.db.prepare('SELECT COUNT(*) n FROM fiches').get()!.n, fiches);
  assert.equal(w.db.prepare('SELECT COUNT(*) n FROM sections').get()!.n, sections);
});
