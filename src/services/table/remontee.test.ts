// What a device played, brought back: nothing is refused, nothing is lost, and the states are those of the device.
import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
delete process.env.KANEVAS_STUB;
const { bailDePlume, prendreBail, rendreBail } = await import('./baux.js');
const { lireDocuments } = await import('./etats.js');
const { estEmportee } = await import('./jouer.js');
const { journalDeSeance, lireAnnexe, lireJournalMj, lireRangees, listerAnnexes, listerOrphelins } = await import('./journal.js');
const { MondeJournal, refusDe } = await import('./monde-journal.js');
const { lirePaquet } = await import('./paquet.js');
const { AVERTISSEMENTS_SERVEUR, remonter } = await import('./remontee.js');
const { supprimerSeance } = await import('./seances.js');
const { empreinte } = await import('../../outils/table/seance/empreinte.js');
const { MODULES_ESSAI, reglesEssai } = await import('../../outils/table/seance/monde-noyau.js');
const { origineJournal, schemaRemonteeReponse } = await import('../../outils/table/seance/paquet.js');
const { SUITE_COMMUNE, essai, mondeCommun, socle } = await import('../../../frontend/src/outils/table/seance/donnees/essai-commun.js');
const { depotMemoire } = await import('../../../frontend/src/outils/table/seance/donnees/depot-memoire.js');
const { VUE_ATTENTE } = await import('../../../frontend/src/outils/table/seance/donnees/depot.js');
const { accesMoteur } = await import('../../../frontend/src/outils/table/seance/donnees/moteur.js');

type Envoi = { n: number; entree: string; public: string | null };
type Regles = ReturnType<typeof reglesEssai>;

/** The session of the invented world, opened on the server, then taken away on a device that plays it on the store in memory. */
async function emportee(d: { regles?: Regles } = {}) {
  const c = mondeCommun();
  let regles = d.regles ?? c.regles;
  const m = new MondeJournal({ moteur: { regles: () => regles, hasard: c.hasard, maintenant: c.maintenant, apport: (_d, _a, _s, _l, cs) => (cs.some((x) => x.sorte.endsWith(':ouvrir')) ? c.venus : undefined) } });
  const mj = { compteId: m.antor };
  m.ouvrir();
  const prendre = async (appareil = 'Tablette de la table') => {
    const paquet = await lirePaquet(m.db, m.moteur, mj, m.u, m.cle);
    const bail = await prendreBail(m.db, m.moteur, mj, m.u, m.cle, { empreinte: paquet.empreinte, appareil, modules: paquet.modules });
    const depot = depotMemoire({ univers: m.u, paquet, bail });
    const acces = accesMoteur({ depot, hasard: c.hasard, maintenant: c.maintenant, monter: () => ({ regles: c.regles, vue: () => ({ vue: VUE_ATTENTE, medias: {} }) }) });
    /** The slice the app sends: what it has not sent yet, or what is handed here. */
    const corps = (plus: Record<string, unknown> = {}) => ({
      version_format: 1, bail: bail.bail, empreinte_paquet: paquet.empreinte, depuis_n: 0, entrees: depot.aRemonter() as Envoi[], fin: false, ...plus,
    });
    /** The prints of the states of the device, as the app files them. */
    const empreintes = async (apres_n = depot.contenu().partie.dernier_n) =>
      ({ apres_n, etats: Object.fromEntries(Object.entries(await acces.lireEtats()).map(([espace, x]) => [espace, empreinte(x.etat)])) });
    return { paquet, bail, depot, acces, corps, empreintes };
  };
  const envoyer = (corps: unknown, cle = m.cle) => schemaRemonteeReponse.parse(remonter(m.db, m.moteur, mj, m.u, cle, corps));
  return { m, mj, prendre, envoyer, changerRegles: (r: Regles) => { regles = r; }, journal: () => lireRangees(m.db, journalDeSeance(m.db, m.seance.id)!.id) };
}
type Appareil = Awaited<ReturnType<Awaited<ReturnType<typeof emportee>>['prendre']>>;

