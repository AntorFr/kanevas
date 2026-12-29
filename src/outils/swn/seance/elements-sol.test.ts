// The genre of element « swn/rencontre » (session model § 7.5): its schema, and what its check says to whoever prepares.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { z } from 'zod';

import { genreRencontre, schemaRencontre, verifierRencontre } from './elements-sol.js';
import { PROFILS_EXEMPLE, SEANCE_EXEMPLE } from './exemples/seance-exemple.js';

const LIGNE = { cle: 'gardes', profil: 'gardes-du-relais', nombre: 4, camp: 'ennemi', vue: 'silhouette' };
const lit = (...lignes: object[]) => schemaRencontre.safeParse({ titre: 'Le quai', lignes }).success;
const PROFILS: Record<string, Record<string, unknown>> = {
  ...Object.fromEntries(Object.entries(PROFILS_EXEMPLE).map(([cle, p]) => [cle, p.donnees as Record<string, unknown>])),
  'gardes-de-nuit': { v: 1, espece: 'humain', base: 'gardes-du-relais' },
};
const CTX = { existe: (nature: string, cle: string) => nature === 'profils' && cle in PROFILS, donnees: (_n: string, cle: string) => PROFILS[cle] ?? null };

test('la rencontre de la séance d’exemple passe le schéma, et sa vérification n’a rien à dire', () => {
  const e = SEANCE_EXEMPLE.paquet.elements.find((x) => x.genre === 'swn/rencontre')!;
  assert.deepEqual(schemaRencontre.parse(e.donnees), e.donnees);
  assert.equal(verifierRencontre(e.donnees, CTX), null);
});

test('une ligne dit une escouade ou un PNJ nommé, jamais les deux ; un PNJ nommé est seul et n’est là qu’une fois', () => {
  assert.ok(lit(LIGNE, { ...LIGNE, cle: 'gardes-b', nom: 'Gardes B' }), 'deux escouades du même profil');
  assert.ok(!lit({ ...LIGNE, pnj: 'rhea-maddox' }));
  assert.ok(!lit({ cle: 'x', camp: 'ennemi', vue: 'cache' }));
  const rhea = { cle: 'rhea', pnj: 'rhea-maddox', camp: 'ennemi', vue: 'portrait' };
  assert.ok(lit(rhea));
  assert.ok(!lit({ ...rhea, nombre: 2 }));
  assert.ok(!lit(rhea, { ...rhea, cle: 'rhea-2' }));
  assert.ok(!lit(LIGNE, LIGNE), 'deux lignes de même clé');
  assert.ok(!lit({ ...LIGNE, couleur: 'rouge' }), 'un champ inconnu est refusé');
});

test('la vérification dit le profil absent et l’escouade trop grande, héritage compris', () => {
  const dire = (l: object) => verifierRencontre({ titre: 'Le quai', lignes: [{ ...LIGNE, ...l }] }, CTX);
  assert.match(dire({ profil: 'personne' })!, /« personne » n'est pas au catalogue/);
  assert.equal(dire({ nombre: 8 }), null);
  assert.match(dire({ nombre: 9 })!, /jusqu'à 8 membres, pas 9/);
  assert.match(dire({ profil: 'gardes-de-nuit', nombre: 9 })!, /jusqu'à 8 membres/);
  assert.ok(genreRencontre.schema instanceof z.ZodObject);
});
