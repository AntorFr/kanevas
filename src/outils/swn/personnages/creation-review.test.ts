// The creation of a character (AD-personnages-creer-1 to 4, 8, 10), on the invented trial catalogue; every figure is written by hand.
import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  appliquerCreation, calculer, choixVides, ETAPES_CREATION, etapesCreation, offresCreation, problemesDe, relireCreation,
  type Catalogue, type ChoixCreation, type EditionCreation, type Histoire, type Reglages,
} from './index.js'

const FICHIER = JSON.parse(readFileSync(new URL('../exemples/catalogue-essai-personnages.json', import.meta.url), 'utf8'))
const { catalogue: _c, version: _v, ...NATURES } = FICHIER
const CATALOGUE: Catalogue = { version: 'essai', natures: NATURES }
const TOUS = { report_au_dela_de_18: 'N\'importe quel attribut' }
const MEME = { report_au_dela_de_18: 'Même catégorie d\'abord' }

const avec = (nature: keyof Catalogue['natures'], ajout: any): Catalogue =>
  ({ ...CATALOGUE, natures: { ...CATALOGUE.natures, [nature]: [...CATALOGUE.natures[nature]!, ajout] } })
const sansEntree = (nature: keyof Catalogue['natures'], cle: string): Catalogue =>
  ({ ...CATALOGUE, natures: { ...CATALOGUE.natures, [nature]: CATALOGUE.natures[nature]!.filter((x) => x.cle !== cle) } })

/** Plays the editions, each one accepted. */
function jouer(editions: EditionCreation[], { depuis = choixVides(), catalogue = CATALOGUE, reglages = null as Reglages | null } = {}): ChoixCreation {
  let c = depuis
  for (const e of editions) {
    const r = appliquerCreation(c, e, { catalogue, reglages })
    assert.ok(!('refus' in r), `${JSON.stringify(e)} : ${'refus' in r ? r.refus.raison : ''}`)
    c = (r as { choix: ChoixCreation }).choix
  }
  return c
}
function accepte(c: ChoixCreation, e: EditionCreation, catalogue = CATALOGUE, reglages: Reglages | null = null) {
  const r = appliquerCreation(c, e, { catalogue, reglages })
  assert.ok(!('refus' in r), `${JSON.stringify(e)} : ${'refus' in r ? r.refus.raison : ''}`)
  return r as { choix: ChoixCreation; efface: string[] }
}
function refus(c: ChoixCreation, e: EditionCreation, catalogue = CATALOGUE, reglages: Reglages | null = null): string {
  const r = appliquerCreation(c, e, { catalogue, reglages })
  assert.ok('refus' in r, `${JSON.stringify(e)} accepté`)
  assert.equal(r.refus.code, 'action_refusee')
  return r.refus.raison
}
const histoire = (c: ChoixCreation): Histoire => ({ identite: c.identite, classe: c.classe, partielles: c.partielles, creation: c.creation })
const comp = (c: ChoixCreation, cle: string, catalogue = CATALOGUE) =>
  calculer(histoire(c), catalogue, null).fiche.competences.find((x: any) => x.cle === cle)?.niveau
const manques = (c: ChoixCreation, etape: string, catalogue = CATALOGUE, reglages: Reglages | null = null) =>
  etapesCreation(c, { catalogue, reglages }).find((x) => x.etape === etape)!.manque

const repartition = (v: number[]): EditionCreation[] =>
  [{ type: 'methode', methode: 'repartition' }, ...['FOR', 'DEX', 'CON', 'INT', 'SAG', 'CHA'].map((a, i): EditionCreation => ({ type: 'attribut', attribut: a, valeur: v[i]! }))]
const tirage = (d: Record<string, number[]>): EditionCreation[] => [{ type: 'methode', methode: 'tirage' }, { type: 'des_attributs', des: d }]
const DIX = [4, 3, 3]
const DIX_HUIT = [6, 6, 6]
const des = (plus: Record<string, number[]> = {}) => ({ FOR: DIX, DEX: DIX, CON: DIX, INT: DIX, SAG: DIX, CHA: DIX, ...plus })
const historique = (cle: string): EditionCreation => ({ type: 'historique', historique: cle })
const mode = (m: string): EditionCreation => ({ type: 'mode_historique', mode: m })
const classe = (cle: string): EditionCreation => ({ type: 'classe', classe: cle })
const talent = (place: 'libre' | 'expert' | 'guerrier', id: string, plus: Record<string, string> = {}): EditionCreation => ({ type: 'talent', place, id, ...plus })

