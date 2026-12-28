// The examples of the bridge (session model § 11.3): one JSON file per message, per reply and per event, read by the tests
// of BOTH sides. The page checks them here against the strict zod of `contrat.ts`; the app keeps a dated copy and decodes
// them with its own types. The files are GENERATED below from the example session, so that they tell one coherent story:
// the session of the example taken away under the lease `b3`, its party created, four gestures written, the upload.
//
// To write the files again after a change of the contract or of the example session:
//   EXEMPLES_ECRIRE=1 node --import tsx --test frontend/src/outils/table/seance/donnees/contrat.test.ts
// Without the variable the test writes nothing: a file that differs from what is generated is a failure.
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { test } from 'node:test';

import { z } from 'zod';

import { SEANCE_EXEMPLE } from '../../../../../../src/outils/swn/seance/exemples/seance-exemple';
import { schemaEspace } from '../../../../../../src/outils/table/seance/ecarts';
import { schemaEntree, schemaPartPublique } from '../../../../../../src/outils/table/seance/entree';
import { nomTireExemple, sha256Exemple } from '../../../../../../src/outils/table/seance/exemples/seance-exemple';
import { schemaBail, schemaEtatPaquet, schemaPaquet, schemaRemonteeReponse } from '../../../../../../src/outils/table/seance/paquet';
import { schemaSeancesLues } from '../../../../../../src/outils/table/seance/portes';
import {
  BALISE_APP, EVENEMENTS_PONT, HOTE_LOCAL, MESSAGES_PONT, NOM_PONT, NOM_RECEVEUR, ORIGINE_LOCALE, PORTES_APP, REFUS_PONT, SCHEMA_LOCAL, VERSION_PONT,
  adresseArtefactLocale, adresseMediaLocale, cleMessagePont, clePartie, nomExemplePont, refusDuPont, schemaClePartie, schemaEvenementPont,
  schemaMessagePont, schemaPartieLocale,
} from './contrat';

const MESSAGES = 'src/outils/table/seance/exemples/pont';
const REPONSES = 'src/outils/table/seance/exemples/pont/reponses';
const EVENEMENTS = 'src/outils/table/seance/exemples/pont/evenements';

// ───────────────────────────────────────────────────────────── what the examples say

const S = SEANCE_EXEMPLE;
const v = VERSION_PONT;
const UNIVERS = S.univers;
const SEANCE = S.paquet.seance.cle;
const PLUME = S.bail.bail;
const EMPREINTE = S.paquet.empreinte;
/** The last rank of the journal taken away: the example session grows, the story does not change. */
const RANG = S.paquet.journal.dernier_rang;
const PARTIE = clePartie(UNIVERS, SEANCE, PLUME);
/** A second session of the device, downloaded only: no lease, no party, two media still missing. */
const AUTRE = { seance: 'escale-a-brume', titre: 'Escale à Brume', empreinte: '0b5e55ed0b5e55ed0b5e55ed0b5e55ed' };
const ABSENTS = [sha256Exemple(41), sha256Exemple(42)];

const texte = (valeur: unknown): string => JSON.stringify(valeur);
const etatsEnTexte = (etats: Record<string, unknown>): Record<string, string> => Object.fromEntries(Object.entries(etats).map(([espace, doc]) => [espace, texte(doc)]));
const fichier = (cle: string) => {
  const f = S.fichiers[cle];
  assert.ok(f, `the example session has no file « ${cle} »`);
  return f;
};
/** The media tokens a view cites, with the print of the file behind each. */
function jetonsDe(vue: unknown): Record<string, string> {
  const trouves: Record<string, string> = {};
  const voir = (x: unknown): void => {
    if (typeof x === 'string') { if (Object.hasOwn(S.jetons, x)) trouves[x] = S.jetons[x]!; return; }
    if (Array.isArray(x)) return x.forEach(voir);
    if (typeof x === 'object' && x !== null) Object.values(x).forEach(voir);
  };
  voir(vue);
  return trouves;
}

