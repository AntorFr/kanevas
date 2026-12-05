// Review tests of `demander_a_agent` and the nested turn (B-145, AD-agents-2 to 4, AD-agentique-9), through the service.
//
// TEST PLAN
//   mj feliciter  : outil rend la réponse ; le tour imbriqué reçoit creer_fiche ; système = base + corps ; historique vide ; message = demande
//   filtre        : outil listé que le MJ n'a pas absent ; ni lire_skill ni demander_a_agent ; ordre de l'appelant ; casse du nom
//   joueur        : agent « mj » → Introuvable. comme nom inconnu / skill ; outil absent si seuls des agents mj ; présent sinon
//   mcp           : jamais demander_a_agent ; sans lanceur : absent
//   échecs        : transport qui échoue (jeton cité), échéance → message fixe, rien écrit
//   événements    : écriture par l'agent → evenements de repondre ; résultat externe sans `evenements`
import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';

async function monde() {
  const { openDb, migrate } = await import('../../db/db.js');
  const { assurerCompte } = await import('../comptes.js');
  const { creerUnivers } = await import('../univers.js');
  const { ajouterMembre } = await import('../membres.js');
  const el = await import('./elements.js');
  const { catalogueDe } = await import('./catalogue.js');
  const { repondre } = await import('./repondre.js');
  const { demanderAgent } = await import('./agents.js');
  const { INSTRUCTION_SYSTEME } = await import('./instruction.js');
  const db = openDb(':memory:');
  migrate(db);
  const admin = assurerCompte(db, 'admin').id;
  const mj = assurerCompte(db, 'mj').id;
  const joueur = assurerCompte(db, 'joueur').id;
  const u = creerUnivers(db, mj, { nom: 'Un' }).id;
  ajouterMembre(db, mj, u, 'joueur', 'joueur');
  const agent = (nom: string, vis: 'tous' | 'mj', outils: string[] | null, contenu = `CORPS-${nom}`) => {
    const a = el.ajouterElement(db, admin, { sorte: 'agent', nom, description: `D ${nom}`, contenu, outils });
    el.importerElement(db, admin, a.id, u, vis);
    return a;
  };
  const nb = () => (db.prepare('SELECT count(*) n FROM fiches').get() as { n: number }).n;
  // A transport that records what it receives and runs a script with the tools.
  const vus: any[] = [];
  const transport = (script: (d: any, n: number) => Promise<string>) => ({
    nom: 'test',
    async repondre(d: any) {
      vus.push(d);
      return script(d, vus.length);
    },
  });
  const outilDe = (compteId: number, opts: any = {}) => {
    const cat = catalogueDe(db, compteId, u, { porte: 'assistant', ...opts });
    return cat.outils;
  };
  return { db, el, admin, mj, joueur, u, agent, nb, vus, transport, outilDe, catalogueDe, repondre, demanderAgent, INSTRUCTION_SYSTEME };
}

const ctx = (w: any, compteId: number, mj: boolean) => ({ compteId, universId: w.u, audience: { mj } });
const noms = (o: { nom: string }[]) => o.map((x) => x.nom);

test('MJ : demander_a_agent rend la réponse ; tour imbriqué = base + corps, historique vide, message = demande, creer_fiche reçu', async () => {
  const w = await monde();
  w.agent('Chef', 'tous', ['chercher', 'creer_fiche']);
  const t = w.transport(async () => 'Réponse agent');
  const r = await w.demanderAgent(w.db, ctx(w, w.mj, true), 'Chef', 'fais ceci', { transport: t });
  assert.deepEqual(r, { ok: true, donnees: { reponse: 'Réponse agent' }, evenements: [] });
  assert.equal(w.vus.length, 1);
  const d = w.vus[0];
  assert.equal(d.systeme, `${w.INSTRUCTION_SYSTEME}\n\nCORPS-Chef`);
  assert.deepEqual(d.historique, []);
  assert.equal(d.message, 'fais ceci');
  assert.ok(noms(d.outils).includes('creer_fiche'));
  assert.ok(noms(d.outils).includes('chercher'));
});

