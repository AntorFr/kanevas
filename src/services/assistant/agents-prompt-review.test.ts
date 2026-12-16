// Review tests of the agents block of the system text (B-145, AD-agents-1, AD-agentique-3/9), black box through the service.
//
// TEST PLAN
//   mj + joueur : agent « tous » and agent « mj » → GM lists both (name — description), player only the first
//   tri         : by name without regard to case (« beta » between « Alpha » and « Zorro »), after the skills block
//   absence     : no active agent → no « Agents disponibles » heading; only a GM-only agent → absent for a player
//   fuites      : no body, no `outils` in any text, player or GM
//   inchangé    : skills block and `base` byte for byte with or without agents
import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';

async function monde() {
  const { openDb, migrate } = await import('../../db/db.js');
  const { assurerCompte } = await import('../comptes.js');
  const { creerUnivers } = await import('../univers.js');
  const el = await import('./elements.js');
  const { INSTRUCTION_SYSTEME } = await import('./instruction.js');
  const db = openDb(':memory:');
  migrate(db);
  const admin = assurerCompte(db, 'admin').id;
  const u = creerUnivers(db, assurerCompte(db, 'mj').id, { nom: 'Un' }).id;
  const vide = creerUnivers(db, assurerCompte(db, 'mj2').id, { nom: 'Vide' }).id;
  const agent = (nom: string, vis: 'tous' | 'mj' | null, outils: string[] = ['chercher']) => {
    const a = el.ajouterElement(db, admin, { sorte: 'agent', nom, description: `Desc ${nom}`, contenu: `CORPS-SECRET-${nom}`, outils });
    if (vis) el.importerElement(db, admin, a.id, u, vis);
    return a;
  };
  return { db, el, admin, u, vide, agent, INSTRUCTION_SYSTEME, comp: el.compositionAssistant };
}

test('MJ liste les deux agents, joueur seulement celui « pour tous » ; ni corps ni outils', async () => {
  const w = await monde();
  w.agent('Pub', 'tous', ['lire_fiche_secrete']);
  w.agent('Secret', 'mj', ['outil_mj_only']);
  const mj = w.comp(w.db, w.u, { mj: true });
  const jo = w.comp(w.db, w.u, { mj: false });
  assert.equal(mj, `${w.INSTRUCTION_SYSTEME}\n\nAgents disponibles\n- Pub — Desc Pub\n- Secret — Desc Secret`);
  assert.equal(jo, `${w.INSTRUCTION_SYSTEME}\n\nAgents disponibles\n- Pub — Desc Pub`);
  for (const t of [mj, jo]) {
    assert.equal(t.includes('CORPS-SECRET'), false);
    assert.equal(t.includes('lire_fiche_secrete'), false);
    assert.equal(t.includes('outil_mj_only'), false);
  }
  assert.equal(jo.includes('Secret'), false);
  assert.equal(jo.includes('Desc Secret'), false);
});

test('tri par nom sans tenir compte de la casse', async () => {
  const w = await monde();
  w.agent('zorro', 'tous');
  w.agent('Beta', 'tous');
  w.agent('alpha', 'tous');
  w.agent('Étienne', 'tous');
  const t = w.comp(w.db, w.u, { mj: true });
  const i = (s: string) => t.indexOf(`- ${s} — `);
  assert.ok(i('alpha') > 0 && i('alpha') < i('Beta') && i('Beta') < i('Étienne') && i('Étienne') < i('zorro'), t);
});

test('sans agent actif : ni bloc ni titre ; agent non importé ou mj seul pour un joueur : absent', async () => {
  const w = await monde();
  assert.equal(w.comp(w.db, w.u, { mj: true }), w.INSTRUCTION_SYSTEME);
  w.agent('Seul', null); // not global, not imported
  assert.equal(w.comp(w.db, w.u, { mj: true }), w.INSTRUCTION_SYSTEME);
  const mjSeul = w.agent('Cache', 'mj');
  assert.equal(w.comp(w.db, w.u, { mj: false }), w.INSTRUCTION_SYSTEME);
  assert.equal(w.comp(w.db, w.u, { mj: false }).includes('Agents disponibles'), false);
  assert.match(w.comp(w.db, w.u, { mj: true }), /Agents disponibles\n- Cache — Desc Cache$/);
  // imported in another universe only: the empty one sees nothing
  assert.equal(w.comp(w.db, w.vide, { mj: true }), w.INSTRUCTION_SYSTEME);
  w.el.retirerElement(w.db, mjSeul.id);
  assert.equal(w.comp(w.db, w.u, { mj: true }), w.INSTRUCTION_SYSTEME);
});

test('agent global : listé pour le joueur dans tout univers', async () => {
  const w = await monde();
  w.el.ajouterElement(w.db, w.admin, { sorte: 'agent', nom: 'Partout', description: 'D', contenu: 'C', global: true });
  assert.equal(w.comp(w.db, w.vide, { mj: false }), `${w.INSTRUCTION_SYSTEME}\n\nAgents disponibles\n- Partout — D`);
});

test('le bloc des skills et la base sont inchangés à l’octet ; les agents viennent après les skills', async () => {
  const w = await monde();
  const s = w.el.ajouterElement(w.db, w.admin, { sorte: 'skill', nom: 'Trajet', description: 'Calcule', contenu: 'CORPS-SKILL', global: true });
  w.el.ajouterElement(w.db, w.admin, { sorte: 'instruction', nom: 'Ton', contenu: 'Sois bref', global: true });
  const avant = w.comp(w.db, w.u, { mj: true });
  assert.equal(avant, `${w.INSTRUCTION_SYSTEME}\n\nInstructions\n- Ton : Sois bref\n\nSkills disponibles\n- ${s.nom} — Calcule`);
  w.agent('Pub', 'tous');
  const apres = w.comp(w.db, w.u, { mj: true });
  assert.equal(apres, `${avant}\n\nAgents disponibles\n- Pub — Desc Pub`);
  assert.ok(apres.startsWith(w.INSTRUCTION_SYSTEME));
});