// The journal the device holds once the four gestures are written: the rows of the package, then its own.
const lignesDuPaquet = S.paquet.journal.entrees.map((l) => ({ rang: l.rang, id: l.entree.id, entree: texte(l.entree), public: l.public ? texte(l.public) : null }));
const lignesIci = S.suite.gestes.flatMap((g) => g.lignes).map((l) => ({ rang: l.rang, id: l.id, entree: texte(l.entree), public: l.public ? texte(l.public) : null }));
const DERNIER_RANG = S.bail.depuis_rang + lignesIci.length;
/** The message `ecrire` of the gesture of that position, sent when the party is at the version of the gestures before it. */
const ecrire = (position: number) => {
  const geste = S.suite.gestes[position]!;
  return {
    v, type: 'ecrire', partie: PARTIE, version: position,
    entrees: geste.lignes.map((l) => ({ rang: l.rang, n: l.n, id: l.id, entree: texte(l.entree), public: l.public ? texte(l.public) : null })),
    etats: etatsEnTexte(geste.etats),
  };
};

// The sound the thread asks for at the end of the example: the engines, looped in the background, 8 dB down. The level sent
// is that gain plus the gain of the loudness measure of the file (here −1.5 dB), added by the page.
const MOTEURS = fichier('moteurs');
const sonMoteurs = { id: 'moteurs', media: MOTEURS.sha256, nom: MOTEURS.nom, lecture: 'fond', boucle: true, gain_db: -9.5 };
const volumes = { general: 1, fond: 0.75, musique: 0.5, bruitage: 1 };

const SUIVI = { descendre: nomTireExemple(301), emporter: nomTireExemple(302), remonter: nomTireExemple(303) };
const octetsDesMedias = S.paquet.medias.reduce((somme, m) => somme + m.taille, 0);
const progression = (plus: Record<string, unknown>) =>
  ({ v, type: 'progression', suivi: SUIVI.emporter, geste: 'emporter', etape: 'medias', fait: 0, total: 0, fini: false, refus: null, reponse: null, empreinte: null, ...plus });

const seanceLue = { ...S.paquet.seance, ouverte_le: S.paquet.journal.entrees[0]!.entree.le, close_le: null, bail: S.bail };
const autreLue = { cle: AUTRE.seance, titre: AUTRE.titre, serie: S.paquet.seance.serie, statut: 'preparee', ouverture: 'personne', version: 2, ouverte_le: null, close_le: null, bail: null };

/** Every example of a message, by the name of its file: the key of the message, then `--<variant>` when a key has several. */
const messages: Record<string, unknown> = {
  seances: { v, type: 'seances' },
  'lire-paquet': { v, type: 'lire_paquet', empreinte: EMPREINTE },
  // The other session of the device was only downloaded: its package can leave the device.
  'supprimer-paquet': { v, type: 'supprimer_paquet', empreinte: AUTRE.empreinte },
  'creer-partie': {
    v, type: 'creer_partie', partie: PARTIE, univers: UNIVERS, seance: SEANCE, empreinte: EMPREINTE, plume: PLUME, rang_depart: S.bail.depuis_rang,
    dernier_n: S.bail.dernier_n,
    etats: etatsEnTexte(S.paquet.etats), journal: lignesDuPaquet,
  },
  'lire-partie': { v, type: 'lire_partie', partie: PARTIE },
  'lire-journal': { v, type: 'lire_journal', partie: PARTIE, apres_rang: S.bail.depuis_rang - 2, limite: 100 },
  // The third gesture of the device: one entry, one entity touched.
  ecrire: ecrire(2),
  // The fourth, with a mark: the prints of every state after its entry (the example takes one here only to show the field).
  'ecrire--repere': {
    ...ecrire(3),
    repere: { apres_n: 4, empreintes: texte(Object.fromEntries(Object.keys(S.suite.etats).map((espace, i) => [espace, sha256Exemple(600 + i).slice(0, 32)]))) },
  },
  verifier: { v, type: 'verifier', empreinte: AUTRE.empreinte },
  'son-demarrer': { v, type: 'son', ordre: 'demarrer', ...sonMoteurs, fondu: 1.5 },
  'son-arreter': { v, type: 'son', ordre: 'arreter', id: sonMoteurs.id, fondu: 0.5 },
  'son-gain': { v, type: 'son', ordre: 'gain', id: sonMoteurs.id, gain_db: -13.5, fondu: 0.25 },
  'son-tout-couper': { v, type: 'son', ordre: 'tout_couper', fondu: 0.75 },
  'son-tout-couper--lectures': { v, type: 'son', ordre: 'tout_couper', fondu: 0, lectures: ['musique', 'fond'] },
  'son-volume': { v, type: 'son', ordre: 'volume', cible: 'musique', volume: 0.5 },
  'son-etat': { v, type: 'son', ordre: 'etat' },
  // The fight in the relay: an image, layers, the order of the fight, and the directory of those the table sees.
  joueurs: { v, type: 'joueurs', vue: S.vues.combat, medias: jetonsDe(S.vues.combat), artefacts: {} },
  // The end of the package: the animated display alone, with the print of its archive.
  'joueurs--artefact': { v, type: 'joueurs', vue: S.vues.fin, medias: jetonsDe(S.vues.fin), artefacts: { [S.paquet.artefacts[0]!.cle]: S.paquet.artefacts[0]!.media } },
  etat: { v, type: 'etat' },
  'seances-serveur': { v, type: 'seances_serveur', univers: UNIVERS },
  descendre: { v, type: 'descendre', univers: UNIVERS, seance: AUTRE.seance },
  emporter: { v, type: 'emporter', univers: UNIVERS, seance: SEANCE, modules: S.paquet.modules },
  remonter: { v, type: 'remonter', partie: PARTIE, fin: true },
};

