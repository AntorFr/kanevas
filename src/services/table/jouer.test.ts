import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
const { FauteModule } = await import('../../outils/table/seance/frontiere.js');
const { MODULES_ESSAI, HEROS_ESSAI, hasardSeme } = await import('../../outils/table/seance/monde-noyau.js');
const { replier } = await import('../../outils/table/seance/plier.js');
const { schemaLotReponse } = await import('../../outils/table/seance/portes.js');
const { poserModules } = await import('../../outils/registre.js');
const { lireDocuments, rangerDocuments, seanceParCle } = await import('./etats.js');
const { journalDeSeance, lireJournalSeance } = await import('./journal.js');
const { HASARD_SERVEUR, apportRafraichir, jouer, jouerDedans, moteurDesOutils } = await import('./jouer.js');
const { ErreurService } = await import('../erreurs.js');
const { contributionsActives } = await import('./gardes.js');
const { MondeJournal, refusDe } = await import('./monde-journal.js');
type Monde = InstanceType<typeof MondeJournal>;
type Annonce = import('./jouer.js').Annonce;

const journal = (m: Monde) => lireJournalSeance(m.db, journalDeSeance(m.db, m.seance.id)?.id);
const etat = <T = any>(m: Monde, espace: string): T => lireDocuments(m.db, m.seance.id)[espace]?.etat as T;
const version = (m: Monde, espace: string): number => lireDocuments(m.db, m.seance.id)[espace]!.version;
const bail = (m: Monde, statut = 'actif') => m.db.prepare(`INSERT INTO seance_baux (seance_id, plume, empreinte_paquet, modules, versions, depuis_rang, statut, pris_le)
  VALUES (?, 'b1', ?, '[]', '{}', 0, ?, '2030-01-09T20:00:00.000Z')`).run(m.seance.id, '0'.repeat(32), statut);

/** Every document of the base is the fold of the journal of the base: the rule of the whole model. */
function replieComme(m: Monde): void {
  const lignes = journal(m);
  for (const [espace, d] of Object.entries(lireDocuments(m.db, m.seance.id))) assert.deepEqual(replier(lignes, espace, d), d.etat, espace);
}

test('une ouverture range l’entrée, les états, les participants et le statut, d’un coup', () => {
  const m = new MondeJournal();
  const r = m.socle('ouvrir');
  assert.ok(schemaLotReponse.safeParse(r).success);
  assert.deepEqual(r.entrees.map((e) => [e.rang, e.entree.id, e.entree.sorte]), [[1, 'srv.1', 'table/socle:ouvrir']]);
  assert.deepEqual(r.versions, { fil: 1, 'entite:j.antor': 1, 'entite:j.lise': 1 });
  assert.deepEqual(m.lignes('SELECT cle, nom, source_cle, retire FROM seance_participants ORDER BY cle'),
    [{ cle: 'j.antor', nom: 'Antor', source_cle: 'antor', retire: 0 }, { cle: 'j.lise', nom: 'Lise', source_cle: 'lise', retire: 0 }]);
  const { statut, ouverte_le, mj_id, version: v } = m.seance;
  assert.deepEqual({ statut, ouverte_le, mj_id, v }, { statut: 'ouverte', ouverte_le: '2030-01-09T20:00:01.000Z', mj_id: m.antor, v: 2 });
  replieComme(m);
});

test('le journal relu et replié rend les états rangés, après des coups, des annulations et une remise', () => {
  const m = new MondeJournal().enDuel();
  const { reglement } = m.coup('j.lise');
  m.coup('j.antor');
  m.socle('annuler', { cible: reglement });
  const annulation = m.socle('annuler', { cible: m.coup('j.lise').reglement }).entrees[0]!.entree.id;
  m.socle('retablir', { cible: annulation });
  m.jouer({ sorte: 'essai/heros:boire', pour: 'j.lise', donnees: { objet: 'gourde' } });
  replieComme(m);
  m.socle('remettre', { espaces: ['episode:quai', 'entite:j.lise'], repere: 'debut' });
  replieComme(m);
  assert.deepEqual(etat(m, 'entite:j.lise').sac.gourde.reste, 2, 'la remise rend la gorgée');
  assert.equal(m.lignes('SELECT * FROM seance_remises').length, 2);
  assert.ok(m.lignes('SELECT * FROM seance_annulations').length > 0);
});