const vie = (delta: number, pour = 'j.antor') => essai('essai/heros:vie', { delta }, { pour });
/** Plays the common series on the device, refusals included. */
async function jouerLaSuite(a: Appareil): Promise<void> {
  const vus: Parameters<(typeof SUITE_COMMUNE)[number]['commandes']>[0] = {};
  for (const etape of SUITE_COMMUNE) {
    try { vus[etape.nom] = (await a.acces.commander(etape.commandes(vus), etape.attendus ? { attendus: etape.attendus } : {})).entrees[0]!.entree; } catch (e) { if (!etape.refus) throw e; }
  }
}

test('une séance jouée sur le dépôt en mémoire remonte : mêmes états, mêmes empreintes, même journal, et le bail est rendu', async () => {
  const { m, prendre, envoyer, journal } = await emportee();
  const a = await prendre();
  await jouerLaSuite(a);
  const envoi = a.corps({ empreintes: await a.empreintes(), fin: true });
  const r = envoyer(envoi);
  assert.deepEqual(r, { bail: 'b1', rangees_en: 'seance', recues: envoi.entrees.length, inchangees: 0, non_pliees: 0, dernier_n: envoi.entrees.length, avertissements: [] });

  const ici = lireDocuments(m.db, m.seance.id);
  const la = await a.acces.lireEtats();
  assert.deepEqual(Object.keys(ici).sort(), Object.keys(la).sort());
  for (const [espace, d] of Object.entries(la)) assert.equal(empreinte(ici[espace]!.etat), empreinte(d.etat), espace);
  assert.deepEqual(journal().slice(1).map((l) => l.entree), envoi.entrees.map((e) => JSON.parse(e.entree)));
  assert.deepEqual(journal().slice(1).map((l) => [l.compte_id, l.pliee]), envoi.entrees.map(() => [m.antor, true]));
  assert.equal(bailDePlume(m.db, m.seance.id, 'b1')!.statut, 'rendu');

  // The session goes on here, then on another device, which has the whole journal.
  m.jouer({ sorte: 'essai/heros:vie', pour: 'j.antor', donnees: { delta: 1 } });
  const b = await prendre('Une autre tablette');
  assert.deepEqual([b.bail.bail, b.paquet.journal.dernier_rang], ['b2', journal().length]);
});

test('tranche par tranche : chaque réponse dit d’où reprendre, et une réponse perdue ne range rien deux fois', async () => {
  const { m, prendre, envoyer, journal } = await emportee();
  const a = await prendre();
  await jouerLaSuite(a);
  const tout = a.depot.aRemonter();
  const taille = 3;
  for (let i = 0; i < tout.length; i += taille) {
    const corps = a.corps({ depuis_n: i, entrees: tout.slice(i, i + taille), fin: i + taille >= tout.length, ...(i + taille >= tout.length ? { empreintes: await a.empreintes() } : {}) });
    const r = envoyer(corps);
    assert.deepEqual([r.rangees_en, r.dernier_n, r.avertissements], ['seance', Math.min(i + taille, tout.length), []], `tranche ${i}`);
    const avant = m.photo();
    const encore = envoyer(corps);
    assert.deepEqual([encore.inchangees, encore.non_pliees, encore.dernier_n, encore.avertissements], [corps.entrees.length, 0, r.dernier_n, []]);
    assert.deepEqual(m.photo(), avant);
  }
  assert.equal(journal().length, tout.length + 1);
  assert.equal(estEmportee(m.db, m.seance.id), false);
});

test('le contenu se compare une fois relu, pas octet par octet', async () => {
  const { prendre, envoyer } = await emportee();
  const a = await prendre();
  await a.acces.commander([vie(-1)]);
  const [e] = a.depot.aRemonter();
  envoyer(a.corps());
  const { v, ...reste } = JSON.parse(e!.entree) as Record<string, unknown>;
  assert.equal(envoyer(a.corps({ entrees: [{ ...e!, entree: JSON.stringify({ ...reste, v }, null, 2) }] })).inchangees, 1);
});