/** The reply to each example of a message, by the same name; a variant without a reply of its own is answered by the reply of its key. */
const reponses: Record<string, unknown> = {
  seances: {
    seances: [
      {
        univers: UNIVERS, seance: SEANCE, titre: S.paquet.seance.titre, empreinte: EMPREINTE, version_format: S.paquet.version_format,
        version_kanevas: S.paquet.version_kanevas, descendu_le: new Date(Date.parse(S.bail.pris_le) - 2000).toISOString(),
        medias: { attendus: S.paquet.medias.length, presents: S.paquet.medias.length }, manques: S.paquet.manques.length,
        bail: texte(S.bail), partie: PARTIE,
      },
      {
        univers: UNIVERS, seance: AUTRE.seance, titre: AUTRE.titre, empreinte: AUTRE.empreinte, version_format: S.paquet.version_format,
        version_kanevas: S.paquet.version_kanevas, descendu_le: '2027-03-05T18:12:40.000Z',
        medias: { attendus: 9, presents: 7 }, manques: 0, bail: null, partie: null,
      },
    ],
  },
  'lire-paquet': { paquet: texte(S.paquet) },
  'supprimer-paquet': { ok: true },
  'creer-partie': { version: 0 },
  'lire-partie': {
    partie: {
      cle: PARTIE, univers: UNIVERS, seance: SEANCE, plume: PLUME, empreinte_paquet: EMPREINTE, version: S.suite.gestes.length, dernier_n: lignesIci.length,
      rang_depart: S.bail.depuis_rang, dernier_rang: DERNIER_RANG, rang_remonte: S.bail.depuis_rang, a_remonter: lignesIci.length, statut_bail: 'actif',
    },
    etats: etatsEnTexte(S.suite.etats),
  },
  'lire-journal': {
    entrees: [
      ...lignesDuPaquet.filter((l) => l.rang > S.bail.depuis_rang - 2).map((l) => ({ ...l, origine: 'paquet' })),
      ...lignesIci.map((l) => ({ ...l, origine: 'ici' })),
    ],
    dernier_rang: DERNIER_RANG,
  },
  ecrire: { version: 3 },
  'ecrire--repere': { version: 4 },
  verifier: { medias_absents: ABSENTS },
  'son-demarrer': { ok: true },
  'son-arreter': { ok: true },
  'son-gain': { ok: true },
  'son-tout-couper': { ok: true },
  'son-volume': { ok: true },
  'son-etat': { sons: [sonMoteurs], volumes, interrompu: false },
  joueurs: { branche: true },
  etat: { app: '1.0.0', appareil: S.bail.appareil, ecran: { branche: true, largeur: 1920, hauteur: 1080 }, reseau: false, jeton: true, univers: UNIVERS },
  'seances-serveur': { reponse: texte({ seances: [seanceLue, autreLue], curseur: null }) },
  descendre: { suivi: SUIVI.descendre },
  emporter: { suivi: SUIVI.emporter },
  remonter: { suivi: SUIVI.remonter },
};

