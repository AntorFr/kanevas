// The effects of the thread (session model § 7.4, § 8.1), one by one and in a list.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { lecture } from './appliquer.js';
import type { ElementLu } from './contrat.js';
import { appliquerEcart } from './ecarts.js';
import {
  avancer, calquer, compter, coteJoueurs, couperSons, elementDe, etatTenu, fauteDeSchema, jetonMedia, jouerEffets, miseEnPlaceDe, montrer, nomPublic, preparationDuPaquet, reglerArtefact, sonner,
  type Fait, type PreparationFil,
} from './effets.js';
import { EMBUSCADE, ILSE, MINA, VIGILES, DORIAN, partieFil, preparationEssai } from './exemples/monde-fil.js';
import { ARTEFACT_EXEMPLE, ELEMENTS_SOCLE_EXEMPLE, SCENES_EXEMPLE } from './exemples/seance-exemple.js';
import type { Manifeste } from './manifeste.js';
import { schemaOrdreSon, type EtatFil } from './types-fil.js';

const P = preparationEssai();
const depart = (): EtatFil => partieFil().etat<EtatFil>('fil');
const refus = (f: Fait): string => ('refus' in f ? f.refus.code : 'accepté');
/** The thread after an effect that must pass. */
const apres = (etat: EtatFil, f: Fait): EtatFil => {
  assert.ok(!('refus' in f), JSON.stringify(f));
  return f.ecarts.reduce<EtatFil>((doc, e) => { const r = appliquerEcart(doc, e); assert.ok('doc' in r, JSON.stringify(e)); return r.doc as EtatFil; }, etat);
};
const element = (cle: string, genre: string, donnees: Record<string, unknown>): ElementLu => ({ cle, genre, forme: 1, section: null, position: 0, donnees });
const avec = (...plus: ElementLu[]): PreparationFil => preparationEssai({ elements: [...P.elements, ...plus] });

test('montrer : un portrait met l\'écran d\'avant de côté une seule fois, une image le vide', () => {
  let e = apres(depart(), montrer(P, depart(), { genre: 'image', image: 'plan-du-quai' }));
  e = apres(e, montrer(P, e, { genre: 'portrait', fiche: 'osric-tallow' }));
  assert.deepEqual(e.ecran.garde, { vue: { genre: 'image', image: 'plan-du-quai' }, calques: {} });
  e = apres(e, montrer(P, e, { genre: 'portrait', participant: MINA }));
  assert.equal(e.ecran.garde?.vue.genre, 'image');
  assert.equal(apres(e, montrer(P, e, { genre: 'rien' })).ecran.garde?.vue.genre, 'image');
  e = apres(e, montrer(P, e, { genre: 'image', image: 'salle-des-machines' }));
  assert.equal(e.ecran.garde, null);
  assert.deepEqual(e.ecran.vus, { 'salle-des-machines': true });
});

test('montrer : ce qui n\'existe pas ou n\'est que pour le MJ est refusé', () => {
  const e = depart();
  assert.equal(refus(montrer(P, e, { genre: 'image', image: 'absente' })), 'image_absente');
  assert.equal(refus(montrer(P, e, { genre: 'portrait', participant: 'pj.personne' })), 'participant_inconnu');
  assert.equal(refus(montrer(P, e, { genre: 'portrait', fiche: 'personne' })), 'fiche_inconnue');
  assert.equal(refus(montrer(P, e, { genre: 'compteur', sur: 'absent' })), 'compteur_inconnu');
  assert.equal(refus(montrer(P, e, { genre: 'compteur', sur: 'dette.echeance' })), 'compteur_du_mj');
  assert.equal(refus(montrer(P, e, { genre: 'episode', episode: 'absent' })), 'episode_inconnu');
  assert.equal(refus(montrer(P, e, { genre: 'artefact', artefact: 'absent', reglages: {} })), 'artefact_inconnu');
  assert.equal(refus(montrer(P, e, { genre: 'artefact', artefact: ARTEFACT_EXEMPLE, reglages: { titre: 3 } })), 'reglages_invalides');
});