test('un trou arrête la tranche à sa place : la suite est redemandée, et le bail n’est pas rendu', async () => {
  const { m, prendre, envoyer, journal } = await emportee();
  const a = await prendre();
  for (const d of [-1, -2, 1, 2]) await a.acces.commander([vie(d)]);
  const tout = a.depot.aRemonter();
  const r = envoyer(a.corps({ entrees: [tout[0]!, tout[2]!, tout[3]!], fin: true }));
  assert.deepEqual([r.recues, r.dernier_n, journal().length], [3, 1, 2]);
  assert.equal(estEmportee(m.db, m.seance.id), true);
  const suite = envoyer(a.corps({ depuis_n: 1, entrees: [...tout.slice(1)].reverse(), fin: true }));
  assert.deepEqual([suite.dernier_n, suite.avertissements, estEmportee(m.db, m.seance.id)], [4, [], false], 'l’ordre d’envoi ne compte pas');
});

test('une entrée illisible au milieu garde sa place et n’arrête pas la suite', async () => {
  const { m, prendre, envoyer, journal } = await emportee();
  const a = await prendre();
  for (const d of [-1, -2, -3]) await a.acces.commander([vie(d)]);
  const [un, deux, trois] = a.depot.aRemonter();
  const r = envoyer(a.corps({ entrees: [un!, { ...deux!, entree: '{"coupé' }, trois!], fin: true }));
  assert.deepEqual([r.non_pliees, r.dernier_n, r.rangees_en], [1, 3, 'seance']);
  assert.deepEqual(journal().map((l) => [l.id, l.pliee, l.refus === null]), [['srv.1', true, true], ['b1.1', true, true], ['b1.2', false, false], ['b1.3', true, true]]);
  assert.equal(journal()[2]!.entree, '{"coupé', 'le texte reçu');
  assert.equal((lireDocuments(m.db, m.seance.id)['entite:j.antor']!.etat as { vie: number }).vie, 10 - 1 - 3);
  assert.equal(estEmportee(m.db, m.seance.id), false);
});

test('une entrée qui ne se plie pas est rangée avec sa raison, et la suite se plie', async () => {
  const { m, prendre, envoyer, journal } = await emportee();
  const a = await prendre();
  for (const d of [-1, -2]) await a.acces.commander([vie(d)]);
  const [un, deux] = a.depot.aRemonter();
  const perdue = JSON.parse(un!.entree) as { ecarts: { espace: string }[] };
  perdue.ecarts[0]!.espace = 'entite:j.personne';
  const r = envoyer(a.corps({ entrees: [{ ...un!, entree: JSON.stringify(perdue) }, deux!] }));
  assert.equal(r.non_pliees, 1);
  assert.deepEqual(journal().slice(1).map((l) => [l.id, l.pliee]), [['b1.1', false], ['b1.2', true]]);
  assert.ok(journal()[1]!.refus);
  assert.equal((lireDocuments(m.db, m.seance.id)['entite:j.antor']!.etat as { vie: number }).vie, 8);
});

test('un module qui échoue pendant le pli ne perd rien : l’entrée est rangée sans effet', async () => {
  let casse = false;
  const regles = reglesEssai({ heros: { valider: (brut, contexte) => { if (casse) throw new Error('module broken'); return MODULES_ESSAI.heros.valider(brut, contexte); } } });
  const { prendre, envoyer, journal } = await emportee({ regles });
  const a = await prendre();
  await a.acces.commander([vie(-1)]);
  await a.acces.commander([essai('table/fil:noter', { texte: 'La lampe tient.' })]);
  casse = true;
  const r = envoyer(a.corps({ fin: true }));
  assert.deepEqual([r.rangees_en, r.dernier_n, journal().length], ['seance', 2, 3]);
  assert.deepEqual(journal().slice(1).map((l) => [l.id, l.pliee, l.refus]), [['b1.1', false, 'module broken'], ['b1.2', true, null]], 'la suite continue');
  assert.equal(r.non_pliees, 1);
});