/** Every example of an event, by the name of its file. */
const evenements: Record<string, unknown> = {
  'son-fini': { v, type: 'son_fini', id: 'alarme' },
  // A call takes the audio away: the same sounds, interrupted.
  'son-etat': { v, type: 'son_etat', sons: [sonMoteurs], volumes, interrompu: true },
  ecran: { v, type: 'ecran', branche: true, largeur: 1920, hauteur: 1080 },
  'ecran--debranche': { v, type: 'ecran', branche: false, largeur: null, hauteur: null },
  reprise: { v, type: 'reprise' },
  // The take-away, half-way through the media.
  progression: progression({ fait: 5242880, total: octetsDesMedias }),
  // Its last event: done, with the lease as the server told it and the print of the package filed.
  'progression--emporter-fini': progression({ etape: 'verification', fini: true, reponse: texte(S.bail), empreinte: EMPREINTE }),
  // The last event of the upload: done, with the answer of the server to the last slice.
  'progression--remonter-fini': progression({ suivi: SUIVI.remonter, geste: 'remonter', etape: 'envoi', fait: lignesIci.length, total: lignesIci.length, fini: true, reponse: texte(S.suite.remontee_reponse) }),
  // A take-away the server refuses: another device holds the session. The package was downloaded and stays.
  'progression--refus': progression({ etape: 'bail', fini: true, refus: 'seance_emportee', empreinte: EMPREINTE }),
  vue: { v, type: 'vue', vue: S.vues.combat },
  'vue--artefact': { v, type: 'vue', vue: S.vues.fin },
};

// ───────────────────────────────────────────────────────────── the files

const contenu = (valeur: unknown): string => `${JSON.stringify(valeur, null, 2)}\n`;
const ECRIRE = process.env.EXEMPLES_ECRIRE === '1';
if (ECRIRE) {
  mkdirSync('src/outils/table/seance/exemples/pont/reponses', { recursive: true });
  mkdirSync('src/outils/table/seance/exemples/pont/evenements', { recursive: true });
  for (const [nom, valeur] of Object.entries(messages)) writeFileSync(`src/outils/table/seance/exemples/pont/${nom}.json`, contenu(valeur));
  for (const [nom, valeur] of Object.entries(reponses)) writeFileSync(`src/outils/table/seance/exemples/pont/reponses/${nom}.json`, contenu(valeur));
  for (const [nom, valeur] of Object.entries(evenements)) writeFileSync(`src/outils/table/seance/exemples/pont/evenements/${nom}.json`, contenu(valeur));
}

const nomsDe = (dossier: string): string[] => readdirSync(dossier, { withFileTypes: true }).filter((e) => e.isFile()).map((e) => e.name).sort();
const lus = {
  messages: Object.fromEntries(nomsDe(MESSAGES).map((nom) => [nom, readFileSync(`src/outils/table/seance/exemples/pont/${nom}`, 'utf8')])),
  reponses: Object.fromEntries(nomsDe(REPONSES).map((nom) => [nom, readFileSync(`src/outils/table/seance/exemples/pont/reponses/${nom}`, 'utf8')])),
  evenements: Object.fromEntries(nomsDe(EVENEMENTS).map((nom) => [nom, readFileSync(`src/outils/table/seance/exemples/pont/evenements/${nom}`, 'utf8')])),
};
/** The key of the message, or the type of the event, an example file is about: its name without the variant. */
const cleDuNom = (nom: string): string => nom.replace(/\.json$/, '').split('--')[0]!;
const json = (t: string): Record<string, unknown> => JSON.parse(t) as Record<string, unknown>;
const refuse = (schema: z.ZodType, valeur: unknown): boolean => !schema.safeParse(valeur).success;

