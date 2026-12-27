// Review tests of the service's exit criterion (B-141..B-148, AD-ajout-1 to 5), black box through the service.
import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';

async function monde() {
  const { poserModules } = await import('../../outils/registre.js');
  const { swn } = await import('../../outils/swn/index.js');
  poserModules([swn]);
  const { openDb, migrate } = await import('../../db/db.js');
  const { assurerCompte } = await import('../comptes.js');
  const { creerUnivers } = await import('../univers.js');
  const { ajouterMembreNoyau } = await import('../membres.js');
  const { catalogueDe } = await import('./catalogue.js');
  const el = await import('./elements.js');
  const db = openDb(':memory:');
  migrate(db);
  const admin = assurerCompte(db, 'admin').id;
  const mj1 = assurerCompte(db, 'mj1').id;
  const mj2 = assurerCompte(db, 'mj2').id;
  const mj3 = assurerCompte(db, 'mj3').id;
  const jo1 = assurerCompte(db, 'jo1').id;
  const u1 = creerUnivers(db, mj1, { nom: 'Un' }).id;
  const u2 = creerUnivers(db, mj2, { nom: 'Deux' }).id;
  const u3 = creerUnivers(db, mj3, { nom: 'Trois' }).id;
  ajouterMembreNoyau(db, u1, 'jo1', 'joueur');
  const lire = async (compte: number, u: number, nom: string) => {
    const c = catalogueDe(db, compte, u);
    const o = c.outils.find((x) => x.nom === 'lire_skill');
    if (!o) return 'absent';
    try { return JSON.stringify(await o.executer({ nom })); } catch (e) { return `err:${(e as Error).message}`; }
  };
  return { db, el, admin, mj1, mj2, mj3, jo1, u1, u2, u3, lire, comp: el.compositionAssistant };
}
const skill = (nom: string) => `---\nname: ${nom}\ndescription: Desc ${nom}\n---\nCorps de ${nom}`;
const code = (f: () => unknown) => {
  try { f(); } catch (e) { const x = e as { code?: string; detail?: string }; return `${x.code}/${x.detail}`; }
  return 'aucune erreur';
};

test('non global : nulle part ; importé tous dans deux univers puis mj seul dans un', async () => {
  const w = await monde();
  const s = w.el.ajouterElement(w.db, w.admin, { sorte: 'skill', contenu: skill('Zeta') });
  w.el.ajouterElement(w.db, w.admin, { sorte: 'skill', contenu: skill('Pub'), global: true });
  assert.equal(s.nom, 'Zeta'); assert.equal(s.description, 'Desc Zeta'); assert.equal(s.contenu, 'Corps de Zeta'); assert.equal(s.version, 1);
  const el = w.el.elementsLivres()[0]!;
  assert.equal(w.el.ouEstActif(w.db, { ...el, ajoute: { id: Number(s.id), global: false } }), 'Nulle part');
  for (const [c, u] of [[w.mj1, w.u1], [w.mj2, w.u2], [w.mj3, w.u3]] as const) assert.match(w.comp(w.db, u, { mj: true }), /^((?!Zeta)[\s\S])*$/);
  assert.equal(w.el.importerElement(w.db, w.admin, s.id, w.u1, 'tous').cree, true);
  assert.equal(w.el.importerElement(w.db, w.admin, s.id, w.u2, 'tous').cree, true);
  assert.match(w.comp(w.db, w.u1, { mj: true }), /- Zeta — Desc Zeta/);
  assert.match(w.comp(w.db, w.u2, { mj: true }), /- Zeta — Desc Zeta/);
  assert.doesNotMatch(w.comp(w.db, w.u3, { mj: true }), /Zeta/);
  assert.match(await w.lire(w.mj1, w.u1, 'Zeta'), /Corps de Zeta/);
  assert.match(await w.lire(w.jo1, w.u1, 'Zeta'), /Corps de Zeta/);
  assert.match(await w.lire(w.mj2, w.u2, 'Zeta'), /Corps de Zeta/);
  assert.doesNotMatch(await w.lire(w.mj3, w.u3, 'Zeta'), /Corps de Zeta/);
  // réimport mj seul
  assert.equal(w.el.importerElement(w.db, w.admin, s.id, w.u1, 'mj').cree, false);
  assert.doesNotMatch(w.comp(w.db, w.u1, { mj: false }), /Zeta/);
  assert.match(w.comp(w.db, w.u1, { mj: true }), /Zeta/);
  assert.match(await w.lire(w.jo1, w.u1, 'Zeta'), /Introuvable\./);
  assert.match(await w.lire(w.mj1, w.u1, 'Zeta'), /Corps de Zeta/);
  assert.match(w.comp(w.db, w.u2, { mj: false }), /Zeta/);
  assert.equal(w.el.ouEstActif(w.db, { ...el, ajoute: { id: Number(s.id), global: false } }), 'Deux, Un');
});

test('global : actif partout, après base ; import refusé ; global avec imports refusé', async () => {
  const w = await monde();
  const g = w.el.ajouterElement(w.db, w.admin, { sorte: 'instruction', nom: 'Ton', contenu: 'Sois bref', global: true });
  const actifs = w.el.elementsActifs(w.db, w.u3, { mj: false });
  assert.equal(actifs[0]!.cle, 'base');
  assert.ok(actifs.some((e) => e.nom === 'Ton'));
  assert.ok(actifs.findIndex((e) => e.nom === 'Ton') > 0);
  assert.equal(w.el.ouEstActif(w.db, actifs.find((e) => e.nom === 'Ton')!), 'Partout');
  assert.equal(code(() => w.el.importerElement(w.db, w.admin, g.id, w.u1, 'tous')), 'conflit/element_global');
  const n = w.el.ajouterElement(w.db, w.admin, { sorte: 'instruction', nom: 'Autre', contenu: 'x' });
  w.el.importerElement(w.db, w.admin, n.id, w.u1, 'tous');
  assert.equal(code(() => w.el.modifierElement(w.db, w.admin, n.id, { version: 1, global: true })), 'conflit/imports_existants');
  assert.equal(w.el.lireElementAjoute(w.db, n.id).global, false);
});

