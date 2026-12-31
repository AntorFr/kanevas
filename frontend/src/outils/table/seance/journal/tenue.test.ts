// The journal of a session on the example, played by the engine of the page: what the screens are given, undo then redo, what the
// banner offers after a gesture, and what the key « Annuler » refuses to choose. No screen here: the store and the pure functions.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { SEANCE_EXEMPLE as S } from '../../../../../../src/outils/swn/seance/exemples/seance-exemple';
import type { CommandeEnvoyee } from '../../../../../../src/outils/table/seance/contrat';
import type { LigneJournal } from '../../../../../../src/outils/table/seance/portes';
import { depotMemoire } from '../donnees/depot-memoire';
import { monterJeu } from '../donnees/jeu';
import { accesMoteur } from '../donnees/moteur';
import { ErreurAcces, type AccesSeance } from '../donnees/port';
import { refusDeClose, vautEncore } from '../gestes';
import { direEchec, raisonFermee } from './echecs';
import { JOURNAL_VIDE, RAISON_PLUSIEURS, RAISON_RIEN, aAnnuler, allonger, derniersJets, desDits, estDite, lieuDeScene, sections, type Journal, type LigneDite } from './lecture';
import { SECONDES_BANDEAU, journalDe, tenirJournal, type Bandeau, type TenueJournal } from './tenue';

const fil = (nom: string, donnees: Record<string, unknown>): CommandeEnvoyee => ({ sorte: `table/fil:${nom}`, forme: 1, donnees });
const jouable = (): AccesSeance => accesMoteur({ depot: depotMemoire({ univers: S.univers, paquet: S.paquet, bail: S.bail }), monter: monterJeu });

/** A clock moved by hand: nothing here waits. */
function horloge() {
  const attendus = new Map<object, { f: () => void; ms: number }>();
  return {
    minuteur: (f: () => void, ms: number) => { const moi = {}; attendus.set(moi, { f, ms }); return () => void attendus.delete(moi); },
    attendus: () => [...attendus.values()].map((a) => a.ms),
    sonner: () => { const tous = [...attendus.values()]; attendus.clear(); for (const a of tous) a.f(); },
  };
}
/** The store followed by a screen, once a first reading answered. */
async function suivie(acces: AccesSeance) {
  const h = horloge();
  const tenue = tenirJournal(acces, h.minuteur);
  const arreter = tenue.abonner(() => {});
  await jusqua(tenue, () => tenue.lire().pret);
  return { tenue, arreter, h };
}
/** Resolves when the store says so: it is asked again at each of its changes. */
const jusqua = (tenue: TenueJournal, vrai: () => boolean): Promise<void> => new Promise((ok) => {
  if (vrai()) return ok();
  const arreter = tenue.abonner(() => { if (vrai()) { arreter(); ok(); } });
});
const derniere = (j: Journal): LigneDite => { const l = j.lignes.at(-1)!; assert.ok(estDite(l)); return l; };
const offert = (b: Bandeau | null): string | null => (b === null ? null : b.genre === 'echec' ? 'échec' : `${b.genre} ${b.visee.id}`);
/** What the access says of the whole journal, page after page. */
async function relu(acces: AccesSeance): Promise<LigneJournal[]> {
  const lignes: LigneJournal[] = [];
  for (let apres: number | null = 0; apres !== null;) { const p = await acces.lireJournal({ apres }); lignes.push(...p.lignes); apres = p.suite; }
  return lignes;
}
/** What a gesture changes in the state of the thread, without its version. */
const notes = async (acces: AccesSeance): Promise<string[]> => Object.values((await acces.lireFil()).etat.notes).map((n) => n.texte);

