// The lease of a session: who may take the pen, when it is refused, how it ends, and what changed meanwhile on the site.
import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
delete process.env.KANEVAS_STUB;
const { FRAICHEURS, bailDePlume, lireFraicheur, prendreBail, rendreBail, schemaFraicheur } = await import('./baux.js');
const { MondeJournal, refusDe } = await import('./monde-journal.js');
const { lirePaquet } = await import('./paquet.js');
const { ErreurService } = await import('../erreurs.js');
const { HEROS_ESSAI } = await import('../../outils/table/seance/monde-noyau.js');
const { schemaBail } = await import('../../outils/table/seance/paquet.js');

type Monde = InstanceType<typeof MondeJournal>;
const mj = (m: Monde) => ({ compteId: m.antor });
async function demande(m: Monde, appareil = 'Tablette de la table') {
  const p = await lirePaquet(m.db, m.moteur, mj(m), m.u, m.cle);
  return { empreinte: p.empreinte, appareil, modules: p.modules };
}
const prendre = (m: Monde, corps: unknown, acteur: { compteId: number; modeJoueur?: boolean } = mj(m)) => prendreBail(m.db, m.moteur, acteur, m.u, m.cle, corps);
/** The refusal of a promise, and that it left the base as it was. */
async function refus(m: Monde, f: () => Promise<unknown>): Promise<string> {
  const avant = m.photo();
  try { await f(); } catch (e) {
    if (!(e instanceof ErreurService)) throw e;
    assert.deepEqual(m.photo(), avant, 'un refus n’écrit rien');
    return e.detail ? `${e.code}:${e.detail}` : e.code;
  }
  throw new Error('Expected a refusal.');
}

test('emporter : le bail nomme sa plume, son appareil et le rang où il commence ; la séance ne se joue plus ici', async () => {
  const m = new MondeJournal().enDuel();
  const d = await demande(m);
  const bail = schemaBail.parse(await prendre(m, d));
  const rang = m.lignes<{ n: number }>('SELECT dernier_rang AS n FROM seance_journaux')[0]!.n;
  assert.deepEqual({ ...bail, pris_le: '' }, { bail: 'b1', appareil: 'Tablette de la table', statut: 'actif', depuis_rang: rang, dernier_n: 0, pris_le: '', rendu_le: null });
  const ligne = bailDePlume(m.db, m.seance.id, 'b1')!;
  assert.deepEqual([ligne.empreinte_paquet, JSON.parse(ligne.modules), ligne.compte_id], [d.empreinte, d.modules, m.antor]);
  assert.deepEqual(Object.keys(JSON.parse(ligne.versions) as object).sort(), ['contributions', 'elements', 'scenes']);
  assert.equal(refusDe(() => m.jouer({ sorte: 'essai/heros:vie', pour: 'j.antor', donnees: { delta: -1 } })).detail, 'seance_emportee');
  assert.equal((await demande(m)).empreinte, d.empreinte, 'prendre le bail ne change pas le paquet');
});

test('un second emport est refusé, même au même appareil : le bail se lit dans la séance', async () => {
  const m = new MondeJournal().ouvrir();
  const d = await demande(m);
  await prendre(m, d);
  assert.equal(await refus(m, () => prendre(m, d)), 'conflit:seance_emportee');
  // The refusal comes before any other: a stale page learns first that the session is away.
  assert.equal(await refus(m, () => prendre(m, { ...d, empreinte: '0'.repeat(32) })), 'conflit:seance_emportee');
});

test('on n’emporte qu’une séance ouverte', async () => {
  const m = new MondeJournal();
  assert.equal(await refus(m, async () => prendre(m, await demande(m))), 'conflit:seance_non_ouverte');
  m.ouvrir();
  m.db.prepare("UPDATE seance_seances SET statut = 'close'").run();
  assert.equal(await refus(m, async () => prendre(m, await demande(m))), 'conflit:seance_non_ouverte');
});

test('un paquet que la séance a dépassé est refusé', async () => {
  const m = new MondeJournal().ouvrir();
  const d = await demande(m);
  m.jouer({ sorte: 'essai/heros:vie', pour: 'j.antor', donnees: { delta: -1 } });
  assert.equal(await refus(m, () => prendre(m, d)), 'conflit:paquet_perime');
  assert.equal((await prendre(m, await demande(m))).bail, 'b1');
});

test('une page qui n’a pas les modules du serveur est refusée ; un module de plus ne gêne pas', async () => {
  const m = new MondeJournal().ouvrir();
  const d = await demande(m);
  const [premier, ...autres] = d.modules;
  for (const modules of [[premier!], [{ ...premier!, regles: 2 }, ...autres], [{ ...premier!, forme: 2 }, ...autres]]) {
    assert.equal(await refus(m, () => prendre(m, { ...d, modules })), 'conflit:page_perimee');
  }
  assert.equal((await prendre(m, { ...d, modules: [{ cle: 'autre/chose', regles: 1, forme: 1 }, ...d.modules] })).statut, 'actif');
});

