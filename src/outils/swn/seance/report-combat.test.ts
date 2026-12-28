// The report of a ship from end to end: the real routes, the real base, the real catalogue and a real design. The GM changes a ship
// at the table, ticks lines one by one, and the COMBAT SHEET is read again; then the same by an agent, on a closed session only.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
delete process.env.DB_PATH;

const { fichierExemple, fichierSysteme, mondeCatalogues } = await import('../monde-catalogues-seance.js');
const { outilsSeance } = await import('../../table/assistant.js');

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;
type Monde = Awaited<ReturnType<typeof mondeCatalogues>>;
const S = 'la-passe';
let m: Monde;
let ecriture = '';
const jetonSeance = () => m.jeton('antor', 'ecriture', ['table/seance', 'swn/seance']);
const ok = (r: { statusCode: number; body: string; json(): unknown }): Any => { assert.ok(r.statusCode < 300, r.body); return r.statusCode === 204 ? null : r.json(); };
const appel = (method: 'GET' | 'PUT' | 'POST', chemin: string, payload?: object) =>
  m.app.inject({ method, url: `/api/univers/${m.u}/outils/table/seance/seances/${S}${chemin}`, headers: { cookie: m.cookies.antor! }, ...(payload ? { payload } : {}) });
let n = 0;
const geste = (): string => `geste-${String(n += 1).padStart(4, '0')}`;
const jouer = async (sorte: string, donnees: object = {}, participant?: string) =>
  ok(await appel('POST', '/commandes', { geste: geste(), commandes: [{ sorte, forme: 1, donnees, ...(participant === undefined ? {} : { espace: `entite:${participant}` }) }] }));
const lire = async (participant: string): Promise<Any> => ok(await appel('GET', '/report')).participants.find((p: Any) => p.cle === participant);
const champ = (chemin: string, choix = 'seance') => ({ v: 1, sorte: 'champ', chemin, choix });
const ecrire = async (participant: string, choix: object[], empreinte?: string) =>
  appel('PUT', '/report', { geste: geste(), participant, empreinte: empreinte ?? (await lire(participant)).empreinte, choix });
const combat = async (cle: string): Promise<Any> => ok(await m.session('antor', 'GET', `/vaisseaux_combat/${cle}`));
const chemins = async (participant: string): Promise<string[]> => (await lire(participant)).lignes.map((l: Any) => l.chemin ?? `${l.action.type} ${l.jouable}`);
const conceptions = () => JSON.stringify(m.db.prepare('SELECT * FROM swn_conceptions').all());

const ORAK = 'vaisseau.orak', MANTE = 'vaisseau.la-mante', VEDETTE = 'vaisseau.vedette';
before(async () => {
  m = await mondeCatalogues();
  ecriture = m.jeton('antor', 'ecriture');
  ok(await m.equiper());
  ok(await m.parJeton(ecriture, 'PUT', '/catalogue?niveau=systeme', fichierSysteme()));
  ok(await m.parJeton(ecriture, 'PUT', '/catalogue?niveau=univers', fichierExemple()));
  ok(await m.parJeton(ecriture, 'PUT', '/catalogue', { catalogue: 'swn/seance', version: 'c', vaisseaux_combat: [
    { cle: 'orak', nom: 'Vent d’Orak', donnees: { v: 1, coque: { source: 'conception', conception: m.orak }, equipage: { genre: 'joueurs' } } },
  ] }));
  const lue = ok(await appel('PUT', '', { titre: 'La passe' }));
  ok(await appel('PUT', '/participants', { version_lue: lue.version, participants: ['orak', 'la-mante', 'vedette'].map((source) => ({ genre: 'swn/vaisseau', source })) }));
  await jouer('table/socle:ouvrir');
});
after(async () => { await m.app.close(); });