test("filtre : sous-ensemble du catalogue de l'appelant, sans lire_skill ni demander_a_agent, nom insensible à la casse", async () => {
  const w = await monde();
  const tout = noms(w.outilDe(w.mj));
  w.agent('Large', 'tous', [...tout, 'demander_a_agent', 'lire_skill', 'outil_inconnu']);
  const t = w.transport(async () => 'ok');
  await w.demanderAgent(w.db, ctx(w, w.mj, true), 'lArGe', 'x', { transport: t });
  const recu = noms(w.vus[0].outils);
  assert.deepEqual(recu, tout.filter((n) => n !== 'lire_skill' && n !== 'demander_a_agent'));
  assert.equal(recu.includes('outil_inconnu'), false);
});

test('filtre : un agent sans outils (null ou vide) n\'a aucun outil ; outil non listé absent', async () => {
  const w = await monde();
  w.agent('Nul', 'tous', null);
  w.agent('Vide', 'tous', []);
  w.agent('Un', 'tous', ['chercher']);
  const t = w.transport(async () => 'ok');
  for (const n of ['Nul', 'Vide']) await w.demanderAgent(w.db, ctx(w, w.mj, true), n, 'x', { transport: t });
  await w.demanderAgent(w.db, ctx(w, w.mj, true), 'Un', 'x', { transport: t });
  assert.deepEqual(noms(w.vus[0].outils), []);
  assert.deepEqual(noms(w.vus[1].outils), []);
  assert.deepEqual(noms(w.vus[2].outils), ['chercher']);
});

test("filtre : un outil que le joueur n'a pas (creer_fiche) n'est pas dans le tour imbriqué d'un joueur", async () => {
  const w = await monde();
  w.agent('Chef', 'tous', ['chercher', 'creer_fiche']);
  assert.equal(noms(w.outilDe(w.joueur)).includes('creer_fiche'), false);
  const t = w.transport(async () => 'ok');
  await w.demanderAgent(w.db, ctx(w, w.joueur, false), 'Chef', 'x', { transport: t });
  assert.deepEqual(noms(w.vus[0].outils), ['chercher']);
});

test('joueur : agent « mj », nom inconnu et nom de skill répondent le même « Introuvable. » sans appeler le transport', async () => {
  const w = await monde();
  w.agent('Secret', 'mj', ['chercher']);
  const s = w.el.ajouterElement(w.db, w.admin, { sorte: 'skill', contenu: '---\nname: Savoir\ndescription: d\n---\ncorps' });
  w.el.importerElement(w.db, w.admin, s.id, w.u, 'tous');
  const t = w.transport(async () => 'ok');
  for (const n of ['Secret', 'Inconnu', 'Savoir']) {
    const r = await w.demanderAgent(w.db, ctx(w, w.joueur, false), n, 'x', { transport: t });
    assert.deepEqual(r, { ok: false, erreur: 'Introuvable.' }, n);
  }
  assert.equal(w.vus.length, 0);
  // the GM does reach the GM-only agent, but a skill's name stays unknown
  assert.equal((await w.demanderAgent(w.db, ctx(w, w.mj, true), 'Secret', 'x', { transport: t })).ok, true);
  assert.deepEqual(await w.demanderAgent(w.db, ctx(w, w.mj, true), 'Savoir', 'x', { transport: t }), { ok: false, erreur: 'Introuvable.' });
});

test("joueur : l'outil par la porte (repondre) répond Introuvable. pour un agent mj, et est absent si seuls des agents mj existent", async () => {
  const w = await monde();
  w.agent('Secret', 'mj', ['chercher']);
  const lanceur = async () => ({ ok: true as const, donnees: 1 });
  assert.equal(noms(w.outilDe(w.joueur, { agent: lanceur })).includes('demander_a_agent'), false);
  assert.equal(noms(w.outilDe(w.mj, { agent: lanceur })).includes('demander_a_agent'), true);
  w.agent('Public', 'tous', ['chercher']);
  assert.equal(noms(w.outilDe(w.joueur, { agent: lanceur })).includes('demander_a_agent'), true);
  // played through repondre as a player
  let rendu: any;
  const t = w.transport(async (d) => {
    const o = d.outils.find((x: any) => x.nom === 'demander_a_agent');
    rendu = await o.executer({ nom: 'Secret', demande: 'x' });
    return 'fin';
  });
  await w.repondre(w.db, w.joueur, w.u, 'salut', [], { transport: t, config: { KANEVAS_STUB: '1' } as any });
  assert.deepEqual(rendu, { ok: false, erreur: 'Introuvable.' });
  assert.equal(w.vus.length, 1); // the outer turn only
});