test('même nom, autre contenu : l’entrée va dans un orphelin, celle du journal ne bouge pas', async () => {
  const { m, mj, prendre, envoyer, journal } = await emportee();
  const a = await prendre();
  await a.acces.commander([vie(-1)]);
  envoyer(a.corps());
  const avant = journal();
  const [e] = a.depot.aRemonter();
  const autre = { ...(JSON.parse(e!.entree) as object), donnees: { delta: -9 } };
  const corps = a.corps({ entrees: [{ ...e!, entree: JSON.stringify(autre) }] });
  const r = envoyer(corps);
  assert.deepEqual(r.avertissements.map((x) => [x.code, x.entree]), [['entree_differente', 'b1.1']]);
  assert.deepEqual([r.inchangees, r.dernier_n, r.rangees_en], [0, 1, 'seance']);
  assert.deepEqual(journal(), avant);
  const [orphelin] = listerAnnexes(m.db, m.moteur, mj, m.u, m.cle).journaux;
  assert.deepEqual([orphelin!.genre, orphelin!.origine], ['orphelin', origineJournal(m.cle, 'b1', a.paquet.empreinte)]);
  assert.deepEqual(lireRangees(m.db, orphelin!.id).map((l) => l.entree), [autre]);
  const photo = m.photo();
  envoyer(corps);
  assert.deepEqual(m.photo(), photo, 'renvoyée, elle n’est pas rangée deux fois');
});

test('un bail rompu, la séance continue, l’appareil revient : une branche lisible, jamais pliée dans la séance', async () => {
  const { m, mj, prendre, envoyer, journal } = await emportee();
  const a = await prendre();
  await a.acces.commander([vie(-1)]);
  envoyer(a.corps());
  await a.acces.commander([vie(-2)]);
  await a.acces.commander([essai('table/fil:noter', { texte: 'Le ponton craque.' })]);
  rendreBail(m.db, m.moteur, mj, m.u, m.cle, { rompre: true });
  m.jouer({ sorte: 'essai/heros:vie', pour: 'j.lise', donnees: { delta: -1 } });
  const avant = [journal(), lireDocuments(m.db, m.seance.id)];

  const etats = a.depot.contenu().etats;
  const r = envoyer(a.corps({ fin: true, etats }));
  assert.deepEqual([r.rangees_en, r.recues, r.inchangees, r.non_pliees, r.dernier_n], ['branche', 3, 1, 2, 3]);
  assert.deepEqual([journal(), lireDocuments(m.db, m.seance.id)], avant, 'la séance vivante n’a pas bougé');
  const [branche] = listerAnnexes(m.db, m.moteur, mj, m.u, m.cle).journaux;
  assert.equal(branche!.genre, 'branche');
  assert.deepEqual(lireAnnexe(m.db, m.moteur, mj, m.u, m.cle, branche!.id).etats, Object.fromEntries(Object.entries(etats).map(([k, v]) => [k, JSON.parse(v)])));
  const lues = lireJournalMj(m.db, m.moteur, mj, m.u, m.cle, { journal: String(branche!.id) }).lignes;
  assert.deepEqual(lues.map((l) => 'entree' in l && (l.entree as { id: string }).id), ['b1.2', 'b1.3']);
  assert.equal(bailDePlume(m.db, m.seance.id, 'b1')!.statut, 'rompu', 'la fin demandée ne change pas un bail rompu');

  // What comes later under the same lease joins the branch, even once the session is quiet.
  await a.acces.commander([vie(1)]);
  assert.deepEqual([envoyer(a.corps()).rangees_en, lireRangees(m.db, branche!.id).length], ['branche', 3]);
});

test('un bail rompu et rien de joué depuis : ce qui revient suit le journal', async () => {
  const { m, mj, prendre, envoyer, journal } = await emportee();
  const a = await prendre();
  await a.acces.commander([vie(-1)]);
  rendreBail(m.db, m.moteur, mj, m.u, m.cle, { rompre: true });
  assert.equal(envoyer(a.corps()).rangees_en, 'seance');
  await a.acces.commander([vie(-2)]);
  assert.equal(envoyer(a.corps()).rangees_en, 'seance', 'la première tranche ne compte pas comme un autre jeu');
  assert.equal(journal().length, 3);
  assert.deepEqual(listerAnnexes(m.db, m.moteur, mj, m.u, m.cle).journaux, []);
});

