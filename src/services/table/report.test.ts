// The report of a session (session model § 4.4, § 4.5) through the core, with an invented tool whose sheets are a table of the
// test: the sheet, the fate of the actions and the entry are written together, or nothing is.
import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
delete process.env.KANEVAS_STUB;
const { MondeJournal, refusDe } = await import('./monde-journal.js');
const { ecrireReport, lireReport } = await import('./report.js');
const { lirePaquet } = await import('./paquet.js');
const { prendreBail, rendreBail } = await import('./baux.js');
const { decideurSocle } = await import('../../outils/table/seance/socle.js');
const { MODULES_ESSAI, reglesEssai } = await import('../../outils/table/seance/monde-noyau.js');
const { schemaReportLu } = await import('../../outils/table/seance/report.js');
const { schemaLotReponse } = await import('../../outils/table/seance/portes.js');
const { ErreurService, introuvable } = await import('../erreurs.js');
import type { ContributionSeance } from '../../outils/declaration.js';
import type { ChoixReport, LigneReport } from '../../outils/table/seance/contrat.js';
import type { Ecart } from '../../outils/table/seance/ecarts.js';
import type { DecideurSocle } from '../../outils/table/seance/frontiere.js';
import type { ReportEcrire, ReportParticipant } from '../../outils/table/seance/report.js';
import type { Db } from '../../db/db.js';

interface Heros { vie: number; derive: { vie_max: number }; sac: Record<string, { reste: number }>; reperes?: Record<string, { seance: number; fiche: number }> }
/** The hero of the core's world, whose state also holds the markers of the report. */
const heros = {
  valider: (brut: unknown) => {
    const { reperes, ...reste } = brut as Record<string, unknown>;
    const lu = MODULES_ESSAI.heros.valider(reste, undefined);
    return 'etat' in lu ? { etat: { ...lu.etat as object, ...(reperes === undefined ? {} : { reperes }) } } : lu;
  },
  vide: (amorce: unknown, ctx: unknown) => ({ ...MODULES_ESSAI.heros.vide(amorce, ctx) as object, reperes: {} }),
};
const essai = reglesEssai();
const socle: DecideurSocle = { decider: (l, c, h) => (['table/socle:reporter', 'table/socle:clore'].includes(c.sorte) ? decideurSocle.decider(l, c, h) : essai.socle!.decider(l, c, h)) };

/** What goes wrong on demand, in the tool. */
const panne: { proposer?: boolean; apresEcriture?: boolean; ecart?: Ecart; autreSort?: boolean } = {};
const lireFiche = (db: Db, cle: string): { vie: number; gourdes: number } => {
  const f = db.prepare('SELECT vie, gourdes FROM essai_fiches WHERE cle = ?').get(cle) as { vie: number; gourdes: number } | undefined;
  if (!f) throw introuvable();
  return f;
};
const proposer = (db: Db, p: { cle: string; etat: unknown; durables: readonly { entree: string; n: number; action: Record<string, unknown>; statut: string }[] }): LigneReport[] => {
  const e = p.etat as Heros;
  const { vie } = lireFiche(db, p.cle);
  const repere = e.reperes?.['/vie'] ?? { seance: e.derive.vie_max, fiche: e.derive.vie_max };
  const [ici, la] = [e.vie !== repere.seance, vie !== repere.fiche];
  return [
    { sorte: 'champ', chemin: '/vie', libelle: 'Vie', repere, seance: e.vie, fiche: vie, difference: vie + e.vie - repere.seance, proposition: ici ? (la ? 'conflit' : 'ecrire') : la ? 'garder' : 'rien' },
    // It lists whatever it is handed, as a tool may: the core keeps what is still to do.
    ...p.durables.map((d): LigneReport => ({ sorte: 'durable', entree: d.entree, n: d.n, libelle: 'Une gourde bue', statut: d.statut as 'a_faire', action: d.action, jouable: true })),
  ];
};
const outil = {
  genresParticipant: [{ genre: 'essai/heros', module: 'essai/heros', libelle: 'Héros' }],
  proposerReport: (db, _acteur, _u, p) => { if (panne.proposer && p.cle === 'j.lise') throw introuvable(); return proposer(db, p); },
  reporter: (db, _acteur, _u, p, choix) => {
    const [champ] = proposer(db, p);
    assert.ok(champ?.sorte === 'champ');
    const ecarts: Ecart[] = [];
    for (const c of choix) {
      if (c.sorte === 'champ') {
        const v = champ[c.choix] as number;
        db.prepare('UPDATE essai_fiches SET vie = ? WHERE cle = ?').run(v, p.cle);
        ecarts.push({ espace: p.espace, chemin: '/reperes/~1vie', g: 'valeur', apres: { seance: champ.seance, fiche: v } });
      } else if (c.statut !== 'ecarte') db.prepare('UPDATE essai_fiches SET gourdes = gourdes + ? WHERE cle = ?').run(c.statut === 'fait' ? -1 : 1, p.cle);
    }
    if (panne.apresEcriture) throw new ErreurService('conflit', 'La fiche n’a pas pu s’écrire.', 'fiche_en_panne');
    if (panne.ecart) ecarts.push(panne.ecart);
    return {
      ecarts,
      durables: choix.flatMap((c) => (c.sorte === 'durable' ? [{ entree: c.entree, n: c.n, statut: panne.autreSort ? 'ecarte' as const : c.statut, resultat: c.statut === 'fait' ? { gourdes: 1 } : null }] : [])),
    };
  },
} as unknown as ContributionSeance;

