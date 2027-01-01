import { test } from 'node:test';

process.env.NODE_ENV = 'test';
const { essaiCommun } = await import('../../../frontend/src/outils/table/seance/donnees/essai-commun.js');
const { lireDocuments } = await import('./etats.js');
const { journalDeSeance, lireJournalSeance } = await import('./journal.js');
const { MondeJournal } = await import('./monde-journal.js');

// The common trial (`donnees/essai-commun.ts`): the server's service plays the series the engine of the page plays
// (`donnees/moteur.test.ts`), with the same dice and at the same hours, and is held to what the core gives.
test('mêmes gestes, mêmes états, même empreinte : le service et le noyau', () => essaiCommun((m) => {
  const monde = new MondeJournal({ moteur: {
    regles: () => m.regles, hasard: m.hasard, maintenant: m.maintenant,
    apport: (_db, _acteur, _seance, _lue, commandes) => (commandes.some((c) => c.sorte.endsWith(':ouvrir')) ? m.venus : undefined),
  } });
  monde.ouvrir();
  return {
    async jouer(commandes, attendus) {
      try { return monde.jouer(commandes, attendus ? { attendus } : {}); }
      catch (e) { const refus = (e as { detail?: string }).detail; if (refus) return { refus }; throw e; }
    },
    etats: async () => lireDocuments(monde.db, monde.seance.id),
    sortes: async () => lireJournalSeance(monde.db, journalDeSeance(monde.db, monde.seance.id)!.id).map((l) => l.entree.sorte),
  };
}));
