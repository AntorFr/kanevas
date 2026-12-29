// The rolls cited in a text (session model § 7.6), prepared by the game system and played by the REAL thread and the real core.
// The characters bear the names of the example session; their skills, talents and armour are invented.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PROGRESSION_ESSAI } from '../exemples/progression-essai.js';

import type { Lecture, ModuleSeance } from '../../table/seance/contrat.js';
import { jetComplet } from '../../table/seance/dire.js';
import type { OutilFil } from '../../table/seance/effets.js';
import type { Entree } from '../../table/seance/entree.js';
import { fil, preparationEssai, reglesFil } from '../../table/seance/exemples/monde-fil.js';
import { Partie } from '../../table/seance/monde-noyau.js';
import type { Catalogue } from '../personnages/index.js';
import { SEANCE_EXEMPLE } from './exemples/seance-exemple.js';
import { candidatsJet, jetsSwn, type CandidatJet } from './jets.js';
import { MESURES_PJ, modulePj, type AmorcePj, type ContextePj } from './pj.js';
import { pnj } from './pnj.js';
import { MESURES_VAISSEAU, vaisseau } from './vaisseau.js';

const e = (cle: string, nom: string, donnees: Record<string, unknown> = {}) => ({ cle, nom, donnees });
const CATALOGUE = {
  version: 'essai',
  natures: {
    progression: [PROGRESSION_ESSAI],
    competences: [e('conduite', 'Conduite'), e('bricolage', 'Bricolage'), e('negoce', 'Négoce'), e('resonance', 'Résonance', { psychique: true })],
    classes: [e('expert', 'Expert', { code: 'expert', relance_competence: true }), e('guerrier', 'Guerrier', { code: 'guerrier' }), e('psychique', 'Psychique', { code: 'psychique' })],
    talents: [
      e('bricoleur-ne', 'Bricoleur-né', { effets_calc: { des_test: { competence: 'bricolage', des: 3 } } }),
      e('beau-parleur', 'Beau parleur', { effets_calc: { des_test: { competence: 'negoce', des: 3, situation: 'devant un public' } } }),
    ],
    equipement: [e('carapace', 'Carapace', { categorie: 'armure', ca: 15, enc: 2, effet_calc: { tests_attribut: { DEX: -1 } } })],
  },
} as unknown as Catalogue;
const CTX: ContextePj = { personnages: { catalogue: CATALOGUE, reglages: { version: '1' } } };

const amorce = (cle: string, id: number, classe: string, attributs: number[], competences: Record<string, number>, plus: { talents?: object[]; equipement?: object[] } = {}): AmorcePj => ({
  source: { outil: 'swn/personnages', cle, id, version: 1, version_jeu: 1, catalogue: 'essai', reglages: '1' },
  histoire: {
    classe,
    creation: { methode: 'import', instantane: {
      niveau: 1, attributs: Object.fromEntries(['FOR', 'DEX', 'CON', 'INT', 'SAG', 'CHA'].map((a, i) => [a, attributs[i]])), competences,
      talents: plus.talents ?? [], techniques: [], pv_max: 9, ameliorations_attributs: 0, points_gardes: 0,
    } },
    equipement: plus.equipement ?? [],
  } as unknown as AmorcePj['histoire'],
  xp: 0, credits: 0, libre: false, jeu: {},
});
const [ILSE, DORIAN, MINA, TEO, COLIBRI] = ['pj.ilse-varn', 'pj.dorian-hale', 'pj.mina-ostrow', 'pj.teo-brandt', 'vaisseau.le-butor'] as const;
const venu = (cle: string, nom: string, a: AmorcePj) => ({ cle, genre: 'swn/pj', nom, portee: 'seance', source: { outil: 'swn/personnages', cle: a.source.cle, id: a.source.id }, amorce: a });
const VENUS = [
  venu(ILSE, 'Ilse Varn', amorce('ilse-varn', 41, 'expert', [9, 14, 12, 13, 10, 12], { conduite: 1, bricolage: 0 })),
  venu(DORIAN, 'Dorian Hale', amorce('dorian-hale', 42, 'guerrier', [14, 14, 14, 9, 10, 8], { conduite: 1 }, { equipement: [{ ligne: 1, id: 'carapace' }] })),
  venu(MINA, 'Mina Ostrow', amorce('mina-ostrow', 43, 'psychique', [8, 11, 14, 12, 15, 10], { resonance: 1, negoce: 0 }, { talents: [{ id: 'beau-parleur', niveau: 1 }] })),
  venu(TEO, 'Teo Brandt', amorce('teo-brandt', 44, 'expert', [10, 12, 10, 15, 11, 12], { bricolage: 2, conduite: 2 }, { talents: [{ id: 'bricoleur-ne', niveau: 1 }] })),
];
const OUTIL: OutilFil = {
  modules: [modulePj, pnj, vaisseau] as unknown as ModuleSeance[], mesures: [...MESURES_PJ, ...MESURES_VAISSEAU], systeme: CTX, jets: jetsSwn,
  genresParticipant: [{ genre: 'swn/pj', module: 'swn/pj', joueurs: true }, { genre: 'swn/pnj', module: 'swn/pnj' }, { genre: 'swn/vaisseau', module: 'swn/vaisseau' }],
};
const REGLES = reglesFil(preparationEssai({ outils: [OUTIL] }));
const BUTOR = SEANCE_EXEMPLE.paquet.reserve.find((r) => r.genre === 'swn/vaisseau')!;

