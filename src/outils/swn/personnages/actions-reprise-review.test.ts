// Review of the resumed replay (`Acquis`): judging an action no longer replays the earlier levels nor copies the history
// deeply. Neither may be seen from outside: a resumed replay equals a whole one, and no action touches the history it is given.
import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { appliquerAction, calculer, type ActionNiveau, type Catalogue, type Histoire } from './index.js'
import { calculerEtat, type Acquis } from './calcul.js'
import { indexer } from './indexation.js'
import { PROGRESSION_ESSAI } from '../exemples/progression-essai.js'

const e = (cle: string, nom: string, donnees: Record<string, any> = {}) => ({ cle, nom, donnees })
const CATALOGUE: Catalogue = {
  version: 'revue-reprise',
  natures: {
    progression: [PROGRESSION_ESSAI],
    competences: [e('tir', 'Tir', { combat: true }), e('pilotage', 'Pilotage'), e('telepathie', 'Télépathie', { psychique: true })],
    classes: [e('psychique', 'Psychique', { code: 'psychique' })],
    talents: [
      e('tireur', 'Tireur', { type: 'combat', competence_bonus: 'tir' }),
      e('formation', 'Formation psychique', { type: 'non_combat', niveau_2: 'mieux', competence_bonus: ['telepathie'], effets_calc: { formation_psychique: true } }),
    ],
    disciplines: [e('telepathie', 'Télépathie')],
    techniques: [
      e('contact', 'Contact', { discipline: 'telepathie', base: true }), e('surface', 'Surface', { discipline: 'telepathie', niveau: 1 }),
      e('echo', 'Écho', { discipline: 'telepathie', niveau: 1 }),
    ],
  },
}
const depart: Histoire = {
  classe: 'psychique',
  creation: {
    methode: 'import',
    instantane: { niveau: 1, attributs: { FOR: 10, DEX: 10, CON: 10, INT: 10, SAG: 10, CHA: 10 }, competences: { telepathie: 0 }, talents: [], techniques: [], pv_max: 6 },
  },
  niveaux: [],
}
const contexte = { catalogue: CATALOGUE, reglages: null, xp: 0, libre: true }
function jouer(h: Histoire, ...actions: ActionNiveau[]): Histoire {
  return actions.reduce((courant, a) => {
    const r = appliquerAction(courant, a, contexte)
    assert.ok('histoire' in r, `${a.geste} : ${'refus' in r ? r.refus.raison : ''}`)
    return r.histoire
  }, h)
}
const passer: ActionNiveau = { geste: 'passer_niveau' }
const acheter = (id: string, type: 'competence' | 'technique' = 'competence') => ({ geste: 'acheter', type, id }) as const
const gratuite = (id: string) => ({ geste: 'prendre_technique_gratuite', id }) as const

// Level 2 leaves a talent's points set aside and formation points; level 3 is in progress, with a free technique taken.
const histoire = () => jouer(depart,
  passer, { geste: 'choisir_talent', id: 'formation', competence_bonus: 'telepathie' }, gratuite('surface'),
  passer, acheter('telepathie'), gratuite('echo'))

describe('resumed replay: same as a whole replay', () => {
  test('different contents of the level in progress, resumed from the same acquis, one after another', () => {
    const ix = indexer(CATALOGUE), P = histoire()
    const n2 = P.niveaux![0]!
    const avec = (n3: Record<string, unknown>): Histoire => ({ ...P, niveaux: [n2, { niveau: 3, ...n3 }] })
    const variantes = [
      P, avec({}), avec({ talent: { id: 'tireur' } }), avec({ talent: { id: 'formation', niveau: 2 } }),
      avec({ achats: [{ type: 'competence', id: 'telepathie' }, { type: 'technique', id: 'echo' }] }),
      avec({ achats: [{ type: 'competence', id: 'tir' }], des: [3, 4, 5] }), avec({}), P,
    ]
    const acquis: Acquis = {}
    for (const [i, Q] of variantes.entries()) {
      assert.deepEqual(calculerEtat(Q, ix, null, undefined, acquis), calculerEtat(Q, ix, null), `variant ${i}`)
    }
    assert.ok(acquis.avant, 'the replay was never resumed')
  })
})

describe('judging no longer copies everything: the given history stays untouched', () => {
  const gestes: ActionNiveau[] = [
    passer, { geste: 'annuler_niveau' }, acheter('tir'), acheter('telepathie'),
    { geste: 'annuler_achat', type: 'competence', id: 'telepathie' },
    { geste: 'choisir_talent', id: 'tireur' }, { geste: 'poser_des_pv', niveau: 3, des: [3, 4, 5] },
    { geste: 'poser_pv', niveau: 3, pv: 12 }, gratuite('echo'), { geste: 'retirer_technique_gratuite', id: 'echo' },
  ]
  const geler = <T>(o: T): T => {
    if (o && typeof o === 'object') { Object.values(o).forEach(geler); Object.freeze(o) }
    return o
  }
  test('every gesture, accepted or refused, and the page options, on a frozen history', () => {
    const P = geler(histoire()), avant = JSON.stringify(P)
    let acceptes = 0
    for (const a of gestes) {
      const r = appliquerAction(P, a, contexte)
      // A write on the frozen history would surface as this refusal.
      if ('refus' in r) assert.doesNotMatch(r.refus.raison, /^Histoire illisible/, a.geste)
      else acceptes++
    }
    assert.ok(calculer({ ...P, libre: true }, CATALOGUE, null).options)
    assert.ok(acceptes >= 5, `${acceptes} accepted`)
    assert.equal(JSON.stringify(P), avant)
  })
  test('the returned history shares no object with the given one', () => {
    const P = histoire()
    const r = appliquerAction(P, acheter('tir'), contexte)
    assert.ok('histoire' in r, 'refus' in r ? r.refus.raison : '')
    assert.notEqual(r.histoire.creation, P.creation)
    assert.notEqual(r.histoire.creation!.instantane, P.creation!.instantane)
    assert.notEqual(r.histoire.niveaux![0]!.talent, P.niveaux![0]!.talent)
  })
})