test('une version de document monte d’un par lot, quel que soit le nombre de commandes', () => {
  const m = new MondeJournal().ouvrir();
  const vie = { sorte: 'essai/heros:vie', pour: 'j.antor', donnees: { delta: -1 } };
  assert.deepEqual(m.jouer([vie, vie, vie]).versions, { 'entite:j.antor': 2 });
  assert.equal(etat(m, 'entite:j.antor').vie, 7);
});

test('une entrée et ses états s’écrivent ensemble ou pas du tout', () => {
  const m = new MondeJournal().enDuel();
  const avant = m.photo();
  const suivante = `srv.${journal(m).length + 1}`;
  // The last writes of the transaction fail: the entry, the documents and the projections fall with them.
  for (const table of ['seance_etats', 'seance_participants']) {
    m.db.exec(`CREATE TRIGGER panne BEFORE ${table === 'seance_etats' ? 'UPDATE ON seance_etats' : 'INSERT ON seance_participants'} BEGIN SELECT RAISE(ABORT, 'panne'); END`);
    assert.throws(() => m.socle('participant_ajouter', { ...HEROS_ESSAI[0], cle: 'j.noe', nom: 'Noé' }), /panne/);
    m.db.exec('DROP TRIGGER panne');
    assert.deepEqual(m.photo(), avant, table);
  }
  assert.equal(m.socle('participant_ajouter', { ...HEROS_ESSAI[0], cle: 'j.noe', nom: 'Noé' }).entrees[0]!.entree.id, suivante, 'le lot perdu n’a pas laissé de trou');
});

test('un lot est tout ou rien : la seconde commande refusée n’écrit pas la première', () => {
  const m = new MondeJournal().ouvrir();
  const avant = m.photo();
  const r = refusDe(() => m.jouer([{ sorte: 'essai/heros:vie', pour: 'j.antor', donnees: { delta: -1 } }, { sorte: 'essai/heros:boire', pour: 'j.antor', donnees: { objet: 'potion' } }]));
  assert.deepEqual(r, { code: 'invalide', detail: 'objet_absent', message: 'Le sac ne contient pas cet objet.', champ: 'objet', index: 1 });
  assert.deepEqual(m.photo(), avant);
});

test('une version attendue périmée est refusée, une version juste passe, sans version la commande est relative', () => {
  const m = new MondeJournal().ouvrir();
  const vie = { sorte: 'essai/heros:vie', pour: 'j.antor', donnees: { delta: -1 } };
  m.jouer(vie, { attendus: { 'entite:j.antor': 1 } });
  const avant = m.photo();
  assert.deepEqual([refusDe(() => m.jouer(vie, { attendus: { 'entite:j.antor': 1 } }))].map((e) => [e.code, e.detail]), [['conflit', 'seance_perimee']]);
  assert.equal(refusDe(() => m.jouer(vie, { attendus: { 'episode:absent': 1 } })).detail, 'seance_perimee', 'un espace qui n’existe pas n’est pas à jour');
  assert.deepEqual(m.photo(), avant);
  m.jouer(vie, { attendus: { 'entite:j.antor': 2 } });
  m.jouer(vie);
  assert.equal(etat(m, 'entite:j.antor').vie, 7);
});

test('un état écrit entre-temps par un autre fait tomber l’écriture', () => {
  const m = new MondeJournal().ouvrir();
  const etats = lireDocuments(m.db, m.seance.id);
  assert.throws(() => rangerDocuments(m.db, m.seance.id, etats, ['fil'], '2030-01-09T21:00:00.000Z'), /written meanwhile/);
});

test('un geste renvoyé est répondu, pas rejoué', () => {
  const m = new MondeJournal().enDuel();
  const vie = { sorte: 'essai/heros:vie', pour: 'j.antor', donnees: { delta: -1 } };
  const premier = m.jouer(vie, { geste: 'le-meme-geste' });
  const avant = m.photo();
  const annonces: Annonce[] = [];
  assert.deepEqual(m.jouer(vie, { geste: 'le-meme-geste' }, { annoncer: (a) => annonces.push(a) }), premier);
  assert.deepEqual(m.photo(), avant);
  assert.equal(annonces.length, 0);
  // An undo touches documents its own deltas do not name: the answer finds them again.
  const { reglement } = m.coup('j.lise');
  const annuler = { sorte: 'table/socle:annuler', donnees: { cible: reglement } };
  const r = m.jouer(annuler, { geste: 'geste-annule' });
  assert.deepEqual(Object.keys(r.versions).sort(), ['entite:j.lise', 'episode:quai']);
  assert.deepEqual(m.jouer(annuler, { geste: 'geste-annule' }), r);
  // It is still answered once the session is taken away: the device that lost the answer must be able to read it.
  bail(m);
  assert.deepEqual(m.jouer(annuler, { geste: 'geste-annule' }), r);
});