function monde() {
  for (const k of Object.keys(panne)) delete panne[k as keyof typeof panne];
  const m = new MondeJournal({ regles: { heros, socle } }).ouvrir();
  m.db.exec("CREATE TABLE essai_fiches (cle TEXT PRIMARY KEY, vie INTEGER NOT NULL, gourdes INTEGER NOT NULL); INSERT INTO essai_fiches VALUES ('j.antor', 10, 2), ('j.lise', 6, 2)");
  const mj = { compteId: m.antor };
  const lire = (acteur: { compteId: number; modeJoueur?: boolean } = mj) => schemaReportLu.parse(lireReport(m.db, acteur, m.u, m.cle, [outil]));
  const de = (cle = 'j.antor'): ReportParticipant => lire().participants.find((p) => p.cle === cle)!;
  const annonces: string[] = [];
  const envoyer = (corps: unknown, acteur: { compteId: number; modeJoueur?: boolean } = mj) =>
    ecrireReport(m.db, m.moteur, acteur, m.u, m.cle, corps, { outils: [outil], annoncer: (a) => annonces.push(a.lignes.map((l) => l.entree.sorte).join()) });
  const corps = (choix: ChoixReport[], plus: Partial<ReportEcrire> = {}): ReportEcrire => ({ geste: m.geste(), participant: 'j.antor', empreinte: de(plus.participant).empreinte, choix, ...plus });
  const ecrire = (choix: ChoixReport[], plus: Partial<ReportEcrire> = {}) => schemaLotReponse.parse(envoyer(corps(choix, plus)));
  const photo = () => ({ ...m.photo(), fiches: m.lignes('SELECT * FROM essai_fiches ORDER BY cle') });
  const perdre = (n: number) => m.jouer({ sorte: 'essai/heros:vie', pour: 'j.antor', donnees: { delta: -n } });
  const boire = () => m.jouer({ sorte: 'essai/heros:boire', pour: 'j.antor', donnees: { objet: 'gourde' } }).entrees[0]!.entree.id;
  return { m, mj, lire, de, envoyer, corps, ecrire, photo, perdre, boire, annonces, fiche: (cle = 'j.antor') => lireFiche(m.db, cle) };
}
const champ = (choix: 'seance' | 'fiche' | 'difference'): ChoixReport => ({ v: 1, sorte: 'champ', chemin: '/vie', choix });
const action = (entree: string, statut: 'fait' | 'ecarte' | 'defait' = 'fait'): ChoixReport => ({ v: 1, sorte: 'durable', entree, n: 1, statut });

test('rien n’a bougé : chacun est nommé, sans une ligne', () => {
  const w = monde();
  assert.deepEqual(w.lire().participants.map((p) => [p.cle, p.nom, p.illisible, p.lignes]), [['j.antor', 'Antor', null, []], ['j.lise', 'Lise', null, []]]);
});

