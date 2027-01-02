// The level actions at the module (AD-personnages-monter-1 to 3), the oracle's level tests the socle did not port, each naming
// its rule of AD-personnages-12. Invented catalogue and characters; every expected figure is written by hand.
import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { appliquerAction, calculer, marcheurAleatoire, type ActionNiveau, type Catalogue, type Histoire } from './index.js'
import { PROGRESSION_ESSAI } from '../exemples/progression-essai.js'

const e = (cle: string, nom: string, donnees: Record<string, any> = {}) => ({ cle, nom, donnees })

const CATALOGUE: Catalogue = {
  version: 'essai-1',
  natures: {
    progression: [PROGRESSION_ESSAI],
    competences: [
      e('tir', 'Tir', { combat: true }), e('melee', 'Mêlée', { combat: true }), e('reparation', 'Réparation'),
      e('pilotage', 'Pilotage'), e('telepathie', 'Télépathie', { psychique: true }),
    ],
    classes: [e('guerrier', 'Guerrier', { code: 'guerrier' }), e('expert', 'Expert', { code: 'expert' }), e('psychique', 'Psychique', { code: 'psychique' })],
    talents: [
      e('robuste', 'Robuste', { type: 'combat', effets_calc: { pv_par_niveau: 1 } }),
      e('tireur', 'Tireur', { type: 'combat', competence_bonus: 'tir' }),
      e('sociable', 'Sociable', { type: 'non_combat' }),
    ],
    disciplines: [e('telepathie', 'Télépathie')],
    techniques: [
      e('contact', 'Contact', { discipline: 'telepathie', base: true }), e('surface', 'Lecture de surface', { discipline: 'telepathie', niveau: 1 }),
      e('echo', 'Écho', { discipline: 'telepathie', niveau: 1 }),
    ],
  },
}

const base = (classe = 'guerrier', competences: Record<string, number> = {}): Histoire => ({
  classe,
  creation: { methode: 'import', instantane: { niveau: 1, attributs: { FOR: 10, DEX: 10, CON: 10, INT: 10, SAG: 10, CHA: 10 }, competences, talents: [], techniques: [], pv_max: 10 } },
  niveaux: [],
})

const contexte = { catalogue: CATALOGUE, reglages: null, xp: 0, libre: true }
function jouer(h: Histoire, ...actions: ActionNiveau[]): Histoire {
  return actions.reduce((courant, a) => {
    const r = appliquerAction(courant, a, contexte)
    assert.ok('histoire' in r, `${a.geste} : ${'refus' in r ? r.refus.raison : ''}`)
    return r.histoire
  }, h)
}
const refus = (h: Histoire, a: ActionNiveau, c = contexte) => {
  const r = appliquerAction(h, a, c)
  assert.ok('refus' in r, `${a.geste} accepted`)
  return r.refus
}
const lire = (h: Histoire, catalogue = CATALOGUE) => calculer({ ...h, libre: true }, catalogue, null)
const passer: ActionNiveau = { geste: 'passer_niveau' }
const annuler: ActionNiveau = { geste: 'annuler_niveau' }
const competence = (id: string) => ({ geste: 'acheter', type: 'competence', id }) as const
const des = (niveau: number, valeurs: number[]): ActionNiveau => ({ geste: 'poser_des_pv', niveau, des: valeurs })

describe('passer un niveau', () => {
  test('l\'expérience ou « libre », jamais au-delà de 20', () => {
    assert.deepEqual(refus(base(), passer, { ...contexte, xp: 1, libre: false }), { code: 'xp_insuffisante', raison: 'Il manque 1 XP pour le niveau 2.' })
    assert.ok('histoire' in appliquerAction(base(), passer, { ...contexte, xp: 2, libre: false }))
    assert.ok('histoire' in appliquerAction(base(), passer, contexte))
    const vingt = { ...base(), niveaux: Array.from({ length: 19 }, (_, i) => ({ niveau: i + 2 })) }
    assert.deepEqual(refus(vingt, passer), { code: 'niveau_max', raison: 'Le niveau 20 est le dernier.' })
  })
  test('« libre » levé après le passage : l\'achat du niveau reste accepté', () => {
    const r = appliquerAction(jouer(base(), passer), competence('pilotage'), { ...contexte, libre: false })
    assert.ok('histoire' in r)
  })
  test('l\'entrée n\'est pas modifiée', () => {
    const h = base(); const avant = JSON.stringify(h)
    jouer(h, passer, competence('pilotage'))
    assert.equal(JSON.stringify(h), avant)
  })
  test('annuler recule niveau par niveau, puis il n\'y a plus rien', () => {
    let h = jouer(base(), passer, passer, annuler)
    assert.equal(lire(h).fiche.niveau, 2)
    h = jouer(h, annuler)
    assert.equal(lire(h).fiche.niveau, 1)
    assert.equal(refus(h, annuler).code, 'rien_a_annuler')
  })
})