// A whole Warrior: Force 14, CON 11, vagabond with its quick skills (Conduite and Bricolage at 0)
const COMPLET: EditionCreation[] = [
  ...repartition([14, 12, 11, 10, 9, 7]), { type: 'espece', espece: 'humain' }, historique('vagabond'), mode('rapide'), classe('lame'),
  talent('libre', 'coriace'), talent('guerrier', 'tireur-d-elite'), { type: 'loisir', competence: 'visee' }, { type: 'de_pv', de: 4 },
  { type: 'paquetage', paquetage: { type: 'paquetage', cle: 'paquetage-d-essai' } }, { type: 'nom', nom: 'Iris Kade' },
]

describe('règle : une création valable ne porte aucune erreur (AD-personnages-creer-8)', () => {
  const c = jouer(COMPLET)
  test('chaque étape est faite, le rejeu ne dit rien, la marque est verte', () => {
    assert.deepEqual(etapesCreation(c, { catalogue: CATALOGUE }), ETAPES_CREATION.map((etape) => ({ etape, fait: true, manque: [] })))
    assert.deepEqual(calculer(histoire(c), CATALOGUE, null).erreurs, [])
    assert.deepEqual(problemesDe(histoire(c), CATALOGUE, null), [])
  })
  test('règle 3 : PV de départ, dé 4 + CON +0 + 2 Guerrier + 1 talent = 7', () => assert.equal(calculer(histoire(c), CATALOGUE, null).fiche.pv.max, 7))
  test('règle 3 : max(1, dé + CON) : dé 1 et CON 7 (−1) donnent 1, puis les bonus : 4', () => {
    const faible = jouer([{ type: 'attribut', attribut: 'CON', valeur: 7 }, { type: 'de_pv', de: 1 }], { depuis: c })
    assert.equal(calculer(histoire(faible), CATALOGUE, null).fiche.pv.max, 4)
  })
  test('règle 3 : un maximum saisi est un entier dans les bornes', () => {
    assert.equal(refus(c, { type: 'pv', pv: 7.5 }), 'Saisissez un nombre entier.')
    assert.equal(refus(c, { type: 'pv', pv: 10 }), 'PV de départ 10 hors de 4 à 9')
    accepte(c, { type: 'pv', pv: 9 })
  })
  test('le dé de PV suit la Constitution changée après lui', () => {
    const forte = jouer([{ type: 'attribut', attribut: 'CON', valeur: 14 }], { depuis: c })
    assert.equal(calculer(histoire(forte), CATALOGUE, null).fiche.pv.max, 8)
  })
})

describe('règle : « N\'importe quelle compétence » n\'est jamais choisie, seulement tirée', () => {
  const avant = jouer([historique('mecano')])
  test('tirée : acceptée avec la compétence nommée', () => {
    const c = jouer([mode('tirage'), { type: 'gain', rang: 0, table: 'croissance', de: 4, choix: 'conduite' }], { depuis: avant })
    assert.equal(comp(c, 'conduite'), 0)
  })
  test('en mode choix : refusée', () => {
    const catalogue = { ...CATALOGUE, natures: { ...CATALOGUE.natures, origines: [{ cle: 'o', nom: 'O', donnees: { code_competence_gratuite: 'visee', codes_croissance: [], codes_apprentissage: ['any-skill'], codes_competences_rapides: [] } }] } }
    const c = jouer([historique('o'), mode('choix')], { catalogue })
    assert.equal(refus(c, { type: 'gain', rang: 0, table: 'apprentissage', code: 'any-skill', choix: 'conduite' }, catalogue),
      '« N\'importe quelle compétence » ne peut pas être choisie, seulement tirée')
  })
})

describe('règle : une compétence deux fois est au niveau 1, la troisième en demande une autre', () => {
  // mecano: Bricolage free, then the apprenticeship die 1 is Bricolage
  const deux = jouer([historique('mecano'), mode('tirage'), { type: 'gain', rang: 0, table: 'apprentissage', de: 1 }])
  const trois = jouer([{ type: 'gain', rang: 1, table: 'apprentissage', de: 1 }], { depuis: deux })
  test('deux fois : niveau 1', () => assert.equal(comp(deux, 'bricolage'), 1))
  test('la troisième est à faire, pas une faute, et offerte en remplacement', () => {
    assert.ok(manques(trois, 'historique').some((m) => m.startsWith('Bricolage déjà au niveau 1')))
    assert.deepEqual(problemesDe(histoire(trois), CATALOGUE, null), [])
    const c = jouer([{ type: 'gain', rang: 1, table: 'apprentissage', de: 1, remplacement: 'furtivite' }], { depuis: trois })
    assert.equal(comp(c, 'bricolage'), 1)
    assert.equal(comp(c, 'furtivite'), 0)
  })
})