test('les fichiers d’exemples sont exactement ceux que la séance d’exemple engendre, à l’octet près', () => {
  for (const [sorte, attendus] of [['messages', messages], ['reponses', reponses], ['evenements', evenements]] as const) {
    assert.deepEqual(Object.keys(lus[sorte]), Object.keys(attendus).map((nom) => `${nom}.json`).sort(), `les fichiers du dossier des ${sorte}`);
    for (const [nom, valeur] of Object.entries(attendus)) assert.equal(lus[sorte][`${nom}.json`], contenu(valeur), `${sorte} : ${nom}.json n’est plus celui qu’on engendre`);
  }
});

test('chaque message du pont a son exemple, et chaque exemple de message passe son zod strict et celui de l’union', () => {
  const parCle = new Map<string, string[]>();
  for (const nom of Object.keys(lus.messages)) parCle.set(cleDuNom(nom), [...(parCle.get(cleDuNom(nom)) ?? []), nom]);
  for (const cle of Object.keys(MESSAGES_PONT) as (keyof typeof MESSAGES_PONT)[]) {
    const noms = parCle.get(nomExemplePont(cle)) ?? [];
    assert.ok(noms.includes(`${nomExemplePont(cle)}.json`), `le message ${cle} n’a pas son exemple`);
    for (const nom of noms) {
      const message = json(lus.messages[nom]!);
      assert.deepEqual(MESSAGES_PONT[cle].message.parse(message), message, nom);
      assert.deepEqual(schemaMessagePont.parse(message), message, nom);
      assert.equal(cleMessagePont(message as { type: string }), cle, nom);
    }
    parCle.delete(nomExemplePont(cle));
  }
  assert.deepEqual([...parCle.keys()], [], 'un exemple ne correspond à aucun message du contrat');
});

test('chaque message a l’exemple de sa réponse, qui passe le zod strict de la réponse', () => {
  const cles = new Map(Object.keys(MESSAGES_PONT).map((cle) => [nomExemplePont(cle), cle as keyof typeof MESSAGES_PONT]));
  for (const nom of cles.keys()) assert.ok(Object.hasOwn(lus.reponses, `${nom}.json`), `la réponse à ${nom} n’a pas son exemple`);
  for (const [nom, lu] of Object.entries(lus.reponses)) {
    const cle = cles.get(cleDuNom(nom));
    assert.ok(cle, `${nom} ne répond à aucun message du contrat`);
    // A variant of a reply answers the variant of the message of the same name.
    assert.ok(Object.hasOwn(lus.messages, nom), `${nom} répond à un exemple de message qui n’existe pas`);
    assert.deepEqual(MESSAGES_PONT[cle].reponse.parse(json(lu)), json(lu), nom);
  }
});

test('chaque événement du pont a son exemple, qui passe son zod strict et celui de l’union', () => {
  const vus = new Set<string>();
  for (const [nom, lu] of Object.entries(lus.evenements)) {
    const evenement = json(lu);
    const type = String(evenement.type);
    assert.equal(nomExemplePont(type), cleDuNom(nom), nom);
    assert.ok(Object.hasOwn(EVENEMENTS_PONT, type), `${nom} : événement inconnu du contrat`);
    assert.deepEqual(EVENEMENTS_PONT[type as keyof typeof EVENEMENTS_PONT].parse(evenement), evenement, nom);
    assert.deepEqual(schemaEvenementPont.parse(evenement), evenement, nom);
    vus.add(type);
  }
  assert.deepEqual([...vus].sort(), Object.keys(EVENEMENTS_PONT).sort());
  for (const type of Object.keys(EVENEMENTS_PONT)) assert.ok(Object.hasOwn(lus.evenements, `${nomExemplePont(type)}.json`), `l’événement ${type} n’a pas son exemple`);
});

