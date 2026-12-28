// The data of the nineteen commands of the core (session model § 3.7): one strict schema each.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { estRefParticipant, schemasCeQuiCompte } from './contrat.js';
import { COMMANDES_SOCLE } from './entree.js';
import { schemaParticipantAjouter, schemasCommandesSocle } from './types-socle.js';

test('le socle a un schéma pour chacune de ses dix-neuf commandes, dans l\'ordre du modèle', () => {
  assert.deepEqual(Object.keys(schemasCommandesSocle).sort(), [...COMMANDES_SOCLE].sort());
  assert.equal(Object.keys(schemasCommandesSocle).length, 19);
  for (const [nom, schema] of Object.entries(schemasCeQuiCompte)) assert.equal(schemasCommandesSocle[nom as keyof typeof schemasCeQuiCompte], schema, nom);
});

test('chaque commande du socle refuse un champ inconnu', () => {
  const bons: Record<(typeof COMMANDES_SOCLE)[number], object> = {
    ouvrir: {}, soiree_ouvrir: {}, soiree_fermer: {}, clore: {}, rouvrir: {},
    participant_ajouter: { cle: 'j.une-invitee', genre: 'essai/heros', nom: 'Une invitée', portee: 'seance',
      source: { outil: 'essai/heros', cle: 'une-invitee', id: 12 }, amorce: { niveau: 1 } },
    participant_retirer: { cle: 'j.une-invitee' },
    participant_sortir: { cle: 'g.vigiles-a', motif: 'parti' },
    participant_garder: { cle: 'duel-du-quai.vigiles-a', membre: 'm2' },
    episode_creer: { cle: 'duel-du-quai', module: 'essai/duel', element: 'duel-du-quai' },
    episode_clore: { cle: 'duel-du-quai' },
    rafraichir: { participants: ['j.antor'] },
    reporter: { participant: 'j.antor', choix: [{ v: 1, sorte: 'champ', chemin: '/niveau', choix: 'seance' }] },
    annuler: { cible: 'a7.12' }, retablir: { cible: 'a7.13' },
    remettre: { espaces: ['episode:duel-du-quai'], repere: 'debut' },
    corriger: { espace: 'entite:j.antor', chemin: '/niveau', delta: 1 },
    migrer: { espace: 'fil', de: 1, vers: 2 },
    geste: { commandes: [{ sorte: 'table/fil:noter', forme: 1, donnees: { texte: 'x' } }] },
  };
  for (const nom of COMMANDES_SOCLE) {
    assert.equal(schemasCommandesSocle[nom].safeParse(bons[nom]).success, true, nom);
    assert.equal(schemasCommandesSocle[nom].safeParse({ ...bons[nom], inconnu: 1 }).success, false, `${nom} : champ inconnu`);
  }
});

test('ajouter un participant : sa clé neuve, sa portée, sa source nulle s\'il est improvisé, son amorce', () => {
  const p = { cle: 'g.un-inconnu', genre: 'essai/figurant', nom: 'Un inconnu', portee: 'seance', source: null, amorce: { vie: 5 } };
  assert.equal(schemaParticipantAjouter.safeParse(p).success, true, 'improvisé : sans source');
  assert.equal(schemaParticipantAjouter.safeParse({ ...p, cle: 'duel-du-quai.renforts', portee: 'episode', episode: 'duel-du-quai' }).success, true);
  assert.equal(schemaParticipantAjouter.safeParse({ ...p, portee: 'episode' }).success, false, 'un participant d\'épisode nomme son épisode');
  assert.equal(schemaParticipantAjouter.safeParse({ ...p, episode: 'duel-du-quai' }).success, false);
  assert.equal(schemaParticipantAjouter.safeParse({ ...p, cle: 'un-inconnu' }).success, false, 'une clé de participant');
  assert.equal(schemaParticipantAjouter.safeParse({ ...p, pid: 'p4m8x2k7' }).success, false, 'le pid est tiré par le socle');
  const { source: _source, ...sansSource } = p;
  assert.equal(schemaParticipantAjouter.safeParse(sansSource).success, false, 'la source se dit, même nulle');
});

test('les commandes du socle qui nomment un participant le font par une référence', () => {
  const s = schemasCommandesSocle;
  assert.equal(estRefParticipant(s.participant_retirer.shape.cle), true);
  assert.equal(estRefParticipant(s.participant_sortir.shape.cle), true);
  assert.equal(estRefParticipant(s.participant_garder.shape.cle), true);
  assert.equal(estRefParticipant(s.reporter.shape.participant), true);
  assert.equal(estRefParticipant(s.rafraichir.shape.participants.element), true);
  assert.equal(s.participant_sortir.safeParse({ cle: 'j.antor' }).success, false, 'sortir dit pourquoi');
  assert.equal(s.rafraichir.safeParse({ participants: [] }).success, false);
  assert.equal(s.episode_clore.safeParse({}).success, false);
});
