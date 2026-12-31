// What the one who plays does around the core (session model § 1.1, § 3.8): ONE rule for the server and for the page.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { SORTES_EN_LIGNE, aPlat, nomsCites, nomsDuJournal, refusDuStatut, statutDuJournal } from './autour.js';
import type { CommandeEnvoyee } from './contrat.js';
import { DORIAN, ILSE, fil, partieFil } from './exemples/monde-fil.js';
import type { EtatFil } from './types-fil.js';

const commande = (sorte: string, donnees: Record<string, unknown> = {}): CommandeEnvoyee => ({ sorte, forme: 1, donnees });
const socle = (nom: string, donnees: Record<string, unknown> = {}): CommandeEnvoyee => commande(`table/socle:${nom}`, donnees);

test('le statut vient du journal : la dernière ouverture, clôture ou réouverture qui compte', () => {
  assert.equal(statutDuJournal([]), 'preparee');
  assert.equal(statutDuJournal([{ rang: 1, illisible: true }]), 'preparee');
  const p = partieFil();
  assert.equal(statutDuJournal(p.seance.journal), 'ouverte');
  p.jouer(p.socle('clore'));
  assert.equal(statutDuJournal(p.seance.journal), 'close');
  p.jouer(p.socle('rouvrir'));
  assert.equal(statutDuJournal(p.seance.journal), 'ouverte');
  // An entry that never counted says nothing of the status.
  const jamais = p.seance.journal.map((l) => ('entree' in l && l.entree.sorte === 'table/socle:rouvrir' ? { ...l, pliee: false } : l));
  assert.equal(statutDuJournal(jamais), 'close');
});

test('ce que le statut permet : une séance close se rapporte et se rouvre, elle ne se joue pas', () => {
  const code = (...a: Parameters<typeof refusDuStatut>) => refusDuStatut(...a)?.code ?? null;
  const note = commande('table/fil:noter', { texte: 'x' });
  assert.equal(code('ouverte', [note, socle('clore')]), null);
  assert.equal(code('ouverte', [socle('clore'), note]), 'seance_close', 'dans le lot, la clôture vaut pour la suite');
  assert.equal(code('close', [note]), 'seance_close');
  assert.equal(code('close', [socle('reporter')]), null);
  assert.equal(code('close', [socle('rouvrir'), note]), null);
  assert.equal(code('ouverte', [socle('rouvrir')]), 'seance_non_close');
  // A gesture gathers commands: they are judged with the others.
  assert.equal(code('close', [socle('geste', { commandes: [socle('rouvrir'), note] })]), 'seance_close', 'le geste lui-même est une commande');
  assert.equal(code('ouverte', [socle('geste', { commandes: [socle('clore'), note] })]), 'seance_close');
  assert.deepEqual(aPlat([socle('geste', { commandes: [note] }), note]).map((c) => c.sorte), ['table/socle:geste', 'table/fil:noter', 'table/fil:noter']);
});

test('sans serveur, relire et reporter les fiches sont refusés, quel que soit le statut', () => {
  assert.deepEqual([...SORTES_EN_LIGNE], ['table/socle:rafraichir', 'table/socle:reporter']);
  for (const statut of ['ouverte', 'close', 'preparee'] as const) {
    for (const nom of ['rafraichir', 'reporter']) assert.equal(refusDuStatut(statut, [socle(nom)], true)?.code, 'en_ligne_seulement', `${statut} ${nom}`);
  }
  assert.equal(refusDuStatut('ouverte', [socle('rafraichir')])?.code ?? null, null, 'avec un serveur, le statut seul juge');
  assert.equal(refusDuStatut('close', [commande('table/fil:noter'), socle('reporter')], true)?.code, 'seance_close', 'dans l’ordre des commandes');
});

test('les noms d’un journal : chacun de ceux qu’il a nommés, même reparti ; une entrée cite ceux qu’elle touche', () => {
  const p = partieFil();
  const etat = (): EtatFil => p.etat<EtatFil>('fil');
  const noms = nomsDuJournal(p.seance.journal, etat());
  assert.equal(noms[ILSE], 'Ilse Varn');
  assert.equal(Object.keys(noms).length, 4);
  // Without the state the journal alone still names them; a state alone too.
  assert.deepEqual(nomsDuJournal(p.seance.journal), noms);
  assert.deepEqual(nomsDuJournal([], etat()), noms);
  const depart = p.ligne(p.jouer(p.socle('participant_retirer', { cle: DORIAN }))).entree;
  assert.equal(nomsDuJournal(p.seance.journal, etat())[DORIAN], 'Dorian Hale', 'retiré, il garde son nom dans le journal');
  assert.deepEqual(nomsCites(depart, noms), { [DORIAN]: 'Dorian Hale' });
  const note = p.ligne(p.jouer(fil('noter', { texte: 'constructor' }))).entree;
  assert.deepEqual(nomsCites(note, noms), {}, 'un mot du langage n’est pas un nom');
  assert.deepEqual(nomsCites({ ...note, ecarts: [{ espace: `entite:${ILSE}`, chemin: '/vie', g: 'nombre', delta: -1 }] }, noms), { [ILSE]: 'Ilse Varn' }, 'par l’état qu’elle change');
});

// The engine of the page is held to the same rule by `frontend/src/outils/table/seance/donnees/source.test.ts`.
test('source : le service du serveur n’a plus sa copie de ces règles', () => {
  // Each path is a literal at its read: the reach of this test is read from its source.
  const sources = {
    'etats.ts': readFileSync('src/services/table/etats.ts', 'utf8'),
    'jouer.ts': readFileSync('src/services/table/jouer.ts', 'utf8'),
    'journal.ts': readFileSync('src/services/table/journal.ts', 'utf8'),
  };
  for (const [nom, texte] of Object.entries(sources)) {
    assert.doesNotMatch(texte, /(?:function|const) (?:aPlat|statutDuJournal|refusDuStatut|refusDuLot|nomsDuJournal|nomsCites)\b/, nom);
    assert.match(texte, /seance\/autour/, nom);
  }
});