test('un champ inconnu, une autre version ou une enveloppe sans version sont refusés, pour chaque message, chaque réponse et chaque événement', () => {
  for (const [nom, lu] of Object.entries(lus.messages)) {
    const message = json(lu);
    const { v: _version, ...sansVersion } = message;
    for (const faux of [{ ...message, intrus: 1 }, { ...message, v: 2 }, sansVersion]) {
      assert.ok(refuse(schemaMessagePont, faux), nom);
      assert.ok(refuse(MESSAGES_PONT[cleMessagePont(message as { type: string }) as keyof typeof MESSAGES_PONT].message, faux), nom);
    }
  }
  const cles = new Map(Object.keys(MESSAGES_PONT).map((cle) => [nomExemplePont(cle), cle as keyof typeof MESSAGES_PONT]));
  for (const [nom, lu] of Object.entries(lus.reponses)) assert.ok(refuse(MESSAGES_PONT[cles.get(cleDuNom(nom))!].reponse, { ...json(lu), intrus: 1 }), nom);
  for (const [nom, lu] of Object.entries(lus.evenements)) {
    const evenement = json(lu);
    const { v: _version, ...sansVersion } = evenement;
    for (const faux of [{ ...evenement, intrus: 1 }, { ...evenement, v: 2 }, sansVersion]) assert.ok(refuse(schemaEvenementPont, faux), nom);
  }
  // A message is never taken for an event, nor an event for a message.
  assert.ok(refuse(schemaEvenementPont, json(lus.messages['seances.json']!)));
  assert.ok(refuse(schemaMessagePont, json(lus.evenements['reprise.json']!)));
});

test('créer une partie dit le dernier « n » du bail ; supprimer un paquet de l’appareil le nomme par son empreinte', () => {
  const creer = json(lus.messages['creer-partie.json']!);
  assert.equal(creer.dernier_n, S.bail.dernier_n);
  const { dernier_n: _n, ...sans } = creer;
  assert.ok(refuse(MESSAGES_PONT.creer_partie.message, sans), 'il est dû : un zéro se dit');
  assert.ok(refuse(MESSAGES_PONT.creer_partie.message, { ...creer, dernier_n: -1 }));
  const supprimer = json(lus.messages['supprimer-paquet.json']!);
  assert.deepEqual(supprimer, { v: 1, type: 'supprimer_paquet', empreinte: AUTRE.empreinte });
  assert.equal(cleMessagePont(supprimer as { type: string }), 'supprimer_paquet');
  assert.ok(refuse(MESSAGES_PONT.supprimer_paquet.message, { ...supprimer, empreinte: 'abc' }));
  assert.ok(refuse(MESSAGES_PONT.supprimer_paquet.message, { ...supprimer, partie: PARTIE }), 'un paquet, jamais une partie');
  assert.deepEqual(json(lus.reponses['supprimer-paquet.json']!), { ok: true });
  // The package it names is the one that was only downloaded: no lease, no party.
  const seances = (json(lus.reponses['seances.json']!).seances as { empreinte: string; bail: unknown; partie: unknown }[]);
  assert.deepEqual(seances.filter((x) => x.empreinte === AUTRE.empreinte).map((x) => [x.bail, x.partie]), [[null, null]]);
});

test('un exemple est du JSON simple : entiers sûrs, et pour le son des décimaux exacts (quarts)', () => {
  const voir = (x: unknown, ou: string): void => {
    if (typeof x === 'number') return assert.ok(Number.isSafeInteger(x) || Number.isInteger(x * 4), `${ou} : ${x}`);
    if (Array.isArray(x)) return x.forEach((y) => voir(y, ou));
    if (typeof x === 'object' && x !== null) Object.values(x).forEach((y) => voir(y, ou));
  };
  for (const sorte of ['messages', 'reponses', 'evenements'] as const) for (const [nom, lu] of Object.entries(lus[sorte])) voir(json(lu), nom);
});