test('un geste annulable montre son bandeau, annuler puis rétablir : l’état suit, la ligne barrée reste, et chaque pas offre le suivant', async () => {
  const acces = jouable();
  const { tenue, arreter, h } = await suivie(acces);
  assert.equal(tenue.lire().bandeau, null, 'opening the journal is not a gesture');
  const avant = await notes(acces);

  assert.equal(await tenue.jouer([fil('noter', { texte: 'La grille grince.' })]), true);
  const note = derniere(tenue.lire().journal);
  assert.equal(offert(tenue.lire().bandeau), `fait ${note.entree.id}`);
  assert.equal(tenue.lire().bandeau!.phrase, 'Note : « La grille grince. »');
  assert.deepEqual(await notes(acces), [...avant, 'La grille grince.']);

  assert.equal(await tenue.annuler(note.entree.id), true);
  const undo = derniere(tenue.lire().journal);
  assert.equal(undo.entree.sorte, 'table/socle:annuler');
  assert.equal(offert(tenue.lire().bandeau), `annule ${undo.entree.id}`);
  assert.deepEqual(await notes(acces), avant);
  const barree = sections(tenue.lire().journal, { lieu: () => 'Ici' }).sections[0]!.entrees.find((e) => e.cle === note.entree.id)!;
  assert.deepEqual([barree.titre, barree.annulee, barree.retour], ['Note : « La grille grince. »', 'Annulée', undefined]);

  assert.equal(await tenue.retablir(undo.entree.id), true);
  assert.deepEqual(await notes(acces), [...avant, 'La grille grince.']);
  // Given back, the gesture may be undone again: the banner aims at the note, not at the « Rétabli ».
  assert.equal(offert(tenue.lire().bandeau), `fait ${note.entree.id}`);
  assert.equal(tenue.lire().bandeau!.phrase, 'Rétabli : Note : « La grille grince. »');
  const lignes = sections(tenue.lire().journal, { lieu: () => 'Ici' }).sections[0]!.entrees;
  assert.equal(lignes.find((e) => e.cle === undo.entree.id)!.annulee, 'Rétablie');
  assert.equal(lignes.find((e) => e.cle === note.entree.id)!.annulee, undefined);

  // The line by line count of the page is the one of the access.
  assert.deepEqual(tenue.lire().journal.lignes, await relu(acces));
  assert.deepEqual(h.attendus(), [SECONDES_BANDEAU * 1000]);
  h.sonner();
  assert.equal(tenue.lire().bandeau, null, 'its time over, the banner leaves; the journal keeps the way back');
  arreter();
});

test('chaque geste annulable du fil passe par le bandeau : lancer une scène, un jet, un compteur, montrer, couper le son', async () => {
  const acces = jouable();
  const { tenue, arreter } = await suivie(acces);
  const gestes: CommandeEnvoyee[] = [
    fil('lancer', { scene: 'relais', mise_en_place: 'rien' }), fil('jet_libre', { formule: '2d6' }), fil('compteur', { sur: 'mefiance', delta: 1 }),
    fil('montrer', { vue: { genre: 'image', image: 'plan-du-quai' } }), fil('masquer', {}), fil('trouvaille', { trouvaille: 'badge-d-acces', par: null }),
    { sorte: 'table/socle:geste', forme: 1, donnees: { commandes: [fil('noter', { texte: 'un' }), fil('noter', { texte: 'deux' })] } },
  ];
  for (const g of gestes) {
    assert.equal(await tenue.jouer([g]), true, g.sorte);
    const b = tenue.lire().bandeau;
    assert.equal(b?.genre, 'fait', g.sorte);
    assert.equal((b as { ligne: LigneDite }).ligne.entree.sorte, g.sorte, 'one touch is one gesture: the mother, not its daughters');
    assert.equal(await tenue.annuler((b as { visee: { id: string } }).visee.id), true, g.sorte);
    assert.equal(tenue.lire().bandeau?.genre, 'annule', g.sorte);
  }
  arreter();
});

test('un geste joué par une autre partie de l’écran a son bandeau aussi ; un geste qui ne s’annule pas n’en a pas', async () => {
  const acces = jouable();
  const { tenue, arreter } = await suivie(acces);
  await acces.commander([fil('noter', { texte: 'Venue des notes.' })]);
  await jusqua(tenue, () => tenue.lire().bandeau !== null);
  assert.equal(tenue.lire().bandeau!.phrase, 'Note : « Venue des notes. »');
  // A free roll writes a line and touches no state: its signal names no space, and its line is read all the same.
  await acces.commander([fil('jet_libre', { formule: '2d6' })]);
  await jusqua(tenue, () => tenue.lire().bandeau?.phrase.startsWith('Lancé : 2d6') === true);
  tenue.fermerBandeau();
  assert.equal(await tenue.jouer([{ sorte: 'table/socle:clore', forme: 1, donnees: {} }]), true);
  assert.equal(tenue.lire().bandeau, null);
  assert.equal(aAnnuler(tenue.lire().journal).raison, 'Ce geste ne s\'annule pas.');
  arreter();
});