test('calque : posé, retiré, et il suit l\'écran mis de côté', () => {
  let e = apres(depart(), montrer(P, depart(), { genre: 'portrait', fiche: 'osric-tallow' }));
  e = apres(e, calquer(P, e, 'alerte', { genre: 'alerte', teinte: 'rouge' }));
  assert.deepEqual(e.ecran.garde?.calques, { alerte: { genre: 'alerte', teinte: 'rouge' } });
  assert.deepEqual(apres(e, calquer(P, e, 'alerte', null)).ecran, { ...e.ecran, calques: {}, garde: { ...e.ecran.garde!, calques: {} } });
});

test('un seul ordre à l\'écran : le dernier montré remplace l\'autre, sur l\'écran comme sur celui mis de côté', () => {
  const deux = avec({ ...element('duel-un', 'episode', {}), genre: 'essai/duel' }, { ...element('duel-deux', 'episode', {}), genre: 'essai/duel' });
  const un = { genre: 'episode', episode: 'duel-un' } as const, autre = { genre: 'episode', episode: 'duel-deux' } as const;
  const alerte = { genre: 'alerte', teinte: 'rouge' } as const;
  let e = apres(depart(), calquer(deux, depart(), 'alerte', alerte));
  e = apres(e, calquer(deux, e, 'ordre-un', un));
  e = apres(e, calquer(deux, e, 'ordre-deux', autre));
  assert.deepEqual(e.ecran.calques, { alerte, 'ordre-deux': autre }, 'les autres calques restent');
  // The screen put away by a portrait follows: the order that comes back with the picture is the last one shown.
  e = apres(e, montrer(deux, e, { genre: 'portrait', fiche: 'osric-tallow' }));
  e = apres(e, calquer(deux, e, 'ordre-un', un));
  assert.deepEqual([e.ecran.calques, e.ecran.garde?.calques], [{ alerte, 'ordre-un': un }, { alerte, 'ordre-un': un }]);
  // The whole view and a layer: never two at once either.
  e = apres(e, montrer(deux, e, autre));
  assert.deepEqual([e.ecran.vue, e.ecran.calques], [autre, { alerte }]);
  e = apres(e, calquer(deux, e, 'ordre-un', un));
  assert.deepEqual([e.ecran.vue, e.ecran.calques], [{ genre: 'rien' }, { alerte, 'ordre-un': un }]);
  assert.deepEqual(apres(e, calquer(deux, e, 'ordre-un', null)).ecran.calques, { alerte });
});

test('calque : son nom ne peut être celui d\'un participant, et son contenu doit exister', () => {
  const e = depart();
  assert.equal(refus(calquer(P, e, ILSE, { genre: 'alerte', teinte: 'rouge' })), 'calque_interdit');
  assert.equal(refus(calquer(P, e, 'x', { genre: 'suivi', suivi: 'absent' })), 'suivi_inconnu');
  assert.equal(refus(calquer(P, e, 'x', { genre: 'episode', episode: 'absent' })), 'episode_inconnu');
  assert.equal(refus(calquer(P, e, 'x', { genre: 'compteur', sur: 'dette.echeance' })), 'compteur_du_mj');
});

test('son : musique et fonds sont demandés dans l\'état, un bruitage part en ordre', () => {
  let e = { ...depart(), scene: 'quai' };
  e = apres(e, sonner(P, e, { lecture: 'musique', son: 'theme-des-confins' }));
  assert.deepEqual(e.son.musique, { son: 'theme-des-confins', gain_db: -6 }, 'le gain préparé de la scène');
  e = apres(e, sonner(P, e, { lecture: 'fond', son: 'ambiance-du-quai', gain_db: 2 }));
  assert.deepEqual(e.son.fonds, { 'ambiance-du-quai': { gain_db: 2 } });
  const coup = sonner(P, e, { lecture: 'bruitage', son: 'alarme' });
  assert.ok(!('refus' in coup));
  assert.deepEqual(coup.ecarts, []);
  assert.ok(schemaOrdreSon.safeParse(coup.ordres![0]).success);
  assert.deepEqual(apres(e, sonner(P, e, { lecture: 'musique', son: 'tension', actif: false })).son.musique, e.son.musique, 'arrêter une musique qui ne joue plus ne coupe pas l\'autre');
  assert.equal(apres(e, sonner(P, e, { lecture: 'musique', son: 'theme-des-confins', actif: false })).son.musique, null);
  assert.deepEqual(apres(e, couperSons(['fond'])).son, { musique: e.son.musique, fonds: {} });
  assert.deepEqual(apres(e, couperSons()).son, { musique: null, fonds: {} });
  assert.equal(refus(sonner(P, e, { lecture: 'musique', son: 'absent' })), 'son_absent');
  assert.equal(refus(sonner(P, e, { lecture: 'bruitage', son: 'alarme', actif: false })), 'bruitage_sans_arret');
});

