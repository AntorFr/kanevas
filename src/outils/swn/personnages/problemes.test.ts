// The rules mark at the module (B-197, AD-personnages-16, AD-personnages-monter-1 and 7), written from the fiche's exit criterion.
// Invented catalogue and characters; every expected line is written by hand.
import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { calculer, fautes, problemesDe, type Achat, type Catalogue, type Histoire, type Niveau, type Reglages } from './index.js'
import { avecProgression, PROGRESSION_ESSAI } from '../exemples/progression-essai.js'

const e = (cle: string, nom: string, donnees: Record<string, any> = {}) => ({ cle, nom, donnees })

const CATALOGUE: Catalogue = {
  version: 'essai-1',
  natures: {
    progression: [PROGRESSION_ESSAI],
    competences: [
      e('tir', 'Tir', { combat: true }), e('melee', 'Mêlée', { combat: true }), e('bagarre', 'Bagarre', { combat: true }),
      e('reparation', 'Réparation'), e('discretion', 'Discrétion'), e('pilotage', 'Pilotage'), e('telepathie', 'Télépathie', { psychique: true }),
    ],
    origines: [e('nomade', 'Nomade', {
      code_competence_gratuite: 'discretion', codes_croissance: ['+1 ATTR', 'pilotage'], codes_apprentissage: ['reparation', 'pilotage'],
      codes_competences_rapides: ['discretion', 'pilotage', 'reparation'],
    })],
    classes: [e('guerrier', 'Guerrier', { code: 'guerrier' }), e('psychique', 'Psychique', { code: 'psychique' })],
    talents: [
      e('robuste', 'Robuste', { type: 'combat', effets_calc: { pv_par_niveau: 1 } }),
      e('tireur', 'Tireur', { type: 'combat', competence_bonus: 'tir' }),
      e('sociable', 'Sociable', { type: 'non_combat' }), e('athlete', 'Athlète', { type: 'non_combat' }),
    ],
    disciplines: [e('telepathie', 'Télépathie')],
    techniques: [
      e('contact', 'Contact', { discipline: 'telepathie', base: true }), e('surface', 'Lecture de surface', { discipline: 'telepathie', niveau: 1 }),
      e('echo', 'Écho', { discipline: 'telepathie', niveau: 1 }), e('voile', 'Voile', { discipline: 'telepathie', niveau: 1 }),
    ],
    equipement: [],
  },
}

/** The catalogue of today: one entry's data changed. */
function change(nature: 'competences' | 'talents' | 'techniques', cle: string, donnees: Record<string, any>): Catalogue {
  const liste = CATALOGUE.natures[nature]!.map((x) => (x.cle === cle ? { ...x, donnees: { ...x.donnees, ...donnees } } : x))
  return { version: 'essai-2', natures: { ...CATALOGUE.natures, [nature]: liste } }
}
const sans = (nature: 'competences' | 'talents' | 'techniques' | 'classes', cle: string): Catalogue =>
  ({ version: 'essai-2', natures: { ...CATALOGUE.natures, [nature]: CATALOGUE.natures[nature]!.filter((x) => x.cle !== cle) } })

const achat = (id: string): Achat => ({ type: 'competence', id })

const GUERRIER = (niveaux: Niveau[] = [], plus: Partial<Histoire> = {}): Histoire => ({
  classe: 'guerrier', identite: { nom: 'Ysolde' }, xp: 30, niveaux,
  creation: {
    methode: 'repartition', attributs: { FOR: 14, DEX: 12, CON: 11, INT: 10, SAG: 9, CHA: 7 }, historique: 'nomade', mode_historique: 'rapide',
    gains_historique: [{ table: 'rapide', code: 'pilotage' }, { table: 'rapide', code: 'reparation' }],
    talents: [{ id: 'robuste' }, { id: 'tireur', competence_bonus: 'tir', source: 'guerrier' }], loisir: 'tir', de_pv: 4, pv: 7,
  },
  ...plus,
})

const N2: Niveau = { niveau: 2, talent: { id: 'athlete' }, achats: [achat('melee')], des: [3, 4] }
const N3 = (achats: Achat[]): Niveau => ({ niveau: 3, achats, des: [2, 5, 6] })