test('un seul chemin de retour par geste : ce qu’une autre partie de l’écran reprend elle-même n’est pas offert par le bandeau', async () => {
  const acces = jouable();
  const { tenue, arreter } = await suivie(acces);
  // Written from here and kept silent: the caller gets the entry, the banner offers nothing, not even for one reading.
  const vus: (string | null)[] = [];
  const fin = tenue.abonner(() => vus.push(offert(tenue.lire().bandeau)));
  const ecrit = await tenue.ecrire([fil('noter', { texte: 'Reprise ailleurs.' })], { tu: true });
  assert.equal(ecrit?.entrees.length, 1);
  assert.deepEqual([...new Set(vus)], [null]);
  assert.equal(derniere(tenue.lire().journal).entree.id, ecrit!.entrees[0]!.entree.id, 'the journal keeps its line, and its own way back');
  fin();
  // Written by another part, which says so once its answer came: the banner that was already up comes down.
  const r = await acces.commander([fil('noter', { texte: 'Dite ailleurs.' })]);
  await jusqua(tenue, () => tenue.lire().bandeau !== null);
  tenue.taire(r.entrees[0]!.entree.id);
  assert.equal(tenue.lire().bandeau, null);
  // The next gesture is offered as any other; a gesture that is not silenced keeps its banner.
  assert.equal(await tenue.jouer([fil('noter', { texte: 'Dite ici.' })]), true);
  assert.equal(tenue.lire().bandeau?.phrase, 'Note : « Dite ici. »');
  // A refusal is said, silenced or not.
  assert.equal(await tenue.ecrire([fil('lancer', { scene: 'nulle-part', mise_en_place: 'tout' })], { tu: true }), null);
  assert.equal(tenue.lire().bandeau?.genre, 'echec');
  arreter();
});

test('un geste refusé dit sa raison dans le bandeau, et rien n’est écrit', async () => {
  const acces = jouable();
  const { tenue, arreter } = await suivie(acces);
  const avant = tenue.lire().journal.lignes.length;
  const premier = tenue.lire().journal.lignes.find((l): l is LigneDite => estDite(l) && l.entree.annulable === 'jamais')!;
  assert.equal(await tenue.annuler(premier.entree.id), false);
  assert.deepEqual(tenue.lire().bandeau, { genre: 'echec', phrase: 'Ce geste ne s\'annule pas.' });
  assert.equal(tenue.lire().journal.lignes.length, avant);
  assert.equal(tenue.lire().occupe, false);
  arreter();
});

test('un journal qui ne se relit pas garde ce qu’il montrait et le dit, puis se rattrape au signal suivant', async () => {
  const vrai = jouable();
  let coupe = false;
  const acces: AccesSeance = { ...vrai, lireJournal: async (d) => { if (coupe) throw new ErreurAcces('indisponible'); return vrai.lireJournal(d); } };
  const { tenue, arreter } = await suivie(acces);
  const avant = tenue.lire().journal;
  coupe = true;
  await vrai.commander([fil('noter', { texte: 'Pendant la coupure.' })]);
  await jusqua(tenue, () => tenue.lire().enRetard);
  assert.equal(tenue.lire().journal, avant);
  coupe = false;
  await vrai.commander([fil('noter', { texte: 'Après.' })]);
  await jusqua(tenue, () => !tenue.lire().enRetard);
  assert.deepEqual(tenue.lire().journal.lignes, await relu(vrai));
  arreter();
});