test('jalon : l\'étape doit être une étape de ce suivi', () => {
  assert.deepEqual(apres(depart(), avancer(P, 'ronde', 'ronde-ici')).suivis, { ronde: { jalon: 'ronde-ici' } });
  assert.equal(refus(avancer(P, 'absent', 'ronde-ici')), 'suivi_inconnu');
  assert.equal(refus(avancer(P, 'ronde', 'absent')), 'jalon_inconnu');
  assert.equal(refus(avancer(avec(element('maree', 'suivi', { titre: 'La marée' })), 'maree', 'ronde-ici')), 'jalon_inconnu');
});

test('compteur : ajoute, règle, s\'arrête à 0 et à son maximum, pour tous ou par personne', () => {
  let e = depart();
  assert.deepEqual(e.compteurs.air, { valeur: 0, par: { [ILSE]: 0, [DORIAN]: 0, [MINA]: 0, 'pj.teo-brandt': 0 } });
  e = apres(e, compter(P, e, { sur: 'mefiance', delta: 9 }));
  assert.equal(e.compteurs.mefiance!.valeur, 6);
  e = apres(e, compter(P, e, { sur: 'mefiance', delta: -40 }));
  assert.equal(e.compteurs.mefiance!.valeur, 0);
  e = apres(e, compter(P, e, { sur: 'air', valeur: 4, participant: ILSE }));
  assert.equal(e.compteurs.air!.par[ILSE], 4);
  assert.equal(refus(compter(P, e, { sur: 'mefiance', valeur: 7 })), 'valeur_hors_bornes');
  assert.equal(refus(compter(P, e, { sur: 'air', delta: 1 })), 'participant_requis');
  assert.equal(refus(compter(P, e, { sur: 'mefiance', delta: 1, participant: ILSE })), 'participant_de_trop');
  assert.equal(refus(compter(P, e, { sur: 'air', delta: 1, participant: 'pj.personne' })), 'participant_inconnu');
  const exempt = avec(element('froid', 'compteur', { nom: 'Froid', presentation: 'jauge', etendue: 'scene', pour: 'participant', aux_joueurs: true, sauf: [{ participant: MINA, mot: 'immunisée' }] }));
  assert.equal(refus(compter(exempt, e, { sur: 'froid', delta: 1, participant: MINA })), 'participant_exempte');
  const ne = compter(exempt, e, { sur: 'froid', delta: 1, participant: ILSE });
  assert.equal('cree' in ne && ne.cree, true, 'ajouté à la préparation après l\'ouverture : il naît au premier geste');
  assert.deepEqual(apres(e, ne).compteurs.froid, { valeur: 0, par: { [ILSE]: 1 } });
});