test('le bail n’existe que pour un MJ hors mode joueur, et une demande illisible est refusée', async () => {
  const m = new MondeJournal().ouvrir();
  m.ouvrirAux('membres');
  const d = await demande(m);
  for (const a of [{ compteId: m.lea }, { compteId: m.zoe }, { compteId: m.antor, modeJoueur: true }]) {
    assert.equal(await refus(m, () => prendre(m, d, a)), 'introuvable');
    assert.equal(refusDe(() => rendreBail(m.db, m.moteur, a, m.u, m.cle)).code, 'introuvable');
    assert.equal(refusDe(() => lireFraicheur(m.db, m.moteur, a, m.u, m.cle)).code, 'introuvable');
  }
  assert.equal(await refus(m, () => prendre(m, { appareil: 'x' })), 'invalide:demande_invalide');
});

test('rendre : la séance se joue de nouveau ici ; la même demande deux fois ne change rien, et ne finit pas le bail d’un autre', async () => {
  const m = new MondeJournal().ouvrir();
  assert.equal(refusDe(() => rendreBail(m.db, m.moteur, mj(m), m.u, m.cle)).code, 'introuvable', 'aucun bail');
  await prendre(m, await demande(m));
  const rendu = schemaBail.parse(rendreBail(m.db, m.moteur, mj(m), m.u, m.cle, { bail: 'b1', jeton: true }));
  assert.equal(rendu.statut, 'rendu');
  assert.equal(bailDePlume(m.db, m.seance.id, 'b1')!.fin_rang, 1);
  assert.deepEqual(rendreBail(m.db, m.moteur, mj(m), m.u, m.cle), rendu, 'sans nom : le dernier');
  m.jouer({ sorte: 'essai/heros:vie', pour: 'j.antor', donnees: { delta: -1 } });

  assert.equal((await prendre(m, await demande(m, 'Une autre tablette'))).bail, 'b2');
  assert.deepEqual(rendreBail(m.db, m.moteur, mj(m), m.u, m.cle, { bail: 'b1', rompre: true }), rendu);
  assert.equal(bailDePlume(m.db, m.seance.id, 'b2')!.statut, 'actif');
  assert.equal(refusDe(() => rendreBail(m.db, m.moteur, mj(m), m.u, m.cle, { bail: 'b9' })).code, 'introuvable');
});

test('rompre se fait depuis le site, pas avec un jeton', async () => {
  const m = new MondeJournal().ouvrir();
  await prendre(m, await demande(m));
  const non = refusDe(() => rendreBail(m.db, m.moteur, mj(m), m.u, m.cle, { rompre: true, jeton: true }));
  assert.deepEqual([non.code, non.detail], ['refuse', 'rompre_sur_le_site']);
  assert.equal(rendreBail(m.db, m.moteur, mj(m), m.u, m.cle, { rompre: true }).statut, 'rompu');
});

test('la fraîcheur dit, participant par participant, si sa fiche a changé sur le site, et n’écrit rien', () => {
  const fiches: Record<string, { vie: number } | null> = { antor: { vie: 10 }, lise: { vie: 9 } };
  const outil = {
    genresParticipant: [{ genre: 'essai/heros', module: 'essai/heros', libelle: 'Héros' }],
    amorcer: (_db: unknown, _acteur: unknown, _u: number, { source }: { source: string }) => {
      const fiche = fiches[source];
      if (!fiche) throw new ErreurService('introuvable', 'Cette fiche n’existe plus.');
      return fiche;
    },
    rafraichir: (q: { espace: string; etat: unknown; amorce: unknown }) =>
      [{ espace: q.espace, chemin: '/derive/vie_max', g: 'nombre' as const, delta: (q.amorce as { vie: number }).vie - (q.etat as { derive: { vie_max: number } }).derive.vie_max }],
  };
  const m = new MondeJournal({ moteur: { apport: () => HEROS_ESSAI.map((h) => ({ ...h, source: { outil: 'essai/heros', cle: h.cle.slice(2), id: null } })) } }).ouvrir();
  const lire = (o: object = outil) => schemaFraicheur.parse(lireFraicheur(m.db, m.moteur, mj(m), m.u, m.cle, [o as never]));
  const avant = m.photo();
  assert.deepEqual(lire(), { bail: null, participants: [{ cle: 'j.antor', nom: 'Antor', fraicheur: 'meme' }, { cle: 'j.lise', nom: 'Lise', fraicheur: 'change' }] });
  fiches.antor = null;
  assert.deepEqual(lire().participants.map((p) => p.fraicheur), ['illisible', 'change']);
  assert.deepEqual(m.photo(), avant);
  // Nobody can say anything of a kind its tool never reads again.
  assert.deepEqual(lire({ ...outil, rafraichir: undefined }).participants, []);
  assert.deepEqual([...FRAICHEURS], ['meme', 'change', 'illisible']);
});