for (const choix of ['seance', 'fiche', 'difference'] as const) {
  test(`deux reports de suite, choix « ${choix} » : la fiche est écrite, le second ne propose rien`, () => {
    const w = monde();
    w.perdre(4);
    w.m.db.prepare("UPDATE essai_fiches SET vie = 8 WHERE cle = 'j.antor'").run();
    assert.deepEqual(w.de().lignes.map((l) => l.sorte === 'champ' && [l.proposition, l.seance, l.fiche, l.difference]), [['conflit', 6, 8, 4]]);
    const { entrees } = w.ecrire([champ(choix)]);
    assert.deepEqual([entrees[0]!.entree.sorte, entrees[0]!.entree.annulable, entrees[0]!.entree.donnees], ['table/socle:reporter', 'jamais', { participant: 'j.antor', choix: [champ(choix)] }]);
    assert.equal(w.fiche().vie, { seance: 6, fiche: 8, difference: 4 }[choix]);
    assert.deepEqual(w.de().lignes, []);
    assert.deepEqual(w.annonces, ['table/socle:reporter']);
  });
}

test('les actions : à faire, faites ou laissées de côté elles ne reviennent plus, avec ce qu’elles ont fait et quand', () => {
  const w = monde();
  const [bue, laissee] = [w.boire(), w.boire()];
  assert.deepEqual(w.de().lignes.map((l) => l.sorte === 'durable' && [l.entree, l.statut]), [[bue, 'a_faire'], [laissee, 'a_faire']]);
  w.ecrire([action(bue), action(laissee, 'ecarte')]);
  assert.equal(w.fiche().gourdes, 1);
  assert.deepEqual(w.de().lignes, []);
  assert.deepEqual(w.m.lignes('SELECT entree_id, statut, resultat, traite_le IS NOT NULL AS fait FROM seance_durables ORDER BY entree_id'), [
    { entree_id: bue, statut: 'fait', resultat: '{"gourdes":1}', fait: 1 }, { entree_id: laissee, statut: 'ecarte', resultat: null, fait: 1 },
  ]);
  // Undone at the table afterwards, what was done is to take back; what was set aside asks nothing.
  w.m.socle('annuler', { cible: bue });
  w.m.socle('annuler', { cible: laissee });
  assert.deepEqual(w.de().lignes.map((l) => l.sorte === 'durable' && [l.entree, l.statut]), [[bue, 'a_defaire']]);
  w.ecrire([action(bue, 'defait')]);
  assert.equal(w.fiche().gourdes, 2);
  assert.deepEqual(w.de().lignes, []);
});

test('une action annulée avant le report n’est pas proposée', () => {
  const w = monde();
  w.m.socle('annuler', { cible: w.boire() });
  assert.deepEqual(w.de().lignes, []);
});

test('un échec de la fiche n’écrit rien : ni fiche, ni journal, ni sort des actions ; un échec du journal non plus', () => {
  const w = monde();
  const bue = w.boire();
  w.perdre(3);
  const avant = w.photo();
  const choix = [champ('seance'), action(bue)];
  panne.apresEcriture = true;
  assert.equal(refusDe(() => w.ecrire(choix)).detail, 'fiche_en_panne');
  assert.deepEqual(w.photo(), avant);
  delete panne.apresEcriture;
  // The sheet is written, then the entry does not pass: a delta outside of the participant it names.
  panne.ecart = { espace: 'entite:j.lise', chemin: '/vie', g: 'nombre', delta: 1 };
  assert.throws(() => w.ecrire(choix));
  assert.deepEqual(w.photo(), avant);
  delete panne.ecart;
  panne.autreSort = true;
  assert.throws(() => w.ecrire(choix), /other actions/);
  assert.deepEqual(w.photo(), avant);
  assert.deepEqual(w.annonces, []);
  delete panne.autreSort;
  w.ecrire(choix);
  assert.deepEqual(w.fiche(), { vie: 7, gourdes: 1 });
});

test('le même geste envoyé deux fois n’écrit la fiche qu’une fois', () => {
  const w = monde();
  const corps = w.corps([action(w.boire())]);
  const [un, deux] = [w.envoyer(corps), w.envoyer(corps)];
  assert.deepEqual(deux, un);
  assert.equal(w.fiche().gourdes, 1);
  assert.equal(w.annonces.length, 1);
});

test('ce qui a changé depuis la lecture est relu avant d’écrire', () => {
  const w = monde();
  w.perdre(1);
  const corps = w.corps([champ('seance')]);
  w.m.db.prepare("UPDATE essai_fiches SET vie = 3 WHERE cle = 'j.antor'").run();
  const avant = w.photo();
  assert.deepEqual([refusDe(() => w.envoyer(corps)).code, refusDe(() => w.envoyer(corps)).detail], ['conflit', 'report_perime']);
  assert.deepEqual(w.photo(), avant);
});