test('si un autre appareil tient la plume, ce qui revient ne passe pas devant lui', async () => {
  const { m, mj, prendre, envoyer } = await emportee();
  const a = await prendre();
  await a.acces.commander([vie(-1)]);
  rendreBail(m.db, m.moteur, mj, m.u, m.cle, { rompre: true });
  const b = await prendre('Une autre tablette');
  await b.acces.commander([vie(-2)]);
  assert.equal(envoyer(a.corps({ fin: true })).rangees_en, 'branche');
  assert.equal(estEmportee(m.db, m.seance.id), true, 'le bail de l’autre tient toujours');
  const r = envoyer(b.corps({ fin: true, empreintes: await b.empreintes() }));
  assert.deepEqual([r.rangees_en, r.avertissements], ['seance', []]);
});

test('séance supprimée, bail inconnu, autre paquet : un orphelin, qui se liste au niveau de l’univers', async () => {
  const { m, mj, prendre, envoyer, journal } = await emportee();
  const a = await prendre();
  for (const d of [-1, -2]) await a.acces.commander([vie(d)]);
  const inconnu = envoyer(a.corps({ bail: 'b7' }));
  assert.deepEqual([inconnu.bail, inconnu.rangees_en, inconnu.dernier_n], ['b7', 'orphelin', 2], 'chaque entrée se nomme b1 : gardées comme illisibles, à la place annoncée');
  const autre = envoyer(a.corps({ empreinte_paquet: 'a'.repeat(32), fin: true }));
  assert.deepEqual([autre.rangees_en, autre.dernier_n, journal().length, estEmportee(m.db, m.seance.id)], ['orphelin', 2, 1, true]);

  rendreBail(m.db, m.moteur, mj, m.u, m.cle);
  m.db.prepare("UPDATE seance_journaux SET regle_le = '2030-02-01T00:00:00.000Z' WHERE genre = 'orphelin'").run();
  supprimerSeance(m.db, mj, m.u, m.cle);
  const r = envoyer(a.corps({ fin: true, etats: a.depot.contenu().etats }));
  assert.deepEqual([r.rangees_en, r.dernier_n, r.non_pliees], ['orphelin', 2, 2]);
  assert.ok(listerOrphelins(m.db, mj, m.u).journaux.some((j) => j.origine === origineJournal(m.cle, 'b1', a.paquet.empreinte) && j.dernier_rang === 2));
  assert.equal(envoyer(a.corps()).inchangees, 2);
});

test('un corps qui n’est pas une remontée est gardé quand même, entrée par entrée, et ne plie rien', async () => {
  const { m, prendre, envoyer, journal } = await emportee();
  const a = await prendre();
  await a.acces.commander([vie(-1)]);
  const [e] = a.depot.aRemonter();
  const code = (corps: unknown) => { const r = envoyer(corps); return [r.rangees_en, r.recues, r.avertissements.map((x) => x.code)]; };
  assert.deepEqual(code(a.corps({ version_format: 2, neuf: true })), ['orphelin', 1, ['format_inconnu']]);
  assert.deepEqual(code(a.corps({ depuis_n: 'zéro' })), ['orphelin', 1, ['remontee_illisible']]);
  assert.deepEqual(code(a.corps({ entrees: [{ ...e!, n: 10 ** 12 }] })), ['orphelin', 1, ['remontee_illisible']]);
  for (const brut of [null, 'du bruit', 12, [], {}, { entrees: ['du bruit', 3, null] }, { bail: 7, etats: { fil: 3 } }]) assert.equal(code(brut)[0], 'orphelin', JSON.stringify(brut));
  assert.deepEqual([journal().length, estEmportee(m.db, m.seance.id)], [1, true], 'ni la séance ni le bail n’ont bougé');
  const avant = m.photo();
  envoyer('du bruit');
  assert.deepEqual(m.photo(), avant, 'le même corps retrouve son orphelin');
  assert.deepEqual(envoyer(a.corps({ fin: true })).avertissements, [], 'la vraie remontée passe toujours');
});