const PSY = (niveaux: Niveau[]): Histoire => ({
  classe: 'psychique', xp: 30, niveaux,
  creation: {
    methode: 'repartition', attributs: { FOR: 7, DEX: 10, CON: 9, INT: 11, SAG: 14, CHA: 12 }, historique: 'nomade', mode_historique: 'rapide',
    gains_historique: [{ table: 'rapide', code: 'pilotage' }, { table: 'rapide', code: 'reparation' }],
    talents: [{ id: 'sociable' }], competences_psy: ['telepathie', 'telepathie'], techniques: ['surface'], loisir: 'tir', de_pv: 3, pv: 3,
  },
})

/** A history is valid when written: the module accepts it on the catalogue it was written against. */
const valable = (h: Histoire, reglages?: Reglages) => assert.deepEqual(calculer(h, CATALOGUE, reglages).erreurs, [], 'history valid when written')

describe('histoire valable', () => {
  test('aucun problème, et calculer les rend', () => {
    const h = GUERRIER([N2, N3([achat('bagarre')])])
    valable(h)
    assert.deepEqual(problemesDe(h, CATALOGUE, null), [])
    assert.deepEqual(calculer(h, CATALOGUE, null).problemes, [])
  })
})

describe('un choix devenu impossible a sa ligne, qui nomme le niveau et le choix', () => {
  test('achat de compétence', () => {
    const h = GUERRIER([N2, N3([achat('bagarre')])])
    valable(h)
    const cat = change('competences', 'bagarre', { psychique: true })
    assert.deepEqual(problemesDe(h, cat, null), ["Le niveau 3 achète Bagarre-0, qui n'est plus possible."])
    assert.deepEqual(calculer(h, cat, null).problemes, ["Le niveau 3 achète Bagarre-0, qui n'est plus possible."])
  })
  test('attribut : la règle maison demande un niveau plus haut', () => {
    const h = GUERRIER([N2, N3([{ type: 'attribut', id: 'CHA' }])])
    valable(h)
    assert.deepEqual(problemesDe(h, avecProgression(CATALOGUE, { cout_attribut_table: [{ amelioration: 1, cout: 3, niveau_perso_min: 5 }] }), null), ["Le niveau 3 augmente Charisme, qui n'est plus possible."])
  })
  test('technique achetée', () => {
    const h = PSY([{ niveau: 2, talent: { id: 'athlete' }, achats: [{ type: 'technique', id: 'echo' }], des: [3, 4] }])
    valable(h)
    assert.deepEqual(problemesDe(h, change('techniques', 'echo', { niveau: 3 }), null), ["Le niveau 2 achète la technique Écho, qui n'est plus possible."])
  })
  test('talent', () => {
    const h = GUERRIER([N2])
    valable(h)
    assert.deepEqual(problemesDe(h, change('talents', 'athlete', { psychique: 'requis' }), null), ["Le niveau 2 prend le talent Athlète, qui n'est plus possible."])
  })
  test('technique gratuite', () => {
    // Telepathy bought to 2 at level 3 owes one free technique.
    const h = PSY([{ niveau: 2, talent: { id: 'athlete' }, des: [3, 4] }, { niveau: 3, achats: [achat('telepathie')], techniques_gratuites: ['voile'], des: [2, 5, 6] }])
    valable(h)
    assert.deepEqual(problemesDe(h, change('techniques', 'voile', { niveau: 4 }), null), ["Le niveau 3 prend la technique gratuite Voile, qui n'est plus possible."])
  })
  test('deux choix rompus au même niveau : une ligne chacun', () => {
    const h = GUERRIER([N2, N3([achat('bagarre'), { type: 'attribut', id: 'CHA' }])])
    valable(h)
    assert.deepEqual(problemesDe(h, avecProgression(change('competences', 'bagarre', { psychique: true }), { cout_attribut_table: [{ amelioration: 1, cout: 2, niveau_perso_min: 5 }] }), null), [
      "Le niveau 3 achète Bagarre-0, qui n'est plus possible.",
      "Le niveau 3 augmente Charisme, qui n'est plus possible.",
    ])
  })
  // Two purchases of one skill in one level are Bagarre-0 then Bagarre-1: the two lines must not name the same choice twice.
  test('la même compétence achetée deux fois au même niveau : chaque ligne nomme son achat', () => {
    const h = GUERRIER([N2, N3([achat('bagarre'), achat('bagarre')])])
    valable(h)
    assert.deepEqual(problemesDe(h, change('competences', 'bagarre', { psychique: true }), null), [
      "Le niveau 3 achète Bagarre-0, qui n'est plus possible.",
      "Le niveau 3 achète Bagarre-1, qui n'est plus possible.",
    ])
  })
})