test('un journal de plusieurs pages est lu en entier, puis seulement à partir de sa fin', async () => {
  const vrai = jouable();
  for (let i = 0; i < 3; i++) await vrai.commander(Array.from({ length: 100 }, (_, n) => fil('noter', { texte: `${i}-${n}` })));
  const demandes: (number | undefined)[] = [];
  const acces: AccesSeance = { ...vrai, lireJournal: (d) => { demandes.push(d?.apres); return vrai.lireJournal(d); } };
  const { tenue, arreter } = await suivie(acces);
  const total = tenue.lire().journal.lignes.length;
  assert.equal(total, (await relu(vrai)).length);
  assert.ok(total > 200 && demandes.length === 2, String(demandes));
  demandes.length = 0;
  await tenue.jouer([fil('noter', { texte: 'La dernière.' })]);
  assert.ok(demandes.every((d) => d !== undefined && d >= total), String(demandes));
  // Closed then opened again, what was written meanwhile is read, and is not a gesture just made.
  arreter();
  await vrai.commander([fil('noter', { texte: 'Panneau fermé.' })]);
  const rouvrir = tenue.abonner(() => {});
  await jusqua(tenue, () => tenue.lire().journal.lignes.length === total + 2);
  assert.equal(tenue.lire().bandeau, null);
  rouvrir();
  assert.equal(journalDe(acces), journalDe(acces), 'one store per access');
});

const lignesExemple = (): Journal => allonger(JOURNAL_VIDE, S.lignes);

test('le journal d’exemple : par soirée et par scène, la dernière d’abord ; un lieu retrouvé est une autre section', () => {
  const j = lignesExemple();
  const titres = Object.fromEntries(S.paquet.scenes.map((s) => [s.cle, s.titre]));
  const { sections: s, reste } = sections(j, { lieu: lieuDeScene(titres), combien: 1000 });
  assert.equal(reste, 0);
  assert.match(s[0]!.titre, /^Soirée 1 · Le sillage/);
  assert.equal(new Set(s.map((x) => x.titre)).size, s.length);
  assert.equal(s.flatMap((x) => x.entrees).length, S.lignes.length, 'no line is ever left out');
  const court = sections(j, { lieu: () => 'Ici', combien: 10 });
  assert.equal(court.reste, S.lignes.length - 10);
  assert.deepEqual(sections(allonger(JOURNAL_VIDE, S.lignes.slice(0, 3)), { lieu: (l) => (l.rang === 2 ? 'B' : 'A') }).sections.map((x) => x.titre), ['A, suite', 'B', 'A']);
});

test('une ligne illisible et une ligne jamais comptée restent au journal et disent pourquoi', () => {
  const lue = S.lignes.find(estDite)!;
  const j = allonger(JOURNAL_VIDE, [
    { ...lue, rang: 1, compte: false, refus: 'Règle inconnue.' }, { rang: 2, illisible: true, entree: '?', refus: 'Enveloppe abîmée.', recu_le: '2027-03-06T20:00:00.000Z' },
  ]);
  const [illisible, refusee] = sections(j, { lieu: () => 'Ici' }).sections[0]!.entrees;
  assert.deepEqual([illisible!.titre, illisible!.detail, illisible!.annulee], ['Ligne illisible', 'Enveloppe abîmée.', 'Jamais comptée']);
  assert.equal(refusee!.annulee, 'Jamais comptée : Règle inconnue.');
  assert.equal(aAnnuler(j).raison, RAISON_RIEN);
});

test('en ligne, la touche « Annuler » ne choisit pas entre deux comptes : elle le dit ; sous un bail elle vise tout le journal', () => {
  const [a, b] = S.lignes.filter((l): l is LigneDite => estDite(l) && l.compte && l.entree.sorte === 'table/fil:noter' && l.entree.annulable === 'toujours');
  assert.ok(a && b);
  const de = (l: LigneDite, rang: number, compte: number): LigneDite => ({ ...l, rang, entree: { ...l.entree, acteur: { ...l.entree.acteur, compte } } });
  const deux = allonger(JOURNAL_VIDE, [de(a, 1, 4), de(b, 2, 9)]);
  assert.deepEqual(aAnnuler(deux, { enLigne: true }), { id: null, phrase: null, raison: RAISON_PLUSIEURS });
  assert.equal(aAnnuler(deux, { enLigne: true, compte: 4 }).id, a.entree.id);
  assert.equal(aAnnuler(deux).id, b.entree.id);
  assert.equal(aAnnuler(allonger(JOURNAL_VIDE, [de(a, 1, 4), de(b, 2, 4)]), { enLigne: true }).id, b.entree.id);
});