describe('les points d\'un niveau', () => {
  test('règle 1 : les 3 points d\'un talent ignorent le niveau requis quand ils le paient en entier', () => {
    const h = jouer(base('guerrier', { tir: 1 }), passer, { geste: 'choisir_talent', id: 'tireur' })
    assert.equal(lire(h).fiche.competences.find((c: any) => c.cle === 'tir').niveau, 2)
    assert.equal(lire(h).fiche.talents[0].pris_au, 2)
  })
  test('règle 1 : payé en partie, le niveau requis reste dû', () => {
    const h = jouer(base('guerrier', { tir: 0 }), passer, { geste: 'choisir_talent', id: 'tireur' })
    assert.equal(refus(h, competence('tir')).raison, 'le niveau 2 s\'ouvre au niveau 3 du personnage')
  })
  test('règle 2 : le point d\'Expert va aux compétences hors combat, quel que soit l\'ordre des achats', () => {
    for (const ordre of [['melee', 'pilotage'], ['pilotage', 'melee']]) {
      const points = lire(jouer(base('expert'), passer, ...ordre.map(competence))).fiche.points
      assert.deepEqual([points.reste, points.reste_expert], [2, 0], ordre.join())
    }
  })
  test('règle 8 : les points non dépensés sont gardés, et la raison dit le manque', () => {
    const h = jouer(base(), passer, passer)
    assert.equal(lire(h).fiche.points.reste, 6)
    const court = jouer(base(), passer, competence('pilotage'))
    assert.equal(refus(court, { geste: 'acheter', type: 'attribut', id: 'FOR' }).raison, 'il faut 3 points, il en reste 2')
  })
  test('règle 6 : ce qui reste à faire n\'ôte aucune option et ne retient pas le niveau suivant', () => {
    const h = jouer(base(), passer)
    assert.ok(lire(h).options!.competences.every((c: any) => c.ok || c.id === 'telepathie'))
    assert.equal(lire(jouer(h, passer)).fiche.niveau, 3)
  })
})

describe('règle 4 : les PV d\'un niveau', () => {
  test('les dés donnent le maximum, un talent pris ensuite le recalcule', () => {
    let h = jouer(base(), passer, des(2, [3, 4]))
    assert.equal(lire(h).fiche.pv.max, 11)   // 7 + 2×2
    h = jouer(h, { geste: 'choisir_talent', id: 'robuste' })
    assert.deepEqual(lire(h).fiche.pv_niveau, {
      niveau: 2, des: [3, 4], pv: null, con: 0, par_niveau: [{ nom: 'Guerrier', valeur: 2 }, { nom: 'Robuste', valeur: 1 }], total: 7, ancien: 10, nouveau: 13,
    })
  })
  test('un jet qui ne dépasse pas l\'ancien maximum : ancien + 1', () => assert.equal(lire(jouer(base(), passer, des(2, [1, 1]))).fiche.pv.max, 11))
  test('dé hors de 1 à 6, maximum saisi hors bornes ou non entier : refusés', () => {
    const h = jouer(base(), passer)
    assert.equal(refus(h, des(2, [7, 1])).raison, 'dés de PV : 2 dés de 1 à 6 attendus')
    assert.match(refus(h, { geste: 'poser_pv', niveau: 2, pv: 99 }).raison, /^PV 99 impossibles/)
    assert.equal(refus(h, { geste: 'poser_pv', niveau: 2, pv: 2.5 }).raison, 'Saisissez un nombre entier.')
    assert.equal(refus(h, { geste: 'relancer', jet: { type: 'pv_niveau', niveau: 2 }, des: [1, 1] }).raison, 'Aucun dé à relancer.')
    assert.equal(lire(jouer(h, { geste: 'poser_pv', niveau: 2, pv: 14 })).fiche.pv.max, 14)
  })
})