test('un vaisseau issu d’une conception : ce qui est coché devient un ajustement de sa fiche de combat, la conception ne bouge pas', async () => {
  const avant = await combat('orak');
  const dessins = conceptions();
  await jouer('swn/vaisseau:regler', { ca: avant.combat.ca + 2, armure: avant.combat.armure + 1 }, ORAK);
  const lu = await lire(ORAK);
  assert.deepEqual(lu.lignes.map((l: Any) => [l.chemin, l.seance, l.fiche, l.attend]), [
    ['/chiffres/ca', avant.combat.ca + 2, avant.combat.ca, true], ['/chiffres/armure', avant.combat.armure + 1, avant.combat.armure, true],
  ]);
  assert.deepEqual((await combat('orak')).donnees, avant.donnees, 'rien ne part seul');
  ok(await ecrire(ORAK, [champ('/chiffres/ca')]));
  const apres = await combat('orak');
  assert.deepEqual(apres.donnees.coque, { source: 'conception', conception: m.orak, ajustements: { ca: avant.combat.ca + 2 } });
  assert.deepEqual([apres.combat.ca, apres.combat.armure, apres.sans_ajustements.ca], [avant.combat.ca + 2, avant.combat.armure, avant.combat.ca]);
  assert.equal(conceptions(), dessins);
  assert.deepEqual(await chemins(ORAK), ['/chiffres/armure'], 'ce qui n’a pas été coché reste proposé');
});

test('la fiche a changé entre-temps : refusé, rien n’est écrit ; relue, la ligne est un conflit', async () => {
  await jouer('swn/vaisseau:regler', { ca: 17, vitesse: 6 }, MANTE);
  const { empreinte } = await lire(MANTE);
  const f = await combat('la-mante');
  const ailleurs = { ...f.donnees, coque: { ...f.donnees.coque, ca: 16 } };
  ok(await m.parJeton(ecriture, 'PUT', '/catalogue', { catalogue: 'swn/seance', version: 'd', vaisseaux_combat: [{ cle: 'la-mante', nom: f.nom, donnees: ailleurs }] }));
  const r = await ecrire(MANTE, [champ('/chiffres/ca')], empreinte);
  assert.deepEqual([r.statusCode, r.json().code], [409, 'report_perime']);
  assert.deepEqual((await combat('la-mante')).donnees, ailleurs);
  assert.deepEqual((await lire(MANTE)).lignes.map((l: Any) => [l.chemin, l.proposition]), [['/chiffres/ca', 'conflit'], ['/chiffres/vitesse', 'ecrire']]);
  ok(await ecrire(MANTE, [champ('/chiffres/ca', 'fiche'), champ('/chiffres/vitesse')]));
  assert.deepEqual((await combat('la-mante')).donnees.coque, { ...ailleurs.coque, vitesse: 6 });
  assert.deepEqual(await chemins(MANTE), []);
});

test('les chiffres vont à la fiche et les blessures à l’état durable, en une seule écriture ; un choix faux n’écrit ni l’un ni l’autre', async () => {
  await jouer('swn/vaisseau:regler', { pv_max: 30 }, MANTE);
  await jouer('swn/vaisseau:systeme', { id: 'moteurs', rang: 0 }, MANTE);
  const avant = await combat('la-mante');
  const etats = () => JSON.stringify(m.db.prepare('SELECT * FROM swn_vaisseaux_etat').all());
  const sain = etats();
  const lues = await chemins(MANTE);
  assert.ok(lues.includes('/chiffres/pv_max') && lues.length > 1, lues.join());
  const blessure = lues.find((c) => !c.startsWith('/chiffres/'))!;
  const faux = await ecrire(MANTE, [champ('/chiffres/pv_max'), champ(blessure), champ('/systemes/nul/etat')]);
  assert.deepEqual([faux.statusCode, faux.json().code], [400, 'choix_invalide']);
  assert.deepEqual([(await combat('la-mante')).version, etats()], [avant.version, sain]);
  ok(await ecrire(MANTE, [champ('/chiffres/pv_max'), champ(blessure)]));
  assert.equal((await combat('la-mante')).combat.pv, 30);
  assert.notEqual(etats(), sain);
});

test('une fiche du système : c’est l’univers qui en reçoit une copie, celle du système ne bouge pas', async () => {
  await jouer('swn/vaisseau:regler', { ca: 16 }, VEDETTE);
  ok(await ecrire(VEDETTE, [champ('/chiffres/ca')]));
  assert.equal((await combat('vedette')).combat.ca, 16);
  const systeme = ok(await m.parJeton(ecriture, 'GET', '/catalogue?niveau=systeme&nature=vaisseaux_combat')).elements;
  assert.deepEqual(systeme.map((e: Any) => [e.cle, e.donnees.donnees.coque.ca]), [['vedette', 14]]);
  assert.deepEqual(await chemins(VEDETTE), []);
});