test('le même jeton d’un autre compte est un autre geste', () => {
  const m = new MondeJournal().ouvrir();
  m.ouvrirAux('participants');
  m.jouer({ sorte: 'essai/heros:vie', pour: 'j.lise', donnees: { delta: -1 } }, { geste: 'jeton-partage' });
  const pid = etat(m, 'fil').participants['j.lise'].pid;
  assert.deepEqual(m.commeJoueur(m.lea, { sorte: 'essai/heros:vie', pour: pid, donnees: { delta: -1 } }, 'jeton-partage'), { ok: true });
  assert.equal(etat(m, 'entite:j.lise').vie, 4);
});

test('sous bail, rien ne se joue en ligne ; bail rendu, tout se rejoue', () => {
  const m = new MondeJournal().ouvrir();
  bail(m);
  const vie = { sorte: 'essai/heros:vie', pour: 'j.antor', donnees: { delta: -1 } };
  assert.deepEqual([refusDe(() => m.jouer(vie))].map((e) => [e.code, e.detail]), [['conflit', 'seance_emportee']]);
  m.db.prepare("UPDATE seance_baux SET statut = 'rendu'").run();
  m.jouer(vie);
});

test('le statut suit le journal : préparée, ouverte, close, rouverte', () => {
  const m = new MondeJournal({ regles: { socle: { decider: (l, c, h) => (/:(clore|rouvrir)$/.test(c.sorte)
    ? { entrees: [{ sorte: c.sorte, forme: 1, regles: 1, donnees: {}, ecarts: [], annulable: 'toujours' }] }
    : { entrees: [{ sorte: c.sorte, forme: 1, regles: 1, donnees: {}, ecarts: [...l.naissanceFil({ sel: h.cle() }), ...(l.apport as any[]).flatMap((p) => l.naissance(p, h))], annulable: 'jamais' }] }) } } });
  const vie = { sorte: 'essai/heros:vie', pour: 'j.antor', donnees: { delta: -1 } };
  assert.equal(refusDe(() => m.jouer({ sorte: 'table/fil:noter', donnees: { texte: 'Trop tôt' } })).detail, 'seance_non_ouverte');
  m.ouvrir();
  assert.equal(refusDe(() => m.socle('ouvrir')).detail, 'seance_deja_ouverte');
  assert.equal(refusDe(() => m.socle('rouvrir')).detail, 'seance_non_close');
  const premiere = m.seance.ouverte_le;
  m.socle('clore');
  assert.equal(m.seance.statut, 'close');
  assert.ok(m.seance.close_le);
  assert.equal(refusDe(() => m.jouer(vie)).detail, 'seance_close');
  assert.equal(refusDe(() => m.jouer([{ sorte: 'table/socle:geste', donnees: { commandes: [{ ...vie, forme: 1 }] } }])).detail, 'seance_close');
  m.jouer([{ sorte: 'table/socle:rouvrir' }, vie]);
  assert.deepEqual([m.seance.statut, m.seance.close_le, m.seance.ouverte_le], ['ouverte', null, premiere]);
  assert.equal(refusDe(() => m.jouer([{ sorte: 'table/socle:clore' }, vie])).detail, 'seance_close', 'rien ne se joue après la clôture, même dans son lot');
  assert.equal(m.seance.version, 4, 'l’en-tête a changé trois fois');
});

