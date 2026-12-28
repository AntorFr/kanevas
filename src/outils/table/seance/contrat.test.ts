// The contract of a session module (session model § 5.1): a minimal module holds it, and what a type cannot say is checked.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { z } from 'zod';

import {
  FAUTES_DE_CODE, MAX_COMMANDES_LOT, estRefParticipant, refParticipant, schemaChoixReport, schemaCommandeEnvoyee,
  schemaEpisodeCreer, schemaLigneReport, schemaParticipantAReporter, schemaResultatReport, schemasCeQuiCompte,
  verifierModuleSeance, type Decision, type ModuleSeance,
} from './contrat.js';

interface Jauge { niveau: number; qui: string | null }

/** The smallest module that holds the contract: one counter, one command of the GM. */
const jauge = (plus: Partial<ModuleSeance<Jauge>> = {}): ModuleSeance<Jauge> => ({
  cle: 'essai/jauge', role: 'entite', regles: 1, forme: 1,
  commandes: { monter: { forme: 1, schema: z.strictObject({ de: z.int().min(1), qui: refParticipant().optional() }) } },
  chemins: [{ chemin: '/niveau', g: 'nombre', mj: true, par: 'episode' }],
  vide: () => ({ niveau: 0, qui: null }),
  valider: (brut) => {
    const r = z.strictObject({ niveau: z.int().min(0), qui: z.string().nullable() }).safeParse(brut);
    return r.success ? { etat: r.data } : { erreur: { chemin: '/niveau', raison: 'not a level' } };
  },
  migrer: (etat) => etat as Jauge,
  decider: (l, c): Decision => {
    const espace = c.espace ?? 'jauge';
    if (!l.etat<Jauge>(espace)) return { refus: { code: 'inconnue', raison: 'Cette jauge n\'existe pas.' } };
    return { entrees: [{
      sorte: c.sorte, forme: c.forme, regles: 1, donnees: c.donnees, annulable: 'toujours',
      ecarts: [{ espace, chemin: '/niveau', g: 'nombre', delta: c.donnees.de as number, bornes: [0, 10] }],
      dit: { modele: 'essai.jauge.monte', donnees: { de: c.donnees.de } },
    }] };
  },
  vue: (etat) => ({ niveau: etat.niveau }),
  dire: (dit) => `La jauge monte de ${String(dit.donnees.de)}.`,
  ...plus,
});

const lecture = (etats: Record<string, unknown>) => ({
  etat: <T>(espace: string) => etats[espace] as T | undefined, espaces: () => Object.keys(etats),
  element: () => undefined, participant: () => undefined, systeme: undefined,
});
const hasard = { reel: () => 0, cle: () => 'a1b2c3d4' };
const commande = { sorte: 'essai/jauge:monter', forme: 1, donnees: { de: 2 }, acteur: { role: 'mj' as const, porte: 'ecran' as const }, ou: {} };

test('un module d\'essai minimal satisfait le contrat et décide sans rien écrire', () => {
  const m = jauge();
  assert.deepEqual(verifierModuleSeance(m), []);
  const etat = m.vide(null, undefined);
  assert.deepEqual(m.valider(etat, undefined), { etat });
  const d = m.decider(lecture({ jauge: etat }), commande, hasard);
  assert.ok('entrees' in d);
  assert.deepEqual(d.entrees[0]!.ecarts, [{ espace: 'jauge', chemin: '/niveau', g: 'nombre', delta: 2, bornes: [0, 10] }]);
  assert.deepEqual(etat, { niveau: 0, qui: null }, 'décider ne touche pas l\'état');
  assert.equal(m.dire(d.entrees[0]!.dit!, {}), 'La jauge monte de 2.');
  assert.deepEqual(m.decider(lecture({}), commande, hasard), { refus: { code: 'inconnue', raison: 'Cette jauge n\'existe pas.' } });
});

test('une commande de joueur sans verifierJoueur est une faute, et se lève avec la fonction', () => {
  const schema = z.strictObject({ de: z.int() });
  const sans = jauge({ commandes: { monter: { forme: 1, schema, joueur: true } } });
  assert.deepEqual(verifierModuleSeance(sans), ['essai/jauge: a `joueur` command needs `verifierJoueur`']);
  assert.deepEqual(verifierModuleSeance({ ...sans, verifierJoueur: () => true }), []);
});