test('ce qui passe en texte se relit avec les zod du serveur : entrées, parts publiques, états, paquet, bail, séances, réponse de remontée', () => {
  const entree = (t: unknown) => schemaEntree.parse(JSON.parse(String(t)));
  const part = (t: unknown) => (t === null ? null : schemaPartPublique.parse(JSON.parse(String(t))));
  const etats = (e: unknown) => Object.entries(e as Record<string, string>).map(([espace, doc]) => [schemaEspace.parse(espace), schemaEtatPaquet.parse(JSON.parse(doc))]);

  const creer = json(lus.messages['creer-partie.json']!) as { journal: { rang: number; id: string; entree: string; public: string | null }[]; etats: Record<string, string>; rang_depart: number };
  assert.deepEqual(creer.journal.map((l) => l.rang), creer.journal.map((_, i) => i + 1));
  assert.equal(creer.journal.length, creer.rang_depart);
  for (const l of creer.journal) { assert.equal(entree(l.entree).id, l.id); part(l.public); }
  assert.equal(etats(creer.etats).length, Object.keys(S.paquet.etats).length);

  for (const nom of ['ecrire.json', 'ecrire--repere.json']) {
    const m = json(lus.messages[nom]!) as { entrees: { rang: number; n: number; id: string; entree: string; public: string | null }[]; etats: Record<string, string>; repere?: { empreintes: string } };
    for (const l of m.entrees) {
      assert.equal(l.id, `${PLUME}.${l.n}`);
      assert.equal(entree(l.entree).id, l.id);
      assert.equal(l.rang, S.bail.depuis_rang + l.n);
      part(l.public);
    }
    // Only the spaces the gesture touched cross the bridge.
    assert.deepEqual(etats(m.etats).map(([espace]) => espace).sort(), [...new Set(m.entrees.flatMap((l) => entree(l.entree).ecarts.map((e) => e.espace)))].sort());
    if (m.repere) z.record(schemaEspace, z.string().min(1)).parse(JSON.parse(m.repere.empreintes));
  }

  const paquet = schemaPaquet.parse(JSON.parse((json(lus.reponses['lire-paquet.json']!) as { paquet: string }).paquet));
  assert.equal(paquet.empreinte, (json(lus.messages['lire-paquet.json']!) as { empreinte: string }).empreinte);
  etats((json(lus.reponses['lire-partie.json']!) as { etats: Record<string, string> }).etats);
  for (const l of (json(lus.reponses['lire-journal.json']!) as { entrees: { id: string; entree: string; public: string | null }[] }).entrees) { assert.equal(entree(l.entree).id, l.id); part(l.public); }

  const seances = (json(lus.reponses['seances.json']!) as { seances: { bail: string | null; partie: string | null }[] }).seances;
  assert.deepEqual(seances.map((s) => (s.bail === null ? null : schemaBail.parse(JSON.parse(s.bail)).bail)), [PLUME, null]);
  schemaSeancesLues.parse(JSON.parse((json(lus.reponses['seances-serveur.json']!) as { reponse: string }).reponse));
  assert.equal(schemaBail.parse(JSON.parse(String(json(lus.evenements['progression--emporter-fini.json']!).reponse))).bail, PLUME);
  assert.equal(schemaRemonteeReponse.parse(JSON.parse(String(json(lus.evenements['progression--remonter-fini.json']!).reponse))).dernier_n, lignesIci.length);
});

test('les exemples racontent une seule partie : sa clé, ses versions, ses rangs', () => {
  assert.equal(PARTIE, '7.balise-muette-1.b3');
  assert.equal(schemaClePartie.parse(PARTIE), PARTIE);
  for (const fausse of ['0.balise-muette-1.b3', '7.Balise.b3', '7.balise-muette-1', '7.balise-muette-1.3b', '7..b3']) assert.ok(refuse(schemaClePartie, fausse), fausse);

  const partie = schemaPartieLocale.parse((json(lus.reponses['lire-partie.json']!) as { partie: unknown }).partie);
  assert.equal(partie.cle, clePartie(partie.univers, partie.seance, partie.plume));
  assert.deepEqual([partie.version, partie.dernier_n, partie.rang_depart, partie.dernier_rang, partie.rang_remonte, partie.a_remonter], [4, 4, RANG, RANG + 4, RANG, 4]);
  assert.equal(partie.dernier_rang, partie.rang_depart + partie.dernier_n);

  // A gesture is sent at the version the party has, and answered with the next one.
  for (const nom of ['ecrire.json', 'ecrire--repere.json']) {
    assert.equal((json(lus.reponses[nom]!) as { version: number }).version, (json(lus.messages[nom]!) as { version: number }).version + 1, nom);
  }
  const journal = json(lus.reponses['lire-journal.json']!) as { entrees: { rang: number; origine: string }[]; dernier_rang: number };
  assert.deepEqual(journal.entrees.map((l) => [l.rang, l.origine]), [[RANG - 1, 'paquet'], [RANG, 'paquet'], [RANG + 1, 'ici'], [RANG + 2, 'ici'], [RANG + 3, 'ici'], [RANG + 4, 'ici']]);
  assert.equal(journal.dernier_rang, partie.dernier_rang);
});