test('sans lanceur ou porte MCP : jamais demander_a_agent', async () => {
  const w = await monde();
  w.agent('Chef', 'tous', ['chercher']);
  const lanceur = async () => ({ ok: true as const, donnees: 1 });
  assert.equal(noms(w.outilDe(w.mj)).includes('demander_a_agent'), false);
  const mcp = w.catalogueDe(w.db, w.mj, w.u, { porte: 'mcp', agent: lanceur } as any);
  assert.equal(noms(mcp.outils).includes('demander_a_agent'), false);
});

test('outil : paramètres invalides refusés, lanceur non appelé', async () => {
  const w = await monde();
  w.agent('Chef', 'tous', ['chercher']);
  let appels = 0;
  const o = w.outilDe(w.mj, { agent: async () => (appels++, { ok: true as const, donnees: 1 }) }).find((x) => x.nom === 'demander_a_agent')!;
  for (const a of [{}, { nom: 'Chef' }, { nom: '', demande: 'x' }, { nom: 'Chef', demande: '' }, { nom: 'Chef', demande: 'x'.repeat(2001) }, { nom: 'Chef', demande: 'x', extra: 1 }]) {
    const r: any = await o.executer(a as any);
    assert.equal(r.ok, false, JSON.stringify(a).slice(0, 40));
  }
  assert.equal(appels, 0);
});

test("échec du transport dont l'erreur cite un jeton : message fixe, ni cause ni jeton, rien écrit", async () => {
  const w = await monde();
  w.agent('Chef', 'tous', ['chercher', 'creer_fiche']);
  const avant = w.nb();
  const t = w.transport(async () => {
    throw new Error('boom sk-ant-oat01-SECRETJETON');
  });
  const r = await w.demanderAgent(w.db, ctx(w, w.mj, true), 'Chef', 'x', { transport: t });
  assert.deepEqual(r, { ok: false, erreur: "L'agent n'a pas répondu." });
  assert.equal(JSON.stringify(r).includes('SECRETJETON'), false);
  assert.equal(w.nb(), avant);
});

test('échéance dépassée (delaiAgentMs abaissé) : message fixe, le moteur est interrompu', async () => {
  const w = await monde();
  w.agent('Chef', 'tous', ['chercher']);
  let abort: AbortController | undefined;
  const t = w.transport((d) => {
    abort = d.abort;
    return new Promise<string>(() => {});
  });
  const r = await w.demanderAgent(w.db, ctx(w, w.mj, true), 'Chef', 'x', { transport: t, delaiAgentMs: 30 });
  assert.deepEqual(r, { ok: false, erreur: "L'agent n'a pas répondu." });
  assert.equal(abort!.signal.aborted, true);
});

test("signal externe déjà interrompu : le tour imbriqué n'aboutit pas à un succès silencieux", async () => {
  const w = await monde();
  w.agent('Chef', 'tous', ['chercher']);
  const c = new AbortController();
  c.abort();
  const t = w.transport((d) => new Promise<string>((_, rej) => d.abort.signal.addEventListener('abort', () => rej(new Error('abort')))));
  const r = await w.demanderAgent(w.db, ctx(w, w.mj, true), 'Chef', 'x', { transport: t, signal: c.signal, delaiAgentMs: 5000 });
  assert.deepEqual(r, { ok: false, erreur: "L'agent n'a pas répondu." });
});