test('le report ne passe pas par la porte des commandes', () => {
  const m = new MondeJournal().ouvrir();
  const reporter = { sorte: 'table/socle:reporter', forme: 1, donnees: { participant: 'j.antor', choix: [] } };
  assert.equal(refusDe(() => m.jouer(reporter)).detail, 'commande_reservee');
  assert.equal(refusDe(() => m.socle('geste', { commandes: [reporter] })).detail, 'commande_reservee');
  // Its own door reaches the decider of the core, which this trial world does not have.
  const lot = { geste: m.geste(), commandes: [reporter] };
  assert.equal(refusDe(() => jouerDedans(m.db, m.moteur, { compteId: m.antor }, m.u, m.cle, lot, { reporter: true })).detail, 'commande_inconnue');
});

test('qui ne peut pas lire la séance n’apprend pas qu’elle existe', () => {
  const m = new MondeJournal().ouvrir();
  const lot = (compteId: number, cle = m.cle, modeJoueur = false) => () => jouer(m.db, m.moteur, { compteId, modeJoueur }, m.u, cle, { geste: m.geste(), commandes: [{ sorte: 'table/fil:noter', forme: 1, donnees: { texte: 'x' } }] });
  const rien = refusDe(lot(m.antor, 'inconnue'));
  assert.equal(rien.code, 'introuvable');
  for (const f of [lot(m.lea), lot(m.tom), lot(m.zoe), lot(m.zoe, 'inconnue'), lot(m.antor, m.cle, true)]) assert.deepEqual(refusDe(f), rien);
  m.ouvrirAux('participants');
  assert.deepEqual(refusDe(lot(m.tom)), rien, 'un membre qui ne tient personne');
  m.db.prepare('DELETE FROM membres WHERE compte_id = ?').run(m.lea);
  assert.deepEqual(refusDe(lot(m.lea)), rien, 'un membre retiré, dès la requête suivante');
});

test('un joueur n’apprend que « ok » ou un seul refus', () => {
  const m = new MondeJournal().enDuel();
  m.ouvrirAux('membres');
  const { participants } = etat(m, 'fil');
  const pid = participants['j.lise'].pid;
  assert.deepEqual(m.commeJoueur(m.lea, { sorte: 'essai/heros:vie', pour: pid, donnees: { delta: -1 } }), { ok: true });
  const dernier = journal(m).at(-1) as any;
  assert.deepEqual(dernier.entree.acteur, { compte: m.lea, role: 'joueur', pour: 'j.lise', porte: 'ecran' });
  const non = refusDe(() => m.commeJoueur(m.lea, { sorte: 'essai/heros:vie', pour: 'j.lise', donnees: { delta: -1 } }));
  assert.deepEqual(non, { code: 'refuse', detail: 'refuse', message: non.message, champ: undefined, index: undefined });
  const refuses = [
    () => m.commeJoueur(m.lea, { sorte: 'essai/heros:vie', pour: participants['j.antor'].pid, donnees: { delta: -1 } }),
    () => m.commeJoueur(m.lea, { sorte: 'essai/heros:niveau', pour: pid, donnees: { vie_max: 90 } }),
    () => m.commeJoueur(m.lea, { sorte: 'table/socle:clore', pour: pid }),
    () => m.commeJoueur(m.lea, { rien: true }),
    () => m.commeJoueur(m.tom, { sorte: 'essai/heros:vie', pour: pid, donnees: { delta: -1 } }),
  ];
  for (const f of refuses) assert.deepEqual(refusDe(f), non);
  bail(m);
  assert.deepEqual(refusDe(() => m.commeJoueur(m.lea, { sorte: 'essai/heros:vie', pour: pid, donnees: { delta: -1 } })), non, 'un joueur n’apprend pas que la séance est emportée');
});

test('un MJ en mode joueur n’a que ce que son compte tient', () => {
  const m = new MondeJournal().ouvrir();
  m.ouvrirAux('participants');
  const mj = { compteId: m.antor, modeJoueur: true };
  const lot = (cle: string) => ({ geste: m.geste(), commandes: [{ sorte: 'essai/heros:vie', forme: 1, pour: etat(m, 'fil').participants[cle].pid, donnees: { delta: -1 } }] });
  assert.equal(refusDe(() => jouer(m.db, m.moteur, mj, m.u, m.cle, lot('j.antor'))).code, 'introuvable');
  m.db.prepare("UPDATE seance_participants SET compte_id = ? WHERE cle = 'j.antor'").run(m.antor);
  assert.deepEqual(jouer(m.db, m.moteur, mj, m.u, m.cle, lot('j.antor')), { ok: true });
  assert.equal(refusDe(() => jouer(m.db, m.moteur, mj, m.u, m.cle, lot('j.lise'))).detail, 'refuse');
});