describe('seul le premier niveau rompu est dit', () => {
  test('les niveaux 2 et 3 rompus : le 2 seul', () => {
    const h = GUERRIER([{ ...N2, achats: [achat('bagarre')] }, N3([{ type: 'attribut', id: 'CHA' }])])
    valable(h)
    assert.deepEqual(problemesDe(h, avecProgression(change('competences', 'bagarre', { psychique: true }), { cout_attribut_table: [{ amelioration: 1, cout: 3, niveau_perso_min: 5 }] }), null), ["Le niveau 2 achète Bagarre-0, qui n'est plus possible."])
  })
})

describe('jamais une faute', () => {
  const libreDe = (h: Histoire) => { assert.deepEqual(problemesDe(h, CATALOGUE, null), []) }
  test('une étape à faire : talent, PV du niveau, technique gratuite', () => {
    libreDe(GUERRIER([{ niveau: 2 }]))
    libreDe(PSY([{ niveau: 2, talent: { id: 'athlete' }, des: [3, 4] }, { niveau: 3, achats: [achat('telepathie')], des: [2, 5, 6] }]))
  })
  test('un niveau passé sous « libre » puis « libre » levé', () => {
    const h = GUERRIER([N2, N3([achat('bagarre')])], { xp: 0, libre: false })
    assert.ok(calculer(h, CATALOGUE, null).erreurs.length > 0, 'the module still says the experience is short')
    assert.deepEqual(fautes(calculer(h, CATALOGUE, null)), [])
    libreDe(h)
  })
  test('un maximum de PV saisi hors bornes', () => {
    const h = GUERRIER([{ niveau: 2, talent: { id: 'athlete' }, pv: 99 }])
    assert.ok(calculer(h, CATALOGUE, null).erreurs.length > 0, 'the module still refuses the number')
    libreDe(h)
  })
  test('une base importée : ce qui la précède n\'est pas vérifié', () => {
    libreDe({
      classe: 'guerrier', xp: 30,
      creation: {
        methode: 'import',
        instantane: { niveau: 4, attributs: { FOR: 10, DEX: 10, CON: 10, INT: 10, SAG: 10, CHA: 18 }, competences: { tir: 4, telepathie: 3 }, talents: [], techniques: [], pv_max: 3, ameliorations_attributs: 9, points_gardes: 0 },
      },
    })
  })
})

describe('une entrée absente du catalogue : null, la fiche ne se juge pas', () => {
  const h = GUERRIER([N2, N3([achat('bagarre')])])
  const cas: [string, Catalogue][] = [
    ['classe', sans('classes', 'guerrier')], ['talent de départ', sans('talents', 'tireur')], ['talent d\'un niveau', sans('talents', 'athlete')],
    ['compétence achetée', sans('competences', 'bagarre')], ['compétence du loisir', sans('competences', 'tir')],
    ['compétence du passé', sans('competences', 'reparation')],
  ]
  for (const [nom, cat] of cas) test(nom, () => {
    assert.equal(problemesDe(h, cat, null), null)
    assert.equal(calculer(h, cat, null).problemes, null)
  })
  test('technique gratuite d\'un niveau', () => {
    const p = PSY([{ niveau: 2, talent: { id: 'athlete' }, des: [3, 4] }, { niveau: 3, achats: [achat('telepathie')], techniques_gratuites: ['voile'], des: [2, 5, 6] }])
    assert.equal(problemesDe(p, sans('techniques', 'voile'), null), null)
  })
})