test('refus : version, nom pris, contenu invalide, livré, introuvable', async () => {
  const w = await monde();
  const a = w.el.ajouterElement(w.db, w.admin, { sorte: 'skill', contenu: skill('Alpha') });
  assert.equal(code(() => w.el.modifierElement(w.db, w.admin, a.id, { version: 7, contenu: 'y' })), 'conflit/element_modifie');
  const m = w.el.modifierElement(w.db, w.admin, a.id, { version: 1, contenu: 'Nouveau' });
  assert.equal(m.version, 2);
  assert.equal(code(() => w.el.modifierElement(w.db, w.admin, a.id, { version: 1, contenu: 'z' })), 'conflit/element_modifie');
  // nul : version inchangée
  assert.equal(w.el.modifierElement(w.db, w.admin, a.id, { version: 2, contenu: 'Nouveau' }).version, 2);
  assert.equal(code(() => w.el.ajouterElement(w.db, w.admin, { sorte: 'skill', contenu: skill('ALPHA') })), 'conflit/nom_pris');
  assert.equal(code(() => w.el.ajouterElement(w.db, w.admin, { sorte: 'instruction', nom: 'instruction de BASE', contenu: 'x' })), 'conflit/nom_pris');
  const b = w.el.ajouterElement(w.db, w.admin, { sorte: 'skill', contenu: skill('Beta') });
  assert.equal(code(() => w.el.modifierElement(w.db, w.admin, b.id, { version: 1, nom: 'alpha' })), 'conflit/nom_pris');
  assert.equal(code(() => w.el.modifierElement(w.db, w.admin, b.id, { version: 1, nom: 'trajet DANS la galaxie' })), 'conflit/nom_pris');
  assert.equal(code(() => w.el.ajouterElement(w.db, w.admin, { sorte: 'instruction', nom: 'V', contenu: '   ' })), 'invalide/contenu_invalide');
  assert.equal(code(() => w.el.ajouterElement(w.db, w.admin, { sorte: 'skill', contenu: '---\ndescription: d\n---\ncorps' })), 'invalide/contenu_invalide');
  assert.equal(code(() => w.el.ajouterElement(w.db, w.admin, { sorte: 'skill', contenu: '---\nname: N\n---\ncorps' })), 'invalide/contenu_invalide');
  assert.equal(code(() => w.el.ajouterElement(w.db, w.admin, { sorte: 'instruction', nom: 'I2', contenu: 'x', outils: ['a'] })), 'invalide/contenu_invalide');
  assert.equal(code(() => w.el.ajouterElement(w.db, w.admin, { sorte: 'skill', nom: 'S2', description: 'd', contenu: 'x', outils: [] })), 'invalide/contenu_invalide');
  assert.equal(code(() => w.el.ajouterElement(w.db, w.admin, { sorte: 'agent', nom: 'Ag', description: 'd', contenu: 'x', outils: ['Bad-Name'] })), 'invalide/contenu_invalide');
  const ag = w.el.ajouterElement(w.db, w.admin, { sorte: 'agent', nom: 'Ag', description: 'd', contenu: 'x', outils: ['lire_fiche'] });
  assert.deepEqual(w.el.lireElementAjoute(w.db, ag.id).outils, ['lire_fiche']);
  assert.equal(code(() => w.el.modifierElement(w.db, w.admin, 'livre:base', { version: 1 })), 'refuse/element_livre');
  assert.equal(code(() => w.el.retirerElement(w.db, 'livre:base')), 'refuse/element_livre');
  assert.equal(code(() => w.el.importerElement(w.db, w.admin, 'livre:base', w.u1, 'tous')), 'refuse/element_livre');
  assert.equal(code(() => w.el.retirerElement(w.db, '9999')), 'introuvable/introuvable');
  assert.equal(code(() => w.el.importerElement(w.db, w.admin, b.id, 9999, 'tous')), 'introuvable/introuvable');
  assert.equal(code(() => w.el.retirerImport(w.db, b.id, w.u1)), 'introuvable/introuvable');
});

test('valeur donnée l’emporte, en-tête non stocké ; retrait emporte les imports sans toucher fiches', async () => {
  const w = await monde();
  const s = w.el.ajouterElement(w.db, w.admin, { sorte: 'skill', nom: 'Donné', description: 'Dd', contenu: skill('Entete') });
  assert.equal(s.nom, 'Donné'); assert.equal(s.description, 'Dd');
  assert.ok(!s.contenu.includes('---') && !s.contenu.includes('name:'));
  w.el.importerElement(w.db, w.admin, s.id, w.u1, 'tous');
  const fiches = () => JSON.stringify([w.db.prepare('SELECT * FROM fiches').all(), w.db.prepare('SELECT * FROM sections').all()]);
  const avant = fiches();
  w.el.retirerElement(w.db, s.id);
  assert.equal((w.db.prepare('SELECT COUNT(*) n FROM elements_agentiques_imports').get() as { n: number }).n, 0);
  assert.equal(fiches(), avant);
  assert.doesNotMatch(w.comp(w.db, w.u1, { mj: true }), /Donné/);
});