test('on annonce après la transaction, une fois, avec l’avant et l’après', () => {
  const m = new MondeJournal().ouvrir();
  const vues: { dedans: boolean; ecrit: number; a: Annonce }[] = [];
  m.jouer({ sorte: 'essai/heros:vie', pour: 'j.antor', donnees: { delta: -4 } }, {}, {
    annoncer: (a) => vues.push({ dedans: m.db.inTransaction, ecrit: version(m, 'entite:j.antor'), a }),
  });
  assert.equal(vues.length, 1);
  const { dedans, ecrit, a } = vues[0]!;
  assert.deepEqual([dedans, ecrit, a.versions], [false, 2, { 'entite:j.antor': 2 }]);
  assert.deepEqual([(a.avant.etats['entite:j.antor']!.etat as any).vie, (a.apres.etats['entite:j.antor']!.etat as any).vie], [10, 6]);
  assert.throws(() => m.jouer({ sorte: 'essai/heros:boire', pour: 'j.antor', donnees: { objet: 'potion' } }, {}, { annoncer: () => assert.fail('un refus ne s’annonce pas') }));
});

test('une faute d’un module traverse le service et n’écrit rien', () => {
  const m = new MondeJournal({ regles: { heros: { decider: (_l, c) => ({ entrees: [{ sorte: c.sorte, forme: 1, regles: 1, donnees: c.donnees, annulable: 'toujours', ecarts: [{ espace: 'fil', chemin: '/scene', g: 'valeur', apres: 'x' }] }] }) } } }).ouvrir();
  const avant = m.photo();
  assert.throws(() => m.jouer({ sorte: 'essai/heros:vie', pour: 'j.antor', donnees: { delta: -1 } }), (e) => e instanceof FauteModule && e.code === 'ecart_interdit');
  assert.deepEqual(m.photo(), avant);
});

test('annuler une arrivée retire le participant et garde son document vide ; la rétablir le rend', () => {
  const m = new MondeJournal().ouvrir();
  const arrivee = m.socle('participant_ajouter', { ...HEROS_ESSAI[0], cle: 'j.noe', nom: 'Noé' }).entrees[0]!.entree.id;
  const annulation = m.socle('annuler', { cible: arrivee }).entrees[0]!.entree.id;
  assert.deepEqual(m.lignes("SELECT cle FROM seance_participants WHERE cle = 'j.noe'"), []);
  assert.deepEqual(m.lignes("SELECT etat, version FROM seance_etats WHERE espace = 'entite:j.noe'"), [{ etat: 'null', version: 2 }]);
  m.socle('retablir', { cible: annulation });
  assert.equal(m.lignes("SELECT cle FROM seance_participants WHERE cle = 'j.noe'").length, 1);
  assert.equal(etat(m, 'entite:j.noe').vie, 10);
  replieComme(m);
});

test('le hasard du serveur rend des nombres de [0, 1) et des noms conformes, tous différents', () => {
  const noms = new Set(Array.from({ length: 500 }, () => HASARD_SERVEUR.cle()));
  assert.equal(noms.size, 500);
  for (const n of noms) assert.match(n, /^[a-z0-9]{12}$/);
  const tirages = Array.from({ length: 2000 }, () => HASARD_SERVEUR.reel());
  assert.ok(tirages.every((v) => v >= 0 && v < 1));
  assert.ok(Math.abs(tirages.reduce((a, b) => a + b, 0) / 2000 - 0.5) < 0.05);
});

