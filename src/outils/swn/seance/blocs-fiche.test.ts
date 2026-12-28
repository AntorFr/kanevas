import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';

const { migrate, openDb } = await import('../../../db/db.js');
const { poserModules } = await import('../../registre.js');
const { swn } = await import('../index.js');
const { table } = await import('../../table/index.js');
const bloc = await import('./blocs-fiche.js');
// The block on its tool, as the declaration will carry it.
poserModules([{ ...swn, outils: swn.outils.map((o) => (o.cle === 'swn/seance' ? { ...o, blocsFiche: bloc.blocCombat } : o)) }, table]);
const { blocsDeFiche } = await import('../../blocs.js');
const { semerMondeOutilsSwn } = await import('../monde-carte-spatiale.js');
const { appliquerCatalogue, masquerElement } = await import('../../../services/catalogues.js');
const { changerCleFiche } = await import('../../../services/cles.js');
const { creerFiche } = await import('../../../services/fiches.js');
const { ajouterMembre } = await import('../../../services/membres.js');
const { poserActivation, poserVisibilite } = await import('../../../services/outils.js');
const lectures = await import('../../../services/swn/lecture-combat.js');

const HUMAIN = { v: 1, espece: 'humain', dv: 2, ca: 13, attaque: 2, sauvegarde: 14 };
const COQUE = { source: 'saisie', classe: 'chasseur', pv: 9, ca: 15, armure: 1, vitesse: 4, armes: [] };
const PNJ = { genre: 'pnj', pc: 3, competence: 1 };

/** Antor is the GM, Léa plays. Rhéa and the relay are open to the players, the league is not. */
function monde({ joueurs = false } = {}) {
  bloc.brancherBlocCombats(lectures);
  const db = openDb(':memory:');
  migrate(db);
  semerMondeOutilsSwn(db);
  const compte = (n: string) => ({ compteId: (db.prepare('SELECT id FROM comptes WHERE username = ?').get(n) as { id: number }).id });
  const { id: u } = db.prepare('SELECT id FROM univers WHERE nom = ?').get("Éneria d'essai") as { id: number };
  const [mj, lea] = [compte('antor'), compte('lea')];
  if (!db.prepare('SELECT 1 FROM membres WHERE compte_id = ? AND univers_id = ?').get(lea.compteId, u)) ajouterMembre(db, mj.compteId, u, 'lea', 'joueur');
  const univers = { niveau: 'univers' as const, id: u };
  for (const cle of ['table/seance', 'swn/personnages', 'swn/vaisseaux', 'swn/seance']) poserActivation(db, mj, univers, cle, true);
  if (joueurs) poserVisibilite(db, mj, univers, 'swn/seance', { joueur: true });
  const fiche = (type: string, titre: string, cle: string, ouverte: boolean): number => {
    const f = creerFiche(db, mj.compteId, u, { type, titre, ...(type === 'personnage' ? { charge: { pj: false } } : {}), sections: [{ titre: 'Description', joueursLisent: ouverte }] });
    changerCleFiche(db, mj, u, f.id, cle);
    return f.id;
  };
  const fiches = { rhea: fiche('personnage', 'Rhéa Maddox', 'rhea-maddox', true), relais: fiche('lieu', 'Relais Kestrel', 'relais-kestrel', true), ligue: fiche('faction', 'La Ligue', 'la-ligue', false), barque: fiche('vaisseau', 'La Barque', 'la-barque', true) };
  const poser = (profils: Record<string, unknown>[], vaisseaux: Record<string, unknown>[] = []) => {
    const r = appliquerCatalogue(db, mj, univers, 'swn/seance', { catalogue: 'swn/seance', version: 'essai', profils, vaisseaux_combat: vaisseaux });
    assert.deepEqual(r.refus, []);
  };
  const lire = (qui: { compteId: number; modeJoueur?: boolean }, id: number) => blocsDeFiche(db, qui, u, id).filter((b) => b.cle === 'combat');
  return { db, u, mj, lea, fiches, poser, lire };
}
const ici = (u: number, suite: string) => `/univers/${u}/outils/swn/seance?${suite}`;