test('la vue poussée aux joueurs ne porte que des jetons : chaque jeton cité a son empreinte, et aucune empreinte n’est dans la vue', () => {
  for (const nom of ['joueurs.json', 'joueurs--artefact.json']) {
    const m = json(lus.messages[nom]!) as { vue: unknown; medias: Record<string, string>; artefacts: Record<string, string> };
    assert.deepEqual(m.medias, jetonsDe(m.vue), nom);
    const brut = JSON.stringify(m.vue);
    for (const f of Object.values(S.fichiers)) assert.ok(!brut.includes(f.sha256), `${nom} : la vue porte l’empreinte de « ${f.nom} »`);
    // The key of a participant never reaches the table: it sees a `pid`, an alias, or nothing.
    for (const p of S.paquet.participants) assert.ok(!brut.includes(`"${p.cle}"`), `${nom} : la vue porte la clé « ${p.cle} »`);
  }
  assert.ok(Object.keys((json(lus.messages['joueurs.json']!) as { medias: object }).medias).length >= 5);
  assert.deepEqual((json(lus.messages['joueurs--artefact.json']!) as { artefacts: object }).artefacts, { 'tableau-de-course': fichier('tableau-de-course').sha256 });
  // The event the second view receives is the view pushed, and nothing else.
  assert.deepEqual(json(lus.evenements['vue.json']!).vue, json(lus.messages['joueurs.json']!).vue);
  assert.deepEqual(Object.keys(json(lus.evenements['vue.json']!)).sort(), ['type', 'v', 'vue']);
});

test('le schéma d’adresse local de l’app et les noms du pont', () => {
  assert.equal(SCHEMA_LOCAL, 'kanevas-local');
  assert.equal(HOTE_LOCAL, 'localhost');
  assert.equal(ORIGINE_LOCALE, 'kanevas-local://localhost');
  assert.deepEqual([BALISE_APP, NOM_PONT, NOM_RECEVEUR, VERSION_PONT], ['kanevas-app', 'kanevas', '__kanevas', 1]);
  assert.deepEqual([...PORTES_APP], ['mj', 'joueurs']);
  assert.equal(adresseMediaLocale(MOTEURS.sha256), `/_app/medias/${MOTEURS.sha256}`);
  assert.equal(adresseMediaLocale('a b/c'), '/_app/medias/a%20b%2Fc');
  assert.equal(adresseArtefactLocale('tableau-de-course', 'img/fond étoilé.webp'), '/_app/artefacts/tableau-de-course/img/fond%20%C3%A9toil%C3%A9.webp');
  assert.equal(new URL(adresseArtefactLocale('tableau-de-course', 'index.html'), ORIGINE_LOCALE).href, 'kanevas-local://localhost/_app/artefacts/tableau-de-course/index.html');
});

test('un refus du pont se lit dans l’erreur rejetée ; autre chose n’en est pas un', () => {
  assert.deepEqual(REFUS_PONT.slice(0, 4), ['cadre_refuse', 'message_invalide', 'version_inconnue', 'non_pris_en_charge']);
  assert.equal(new Set(REFUS_PONT).size, REFUS_PONT.length);
  for (const code of REFUS_PONT) {
    assert.equal(refusDuPont(new Error(code)), code);
    assert.equal(refusDuPont(code), code);
    assert.equal(refusDuPont({ message: code }), code);
  }
  for (const autre of [new Error('autre chose'), 'perimée', null, undefined, 42, {}, { message: 7 }]) assert.equal(refusDuPont(autre), null);
});

test('le nom du fichier d’un exemple se déduit de la clé du message', () => {
  assert.equal(nomExemplePont('lire_paquet'), 'lire-paquet');
  assert.equal(nomExemplePont('son/tout_couper'), 'son-tout-couper');
  assert.equal(nomExemplePont('etat'), 'etat');
});