function partie(venus = VENUS): Partie {
  const p = new Partie(REGLES);
  p.jouer(p.socle('ouvrir'), {}, { apport: [...venus, { cle: COLIBRI, genre: 'swn/vaisseau', nom: 'Le Butor', portee: 'seance', source: null, amorce: BUTOR.amorce }] as never });
  return p;
}
const lire = (p: Partie, ctx: unknown = CTX): Lecture<unknown> => ({
  etat: (espace: string) => p.seance.etats[espace]?.etat as never, espaces: () => [], element: () => undefined, participant: () => undefined, systeme: ctx,
});
const entree = (p: Partie, id: string): Entree => p.ligne(id).entree;
const citer = (p: Partie, cle: string, sujet: string, plus: object = {}, auteur = {}): Entree =>
  entree(p, p.jouer(fil('jet_cite', { jet: { cle, seuil: 8, ...plus }, sujet, lance: 'app' }), auteur));
const qui = (l: CandidatJet[]) => l.map((c) => [c.participant, c.bonus, c.des]);

test('la clé d’un jet cité est une compétence du catalogue chargé, et rien d’autre', () => {
  for (const cle of ['conduite', 'bricolage', 'resonance']) assert.equal(jetsSwn.verifier(cle, CTX), true, cle);
  // A key this catalogue does not have, whatever another one calls it; a talent; a saving throw; a word every object has.
  for (const cle of ['pilotage', 'beau-parleur', 'evasion', 'constructor', '']) assert.equal(jetsSwn.verifier(cle, CTX), false, cle);
  for (const ctx of [undefined, null, {}, { personnages: null }, { personnages: { catalogue: { version: 1, natures: {} } } }]) assert.equal(jetsSwn.verifier('conduite', ctx), false);
  const p = partie();
  assert.equal(p.refus(fil('jet_cite', { jet: { cle: 'pilotage', seuil: 8 }, sujet: ILSE, lance: 'app' })), 'jet_inconnu');
  assert.deepEqual(candidatsJet(lire(p), 'pilotage'), { candidats: [], sans_fiche: [] });
});

test('qui peut lancer : les personnages seulement, les plus forts en tête, −1 sans formation', () => {
  const p = partie();
  // Two equals keep the order of the evening.
  assert.deepEqual(qui(candidatsJet(lire(p), 'conduite').candidats), [[TEO, 2, 2], [ILSE, 1, 2], [DORIAN, 1, 2], [MINA, -1, 2]]);
  assert.deepEqual(qui(candidatsJet(lire(p), 'bricolage').candidats), [[TEO, 2, 3], [ILSE, 0, 2], [DORIAN, -1, 2], [MINA, -1, 2]]);
  const mina = candidatsJet(lire(p), 'conduite').candidats.at(-1)!;
  assert.deepEqual([mina.nom, mina.forme], ['Mina Ostrow', false]);
  // The contract gives the two fields the core reads, in the same order.
  assert.deepEqual(jetsSwn.candidats(lire(p), 'bricolage'), candidatsJet(lire(p), 'bricolage').candidats.map(({ participant, bonus }) => ({ participant, bonus })));
  assert.equal(p.refus(fil('jet_cite', { jet: { cle: 'conduite', seuil: 8 }, sujet: COLIBRI, lance: 'app' })), 'sujet_impossible', 'jamais un vaisseau');
});

test('une compétence psychique ne se tente pas sans l’avoir apprise', () => {
  const p = partie();
  assert.deepEqual(qui(candidatsJet(lire(p), 'resonance').candidats), [[MINA, 1, 2]]);
  assert.equal(p.refus(fil('jet_cite', { jet: { cle: 'resonance', seuil: 8 }, sujet: TEO, lance: 'app' })), 'sujet_impossible');
});