test('la fiche d’un PNJ montre son profil, celle d’une faction ceux qui s’y rattachent, chacun ouvert à son adresse', () => {
  const m = monde();
  m.poser([
    { cle: 'rhea', nom: 'Rhéa, mécano', donnees: { ...HUMAIN, fiche: 'rhea-maddox', appartient: ['la-ligue'] } },
    { cle: 'garde', nom: 'Garde de la Ligue', donnees: { ...HUMAIN, appartient: ['la-ligue', 'relais-kestrel'] } },
  ], [{ cle: 'vedette', nom: 'Vedette', donnees: { v: 1, appartient: ['la-ligue'], coque: COQUE, equipage: PNJ } }]);
  assert.deepEqual(m.lire(m.mj, m.fiches.rhea), [{ cle: 'combat', titre: 'Combat', lignes: [{ texte: 'Profil de combat : Rhéa, mécano', adresse: ici(m.u, 'onglet=profils&element=rhea') }] }]);
  assert.deepEqual(m.lire(m.mj, m.fiches.ligue)[0]!.lignes, [
    { texte: 'Profil rattaché : Garde de la Ligue', adresse: ici(m.u, 'onglet=profils&element=garde') },
    { texte: 'Profil rattaché : Rhéa, mécano', adresse: ici(m.u, 'onglet=profils&element=rhea') },
    { texte: 'Vaisseau rattaché : Vedette', adresse: ici(m.u, 'onglet=vaisseaux&element=vedette') },
  ]);
  assert.deepEqual(m.lire(m.mj, m.fiches.barque), [], 'a sheet with nothing has no block');
});

test('un vaisseau à la fois lié et rattaché à la même fiche ne s’y lit qu’une fois', () => {
  const m = monde();
  m.poser([], [{ cle: 'barque', nom: 'Barque', donnees: { v: 1, fiche: 'la-barque', appartient: ['la-barque'], coque: COQUE, equipage: PNJ } }]);
  assert.deepEqual(m.lire(m.mj, m.fiches.barque)[0]!.lignes.map((l) => l.texte), ['Fiche de combat : Barque']);
});

test('un joueur ne voit aucun profil, ni le vaisseau d’un équipage de PNJ ; le MJ en mode joueur non plus', () => {
  const m = monde({ joueurs: true });
  m.poser([
    { cle: 'rhea', nom: 'Rhéa, mécano', donnees: { ...HUMAIN, fiche: 'rhea-maddox' } },
    { cle: 'garde', nom: 'Garde', donnees: { ...HUMAIN, appartient: ['relais-kestrel'] } },
  ], [{ cle: 'vedette', nom: 'Vedette', donnees: { v: 1, appartient: ['relais-kestrel'], coque: COQUE, equipage: PNJ } }]);
  for (const id of [m.fiches.rhea, m.fiches.relais]) {
    assert.equal(m.lire(m.mj, id).length, 1);
    for (const qui of [m.lea, { ...m.mj, modeJoueur: true }]) assert.deepEqual(m.lire(qui, id), []);
  }
});

test('un joueur voit le vaisseau qu’il peut piloter, sans rien apprendre d’une fiche qu’il ne lit pas', () => {
  const m = monde({ joueurs: true });
  m.poser([], [{ cle: 'barque', nom: 'Barque', donnees: { v: 1, fiche: 'la-barque', appartient: ['la-ligue', 'relais-kestrel'], coque: COQUE, equipage: { genre: 'joueurs' } } }]);
  assert.deepEqual(m.lire(m.lea, m.fiches.barque)[0]!.lignes, [{ texte: 'Fiche de combat : Barque', adresse: ici(m.u, 'onglet=vaisseaux&element=barque') }]);
  assert.deepEqual(m.lire(m.lea, m.fiches.relais)[0]!.lignes.map((l) => l.texte), ['Vaisseau rattaché : Barque']);
  // Asked directly on a sheet closed to the reader, the block says nothing and breaks nothing.
  assert.equal(bloc.blocCombat(m.db, m.lea, m.u, m.fiches.ligue), null);
  masquerElement(m.db, m.mj, m.u, 'swn/seance', 'vaisseaux_combat', 'barque', { masque: true, version: 1 });
  assert.deepEqual(m.lire(m.lea, m.fiches.barque), []);
  assert.equal(m.lire(m.mj, m.fiches.barque).length, 1);
});

test('l’outil fermé aux joueurs : aucun bloc chez eux', () => {
  const m = monde();
  m.poser([], [{ cle: 'barque', nom: 'Barque', donnees: { v: 1, fiche: 'la-barque', coque: COQUE, equipage: { genre: 'joueurs' } } }]);
  assert.deepEqual(m.lire(m.lea, m.fiches.barque), []);
  assert.equal(m.lire(m.mj, m.fiches.barque).length, 1);
});