test('un état qui diffère est dit, espace par espace, et rien n’est corrigé', async () => {
  const { prendre, envoyer } = await emportee();
  const a = await prendre();
  for (const d of [-1, -2]) await a.acces.commander([vie(d)]);
  const { etats } = await a.empreintes();
  const { 'entite:j.lise': _absente, ...reste } = { ...etats, 'entite:j.antor': 'f'.repeat(32), 'episode:ailleurs': 'f'.repeat(32) };
  const corps = a.corps({ empreintes: { apres_n: 2, etats: reste } });
  const r = envoyer(corps);
  assert.deepEqual(r.avertissements.map((x) => [x.code, x.espace]), [['etat_divergent', 'entite:j.antor'], ['etat_divergent', 'episode:ailleurs'], ['etat_divergent', 'entite:j.lise']]);
  assert.deepEqual(envoyer(corps).avertissements, [], 'comparé seulement quand la tranche apporte du neuf');
});

test('le contrôle signale ce que les modules ne décident pas, sans rien corriger', async () => {
  const { m, prendre, envoyer } = await emportee();
  const a = await prendre();
  for (const d of [-1, -2]) await a.acces.commander([vie(d)]);
  const [un, deux] = a.depot.aRemonter();
  const faux = JSON.parse(un!.entree) as { ecarts: { delta: number }[] };
  faux.ecarts[0]!.delta = -4;
  const r = envoyer(a.corps({ entrees: [{ ...un!, entree: JSON.stringify(faux) }, deux!], fin: true }));
  assert.deepEqual(r.avertissements.map((x) => [x.code, x.entree]), [[AVERTISSEMENTS_SERVEUR.rejeu, 'b1.1']]);
  assert.equal((lireDocuments(m.db, m.seance.id)['entite:j.antor']!.etat as { vie: number }).vie, 4, 'ce que l’appareil a joué fait foi');
});

test('des règles changées depuis l’emport : le contrôle est sauté, avec une note, et tout se plie', async () => {
  const { prendre, envoyer, changerRegles } = await emportee();
  const a = await prendre();
  await jouerLaSuite(a);
  changerRegles(reglesEssai({ heros: { regles: 2, decider: () => { throw new Error('never replayed'); } } }));
  const r = envoyer(a.corps({ fin: true, empreintes: await a.empreintes() }));
  assert.deepEqual([r.avertissements.map((x) => x.code), r.non_pliees], [[AVERTISSEMENTS_SERVEUR.sauteControle], 0]);
});

test('ceux qui suivent la séance sont prévenus une fois la remontée écrite, pas pour une branche ni un renvoi', async () => {
  const { m, mj, prendre } = await emportee();
  const a = await prendre();
  await a.acces.commander([vie(-1)]);
  const vues: [string[], number][] = [];
  const envoyer = () => remonter(m.db, m.moteur, mj, m.u, m.cle, a.corps(), { annoncer: (x) => { vues.push([Object.keys(x.versions), x.lignes.length]); assert.equal(m.db.inTransaction, false); } });
  envoyer();
  envoyer();
  assert.deepEqual(vues, [[['entite:j.antor'], 1]]);
});

test('seul un MJ de l’univers, hors mode joueur, rapporte une séance', async () => {
  const { m, prendre } = await emportee();
  m.ouvrirAux('membres');
  const a = await prendre();
  await a.acces.commander([socle('soiree_ouvrir')]);
  const avant = m.photo();
  for (const acteur of [{ compteId: m.lea }, { compteId: m.zoe }, { compteId: m.antor, modeJoueur: true }]) {
    assert.equal(refusDe(() => remonter(m.db, m.moteur, acteur, m.u, m.cle, a.corps())).code, 'introuvable');
  }
  assert.deepEqual(m.photo(), avant);
});