test('le moteur assemble les outils actifs de l’univers, et eux seuls ; leur contexte ne se bâtit qu’à la demande', () => {
  const demandes: unknown[] = [];
  const yeux: unknown[] = [];
  const outil = (cle: string, modules: any[], genres: string[]) => ({
    cle, libelle: cle, description: cle, type: 'aide' as const, portee: 'tous' as const, dependances: [], visibiliteParDefaut: { mj: true, joueur: false }, usages: [], reglages: {},
    ecran: { libelle: cle, icone: 'Dices', phrase: cle, groupe: 'univers' as const },
    seance: {
      modules: () => modules, mesures: [{ nom: 'essai.perdus', libelle: 'Perdus', unite: 'pt' }], genresElement: [],
      genresParticipant: genres.map((g) => ({ genre: g, module: g, libelle: g })),
      lies: (_db: unknown, _u: number, compte: number) => [{ genre: 'essai/heros', source: `compte-${compte}` }],
      amorcer: () => null, reserve: () => [], proposerReport: () => [], reporter: () => ({ statut: 'fait' }),
      descendre: (_db: unknown, a: unknown, _u: number, participants: unknown) => { demandes.push(participants); yeux.push(a); return { participants }; },
      contexte: (part: unknown) => ({ part }),
    },
  });
  poserModules([{ nom: 'essai', libelle: 'Essai', reglagesCommuns: {}, routes: async () => {}, outils: [
    outil('essai/regles', [MODULES_ESSAI.heros, MODULES_ESSAI.figurant], ['essai/heros', 'essai/figurant']), outil('essai/eteint', [MODULES_ESSAI.duel], []),
  ] } as any]);
  const m = new MondeJournal();
  const systeme = m.db.prepare("INSERT INTO systemes_jeu (nom, cree_le) VALUES ('Système', 'x')").run().lastInsertRowid;
  m.db.prepare('UPDATE univers SET systeme_id = ? WHERE id = ?').run(systeme, m.u);
  const moteur = moteurDesOutils({
    preparer: (_db, a, seance) => (yeux.push(a), { fil: MODULES_ESSAI.fil, element: (cle) => ({ cle, genre: 'x', forme: 1, section: null, position: 0, donnees: { seance: seance.cle } }) }),
  });
  assert.deepEqual(contributionsActives(m.db, m.u), []);
  m.db.prepare("INSERT INTO outils_univers (univers_id, outil, active) VALUES (?, 'essai/regles', 1)").run(m.u);
  assert.deepEqual(contributionsActives(m.db, m.u).map((c) => c.cle), ['essai/regles']);
  const regles = moteur.regles(m.db, { compteId: m.antor }, m.seance);
  assert.deepEqual([...regles.modules.keys()], ['table/fil', 'essai/heros', 'essai/figurant']);
  assert.deepEqual(regles.element('quai')!.donnees, { seance: 'la-balise' });
  assert.equal(demandes.length, 0);
  m.ouvrir();
  assert.deepEqual(regles.systeme('essai/heros'), { part: { participants: [{ genre: 'essai/heros', source: 'antor' }, { genre: 'essai/heros', source: 'lise' }] } });
  regles.systeme('essai/figurant');
  assert.equal(demandes.length, 1);
  assert.equal(regles.systeme('table/fil'), undefined);
  assert.deepEqual(moteur.lies!(m.db, m.u, 7), [{ genre: 'essai/heros', source: 'compte-7' }]);

  // The rules are read with the eyes of a GM, whoever asks: the one who opened the session, or another when that one no longer leads.
  const vus = (acteur: { compteId: number; modeJoueur?: boolean }) => {
    yeux.length = 0;
    moteur.regles(m.db, acteur, m.seance).systeme('essai/heros');
    return yeux;
  };
  assert.deepEqual(vus({ compteId: m.antor }), [{ compteId: m.antor }, { compteId: m.antor }]);
  assert.deepEqual(vus({ compteId: m.lea }), [{ compteId: m.antor }, { compteId: m.antor }], 'un joueur joue avec les règles du MJ');
  assert.deepEqual(vus({ compteId: m.antor, modeJoueur: true }), [{ compteId: m.antor }, { compteId: m.antor }], 'le mode joueur ne fausse pas une fiche');
  m.db.prepare("UPDATE membres SET role = 'mj' WHERE compte_id = ?").run(m.tom);
  assert.deepEqual(vus({ compteId: m.lea })[0], { compteId: m.antor }, 'celui qui a ouvert passe avant');
  m.db.prepare("UPDATE membres SET role = 'joueur' WHERE compte_id = ?").run(m.antor);
  assert.deepEqual(vus({ compteId: m.lea })[0], { compteId: m.tom });
});