describe('règle : un historique personnalisé, c\'est trois compétences, la même deux fois permise', () => {
  const perso = (competences: string[]): EditionCreation => ({ type: 'historique', historique: 'personnalise', nom: 'Docker', competences })
  test('trois : étape sans manque de compétence', () => {
    const c = jouer([perso(['visee', 'visee', 'conduite'])])
    assert.equal(comp(c, 'visee'), 1)
    assert.equal(comp(c, 'conduite'), 0)
    assert.deepEqual(manques(c, 'historique'), [])
  })
  test('deux : à faire', () => assert.ok(manques(jouer([perso(['visee', 'conduite'])]), 'historique').length > 0))
  test('quatre : refusées ; une psychique : refusée', () => {
    refus(choixVides(), perso(['visee', 'conduite', 'bricolage', 'furtivite']))
    assert.match(refus(choixVides(), perso(['resonance'])), /non psychique/)
  })
})

describe('règle : deux classes partielles différentes, pour l\'Aventurier seul', () => {
  const av = jouer([classe('baroudeur')])
  test('deux différentes acceptées ; la même deux fois refusée', () => {
    jouer([{ type: 'partielles', partielles: ['baroudeur-lame', 'baroudeur-ingenieux'] }], { depuis: av })
    assert.equal(refus(av, { type: 'partielles', partielles: ['baroudeur-lame', 'baroudeur-lame'] }), 'l\'Aventurier choisit deux classes partielles différentes')
  })
  test('sous une autre classe : refusées', () => {
    assert.equal(refus(jouer([classe('lame')]), { type: 'partielles', partielles: ['baroudeur-lame'] }), 'les classes partielles ne vont qu\'avec l\'Aventurier')
  })
})

describe('règle : un bonus de points positifs, répartis exactement', () => {
  const avant = jouer([...tirage(des()), historique('mecano'), mode('tirage')])
  const gain = (attributs: Record<string, number>): EditionCreation => ({ type: 'gain', rang: 0, table: 'croissance', de: 2, attributs })
  test('deux points physiques acceptés', () => {
    const c = jouer([gain({ FOR: 1, DEX: 1 })], { depuis: avant })
    assert.deepEqual(calculer(histoire(c), CATALOGUE, null).fiche.attributs.map((a: any) => a.score), [11, 11, 10, 10, 10, 10])
  })
  test('trois points, un point négatif, ou un mental sans report : refusés', () => {
    assert.equal(refus(avant, gain({ FOR: 3 })), '+2 PHYS : répartir exactement 2 point(s)')
    assert.equal(refus(avant, gain({ FOR: 3, DEX: -1 })), '+2 PHYS : des points entiers et positifs')
    assert.equal(refus(avant, gain({ INT: 2 })), '+2 PHYS ne s\'applique pas à INT')
  })
})