test('les derniers jets : les plus récents d’abord, un jet complété porte son total, un jet annulé n’y est plus', async () => {
  const jets = derniersJets(lignesExemple(), 100);
  const mina = jets.filter((x) => x.nom === 'Mina Ostrow, Persuasion');
  assert.deepEqual(mina.map((x) => [x.jet.total, x.attendu]), [[11, false]]);
  assert.equal(desDits(jets.find((x) => x.nom === 'Teo Brandt, Réparation')!.jet), '2d6+1 : 4, 5 + 1');
  assert.equal(desDits({ cle: 'x', source: 'app', des: [{ faces: 20, valeur: 3, garde: false }, { faces: 20, valeur: 17, garde: true }], bonus: -1 }), '(3), 17 − 1');

  const acces = jouable();
  const { tenue, arreter } = await suivie(acces);
  await tenue.jouer([fil('jet_libre', { formule: '1d20' })]);
  const premier = derniersJets(tenue.lire().journal)[0]!;
  assert.equal(premier.nom, '1d20');
  await tenue.annuler(derniere(tenue.lire().journal).entree.id);
  assert.notEqual(derniersJets(tenue.lire().journal)[0]?.cle, premier.cle);
  arreter();
});

test('chaque échec de l’accès a ses mots, et une touche éteinte dit pourquoi', () => {
  assert.equal(direEchec(new ErreurAcces('refuse', 'x', { code: 'x', raison: 'La grille est déjà ouverte.' })), 'La grille est déjà ouverte.');
  assert.match(direEchec(new ErreurAcces('seance_perimee')), /Rien n’a été écrit/);
  assert.match(direEchec(new Error('?')), /Rien n’a été écrit/);
  const entete = S.paquet.seance;
  assert.equal(raisonFermee({ mode: 'local', aRemonter: 3, bail: 'actif' }, { bail: S.bail, entete }), null);
  assert.equal(raisonFermee({ mode: 'local', aRemonter: 3, bail: 'fin_demandee' }, { bail: S.bail, entete }), 'La séance remonte vers le site');
  assert.equal(raisonFermee({ mode: 'serveur', connexion: 'perdue' }, { bail: null, entete }), 'Connexion perdue');
  assert.match(raisonFermee({ mode: 'serveur', connexion: 'direct' }, { bail: S.bail, entete })!, /^Séance emportée sur « /);
  assert.equal(raisonFermee({ mode: 'serveur', connexion: 'direct' }, { bail: null, entete: { ...entete, statut: 'close' } }), 'La séance est close');
});

test('close, la séance n’offre plus « Annuler » ; rouverte, elle ne dit plus qu’elle est close', async () => {
  const acces = jouable();
  const { tenue, arreter } = await suivie(acces);
  const socle = (nom: string): CommandeEnvoyee => ({ sorte: `table/socle:${nom}`, forme: 1, donnees: {} });
  await tenue.jouer([fil('noter', { texte: 'Dernière note.' })]);
  assert.equal(tenue.lire().bandeau?.genre, 'fait');
  // Another gesture in the same touch (the sounds cut) is not offered either.
  assert.equal(await tenue.jouer([fil('noter', { texte: 'On coupe.' }), socle('clore')]), true);
  assert.equal(tenue.lire().bandeau, null);
  assert.equal(await tenue.jouer([fil('noter', { texte: 'Trop tard.' })]), false);
  const refus = tenue.lire().bandeau;
  assert.ok(refus?.genre === 'echec');
  assert.match(refus.phrase, /^La séance est close/);
  assert.equal(await tenue.jouer([socle('rouvrir')]), true);
  assert.equal(tenue.lire().bandeau, null);
  arreter();
});

test('un refus gardé à l’écran parce que la séance était close ne vaut plus une fois rouverte ; les autres restent', () => {
  const close = refusDeClose(new ErreurAcces('refuse', 'x', { code: 'seance_close', raison: 'La séance est close : rouvrez-la pour y jouer.' }));
  assert.deepEqual([vautEncore(close, 'close'), vautEncore(close, 'ouverte')], [true, false]);
  assert.equal(vautEncore(refusDeClose(new ErreurAcces('seance_perimee')), 'ouverte'), true);
});