test('deux séances du même univers ne se touchent pas', () => {
  const m = new MondeJournal().ouvrir();
  m.creerSeance('autre');
  jouer(m.db, { ...m.moteur, hasard: hasardSeme(9) }, { compteId: m.antor }, m.u, 'autre', { geste: m.geste(), commandes: [{ sorte: 'table/socle:ouvrir', forme: 1, donnees: {} }] });
  const id = seanceParCle(m.db, m.u, 'autre')!.id;
  m.jouer({ sorte: 'essai/heros:vie', pour: 'j.antor', donnees: { delta: -1 } });
  assert.equal(lireJournalSeance(m.db, journalDeSeance(m.db, id)!.id).length, 1);
  assert.equal((lireDocuments(m.db, id)['entite:j.antor']!.etat as any).vie, 10);
});

test('rafraîchir : le service relit la fiche de chaque participant nommé par son outil, qui en fait les écarts', () => {
  const lues: unknown[] = [];
  const fiches: Record<string, { vie: number } | null> = { antor: { vie: 10 }, lise: { vie: 9 } };
  const outil = {
    genresParticipant: [{ genre: 'essai/heros', module: 'essai/heros', libelle: 'Héros' }],
    amorcer: (_db: unknown, acteur: { compteId: number }, univers: number, quoi: { genre: string; source: string }) => {
      lues.push([acteur.compteId, univers, quoi]);
      const fiche = fiches[quoi.source];
      if (!fiche) throw new ErreurService('introuvable', 'Cette fiche n’existe plus.');
      return fiche;
    },
    rafraichir: (q: { espace: string; etat: unknown; amorce: unknown }, contexte: unknown) => {
      assert.deepEqual(contexte, { nom: 'essai' }, 'le contexte du système de l’outil');
      return [{ espace: q.espace, chemin: '/derive/vie_max', g: 'nombre' as const, delta: (q.amorce as { vie: number }).vie - (q.etat as { derive: { vie_max: number } }).derive.vie_max }];
    },
  } as never;
  const m: Monde = new MondeJournal({ moteur: {
    apport: (db, acteur, seance, lue, commandes, regles) => apportRafraichir(db, acteur, seance, lue, commandes, regles, [outil])
      ?? (commandes.some((c) => c.sorte.endsWith(':ouvrir')) ? HEROS_ESSAI.map((h) => ({ ...h, source: { outil: 'essai/heros', cle: h.cle.slice(2), id: null } })) : undefined),
  } });
  m.ouvrir();
  assert.deepEqual(lues, [], 'une autre commande ne relit rien');
  const r = m.socle('rafraichir', { participants: ['j.antor', 'j.lise', 'j.lise'] });
  assert.deepEqual(lues, [[m.antor, m.u, { genre: 'essai/heros', source: 'antor' }], [m.antor, m.u, { genre: 'essai/heros', source: 'lise' }]]);
  assert.deepEqual(r.entrees[0]!.entree.ecarts, [{ espace: 'entite:j.lise', chemin: '/derive/vie_max', g: 'nombre', delta: 3 }]);
  assert.equal(etat(m, 'entite:j.lise').derive.vie_max, 9);
  replieComme(m);
  // A sheet that no longer reads refuses the gesture, and names the participant.
  fiches.antor = null;
  const avant = m.photo();
  const refus = refusDe(() => m.socle('rafraichir', { participants: ['j.antor'] }));
  assert.deepEqual([refus.code, refus.detail, refus.champ], ['conflit', 'fiche_illisible', 'j.antor']);
  assert.match(refus.message, /La fiche de Antor ne se lit plus/);
  assert.deepEqual(m.photo(), avant);
});

test('le moteur du serveur fait lui-même l’apport d’un rafraîchissement, quel que soit celui du socle', () => {
  const m = new MondeJournal().ouvrir();
  const moteur = moteurDesOutils({ preparer: () => ({ fil: MODULES_ESSAI.fil }), apport: () => 'celui du socle' });
  const regles = m.moteur.regles(m.db, { compteId: m.antor }, m.seance);
  const lue = { etats: lireDocuments(m.db, m.seance.id), journal: [] };
  const apport = (sorte: string) => moteur.apport!(m.db, { compteId: m.antor }, m.seance, lue as never, [{ sorte, forme: 1, donnees: { participants: ['j.lise'] } }] as never, regles);
  // No active tool brings a refresh in this universe: nothing is read again, and the list is empty.
  assert.deepEqual(apport('table/socle:rafraichir'), []);
  assert.equal(apport('table/socle:ouvrir'), 'celui du socle');
});