test('un choix qui ne nomme rien, un participant absent, un corps illisible : refusés, rien n’est écrit', () => {
  const w = monde();
  const bue = w.boire();
  const avant = w.photo();
  const detail = (choix: ChoixReport[], plus: Partial<ReportEcrire> = {}) => refusDe(() => w.envoyer({ ...w.corps(choix), ...plus })).detail;
  assert.equal(detail([action('srv.999')]), 'choix_invalide');
  assert.equal(detail([action(bue, 'defait')]), 'choix_invalide', 'on ne défait que ce qui a été fait');
  assert.equal(detail([action(bue)], { participant: 'j.personne' }), 'participant_inconnu');
  assert.equal(detail([]), 'demande_invalide');
  assert.equal(detail([{ ...action(bue), v: 2 } as unknown as ChoixReport]), 'demande_invalide');
  assert.deepEqual(w.photo(), avant);
});

test('une séance close se reporte ; clore ne reporte rien', () => {
  const w = monde();
  w.perdre(2);
  w.m.socle('clore');
  assert.deepEqual([w.fiche().vie, w.lire().statut, w.de().lignes.length], [10, 'close', 1]);
  w.ecrire([champ('seance')]);
  assert.equal(w.fiche().vie, 8);
  assert.equal(w.m.seance.statut, 'close');
});

test('sous bail, rien n’est proposé et rien ne s’écrit ; la séance rapportée se reporte', async () => {
  const w = monde();
  w.perdre(2);
  const corps = w.corps([champ('seance')]);
  const p = await lirePaquet(w.m.db, w.m.moteur, w.mj, w.m.u, w.m.cle);
  const { bail } = await prendreBail(w.m.db, w.m.moteur, w.mj, w.m.u, w.m.cle, { empreinte: p.empreinte, appareil: 'Tablette de la table', modules: p.modules });
  assert.deepEqual(w.lire(), { statut: 'ouverte', emportee: 'Tablette de la table', participants: [] });
  const avant = w.photo();
  assert.equal(refusDe(() => w.envoyer(corps)).detail, 'seance_emportee');
  assert.deepEqual(w.photo(), avant);
  rendreBail(w.m.db, w.m.moteur, w.mj, w.m.u, w.m.cle, { bail });
  w.envoyer(corps);
  assert.equal(w.fiche().vie, 8);
});

test('la fiche de l’un n’est plus là : elle est dite, et les autres se reportent', () => {
  const w = monde();
  w.perdre(1);
  panne.proposer = true;
  assert.deepEqual(w.lire().participants.map((p) => [p.nom, p.illisible, p.lignes.length]), [['Antor', null, 1], ['Lise', 'Sa fiche n’est plus là.', 0]]);
  w.ecrire([champ('seance')]);
  assert.equal(w.fiche().vie, 9);
});

test('qui a été retiré de la séance ne se reporte plus', () => {
  const w = monde();
  w.perdre(1);
  const doc = w.m.lignes<{ etat: string }>("SELECT etat FROM seance_etats WHERE espace = 'fil'")[0]!;
  const fil = JSON.parse(doc.etat) as { participants: Record<string, { retire: boolean }> };
  fil.participants['j.antor']!.retire = true;
  w.m.db.prepare("UPDATE seance_etats SET etat = ? WHERE espace = 'fil'").run(JSON.stringify(fil));
  assert.deepEqual(w.lire().participants.map((p) => p.cle), ['j.lise']);
});

test('pour qui ne mène pas, le report n’existe pas', () => {
  const w = monde();
  w.m.ouvrirAux('membres');
  w.perdre(1);
  const corps = w.corps([champ('seance')]);
  const avant = w.photo();
  for (const acteur of [{ compteId: w.m.lea }, { compteId: w.m.zoe }, { compteId: w.m.antor, modeJoueur: true }]) {
    assert.equal(refusDe(() => w.lire(acteur)).code, 'introuvable');
    // The right comes before the body: nothing is learnt of what is wrong with it.
    for (const c of [corps, {}]) assert.deepEqual([refusDe(() => w.envoyer(c, acteur)).code, refusDe(() => w.envoyer(c, acteur)).detail], ['introuvable', undefined]);
  }
  assert.deepEqual(w.photo(), avant);
});

test('lire le report n’écrit rien', () => {
  const w = monde();
  w.perdre(1);
  w.boire();
  const avant = w.photo();
  w.lire();
  assert.deepEqual(w.photo(), avant);
});