test('un schéma de commande non strict, un nom ou une forme hors contrat sont des fautes', () => {
  const fautes = (commandes: ModuleSeance['commandes']) => verifierModuleSeance(jauge({ commandes }));
  assert.match(fautes({ monter: { forme: 1, schema: z.object({ de: z.int() }) } })[0]!, /strict object/);
  assert.match(fautes({ monter: { forme: 1, schema: z.looseObject({ de: z.int() }) } })[0]!, /strict object/);
  assert.match(fautes({ Monter: { forme: 1, schema: z.strictObject({}) } })[0]!, /invalid command name/);
  assert.match(fautes({ monter: { forme: 0, schema: z.strictObject({}) } })[0]!, /`forme`/);
  assert.match(fautes({ monter: { forme: 2, schema: z.strictObject({}), anciennes: { 2: (d) => d } } })[0]!, /older shape/);
  assert.deepEqual(fautes({ monter: { forme: 2, schema: z.strictObject({}), anciennes: { 1: (d) => d } } }), []);
});

test('une clé, un rôle, une version, une fonction ou un chemin hors contrat sont nommés un par un', () => {
  const brut = (plus: object) => verifierModuleSeance({ ...jauge(), ...plus } as ModuleSeance);
  assert.match(brut({ cle: 'jauge' })[0]!, /invalid module key/);
  assert.match(brut({ role: 'decor' })[0]!, /unknown role/);
  assert.match(brut({ regles: 0 })[0]!, /`regles`/);
  assert.match(brut({ forme: 1.5 })[0]!, /`forme`/);
  assert.match(brut({ dire: undefined })[0]!, /missing function `dire`/);
  assert.match(brut({ vuePour: 'x' })[0]!, /`vuePour` must be a function/);
  assert.match(brut({ chemins: [{ chemin: 'niveau', g: 'nombre' }] })[0]!, /invalid open path/);
  assert.match(brut({ chemins: [{ chemin: '/niveau', g: 'liste' }] })[0]!, /unknown kind of delta/);
  assert.match(brut({ chemins: [{ chemin: '/niveau', g: 'nombre', par: 'tous' }] })[0]!, /unknown role/);
  assert.match(brut({ publie: { rang: { schema: 'x', lire: () => 1 } } })[0]!, /invalid published datum/);
  assert.deepEqual(brut({ publie: { rang: { schema: z.int(), lire: () => 1 } } }), []);
  assert.equal(brut({ cle: 'x', role: 'y', commandes: null, chemins: null }).length, 4, 'toutes les fautes, pas la première');
});

test('refParticipant marque l\'instance que le socle sait retrouver dans un schéma de commande', () => {
  const schema = jauge().commandes.monter!.schema;
  assert.equal(estRefParticipant(schema.shape.qui.unwrap()), true);
  assert.equal(estRefParticipant(schema.shape.de), false);
  assert.equal(estRefParticipant(z.string()), false);
  assert.equal(estRefParticipant(null), false);
  assert.equal(refParticipant().safeParse('').success, false);
  assert.equal(refParticipant().safeParse('g.vigiles-a').success, true);
});

test('une commande envoyée ne porte ni compte, ni rôle, ni porte', () => {
  const ok = { sorte: 'essai/jauge:monter', forme: 1, donnees: { de: 2 }, pour: 'j.antor' };
  assert.equal(schemaCommandeEnvoyee.safeParse(ok).success, true);
  assert.equal(schemaCommandeEnvoyee.safeParse({ ...ok, acteur: { role: 'mj' } }).success, false);
  assert.equal(schemaCommandeEnvoyee.safeParse({ ...ok, sorte: 'monter' }).success, false);
  assert.equal(schemaCommandeEnvoyee.safeParse({ ...ok, forme: 0 }).success, false);
});