test('affichage : un changement partiel jugé par le manifeste, un champ branché ne s\'écrit plus à la main', () => {
  let e = depart();
  e = apres(e, reglerArtefact(P, e, { artefact: ARTEFACT_EXEMPLE, etat: { tour: 2 } }));
  assert.deepEqual(e.artefacts[ARTEFACT_EXEMPLE]!.etat, { classement: [], tour: 2, note_mj: '' });
  assert.equal(refus(reglerArtefact(P, e, { artefact: ARTEFACT_EXEMPLE, etat: { tour: -1 } })), 'etat_invalide');
  assert.equal(refus(reglerArtefact(P, e, { artefact: ARTEFACT_EXEMPLE, etat: { inconnu: 1 } })), 'etat_invalide');
  assert.equal(refus(reglerArtefact(P, e, { artefact: 'absent', etat: {} })), 'artefact_inconnu');
  assert.equal(refus(reglerArtefact(P, e, { artefact: ARTEFACT_EXEMPLE, branches: { tour: { compteur: 'mefiance' } } })), 'champ_non_branchable');
  e = apres(e, reglerArtefact(P, e, { artefact: ARTEFACT_EXEMPLE, branches: { classement: { episode: EMBUSCADE, donnee: 'classement' } } }));
  assert.equal(refus(reglerArtefact(P, e, { artefact: ARTEFACT_EXEMPLE, etat: { classement: [] } })), 'champ_branche');
  e = apres(e, reglerArtefact(P, e, { artefact: ARTEFACT_EXEMPLE, etat: { classement: [{ nom: 'A', points: 1 }] }, branches: { classement: null } }));
  assert.deepEqual(e.artefacts[ARTEFACT_EXEMPLE], { etat: { classement: [{ nom: 'A', points: 1 }], tour: 2, note_mj: '' }, branches: {} });
});

test('un effet qui vise un élément absent est sauté et dit, les autres s\'appliquent', () => {
  const partie = partieFil();
  const l = lecture(partie.seance.etats, partie.regles, 'table/fil');
  const r = jouerEffets(P, l, [
    { effet: 'montrer', vue: { genre: 'image', image: 'absente' } },
    { effet: 'compteur', sur: 'mefiance', delta: 1 },
    { effet: 'jalon', suivi: 'absent', jalon: 'x' },
    { effet: 'inconnu/effet' },
    { effet: 'compteur', sur: 'mefiance' },
    { effet: 'son', lecture: 'bruitage', son: 'alarme' },
    { effet: 'essai/blesser', sur: 'grille-des-entrepots' },
    { effet: 'essai/blesser', sur: 'nulle-part' },
    null,
  ], { depuis: 'une-action' });
  assert.deepEqual(r.sautes.map((s) => s.rang), [0, 2, 3, 4, 7, 8]);
  assert.ok(r.sautes.every((s) => s.raison.length > 0));
  assert.deepEqual(r.ecarts.map((e) => e.chemin), ['/compteurs/mefiance/valeur', '/marques/grille-des-entrepots/touche']);
  assert.equal(r.ordres.length, 1);
});

test('chaque effet se joue sur ce que le précédent a laissé', () => {
  const partie = partieFil();
  const l = lecture(partie.seance.etats, partie.regles, 'table/fil');
  const r = jouerEffets(P, l, [
    { effet: 'montrer', vue: { genre: 'image', image: 'plan-du-quai' } },
    { effet: 'montrer', vue: { genre: 'portrait', fiche: 'osric-tallow' } },
  ], { depuis: 'x' });
  assert.deepEqual(r.ecarts.find((e) => e.chemin === '/ecran/garde' && 'apres' in e && e.apres !== null), { espace: 'fil', chemin: '/ecran/garde', g: 'valeur', apres: { vue: { genre: 'image', image: 'plan-du-quai' }, calques: {} } });
});

test('une clé écrite dans un scénario secondaire vise d\'abord ce scénario', () => {
  const p = avec(element('dette.mefiance', 'compteur', { nom: 'Méfiance du créancier', presentation: 'jauge', etendue: 'seance', pour: 'tous', aux_joueurs: true }));
  assert.equal(elementDe(p, 'compteur', 'mefiance', 'dette.une-action')?.cle, 'dette.mefiance');
  assert.equal(elementDe(p, 'compteur', 'air', 'dette.une-action')?.cle, 'air');
  assert.equal(elementDe(p, 'compteur', 'mefiance', 'une-action')?.cle, 'mefiance');
  assert.equal(elementDe(p, 'suivi', 'mefiance'), undefined, 'le genre compte');
});