describe('règle 7 : au-delà de 18, le report suit la règle maison', () => {
  const avant = jouer([...tirage(des({ FOR: DIX_HUIT })), historique('mecano'), mode('tirage')])
  const plus = (attributs: Record<string, number>, report?: string[]): EditionCreation => ({ type: 'gain', rang: 0, table: 'croissance', de: 2, attributs, ...(report ? { report } : {}) })
  const surFor = jouer([plus({ FOR: 2 })], { depuis: avant })
  test('le surplus est à reporter : à faire, jamais un problème', () => {
    assert.deepEqual(manques(surFor, 'historique').filter((m) => m.includes('au-delà')), ['2 point(s) au-delà de 18 : les reporter sur un autre attribut (règle maison)'])
    assert.deepEqual(problemesDe(histoire(surFor), CATALOGUE, null), [])
  })
  test('Même catégorie d\'abord (et par défaut) : les physiques seuls', () => {
    for (const r of [null, MEME]) {
      accepte(avant, plus({ DEX: 2 }), CATALOGUE, r)
      assert.equal(refus(avant, plus({ INT: 2 }, ['INT']), CATALOGUE, r), 'Le report du bonus de FOR sur INT n\'est plus permis par la règle maison.')
    }
  })
  test('N\'importe quel attribut : un mental aussi', () => {
    const c = jouer([plus({ INT: 2 }, ['INT'])], { depuis: avant, reglages: TOUS })
    assert.equal(calculer(histoire(c), CATALOGUE, TOUS).fiche.attributs.find((a: any) => a.id === 'INT').score, 12)
  })
  test('sans attribut à 18 dans la catégorie, aucun report', () => {
    const c = jouer([...tirage(des()), historique('mecano'), mode('tirage')])
    for (const r of [MEME, TOUS]) assert.match(refus(c, plus({ INT: 2 }, ['INT']), CATALOGUE, r), /n'est permis que quand FOR, DEX, CON sont à 18/)
  })
  test('la catégorie entière à 18 : un mental même sous la première valeur', () => {
    const c = jouer([...tirage(des({ FOR: DIX_HUIT, DEX: DIX_HUIT, CON: DIX_HUIT })), historique('mecano'), mode('tirage')])
    accepte(c, plus({ INT: 2 }, ['INT']), CATALOGUE, MEME)
  })
  test('B-197 : un report sur un mental que la règle changée ne permet plus est nommé dans problemes', () => {
    const c = jouer([...COMPLET.filter((e) => !['methode', 'attribut', 'historique', 'mode_historique'].includes(e.type)),
      ...tirage(des({ FOR: DIX_HUIT })), historique('mecano'), mode('tirage'), plus({ INT: 2 }, ['INT']),
      { type: 'gain', rang: 1, table: 'croissance', de: 6 }, { type: 'gain', rang: 2, table: 'apprentissage', de: 2 },
      { type: 'loisir', competence: 'furtivite' }, { type: 'de_pv', de: 4 }], { reglages: TOUS })
    assert.deepEqual(problemesDe(histoire(c), CATALOGUE, TOUS), [])
    const obtenu = problemesDe(histoire(c), CATALOGUE, MEME)!
    assert.equal(obtenu.length, 1, JSON.stringify(obtenu))
    assert.ok(obtenu[0]!.includes('Le report du bonus de FOR sur INT n\'est plus permis par la règle maison.'))
  })
})

describe('règle : les compétences rapides sont exactement celles de l\'historique', () => {
  test('vagabond : la gratuite Furtivité, puis Conduite et Bricolage', () => {
    const c = jouer([historique('vagabond'), mode('rapide')])
    assert.deepEqual(c.creation.gains_historique!.map((g: any) => g.code).sort(), ['bricolage', 'conduite'])
    assert.deepEqual(manques(c, 'historique'), [])
  })
  test('une autre à la place : refusée', () => {
    const c = jouer([historique('vagabond'), mode('rapide')])
    assert.match(refus(c, { type: 'gain', rang: 0, table: 'rapide', code: 'visee' }), /^compétences rapides/)
  })
})

describe('règle : les talents dans n\'importe quel ordre de places, deux fois le même au niveau 2', () => {
  const catalogue = avec('talents', { cle: 'double', nom: 'Double', donnees: { type: 'combat', niveau_2: 'plus' } })
  for (const ordre of [['libre', 'guerrier'], ['guerrier', 'libre']] as const) {
    test(`${ordre.join(' puis ')} : niveau 2`, () => {
      const c = jouer([classe('lame'), ...ordre.map((p) => talent(p, 'double'))], { catalogue })
      assert.equal(calculer(histoire(c), catalogue, null).fiche.talents[0].niveau, 2)
      assert.deepEqual(manques(c, 'talents', catalogue), [])
    })
  }
  test('un talent de combat à la place de l\'Expert est refusé avec ses mots', () => {
    assert.equal(refus(jouer([classe('ingenieux')]), talent('expert', 'coriace')), 'Coriace n\'est pas un talent hors combat')
  })
})

describe('règle : Psychique sauvage 1 et 2, un pouvoir par niveau du talent', () => {
  const catalogue = avec('talents', { cle: 'sauvage', nom: 'Sauvage', donnees: { type: 'combat', niveau_2: 'plus', effets_calc: { psychique_sauvage: true } } })
  const t = (id: string): EditionCreation => ({ type: 'technique', id })
  test('niveau 1 : un pouvoir dû, un second refusé', () => {
    const c = jouer([classe('lame'), talent('libre', 'sauvage')], { catalogue })
    assert.ok(manques(c, 'talents', catalogue).some((m) => m.startsWith('1 technique gratuite à choisir')))
    const pris = jouer([t('contact-d-esprit')], { depuis: c, catalogue })
    assert.match(refus(pris, t('lecture-de-surface'), catalogue), /de trop/)
  })
  test('niveau 2 : deux pouvoirs', () => {
    const c = jouer([classe('lame'), talent('libre', 'sauvage'), talent('guerrier', 'sauvage'), t('contact-d-esprit'), t('lecture-de-surface')], { catalogue })
    assert.deepEqual(manques(c, 'talents', catalogue), [])
  })
})

describe('création vide, historique changé, passe-temps', () => {
  test('aucune faute, et chacune des cinq étapes dit ce qui manque', () => {
    assert.deepEqual(problemesDe(histoire(choixVides()), CATALOGUE, null), [])
    const etapes = etapesCreation(choixVides(), { catalogue: CATALOGUE })
    assert.deepEqual(etapes.map((x) => [x.etape, x.fait, x.manque.length > 0]), ETAPES_CREATION.map((e) => [e, false, true]))
  })
  test('calculer tient sur une création vide : les chiffres inconnus sont null', () => {
    const f = calculer(histoire(choixVides()), CATALOGUE, null).fiche
    assert.deepEqual(f.attributs.map((a: any) => [a.score, a.mod]), Array(6).fill([null, null]))
    assert.deepEqual([f.pv.max, f.ca, f.initiative, f.bonus_attaque, f.sauvegardes.physique], [null, null, null, null, null])
  })
  test('un nouvel historique retire les gains du premier et les nomme', () => {
    const c = jouer([historique('mecano'), mode('choix'), { type: 'gain', rang: 0, table: 'apprentissage', code: 'visee' }, { type: 'gain', rang: 1, table: 'apprentissage', code: 'conduite' }])
    const r = accepte(c, historique('vagabond'))
    assert.deepEqual(r.efface, ['Apprentissage 1 : Visée', 'Apprentissage 2 : Conduite'])
    assert.equal(r.choix.creation.gains_historique, undefined)
  })
  test('un historique qui amène Conduite au niveau 1 retire le passe-temps Conduite', () => {
    const c = jouer([{ type: 'loisir', competence: 'conduite' }])
    const r = accepte(c, { type: 'historique', historique: 'personnalise', competences: ['conduite', 'conduite', 'visee'] })
    assert.deepEqual(r.efface, ['Passe-temps : Conduite'])
    assert.equal(r.choix.creation.loisir, undefined)
  })
  test('le passe-temps d\'une compétence déjà au niveau 1 est refusé', () => {
    const c = jouer([{ type: 'historique', historique: 'personnalise', competences: ['conduite', 'conduite', 'visee'] }])
    assert.match(refus(c, { type: 'loisir', competence: 'conduite' }), /^Conduite déjà au niveau 1/)
  })
})

describe('offres : chaque étape d\'une création menée de bout en bout', () => {
  test('chaque offre est acceptée, chaque option refusée l\'est avec les mêmes mots', () => {
    let c = choixVides()
    for (const e of COMPLET) {
      c = jouer([e], { depuis: c })
      for (const etape of ETAPES_CREATION) {
        for (const o of offresCreation(c, etape, { catalogue: CATALOGUE })) {
          const r = appliquerCreation(c, o.edition, { catalogue: CATALOGUE })
          assert.deepEqual([!('refus' in r), 'refus' in r ? r.refus.raison : undefined], [o.ok, o.raison], JSON.stringify(o.edition))
        }
      }
    }
  })
  test('les candidats d\'une étape sont là : les classes, les talents par place, les paquetages', () => {
    const c = jouer([classe('ingenieux')])
    const ok = (etape: 'classe' | 'talents' | 'finitions') => offresCreation(c, etape, { catalogue: CATALOGUE }).filter((o) => o.ok).map((o: any) => o.edition)
    assert.deepEqual(ok('classe').map((e: any) => e.classe), ['lame', 'ingenieux', 'medium', 'baroudeur'])
    assert.ok(ok('talents').some((e: any) => e.place === 'expert' && e.id === 'sportif'))
    assert.ok(!ok('talents').some((e: any) => e.place === 'expert' && e.id === 'coriace'))
    assert.ok(ok('finitions').some((e: any) => e.paquetage?.cle === 'paquetage-d-essai'))
  })
})

describe('sans progression au catalogue (AD-personnages-creer-10)', () => {
  const sans = { ...CATALOGUE, natures: { ...CATALOGUE.natures, progression: [] } }
  const brouillon = jouer(COMPLET)
  const PHRASE = 'La progression n\'est pas au catalogue.'
  test('chaque édition refusée, rien d\'offert, chaque étape la dit pour seul manque', () => {
    for (const e of COMPLET) assert.equal(refus(brouillon, e, sans), PHRASE)
    for (const etape of ETAPES_CREATION) assert.ok(offresCreation(brouillon, etape, { catalogue: sans }).every((o) => !o.ok && o.raison === PHRASE))
    assert.deepEqual(etapesCreation(brouillon, { catalogue: sans }), ETAPES_CREATION.map((etape) => ({ etape, fait: false, manque: [PHRASE] })))
  })
  test('relireCreation rend le même brouillon, efface vide', () => {
    assert.deepEqual(relireCreation(brouillon, { catalogue: sans }), { choix: brouillon, efface: [] })
  })
})

describe('relireCreation : seul ce qui ne tient plus est retiré (AD-personnages-creer-2)', () => {
  test('un talent disparu du catalogue part seul', () => {
    const c = jouer(COMPLET)
    const r = relireCreation(c, { catalogue: sansEntree('talents', 'tireur-d-elite') })
    assert.deepEqual(r.efface, ['Talent de Guerrier : tireur-d-elite'])
    assert.equal(r.choix.classe, 'lame')
  })
  test('une classe partielle disparue ne retire ni l\'Aventurier, ni l\'autre partielle, ni son talent', () => {
    const c = jouer([classe('baroudeur'), { type: 'partielles', partielles: ['baroudeur-lame', 'baroudeur-ingenieux'] },
      talent('guerrier', 'coriace'), talent('expert', 'sportif')])
    const r = relireCreation(c, { catalogue: sansEntree('classes', 'baroudeur-ingenieux') })
    assert.equal(r.choix.classe, 'baroudeur', `efface : ${JSON.stringify(r.efface)}`)
    assert.ok(!r.efface.includes('Talent de Guerrier : Coriace'), `efface : ${JSON.stringify(r.efface)}`)
  })
})

describe('relireCreation : les compétences rapides changées au catalogue (AD-personnages-creer-2, 8)', () => {
  // vagabond: Furtivité free, then Conduite and Bricolage; the catalogue now gives Visée instead of Conduite
  const change: Catalogue = { ...CATALOGUE, natures: { ...CATALOGUE.natures, origines: CATALOGUE.natures.origines!.map((o: any) => (o.cle === 'vagabond'
    ? { ...o, donnees: { ...o.donnees, codes_competences_rapides: ['furtivite', 'visee', 'bricolage'] } } : o)) } }
  const brouillon = jouer([historique('vagabond'), mode('rapide')])
  test('Bricolage, toujours rapide, n\'est pas retiré ; Conduite l\'est', () => {
    const r = relireCreation(brouillon, { catalogue: change })
    assert.ok(!r.efface.includes('Compétence rapide : Bricolage'), `efface : ${JSON.stringify(r.efface)}`)
    assert.ok(r.efface.includes('Compétence rapide : Conduite'), `efface : ${JSON.stringify(r.efface)}`)
  })
  test('« Compétences rapides » repris donne celles de l\'historique : l\'étape se finit', () => {
    const relu = relireCreation(brouillon, { catalogue: change }).choix
    const c = jouer([mode('rapide')], { depuis: relu, catalogue: change })
    assert.deepEqual(manques(c, 'historique', change), [])
    assert.deepEqual(c.creation.gains_historique!.map((g: any) => g.code).sort(), ['bricolage', 'visee'])
  })
})

describe('relireCreation : la règle maison changée ne retire que le report (AD-personnages-creer-4)', () => {
  test('le gain et son dé restent, le report est nommé, l\'étape reste à finir', () => {
    const c = jouer([...tirage(des({ FOR: DIX_HUIT })), historique('mecano'), mode('tirage'),
      { type: 'gain', rang: 0, table: 'croissance', de: 2, attributs: { INT: 2 }, report: ['INT'] }], { reglages: TOUS })
    const r = relireCreation(c, { catalogue: CATALOGUE, reglages: MEME })
    assert.deepEqual(r.efface, ['Report sur INT : +2'])
    assert.equal(r.choix.creation.gains_historique![0].de, 2)
    assert.deepEqual(problemesDe(histoire(r.choix), CATALOGUE, MEME), [])
    assert.ok(manques(r.choix, 'historique', CATALOGUE, MEME).length > 0)
  })
})