describe('règle 5 : la technique gratuite due', () => {
  const psy = () => jouer(base('psychique', { telepathie: 0 }), passer)
  const etapes = (h: Histoire) => lire(h).fiche.etapes.map((x: any) => [x.nom, x.fait])
  test('due après l\'achat du niveau de discipline, prise, retirée, partie avec l\'achat', () => {
    assert.equal(lire(psy()).options!.gratuites, null)
    let h = jouer(psy(), competence('telepathie'))
    assert.deepEqual(etapes(h).at(-1), ['Une technique gratuite', false])
    h = jouer(h, { geste: 'prendre_technique_gratuite', id: 'surface' })
    assert.deepEqual(etapes(h).at(-1), ['Une technique gratuite', true])
    assert.deepEqual(etapes(jouer(h, { geste: 'retirer_technique_gratuite', id: 'surface' })).at(-1), ['Une technique gratuite', false])
    h = jouer(h, { geste: 'annuler_achat', type: 'competence', id: 'telepathie' })
    assert.deepEqual(h.niveaux![0]!.techniques_gratuites, [])
    assert.deepEqual(etapes(h).map((x: any) => x[0]), ['Points de vie', 'Un talent', 'Les points de compétence'])
  })
  test('acheter la dernière technique est refusé', () => {
    const h = jouer(psy(), competence('telepathie'))
    const seule = { ...CATALOGUE, natures: { ...CATALOGUE.natures, techniques: CATALOGUE.natures.techniques!.filter((t) => t.cle !== 'echo') } }
    assert.match(refus(h, { geste: 'acheter', type: 'technique', id: 'surface' }, { ...contexte, catalogue: seule }).raison, /en prendre une gratuite au lieu de l'acheter/)
  })
  test('un achat dont un autre dépend : « d\'abord annuler … »', () => {
    const h = jouer(psy(), competence('telepathie'), { geste: 'acheter', type: 'technique', id: 'echo' })
    assert.equal(refus(h, { geste: 'annuler_achat', type: 'competence', id: 'telepathie' }).raison, 'd\'abord annuler Écho')
    assert.equal(lire(h).options!.annulations.find((a: any) => a.id === 'telepathie').ok, false)
  })
})

describe('les étapes du bandeau', () => {
  test('les points sont cochés après un achat, ou quand rien n\'est offert', () => {
    const h = jouer(base(), passer)
    const points = (x: Histoire, c = CATALOGUE) => lire(x, c).fiche.etapes.find((s: any) => s.nom === 'Les points de compétence').fait
    assert.equal(points(h), false)
    assert.equal(points(jouer(h, competence('pilotage'))), true)
    const vide = { ...CATALOGUE, natures: { ...CATALOGUE.natures, competences: [] } }
    const riches = { ...h, creation: { methode: 'import', instantane: { ...h.creation!.instantane, attributs: { FOR: 18, DEX: 18, CON: 18, INT: 18, SAG: 18, CHA: 18 } } } }
    assert.equal(points(riches, vide), true)
  })
})

describe('histoire rompue', () => {
  const casse = { ...CATALOGUE, natures: { ...CATALOGUE.natures, competences: CATALOGUE.natures.competences!.map((c) => (c.cle === 'melee' ? { ...c, donnees: { psychique: true } } : c)) } }
  const h = () => jouer(base(), passer, competence('melee'), passer)
  const ligne = 'Le niveau 2 achète Mêlée-0, qui n\'est plus possible.'
  test('rien n\'est offert, chaque option dit la première ligne', () => {
    const o = lire(h(), casse).options!
    for (const x of [...o.competences, ...o.attributs]) assert.deepEqual([x.ok, x.raison], [false, ligne], x.id)
    assert.deepEqual(refus(h(), passer, { ...contexte, catalogue: casse }), { code: 'action_refusee', raison: ligne })
  })
  test('annuler un niveau reste accepté au-dessus du niveau rompu', () => {
    let courant = h()
    for (const niveau of [2, 1]) {
      const r = appliquerAction(courant, annuler, { ...contexte, catalogue: casse })
      assert.ok('histoire' in r)
      courant = r.histoire
      assert.equal(lire(courant, casse).fiche.niveau, niveau)
    }
  })
})

test('marcheur : 50 graines sans option offerte puis refusée ni faute, pour un travail borné', (t) => {
  // The work is bounded, not the time, which grows with the load of the machine: the reads of the progression entry over the
  // 50 walks, the same on every run (AD-personnages-monter-3).
  let lectures = 0
  const donnees = new Proxy(PROGRESSION_ESSAI.donnees, { get: (cible, cle, receveur) => (lectures++, Reflect.get(cible, cle, receveur)) })
  const compte: Catalogue = { ...CATALOGUE, natures: { ...CATALOGUE.natures, progression: [{ ...PROGRESSION_ESSAI, donnees }] } }
  for (let graine = 1; graine <= 50; graine++) {
    const m = marcheurAleatoire(compte, graine)
    assert.deepEqual([m.refus, m.erreurs], [[], []], `graine ${graine}`)
    assert.equal(m.etapes.length, 200)
  }
  t.diagnostic(`${lectures} reads of the progression entry`)
  // Measured: 1,578,143 reads; 2,546,656 when every action judged replays the whole history. A wanted change of the module
  // that moves the count is measured again.
  assert.ok(lectures < 2_000_000, `${lectures} reads of the progression entry`)
})