test('ce qui compte : annuler, rétablir, remettre, corriger, migrer et geste ont chacun leur forme stricte', () => {
  const s = schemasCeQuiCompte;
  assert.equal(s.annuler.safeParse({ cible: 'a7.12' }).success, true);
  assert.equal(s.annuler.safeParse({ cible: 'a7.12', raison: 'x' }).success, false);
  assert.equal(s.retablir.safeParse({}).success, false);
  assert.equal(s.remettre.safeParse({ espaces: ['e.quai'], repere: 'debut' }).success, true);
  assert.equal(s.remettre.safeParse({ espaces: [], repere: 'debut' }).success, false);
  assert.equal(s.corriger.safeParse({ espace: 'jauge', chemin: '/niveau', delta: -1 }).success, true);
  assert.equal(s.corriger.safeParse({ espace: 'jauge', chemin: '/qui', valeur: null }).success, true);
  assert.equal(s.corriger.safeParse({ espace: 'jauge', chemin: '/niveau' }).success, false);
  assert.equal(s.corriger.safeParse({ espace: 'jauge', chemin: '/niveau', delta: 1, valeur: 3 }).success, false);
  assert.equal(s.migrer.safeParse({ espace: 'jauge', de: 1, vers: 2 }).success, true);
  const une = { sorte: 'essai/jauge:monter', forme: 1, donnees: {} };
  assert.equal(s.geste.safeParse({ commandes: [une, une] }).success, true);
  assert.equal(s.geste.safeParse({ commandes: [] }).success, false);
  assert.equal(s.geste.safeParse({ commandes: Array(MAX_COMMANDES_LOT + 1).fill(une) }).success, false);
});

test('un épisode se crée préparé (son élément) ou improvisé (un titre), jamais les deux', () => {
  assert.equal(schemaEpisodeCreer.safeParse({ cle: 'quai', module: 'essai/duel', element: 'quai' }).success, true);
  assert.equal(schemaEpisodeCreer.safeParse({ cle: 'e-a1b2c3d4', module: 'essai/duel', titre: 'Sur le quai', scene: 'port' }).success, true);
  assert.equal(schemaEpisodeCreer.safeParse({ cle: 'quai', module: 'essai/duel', element: 'quai', titre: 'Sur le quai' }).success, false);
  assert.equal(schemaEpisodeCreer.safeParse({ cle: 'quai', module: 'duel', element: 'quai' }).success, false);
});

test('le report : un participant, ses lignes, les choix du MJ et le résultat', () => {
  const p = { cle: 'j.antor', genre: 'essai/heros', source: 'antor-gram', espace: 'j.antor', etat: { niveau: 3 },
    durables: [{ entree: 'a7.12', n: 1, forme: 1, action: { gagne: 'une lampe' }, statut: 'a_faire', resultat: null }] };
  assert.equal(schemaParticipantAReporter.safeParse(p).success, true);
  assert.equal(schemaParticipantAReporter.safeParse({ ...p, fiche: 4 }).success, false);
  const champ = { sorte: 'champ', chemin: '/niveau', libelle: 'Niveau', repere: { seance: 2, fiche: 2 }, seance: 3, fiche: 4,
    proposition: 'conflit', difference: 5 };
  assert.equal(schemaLigneReport.safeParse(champ).success, true);
  assert.equal(schemaLigneReport.safeParse({ ...champ, proposition: 'fusion' }).success, false);
  assert.equal(schemaLigneReport.safeParse({ sorte: 'durable', entree: 'a7.12', n: 1, libelle: 'Une lampe', statut: 'a_faire',
    action: {}, jouable: false }).success, true);
  assert.equal(schemaChoixReport.safeParse({ sorte: 'champ', chemin: '/niveau', choix: 'difference' }).success, true);
  assert.equal(schemaChoixReport.safeParse({ sorte: 'durable', entree: 'a7.12', n: 1, statut: 'ecarte' }).success, true);
  assert.equal(schemaChoixReport.safeParse({ sorte: 'durable', entree: 'a7.12', n: 1, statut: 'a_faire' }).success, false);
  assert.equal(schemaResultatReport.safeParse({ ecarts: [{ espace: 'j.antor', chemin: '/reperes/niveau', g: 'valeur', avant: 2, apres: 3 }],
    durables: [{ entree: 'a7.12', n: 1, statut: 'fait', resultat: { objet: 'lampe' } }] }).success, true);
});

test('les fautes de code du cycle d\'une commande sont quatre, nommées', () => {
  assert.deepEqual([...FAUTES_DE_CODE], ['ecart_interdit', 'mesure_inconnue', 'public_invalide', 'hasard_cache']);
});