test('qui est sorti ou retiré ne lance plus ; une fiche qui ne se calcule pas est dite à part, jamais comptée −1', () => {
  const p = partie();
  p.jouer(p.socle('participant_sortir', { cle: TEO, motif: 'parti' }));
  p.jouer(p.socle('participant_retirer', { cle: ILSE }));
  assert.deepEqual(candidatsJet(lire(p), 'conduite').candidats.map((c) => c.participant), [DORIAN, MINA]);

  // The histories of the example are stubs, with no score: the Characters tool gives a sheet of zeros for them.
  const { etats } = SEANCE_EXEMPLE.paquet;
  const lu = { ...lire(p), etat: (espace: string) => etats[espace]?.etat as never };
  const r = candidatsJet(lu, 'conduite');
  assert.deepEqual([r.candidats, r.sans_fiche.map((x) => x.participant).sort()], [[], [DORIAN, ILSE, MINA, TEO].sort()]);
  assert.throws(() => jetsSwn.preparer(lu, 'conduite', ILSE));
});

test('le jet cité sans choix : 2d6 et le niveau, aucun attribut compté ; le journal garde de quoi le relire', () => {
  const p = partie();
  // The attribute the text suggests is not taken for one that was counted.
  const j = citer(p, 'conduite', ILSE, { libelle: 'Conduite 8', sys: { attribut: 'DEX' } }, { porte: 'app' }).jets![0]!;
  assert.deepEqual([j.formule, j.des!.length, j.bonus, j.seuil, j.source], ['2d6+1', 2, 1, 8, 'app']);
  assert.equal(j.total, j.des!.reduce((s, d) => s + d.valeur, 1));
  assert.deepEqual(j.sys, { attribut: null, competence: 'conduite', bonus: [{ nom: 'Conduite', valeur: 1 }], options: [], relancable: true });
  const sans = citer(p, 'conduite', MINA).jets![0]!;
  assert.equal(sans.total, sans.des!.reduce((s, d) => s + d.valeur, -1));
});

test('un talent qui s’applique toujours donne trois dés dont deux gardés ; un talent de situation ne s’invite pas', () => {
  const p = partie();
  const j = citer(p, 'bricolage', TEO).jets![0]!;
  assert.deepEqual([j.des!.length, j.des!.filter((d) => d.garde).length, j.sys!.options], [3, 2, ['bricoleur-ne']]);
  assert.equal(j.total, j.des!.map((d) => d.valeur).sort((a, b) => b - a).slice(0, 2).reduce((a, b) => a + b, 2));
  assert.equal(citer(p, 'negoce', MINA).jets![0]!.des!.length, 2);
});

test('l’attribut se choisit avant les dés : le total tombe une seule fois, juste, l’armure comptée', () => {
  const p = partie();
  const { attributs } = candidatsJet(lire(p), 'conduite').candidats.find((c) => c.participant === DORIAN)!;
  assert.deepEqual(attributs, [{ id: 'FOR', mod: 1 }, { id: 'DEX', mod: 0 }, { id: 'CON', mod: 1 }, { id: 'INT', mod: 0 }, { id: 'SAG', mod: 0 }, { id: 'CHA', mod: 0 }]);
  const lance = (attribut: string) => p.jouer(fil('jet_cite', { jet: { cle: 'conduite', seuil: 8 }, sujet: DORIAN, lance: 'app', choix: { attribut } }));
  const e = entree(p, lance('FOR'));
  const j = e.jets![0]!;
  assert.deepEqual([e.jets!.length, j.bonus, j.formule, j.sys!.attribut], [1, 2, '2d6+2', 'FOR']);
  assert.equal(j.total, j.des!.reduce((s, d) => s + d.valeur, 2));
  assert.deepEqual(j.sys!.bonus, [{ nom: 'Conduite', valeur: 1 }, { nom: 'FOR', valeur: 1 }]);
  // Each figure shown before the dice is the one the dice count.
  for (const a of attributs) assert.equal(entree(p, lance(a.id)).jets![0]!.bonus, 1 + a.mod, a.id);
});

test('un attribut que la fiche n’a pas, ou un autre choix, est refusé et ne lance rien', () => {
  const p = partie();
  for (const choix of [{ attribut: 'XYZ' }, { attribut: 'constructor' }, { attribut: 'FOR', meteo: 'pluie' }]) {
    assert.equal(p.refus(fil('jet_cite', { jet: { cle: 'conduite', seuil: 8 }, sujet: DORIAN, lance: 'app', choix })), 'choix_impossible');
  }
});

test('un jet cité sans attribut se complète encore après coup, comme sur la fiche', () => {
  const p = partie();
  const e1 = citer(p, 'conduite', DORIAN);
  const e2 = entree(p, p.jouer(fil('jet_completer', { jet: e1.cles![0], bonus: 1, sys: { attribut: 'FOR' } })));
  assert.equal(e2.cause, e1.id);
  const complet = jetComplet(e1.jets![0]!, e2.jets!);
  assert.deepEqual([complet.total, complet.bonus, complet.sys!.attribut], [e1.jets![0]!.total! + 1, 2, 'FOR']);
});