test("un agent imbriqué qui écrit une fiche : l'événement est dans les evenements de repondre, pas dans le résultat de l'outil", async () => {
  const w = await monde();
  w.agent('Chef', 'tous', ['creer_fiche']);
  const avant = w.nb();
  let rendu: any;
  const t = w.transport(async (d, n) => {
    if (n === 1) {
      rendu = await d.outils.find((x: any) => x.nom === 'demander_a_agent').executer({ nom: 'Chef', demande: 'crée' });
      return 'fini';
    }
    const r = await d.outils.find((x: any) => x.nom === 'creer_fiche').executer({ type: 'aventure', titre: 'Campagne Z', sousType: 'Campagne' });
    assert.equal(r.ok, true);
    assert.equal('evenements' in r, false);
    return 'créée';
  });
  const rep = await w.repondre(w.db, w.mj, w.u, 'go', [], { transport: t, config: { KANEVAS_STUB: '1' } as any });
  assert.equal(w.nb(), avant + 1);
  assert.equal(rep.reponse, 'fini');
  assert.equal(rep.evenements.length, 1);
  assert.equal(rep.evenements[0]!.type, 'fiche_creee');
  assert.equal('evenements' in rendu, false);
  assert.deepEqual(rendu.donnees, { reponse: 'créée' });
});

test("l'échec du tour imbriqué après une écriture : l'écriture reste, aucun événement n'est rendu pour elle", async () => {
  const w = await monde();
  w.agent('Chef', 'tous', ['creer_fiche']);
  const avant = w.nb();
  let rendu: any;
  const t = w.transport(async (d, n) => {
    if (n === 1) {
      rendu = await d.outils.find((x: any) => x.nom === 'demander_a_agent').executer({ nom: 'Chef', demande: 'crée' });
      return 'fini';
    }
    await d.outils.find((x: any) => x.nom === 'creer_fiche').executer({ type: 'aventure', titre: 'Z', sousType: 'Campagne' });
    throw new Error('sk-ant-oat01-TOKEN');
  });
  const rep = await w.repondre(w.db, w.mj, w.u, 'go', [], { transport: t, config: { KANEVAS_STUB: '1' } as any });
  assert.deepEqual(rendu, { ok: false, erreur: "L'agent n'a pas répondu." });
  assert.equal(w.nb(), avant + 1);
  assert.deepEqual(rep.evenements, []);
});

test("le nombre d'événements externes et imbriqués s'additionne dans l'ordre", async () => {
  const w = await monde();
  w.agent('Chef', 'tous', ['creer_fiche']);
  const t = w.transport(async (d, n) => {
    const outil = (nom: string) => d.outils.find((x: any) => x.nom === nom);
    if (n === 1) {
      await outil('creer_fiche').executer({ type: 'aventure', titre: 'Avant', sousType: 'Campagne' });
      await outil('demander_a_agent').executer({ nom: 'Chef', demande: 'x' });
      await outil('creer_fiche').executer({ type: 'aventure', titre: 'Après', sousType: 'Campagne' });
      return 'fini';
    }
    await outil('creer_fiche').executer({ type: 'aventure', titre: 'Dedans', sousType: 'Campagne' });
    return 'ok';
  });
  const rep = await w.repondre(w.db, w.mj, w.u, 'go', [], { transport: t, config: { KANEVAS_STUB: '1' } as any });
  assert.deepEqual(rep.evenements.map((e: any) => e.libelle), ['Fiche « Avant » créée', 'Fiche « Dedans » créée', 'Fiche « Après » créée']);
});

test("l'échéance externe ne compte pas le temps du tour imbriqué (outil horsDelai)", async () => {
  const w = await monde();
  w.agent('Chef', 'tous', ['chercher']);
  const t = w.transport(async (d, n) => {
    if (n === 1) {
      const r = await d.outils.find((x: any) => x.nom === 'demander_a_agent').executer({ nom: 'Chef', demande: 'x' });
      assert.equal(r.ok, true);
      return 'fini';
    }
    await new Promise((r) => setTimeout(r, 120));
    return 'lent';
  });
  const rep = await w.repondre(w.db, w.mj, w.u, 'go', [], { transport: t, config: { KANEVAS_STUB: '1' } as any, delaiMs: 60 });
  assert.equal(rep.reponse, 'fini');
});
