// Review of the level actions (AD-personnages-monter-1 to 3): what a psychic, a partial psychic or a wild one meets, which the
// walker on a warrior never draws, and the cases of AD-personnages-monter-2 left without a test. Invented catalogue; every
// expected figure is written by hand.
import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { appliquerAction, calculer, marcheurAleatoire, problemesDe, type ActionNiveau, type Catalogue, type Histoire } from './index.js'
import { PROGRESSION_ESSAI } from '../exemples/progression-essai.js'

const e = (cle: string, nom: string, donnees: Record<string, any> = {}) => ({ cle, nom, donnees })

const CATALOGUE: Catalogue = {
  version: 'revue-1',
  natures: {
    progression: [PROGRESSION_ESSAI],
    competences: [
      e('tir', 'Tir', { combat: true }), e('reparation', 'Réparation'), e('pilotage', 'Pilotage'),
      e('telepathie', 'Télépathie', { psychique: true }), e('biokinesie', 'Biokinésie', { psychique: true }),
    ],
    classes: [
      e('psychique', 'Psychique', { code: 'psychique' }), e('guerrier', 'Guerrier', { code: 'guerrier' }), e('expert', 'Expert', { code: 'expert' }),
      e('aventurier', 'Aventurier', { code: 'aventurier' }), e('esprit', 'Esprit', { code: 'psychique_partiel' }), e('savoir', 'Savoir', { code: 'expert_partiel' }),
    ],
    talents: [
      e('robuste', 'Robuste', { type: 'combat', niveau_2: 'mieux', effets_calc: { pv_par_niveau: 1 } }),
      e('tireur', 'Tireur', { type: 'combat', competence_bonus: 'tir' }),
      e('specialiste', 'Spécialiste', { type: 'non_combat', repetable: true, niveau_2: 'mieux', competence_bonus: ['pilotage', 'reparation'] }),
      e('formation', 'Formation psychique', { type: 'non_combat', niveau_2: 'mieux', competence_bonus: ['telepathie', 'biokinesie'], effets_calc: { formation_psychique: true } }),
      e('sauvage', 'Sauvage', { type: 'non_combat', psychique: 'interdit', effets_calc: { psychique_sauvage: true } }),
    ],
    disciplines: [e('telepathie', 'Télépathie'), e('biokinesie', 'Biokinésie')],
    techniques: [
      e('contact', 'Contact', { discipline: 'telepathie', base: true }), e('surface', 'Surface', { discipline: 'telepathie', niveau: 1 }),
      e('echo', 'Écho', { discipline: 'telepathie', niveau: 1 }), e('profonde', 'Profonde', { discipline: 'telepathie', niveau: 2 }),
      e('soin', 'Soin', { discipline: 'biokinesie', base: true }), e('peau', 'Peau', { discipline: 'biokinesie', niveau: 1, repetable: true }),
    ],
  },
}