test('la mise en place d\'une scène est l\'action marquée de sa section', () => {
  assert.equal(miseEnPlaceDe(P, SCENES_EXEMPLE[0])?.cle, 'mise-en-place-quai');
  assert.equal(miseEnPlaceDe(P, { cle: 'x', titre: 'X', section: null }), undefined);
});

test('nom public : les joueurs sont nommés, un adversaire ne l\'est que montré, un caché jamais', () => {
  const partie = partieFil();
  const nom = (cle: string) => nomPublic(lecture(partie.seance.etats, partie.regles, 'table/fil'), P, cle);
  assert.equal(nom(DORIAN), partie.pid(DORIAN));
  assert.equal(nom('pj.personne'), null);
  partie.jouer(partie.socle('episode_creer', { cle: EMBUSCADE, module: 'essai/duel', element: EMBUSCADE }));
  assert.equal(nom(VIGILES), null, 'une silhouette');
  partie.jouer({ sorte: 'essai/duel:entrer', donnees: { qui: VIGILES, vue: 'portrait' } });
  assert.equal(nom(VIGILES), partie.pid(VIGILES));
  partie.jouer({ sorte: 'essai/duel:entrer', donnees: { qui: DORIAN, vue: 'cache' } });
  assert.equal(nom(DORIAN), null);
  partie.jouer(partie.socle('episode_clore', { cle: EMBUSCADE }));
  assert.equal(nom(DORIAN), partie.pid(DORIAN), 'l\'épisode fini ne cache plus personne');
  assert.equal(nom(VIGILES), null);
  partie.jouer(partie.socle('participant_retirer', { cle: DORIAN }));
  assert.equal(nom(DORIAN), null);
});

test('côté joueurs : l\'outil le dit du participant lui-même quand il le peut, sinon la marque de son genre vaut', () => {
  const [outil] = P.outils!;
  const figurant = { cle: VIGILES, genre: 'essai/figurant' };
  const heros = { cle: DORIAN, genre: 'essai/heros' };
  assert.deepEqual([coteJoueurs(P, heros, undefined), coteJoueurs(P, figurant, undefined)], [true, false]);
  const vus: unknown[] = [];
  const dit = preparationEssai({ outils: [{ ...outil!, joueurs: (q) => { vus.push(q); return q.genre === 'essai/figurant' ? (q.etat as { allie?: boolean } | undefined)?.allie : undefined; } }] });
  assert.equal(coteJoueurs(dit, figurant, { allie: true }), true, 'un figurant que son état dit allié');
  assert.equal(coteJoueurs(dit, figurant, { allie: false }), false);
  assert.equal(coteJoueurs(dit, figurant, undefined), false, 'avant sa naissance, la marque du genre');
  assert.equal(coteJoueurs(dit, heros, { allie: false }), true, 'l\'outil ne dit rien : la marque du genre');
  assert.deepEqual(vus[0], { cle: VIGILES, genre: 'essai/figurant', etat: { allie: true } });
  assert.equal(coteJoueurs(dit, { cle: 'x', genre: 'autre/genre' }, {}), false);
  // The public name follows it, outside an episode: a participant its tool says is the players' own is named.
  const partie = partieFil();
  partie.jouer(partie.socle('episode_creer', { cle: EMBUSCADE, module: 'essai/duel', element: EMBUSCADE }));
  partie.jouer(partie.socle('episode_clore', { cle: EMBUSCADE }));
  const l = lecture(partie.seance.etats, partie.regles, 'table/fil');
  assert.equal(nomPublic(l, P, VIGILES), null);
  assert.equal(nomPublic(l, preparationEssai({ outils: [{ ...outil!, joueurs: () => true }] }), VIGILES), partie.pid(VIGILES));
});

test('un schéma de manifeste qui ne se lit pas ne laisse rien passer', () => {
  assert.equal(fauteDeSchema({ type: 'integer', minimum: 0 }, 3), null);
  assert.ok(fauteDeSchema({ type: 'integer', minimum: 0 }, -3));
  assert.ok(fauteDeSchema({ $ref: '#/absent' }, 3));
});