test('un vaisseau improvisé : gardé, il peut créer sa fiche, une seule, sous une clé libre ; il s’y compare ensuite', async () => {
  const { combat: chiffres } = await combat('la-mante');
  await jouer('table/socle:participant_ajouter', { cle: 'vaisseau.epave', genre: 'swn/vaisseau', nom: 'La Mante', portee: 'seance', source: null, amorce: { nom: 'La Mante', combat: chiffres, source: null } });
  const EPAVE = 'vaisseau.epave';
  await jouer('swn/vaisseau:regler', { ca: 11 }, EPAVE);
  assert.deepEqual(await chemins(EPAVE), []);
  await jouer('swn/vaisseau:garder', {}, EPAVE);
  await jouer('swn/vaisseau:garder', {}, EPAVE);
  const lignes = (await lire(EPAVE)).lignes;
  assert.deepEqual(lignes.map((l: Any) => [l.jouable, l.attend]), [[true, true], [true, true]]);
  const choix = lignes.map((l: Any) => ({ v: 1, sorte: 'durable', entree: l.entree, n: l.n, statut: 'fait' }));
  ok(await ecrire(EPAVE, choix));
  const creee = await combat('la-mante-2');
  assert.deepEqual([creee.nom, creee.combat.ca, creee.donnees.coque.source], ['La Mante', 11, 'saisie']);
  assert.equal((await m.session('antor', 'GET', '/vaisseaux_combat/la-mante-3')).statusCode, 404);
  assert.deepEqual(await chemins(EPAVE), []);
  await jouer('swn/vaisseau:regler', { ca: 12 }, EPAVE);
  assert.deepEqual(await chemins(EPAVE), ['/chiffres/ca'], 'il a désormais sa fiche');
  ok(await ecrire(EPAVE, [champ('/chiffres/ca')]));
  assert.equal((await combat('la-mante-2')).combat.ca, 12);
});

test('par un agent ou un jeton : refusé tant que la séance n’est pas close, puis seulement ce qui est nommé', async () => {
  const outil = (nom: string) => outilsSeance({ db: m.db, acteur: m.mj, universId: m.u, role: 'mj', porte: 'mcp', niveau: 'ecriture' } as never).find((o) => o.nom === nom)!;
  const jouerOutil = async (nom: string, args: object): Promise<Any> => outil(nom).executer({ seance: S, ...args });
  const lu = (await jouerOutil('seance_report_lire', { participant: ORAK })).donnees;
  assert.deepEqual([lu.statut, lu.participants.length, lu.participants[0].lignes[0].chemin], ['ouverte', 1, '/chiffres/armure']);
  const envoi = { participant: ORAK, empreinte: lu.participants[0].empreinte, choix: [champ('/chiffres/armure')] };
  const avant = await combat('orak');
  const refus = await jouerOutil('seance_report_ecrire', envoi);
  assert.deepEqual([refus.ok, refus.code, refus.evenement], [false, 'seance_non_close', undefined]);
  const parJeton = await m.app.inject({ method: 'PUT', url: `/api/v1/univers/${m.u}/outils/table/seance/seances/${S}/report`, headers: { authorization: `Bearer ${jetonSeance()}` }, payload: { geste: geste(), ...envoi } });
  assert.deepEqual([parJeton.statusCode, parJeton.json().code], [409, 'seance_non_close']);
  assert.equal((await combat('orak')).version, avant.version);

  await jouer('table/socle:clore');
  assert.deepEqual((await jouerOutil('seance_report_ecrire', { ...envoi, empreinte: 'f'.repeat(32) })).code, 'report_perime');
  assert.equal((await jouerOutil('seance_report_ecrire', { ...envoi, choix: [] })).ok, false);
  assert.equal((await jouerOutil('seance_report_lire', { participant: 'vaisseau.absent' })).code, 'introuvable');
  const ecrit = await jouerOutil('seance_report_ecrire', envoi);
  assert.equal(ecrit.ok, true, JSON.stringify(ecrit));
  assert.deepEqual([ecrit.donnees.reste.lignes, ecrit.evenement.libelle], [[], 'Report de « Vent d’Orak » écrit (séance « La passe »)']);
  assert.equal((await combat('orak')).combat.armure, avant.combat.armure + 1);
  const { entree } = m.db.prepare('SELECT entree FROM seance_entrees ORDER BY rowid DESC LIMIT 1').get() as { entree: string };
  const { sorte, acteur } = JSON.parse(entree);
  assert.deepEqual([sorte, acteur.compte, acteur.porte], ['table/socle:reporter', m.mj.compteId, 'jeton'], 'le journal garde l’auteur');
});