const base = (classe: string, competences: Record<string, number> = {}, plus: Record<string, any> = {}): Histoire => ({
  classe,
  creation: {
    methode: 'import',
    instantane: { niveau: 1, attributs: { FOR: 10, DEX: 10, CON: 10, INT: 10, SAG: 10, CHA: 10 }, competences, talents: [], techniques: [], pv_max: 10, ...plus },
  },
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
const raison = (h: Histoire, a: ActionNiveau, catalogue = CATALOGUE) => {
  const r = appliquerAction(h, a, { ...contexte, catalogue })
  assert.ok('refus' in r, `${a.geste} accepted`)
  return r.refus.raison
}
const lire = (h: Histoire, catalogue = CATALOGUE) => calculer({ ...h, libre: true }, catalogue, null)
const etape = (h: Histoire) => lire(h).fiche.etapes.find((x: any) => /gratuite/.test(x.nom))?.fait
const gratuites = (h: Histoire) => h.niveaux!.at(-1)!.techniques_gratuites ?? []

const passer: ActionNiveau = { geste: 'passer_niveau' }
const acheter = (id: string, type: 'competence' | 'technique' | 'attribut' = 'competence') => ({ geste: 'acheter', type, id }) as const
const talent = (id: string, plus: { niveau?: number; competence_bonus?: string } = {}) => ({ geste: 'choisir_talent', id, ...plus }) as const
const gratuite = (id: string) => ({ geste: 'prendre_technique_gratuite', id }) as const

describe('règle 5 : la technique gratuite et le choix du talent', () => {
  const prise = () => jouer(base('psychique', { telepathie: 0 }), passer, acheter('telepathie'), gratuite('surface'))
  test('un talent sans rapport avec la discipline ne retire pas la technique gratuite prise', () => {
    const h = jouer(prise(), talent('robuste'))
    assert.deepEqual(gratuites(h), ['surface'])
    assert.equal(etape(h), true)
  })
  test('talent puis technique, ou technique puis talent : la même histoire', () => {
    const avant = jouer(base('psychique', { telepathie: 0 }), passer, talent('robuste'), acheter('telepathie'), gratuite('surface'))
    assert.deepEqual(gratuites(jouer(prise(), talent('robuste'))), gratuites(avant))
  })
  test('la technique que le talent donnait part avec lui : Formation psychique remplacée', () => {
    const h = jouer(base('psychique', { telepathie: 0 }), passer, talent('formation', { competence_bonus: 'telepathie' }), gratuite('surface'))
    const apres = jouer(h, talent('robuste'))
    assert.deepEqual(gratuites(apres), [])
    assert.equal(etape(apres), undefined)
  })
  test('le pouvoir du Psychique sauvage part avec le talent', () => {
    const h = jouer(base('guerrier'), passer, talent('sauvage'), gratuite('contact'))
    assert.deepEqual(gratuites(jouer(h, talent('robuste'))), [])
  })
  test('refusée hors des psychiques', () => {
    assert.match(raison(jouer(base('guerrier'), passer), gratuite('surface')), /pas de technique gratuite à ce niveau/)
  })
})

describe('règles 2 et 8 : le paiement d\'un niveau', () => {
  test('règle 2 : les points rendus par un talent au maximum vont aux compétences, avant ou après l\'attribut', () => {
    for (const ordre of [[acheter('pilotage'), acheter('pilotage'), acheter('FOR', 'attribut')], [acheter('FOR', 'attribut'), acheter('pilotage'), acheter('pilotage')]]) {
      const h = jouer(base('guerrier', { tir: 4 }), passer, talent('tireur'), ...ordre)
      const points = lire(h).fiche.points
      assert.deepEqual([points.reste, points.reste_comp], [0, 0])
    }
  })
  test('règle 8 : le point psychique de chaque niveau ne se dépense pas ailleurs', () => {
    const h = jouer(base('psychique'), passer)
    assert.match(raison(h, acheter('FOR', 'attribut')), /points réservés au psychique/)
    assert.match(raison(jouer(h, acheter('pilotage')), acheter('pilotage')), /points réservés au psychique/)
  })
  test('règle 2 : Formation psychique niveau 2 donne un point par niveau, rétroactivement', () => {
    const appris = base('psychique', { telepathie: 0 }, { talents: [{ id: 'formation', niveau: 1, competence_bonus: 'telepathie' }] })
    const h = jouer(appris, passer, passer, passer, talent('formation', { niveau: 2 }))
    assert.deepEqual(lire(h).fiche.points.formation, { competence: 'telepathie', reste: 3 })
    assert.deepEqual(lire(jouer(h, passer)).fiche.points.formation, { competence: 'telepathie', reste: 4 })
  })
})

describe('règle 4 : bornes des PV d\'un niveau', () => {
  const chetif = base('guerrier', {}, { attributs: { FOR: 10, DEX: 10, CON: 3, INT: 10, SAG: 10, CHA: 10 }, pv_max: 6 })
  const des = (valeurs: number[]): ActionNiveau => ({ geste: 'poser_des_pv', niveau: 2, des: valeurs })
  test('le modificateur de CON s\'applique à chaque dé, 1 au moins', () => {
    // max(1, 1 - 2) + (6 - 2) + 2 × 2 = 9. Then 1 + 1 + 4 = 6, not above 6: 7.
    assert.equal(lire(jouer(chetif, passer, des([1, 6]))).fiche.pv.max, 9)
    assert.equal(lire(jouer(chetif, passer, des([1, 1]))).fiche.pv.max, 7)
  })
  test('ancien + 1 refusé à la saisie quand tout jet le dépasse', () => {
    assert.match(raison(jouer(base('guerrier', {}, { pv_max: 3 }), passer), { geste: 'poser_pv', niveau: 2, pv: 4 }), /^PV 4 impossibles/)
  })
})

describe('histoire rompue d\'un psychique', () => {
  // The catalogue makes « Surface » a level-3 technique: the purchase of level 2 no longer holds.
  const casse: Catalogue = { ...CATALOGUE, natures: { ...CATALOGUE.natures, techniques: CATALOGUE.natures.techniques!.map((t) => (t.cle === 'surface' ? { ...t, donnees: { discipline: 'telepathie', niveau: 3 } } : t)) } }
  const ligne = 'Le niveau 2 achète la technique Surface, qui n\'est plus possible.'
  const depart = () => jouer(base('psychique', { telepathie: 0 }), passer, acheter('telepathie'), acheter('surface', 'technique'), gratuite('echo'), passer)
  test('les techniques et la technique gratuite due disent la première ligne', () => {
    const h = jouer(depart(), acheter('telepathie'))
    const o = lire(h, casse).options!
    assert.ok(o.techniques.length > 0 && o.gratuites.choix.length > 0)
    for (const x of [...o.techniques, ...o.gratuites.choix]) assert.deepEqual([x.ok, x.raison], [false, ligne], x.id)
    assert.equal(raison(h, gratuite('profonde'), casse), ligne)
  })
  test('aucun talent n\'est offert, chacun dit la première ligne', () => {
    const t = lire(jouer(depart(), passer), casse).options!.talents
    assert.deepEqual(t.permis, [])
    assert.ok(t.exclus.length > 0)
    for (const x of t.exclus) assert.equal(x.raison, ligne, x.id)
  })
})

describe('marcheur sur les autres classes', () => {
  for (const classe of ['psychique', 'expert']) {
    test(`${classe} : aucune option offerte puis refusée ni faute`, () => {
      // The walker takes the first class of the catalogue it is given.
      const classes = CATALOGUE.natures.classes!
      const catalogue = { ...CATALOGUE, natures: { ...CATALOGUE.natures, classes: [classes.find((c) => c.cle === classe)!, ...classes.filter((c) => c.cle !== classe)] } }
      for (let graine = 1; graine <= 8; graine++) {
        const m = marcheurAleatoire(catalogue, graine)
        assert.deepEqual([m.refus, m.erreurs], [[], []], `graine ${graine}`)
      }
    })
  }
})

describe('AD-personnages-monter-1 : offerte si et seulement si acceptée, technique gratuite répétable', () => {
  test('règle 5 : une technique répétable déjà connue, acceptée comme gratuite, est offerte', () => {
    // « Peau » is repeatable and held since the base; level 2 raises Biokinésie from 1 to 2: one free technique is due.
    const connue = base('psychique', { biokinesie: 1 }, { techniques: ['peau'] })
    const h = jouer(connue, passer, passer, acheter('biokinesie'))
    assert.ok('histoire' in appliquerAction(h, gratuite('peau'), contexte))
    const offre = lire(h).options!.gratuites.choix.find((x: any) => x.id === 'peau')
    assert.equal(offre?.ok, true, 'accepted but not offered')
  })
})

describe('AD-personnages-monter-1 : une technique non répétable déjà connue', () => {
  test('règle 5 : ni acceptée ni offerte comme gratuite', () => {
    // « Surface » is held since the base and is not repeatable; level 2 raises Télépathie: one free technique is due.
    const h = jouer(base('psychique', { telepathie: 1 }, { techniques: ['surface'] }), passer, passer, acheter('telepathie'))
    assert.match(raison(h, gratuite('surface')), /déjà connue/)
    const offres = lire(h).options!.gratuites.choix.filter((x: any) => x.ok).map((x: any) => x.id)
    assert.deepEqual(offres.sort(), ['echo', 'profonde'])
  })
})

// AD-personnages-progression-2: each entry point answers for itself when the catalogue has no progression.
describe('sans progression au catalogue : marque, marcheur et action', () => {
  const sans: Catalogue = { version: CATALOGUE.version, natures: { ...CATALOGUE.natures, progression: [] } }
  const histoire = { classe: 'guerrier', niveaux: [] } as unknown as Histoire
  const phrase = "La progression n'est pas au catalogue."
  test('la marque des règles ne juge pas', () => {
    assert.equal(calculer(histoire, sans, null).problemes, null)
    assert.equal(problemesDe(histoire, sans, null), null)
  })
  test('le marcheur, outil de preuve, lève la phrase', () => {
    assert.throws(() => marcheurAleatoire(sans, 1, { pas: 1 }), { message: phrase })
  })
  test('une action est refusée action_refusee et l’histoire reçue reste intacte', () => {
    const avant = JSON.stringify(histoire)
    const r = appliquerAction(histoire, { geste: 'passer_niveau' }, { catalogue: sans, reglages: null, xp: 0, libre: true })
    assert.deepEqual(r, { refus: { code: 'action_refusee', raison: phrase } })
    assert.equal(JSON.stringify(histoire), avant)
  })
})