test('le jeton d\'un média ne dit pas sa clé, et change avec la séance', () => {
  assert.match(jetonMedia('abcdefgh', 'le-traitre'), /^j[0-9a-f]{16}$/);
  assert.notEqual(jetonMedia('abcdefgh', 'le-traitre'), jetonMedia('abcdefgi', 'le-traitre'));
});

test('la préparation d\'un paquet : ses scènes, ses éléments, ses affichages lisibles', () => {
  const p = preparationDuPaquet({
    elements: ELEMENTS_SOCLE_EXEMPLE,
    scenes: [{ cle: 'quai', position: 0, titre: 'Le quai', section: null, html: '', sons: [{ cle: 'alarme', lecture: 'bruitage', boucle: false, gain_db: 0, media: 'a'.repeat(64) }], fichiers: [{ cle: 'plan', media: 'b'.repeat(64), nom: 'Plan' }] }],
    artefacts: [{ cle: 'casse', media: 'c'.repeat(64), manifeste: { v: 2 }, contenu: [] }] as unknown as Parameters<typeof preparationDuPaquet>[0]['artefacts'],
    fichiers: [{ cle: 'plan', media: 'b'.repeat(64), nom: 'Plan' }, { cle: 'portrait-ilse', media: 'd'.repeat(64), nom: 'Ilse Varn' }],
  });
  assert.deepEqual(p.fichiers, { alarme: { nom: 'alarme' }, plan: { nom: 'Plan' }, 'portrait-ilse': { nom: 'Ilse Varn' } }, 'un portrait qu\'aucune scène ne liste existe aussi');
  assert.deepEqual(p.artefacts, []);
});

test('un geste sur un élément au nom d\'une propriété de prototype ne trouve rien', () => {
  assert.equal(refus(calquer(P, depart(), 'constructor', { genre: 'compteur', sur: 'constructor' })), 'compteur_inconnu');
  assert.ok(!('refus' in calquer(P, depart(), 'constructor', { genre: 'alerte', teinte: 'rouge' })));
});

test('un affichage redéposé en pleine séance : ce qui tient encore reste, le reste repart, et aucun geste n’est bloqué', () => {
  const e = apres(depart(), reglerArtefact(P, depart(), { artefact: ARTEFACT_EXEMPLE, etat: { tour: 2, note_mj: 'La Mante triche.' }, branches: { classement: { episode: EMBUSCADE, donnee: 'classement' } } }));
  const avant = P.artefacts!.find((a) => a.cle === ARTEFACT_EXEMPLE)!.manifeste;
  assert.equal(etatTenu(avant, e.artefacts[ARTEFACT_EXEMPLE]), e.artefacts[ARTEFACT_EXEMPLE], 'nothing is written for nothing');
  // The new archive: `tour` became a word, `classement` left, `phase` came.
  const manifeste: Manifeste = {
    v: 1, nom: 'Tableau', entree: 'index.html', etat_depart: { tour: 'premier', phase: 1, note_mj: '' }, reserve_mj: ['note_mj'],
    etat: { type: 'object', additionalProperties: false, required: ['tour', 'phase', 'note_mj'], properties: { tour: { type: 'string' }, phase: { type: 'integer' }, note_mj: { type: 'string' } } },
  };
  const Q = preparationEssai({ artefacts: [{ cle: ARTEFACT_EXEMPLE, manifeste }] });
  assert.deepEqual(etatTenu(manifeste, e.artefacts[ARTEFACT_EXEMPLE]), { etat: { tour: 'premier', phase: 1, note_mj: 'La Mante triche.' }, branches: {} });
  const regle = apres(e, reglerArtefact(Q, e, { artefact: ARTEFACT_EXEMPLE, etat: { phase: 3 } }));
  assert.deepEqual(regle.artefacts[ARTEFACT_EXEMPLE], { etat: { tour: 'premier', phase: 3, note_mj: 'La Mante triche.' }, branches: {} });
  const montre = apres(e, montrer(Q, e, { genre: 'artefact', artefact: ARTEFACT_EXEMPLE, reglages: {} }));
  assert.deepEqual(montre.artefacts[ARTEFACT_EXEMPLE], etatTenu(manifeste, e.artefacts[ARTEFACT_EXEMPLE]));
});
