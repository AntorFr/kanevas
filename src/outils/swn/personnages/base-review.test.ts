// The imported base, the starting equipment, the chances and the words of a draft (AD-personnages-creer-3, 6, 7, 10; B-180,
// B-183, B-192), on the invented trial catalogue; every figure is written by hand.
import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  appliquerCreation, chancesTables, choixVides, departDe, etapesCreation, offresCreation, relireCreation, resumerCreation,
  verifierBase, type BaseImportee, type Catalogue, type ChoixCreation, type EditionCreation,
} from './index.js'

const lire = (nom: string) => JSON.parse(readFileSync(new URL(`../exemples/${nom}`, import.meta.url), 'utf8'))
const { catalogue: _c, version: _v, ...NATURES } = lire('catalogue-essai-personnages.json')
const CATALOGUE: Catalogue = { version: 'essai', natures: NATURES }
const avec = (nature: keyof Catalogue['natures'], ajout: any, c = CATALOGUE): Catalogue =>
  ({ ...c, natures: { ...c.natures, [nature]: [...c.natures[nature]!, ajout] } })
const SANS_PROGRESSION: Catalogue = { version: 'essai', natures: { ...CATALOGUE.natures, progression: [] } }
const PHRASE = 'La progression n\'est pas au catalogue.'

function accepte(c: ChoixCreation, e: EditionCreation, catalogue = CATALOGUE): ChoixCreation {
  const r = appliquerCreation(c, e, { catalogue })
  assert.ok(!('refus' in r), `${JSON.stringify(e)} : ${'refus' in r ? r.refus.raison : ''}`)
  return (r as { choix: ChoixCreation }).choix
}
const jouer = (editions: EditionCreation[], depuis = choixVides(), catalogue = CATALOGUE) =>
  editions.reduce((c, e) => accepte(c, e, catalogue), depuis)
function refus(c: ChoixCreation, e: EditionCreation, catalogue = CATALOGUE): string {
  const r = appliquerCreation(c, e, { catalogue })
  assert.ok('refus' in r, `${JSON.stringify(e)} accepté`)
  assert.equal(r.refus.code, 'action_refusee')
  return r.refus.raison
}

// A valid Warrior of level 4, as a paper sheet would give it
const instantane = (plus: Record<string, unknown> = {}) => ({
  niveau: 4,
  attributs: { FOR: 14, DEX: 12, CON: 11, INT: 10, SAG: 9, CHA: 7 },
  competences: { visee: 2, conduite: 0 },
  talents: [{ id: 'coriace' }, { id: 'tireur-d-elite', competence_bonus: 'visee' }],
  techniques: [],
  pv_max: 24,
  ...plus,
})
const base = (plus: Record<string, unknown> = {}, classe = 'lame', partielles: string[] = []): BaseImportee =>
  ({ classe, partielles, instantane: instantane(plus) })
const poser = (b: BaseImportee, nom = 'Iris Kade') => jouer([{ type: 'nom', nom }, { type: 'base', base: b }])
const raison = (b: unknown, catalogue = CATALOGUE): string => {
  const r = verifierBase(b, catalogue)
  assert.ok('refus' in r, `acceptée : ${JSON.stringify(b)}`)
  assert.equal(r.refus.code, 'base_illisible')
  return r.refus.raison
}
const acceptee = (b: unknown) => {
  const r = verifierBase(b, CATALOGUE)
  assert.ok('base' in r, 'refus' in r ? r.refus.raison : '')
}

describe('la base importée (B-183, AD-personnages-creer-7)', () => {
  test('une base valable de niveau 4 est acceptée telle quelle et son étape base est faite', () => {
    assert.deepEqual(verifierBase(base(), CATALOGUE), { base: base() })
    const c = poser(base())
    assert.equal(c.creation.methode, 'import')
    assert.equal(c.classe, 'lame')
    assert.equal(c.identite.nom, 'Iris Kade')
    assert.deepEqual(c.creation.instantane, instantane())
    assert.deepEqual(etapesCreation(c, { catalogue: CATALOGUE }), [{ etape: 'base', fait: true, manque: [] }])
  })
  test('sans nom, l\'étape base n\'est pas faite', () => {
    const c = jouer([{ type: 'base', base: base() }])
    assert.deepEqual(etapesCreation(c, { catalogue: CATALOGUE }), [{ etape: 'base', fait: false, manque: ['nom à donner'] }])
  })
  test('la compétence inconnue en troisième ligne est refusée en la nommant', () => {
    const b = base({ competences: { visee: 2, conduite: 0, 'tir-lourd': 1 } })
    assert.deepEqual(verifierBase(b, CATALOGUE),
      { refus: { code: 'base_illisible', champ: 'competences.tir-lourd', raison: 'Compétence 3 : « tir-lourd » n\'est pas au catalogue.' } })
    assert.equal(refus(choixVides(), { type: 'base', base: b }), 'Compétence 3 : « tir-lourd » n\'est pas au catalogue.')
  })
  test('les disciplines se numérotent à part des compétences', () => {
    assert.equal(raison(base({ competences: { resonance: 1, visee: 2, 'tir-lourd': 1 } })), 'Compétence 2 : « tir-lourd » n\'est pas au catalogue.')
  })
  test('le niveau va de 1 à 20', () => {
    acceptee(base({ niveau: 1 }))
    acceptee(base({ niveau: 20 }))
    for (const niveau of [0, 21, 4.5, '4', undefined]) assert.equal(raison(base({ niveau })), 'Niveau : de 1 à 20.')
  })
  test('chaque attribut va de 3 à 18, et les six sont demandés', () => {
    const six = (plus: Record<string, unknown>) => base({ attributs: { FOR: 10, DEX: 10, CON: 10, INT: 10, SAG: 10, CHA: 10, ...plus } })
    acceptee(six({ FOR: 3, CHA: 18 }))
    assert.equal(raison(six({ FOR: 2 })), 'Force : de 3 à 18.')
    assert.equal(raison(six({ CHA: 19 })), 'Charisme : de 3 à 18.')
    assert.equal(raison(six({ SAG: undefined })), 'Sagesse : de 3 à 18.')
  })
  test('les points de vie maximum sont un entier d\'au moins 1', () => {
    for (const pv_max of [0, 7.5, undefined]) assert.equal(raison(base({ pv_max })), 'Points de vie maximum : un nombre entier.')
  })
  test('classe, classe partielle, talent, technique et discipline inconnus sont refusés en nommant la ligne', () => {
    assert.equal(raison(base({}, 'barde')), 'Classe : « barde » n\'est pas au catalogue.')
    assert.equal(raison(base({}, 'baroudeur', ['baroudeur-lame', 'barde'])), 'Classe partielle 2 : « barde » n\'est pas au catalogue.')
    assert.equal(raison(base({ talents: [{ id: 'coriace' }, { id: 'oracle' }] })), 'Talent 2 : « oracle » n\'est pas au catalogue.')
    assert.equal(raison(base({ talents: [{ id: 'tireur-d-elite', competence_bonus: 'tir-lourd' }] })), 'Talent 1 : « tir-lourd » n\'est pas au catalogue.')
    assert.equal(raison(base({ techniques: ['contact-d-esprit', 'foudre'] })), 'Technique 2 : « foudre » n\'est pas au catalogue.')
    assert.equal(raison(base({ discipline_partielle: 'pyrokinesie' })), 'Discipline : « pyrokinesie » n\'est pas au catalogue.')
  })
  test('l\'Aventurier a deux partielles différentes, les autres classes aucune', () => {
    acceptee(base({}, 'baroudeur', ['baroudeur-lame', 'baroudeur-ingenieux']))
    for (const p of [[], ['baroudeur-lame'], ['baroudeur-lame', 'baroudeur-lame'], ['lame', 'baroudeur-lame']]) {
      assert.equal(raison(base({}, 'baroudeur', p)), 'L\'Aventurier choisit deux classes partielles différentes.')
    }
    assert.equal(raison(base({}, 'lame', ['baroudeur-lame'])), 'Les classes partielles ne vont qu\'avec l\'Aventurier.')
    assert.equal(raison(base({}, 'baroudeur-lame')), 'Classe : « Lame partielle » n\'est pas une classe.')
  })
  test('les bases du jeu d\'essai de l\'import passent la même vérification', () => {
    const importees = lire('personnages-essai.json').personnages.map((p: any) => p.histoire).filter((h: any) => h.creation.methode === 'import')
    assert.equal(importees.length > 0, true)
    for (const h of importees) acceptee({ classe: h.classe, partielles: h.partielles, instantane: h.creation.instantane })
  })
  test('sur une base, seuls le nom et la base se changent ; rien n\'est offert ni effacé', () => {
    const c = poser(base())
    const seule = 'Ce personnage vient d\'une base importée : seule la base se change.'
    assert.equal(refus(c, { type: 'classe', classe: 'ingenieux' }), seule)
    assert.equal(refus(c, { type: 'loisir', competence: 'visee' }), seule)
    assert.equal(accepte(c, { type: 'nom', nom: 'Ana' }).identite.nom, 'Ana')
    assert.equal(accepte(c, { type: 'base', base: base({ niveau: 6 }) }).creation.instantane!.niveau, 6)
    assert.deepEqual(offresCreation(c, 'classe', { catalogue: CATALOGUE }), [])
    assert.deepEqual(relireCreation(c, { catalogue: CATALOGUE }), { choix: c, efface: [] })
  })
  test('la base remplace la création commencée', () => {
    const avant = jouer([{ type: 'methode', methode: 'repartition' }, { type: 'historique', historique: 'vagabond' }, { type: 'nom', nom: 'Iris Kade' }])
    const c = accepte(avant, { type: 'base', base: base() })
    assert.deepEqual(c.creation, { methode: 'import', instantane: instantane() })
  })
  test('une base gardée dont une entrée a quitté le catalogue n\'est pas faite et reste entière', () => {
    const c = poser(base())
    const moins: Catalogue = { ...CATALOGUE, natures: { ...CATALOGUE.natures, talents: CATALOGUE.natures.talents!.filter((t) => t.cle !== 'coriace') } }
    assert.deepEqual(etapesCreation(c, { catalogue: moins }), [{ etape: 'base', fait: false, manque: ['Talent 1 : « coriace » n\'est pas au catalogue.'] }])
    assert.deepEqual(relireCreation(c, { catalogue: moins }), { choix: c, efface: [] })
  })
  test('sans progression : édition refusée, étape base non faite pour ce seul manque, brouillon rendu intact', () => {
    const c = poser(base())
    assert.equal(refus(choixVides(), { type: 'base', base: base() }, SANS_PROGRESSION), PHRASE)
    assert.deepEqual(etapesCreation(c, { catalogue: SANS_PROGRESSION }), [{ etape: 'base', fait: false, manque: [PHRASE] }])
    assert.deepEqual(relireCreation(c, { catalogue: SANS_PROGRESSION }), { choix: c, efface: [] })
  })
})

describe('l\'équipement de départ (B-180, AD-personnages-creer-6)', () => {
  const kit = (cle: string) => jouer([{ type: 'paquetage', paquetage: { type: 'paquetage', cle } }])
  const dice = (d: number[]) => ({ ...choixVides(), creation: { paquetage: { type: 'credits', des: d } } }) as ChoixCreation

  test('le paquetage d\'essai donne ses deux objets et ses 50 crédits', () => {
    assert.deepEqual(departDe(kit('paquetage-d-essai'), CATALOGUE),
      { equipement: [{ ligne: 1, id: 'lame-d-essai', qte: 1 }, { ligne: 2, id: 'besace', qte: 2 }], ligne_suivante: 3, credits: 50 })
  })
  test('un paquetage qui nomme un objet absent est refusé en le nommant', () => {
    const troue = avec('equipement', { cle: 'troue', nom: 'Troué', donnees: { categorie: 'paquetage', credits: 10, contenu: [{ cle: 'besace', quantite: 1 }, { cle: 'corde', quantite: 1 }] } })
    assert.deepEqual(departDe({ ...choixVides(), creation: { paquetage: { type: 'paquetage', cle: 'troue' } } }, troue), { refus: { code: 'action_refusee', raison: 'Paquetage « Troué » : « corde » n\'est pas au catalogue.' } })
  })
  test('les deux dés × 100 : 3 et 5 donnent 800, 1 et 1 donnent 200, 6 et 6 donnent 1200', () => {
    for (const [d, credits] of [[[3, 5], 800], [[1, 1], 200], [[6, 6], 1200]] as const) {
      assert.deepEqual(departDe(dice([...d]), CATALOGUE), { equipement: [], ligne_suivante: 1, credits })
    }
  })
  test('sans choix, sans dés, ou dé hors de 1 à 6 : refus, rien n\'est donné', () => {
    for (const c of [choixVides(), dice([]), dice([7, 1]), dice([0, 3])]) assert.ok('refus' in departDe(c, CATALOGUE))
  })
  test('une base importée commence sans objets ni crédits', () => {
    assert.deepEqual(departDe(poser(base()), CATALOGUE), { equipement: [], ligne_suivante: 1, credits: 0 })
  })
})

describe('« Comment choisir la table ? » (B-180, AD-personnages-creer-3)', () => {
  // Force 14, Dexterity 12, Constitution 11, Intelligence 10, Wisdom 9, Charisma 7
  const scores: EditionCreation[] = [{ type: 'methode', methode: 'repartition' },
    ...['FOR', 'DEX', 'CON', 'INT', 'SAG', 'CHA'].map((a, i): EditionCreation => ({ type: 'attribut', attribut: a, valeur: [14, 12, 11, 10, 9, 7][i]! }))]
  const mecano = jouer([...scores, { type: 'historique', historique: 'mecano' }])
  const lignes = (c: ChoixCreation, catalogue = CATALOGUE) => chancesTables(c, { catalogue })
  const de = (l: string[], a: string) => l.filter((x) => x.includes(`${a} `) && x.includes('→'))

  test('les chances de chaque table sont comptées sur ses entrées, la compétence gratuite est déjà acquise', () => {
    const l = lignes(mecano)
    assert.ok(l.includes('Croissance : 3 chances sur 6 d\'un bonus d\'attribut'), l.join('\n'))
    assert.deepEqual(l.filter((x) => x.startsWith('Apprentissage')), [
      'Apprentissage, Bricolage : 1 chance sur 4, déjà acquise',
      'Apprentissage, Visée : 1 chance sur 4',
      'Apprentissage, Une compétence de combat : 1 chance sur 4',
      'Apprentissage, Conduite : 1 chance sur 4',
    ])
  })
  test('seul le bonus qui change un modificateur le dit', () => {
    const l = lignes(mecano)
    // +1 on any attribute, +2 on the three of its category: Dexterity 12→14 and Charisma 7→8 or 7→9 change something
    assert.equal(l.filter((x) => x.includes('→')).length, 12)
    assert.deepEqual(l.filter((x) => x.includes('le modificateur passe de')).map((x) => x.slice(x.indexOf(', ') + 2)).sort(), [
      'CHA 7 → 8 : le modificateur passe de −1 à +0',
      'CHA 7 → 9 : le modificateur passe de −1 à +0',
      'DEX 12 → 14 : le modificateur passe de +0 à +1',
    ])
    assert.ok(de(l, 'FOR').every((x) => x.endsWith(' : ne change aucun modificateur')))
    assert.deepEqual(de(l, 'FOR').map((x) => x.match(/FOR \d+ → \d+/)![0]).sort(), ['FOR 14 → 15', 'FOR 14 → 16'])
  })
  test('les scores sont ceux du moment, gains compris', () => {
    const c = jouer([{ type: 'mode_historique', mode: 'tirage' }, { type: 'gain', rang: 0, table: 'croissance', de: 2, attributs: { DEX: 2 } }], mecano)
    assert.deepEqual(de(lignes(c), 'DEX').map((x) => x.match(/DEX \d+ → \d+/)![0]).sort(), ['DEX 14 → 15', 'DEX 14 → 16'])
  })
  test('un attribut à 18 n\'a pas de ligne ; sans attribut, seules les chances', () => {
    const c = jouer([{ type: 'methode', methode: 'tirage' }, { type: 'des_attributs', des: { FOR: [6, 6, 6] } }, { type: 'historique', historique: 'mecano' }])
    assert.deepEqual(lignes(c).filter((x) => x.includes('→')), [])
    const sans = lignes(jouer([{ type: 'historique', historique: 'mecano' }]))
    assert.deepEqual(sans.filter((x) => x.includes('→')), [])
    assert.equal(sans.length, 5)
  })
  test('aucune ligne sans historique ni pour un historique personnalisé ; la progression n\'y change rien', () => {
    assert.deepEqual(lignes(choixVides()), [])
    assert.deepEqual(lignes(jouer([{ type: 'historique', historique: 'personnalise', nom: 'Errant' }])), [])
    assert.deepEqual(lignes(mecano, SANS_PROGRESSION), lignes(mecano))
  })
})

describe('les mots d\'une ligne de brouillon (B-192)', () => {
  const ANY = avec('origines', { cle: 'soldat', nom: 'Soldat', donnees: { code_competence_gratuite: 'any-combat', codes_croissance: ['+1 ATTR'], codes_apprentissage: ['conduite'], codes_competences_rapides: [], rang: 3 } })
  const mots = (avant: ChoixCreation | null, apres: ChoixCreation | null) => resumerCreation(avant, apres, ANY)
  /** Plays the editions and gives the words of each write. */
  function dits(editions: EditionCreation[], depuis = choixVides()): string[] {
    let c = depuis
    return editions.map((e) => { const apres = accepte(c, e, ANY); const m = mots(c, apres); c = apres; return m })
  }

  test('le commencement, l\'abandon, et rien quand rien ne change', () => {
    const c = jouer([{ type: 'methode', methode: 'tirage' }])
    assert.equal(mots(null, c), 'Brouillon commencé · Méthode : 3d6 dans l\'ordre')
    assert.equal(mots(c, null), 'Brouillon abandonné')
    assert.equal(mots(c, c), '')
  })
  test('attributs, dés, mise à 14, espèce', () => {
    assert.deepEqual(dits([
      { type: 'methode', methode: 'repartition' }, { type: 'attribut', attribut: 'FOR', valeur: 14 },
      { type: 'attribut', attribut: 'DEX', valeur: 9 }, { type: 'attribut', attribut: 'FOR', valeur: 9 },
    ]), ['Méthode : 14, 12, 11, 10, 9, 7', 'Attributs : FOR 14', 'Attributs : DEX 9', 'Attributs : FOR 9, DEX 14'])
    const m = dits([{ type: 'methode', methode: 'tirage' }, { type: 'des_attributs', des: { FOR: [4, 5, 2] } },
      { type: 'remplace14', attribut: 'FOR' }, { type: 'remplace14', attribut: null }, { type: 'espece', espece: 'humain' }])
    assert.deepEqual(m.slice(1), ['Dés des attributs : FOR 4 5 2', 'Mettre à 14 : FOR', 'Retiré : Mettre à 14 : FOR', 'Espèce : Humaine'])
  })
  test('historique, compétence gratuite, manière de recevoir les gains, gains', () => {
    const m = dits([
      { type: 'historique', historique: 'soldat' }, { type: 'choix_gratuite', competence: 'visee' }, { type: 'mode_historique', mode: 'tirage' },
      { type: 'gain', rang: 0, table: 'apprentissage', de: 1 }, { type: 'retirer_gain', rang: 0 },
    ])
    assert.deepEqual(m.slice(0, 3), ['Historique : Soldat', 'Compétence gratuite : Visée', 'Gains : Trois tirages'])
    assert.match(m[3]!, /^Tirage 1 : Apprentissage, 1 : Conduite$/)
    assert.equal(m[4], `Retiré : ${m[3]}`)
  })
  test('les points d\'un bonus', () => {
    const avant = jouer([{ type: 'methode', methode: 'tirage' }, { type: 'des_attributs', des: { FOR: [3, 3, 4], DEX: [3, 3, 4] } },
      { type: 'historique', historique: 'mecano' }, { type: 'mode_historique', mode: 'tirage' },
      { type: 'gain', rang: 0, table: 'croissance', de: 2, attributs: { DEX: 2 } }])
    const apres = accepte(avant, { type: 'gain', rang: 0, table: 'croissance', de: 2, attributs: { FOR: 2 } })
    assert.equal(mots(avant, apres), 'Tirage 1, points : FOR +2')
  })
  test('un nouvel historique dit le nouveau et les gains retirés', () => {
    const avant = jouer([{ type: 'historique', historique: 'vagabond' }, { type: 'mode_historique', mode: 'rapide' }])
    const apres = accepte(avant, { type: 'historique', historique: 'mecano' })
    // Driving is a quick skill of both: it stays, and is not said
    assert.equal(mots(avant, apres), 'Historique : Mécano · Compétence rapide : Visée · Retiré : Compétence rapide : Bricolage')
  })
  test('classe, partielles, disciplines, technique', () => {
    assert.deepEqual(dits([{ type: 'classe', classe: 'lame' }]), ['Classe : Lame'])
    assert.deepEqual(dits([{ type: 'classe', classe: 'baroudeur' }, { type: 'partielles', partielles: ['baroudeur-lame', 'baroudeur-medium'] },
      { type: 'discipline', discipline: 'resonance' }]),
    ['Classe : Baroudeur', 'Classes partielles : Lame partielle, Médium partiel', 'Discipline : Résonance'])
    const m = dits([{ type: 'classe', classe: 'medium' }, { type: 'discipline', discipline: 'resonance' }, { type: 'discipline', discipline: 'resonance' },
      { type: 'technique', id: 'lecture-de-surface' }, { type: 'retirer_technique', id: 'lecture-de-surface' }])
    assert.deepEqual(m, ['Classe : Médium', 'Discipline : Résonance', 'Discipline : Résonance', 'Technique : Lecture de surface', 'Retiré : Technique : Lecture de surface'])
  })
  test('talents, passe-temps, points de vie, équipement, nom', () => {
    const m = dits([
      { type: 'classe', classe: 'lame' }, { type: 'talent', place: 'libre', id: 'sportif' }, { type: 'talent', place: 'guerrier', id: 'coriace' },
      { type: 'retirer_talent', place: 'libre' }, { type: 'loisir', competence: 'conduite' }, { type: 'de_pv', de: 4 }, { type: 'pv', pv: 5 },
      { type: 'paquetage', paquetage: { type: 'credits', des: [3, 5] } }, { type: 'paquetage', paquetage: { type: 'paquetage', cle: 'paquetage-d-essai' } },
      { type: 'paquetage', paquetage: null }, { type: 'nom', nom: 'Iris Kade' },
    ])
    assert.deepEqual(m, ['Classe : Lame', 'Talent libre : Sportif', 'Talent de Guerrier : Coriace', 'Retiré : Talent libre : Sportif',
      'Passe-temps : Conduite', 'Dé de points de vie : 4', 'Retiré : Dé de points de vie : 4 · Points de vie : 5',
      'Équipement : 2d6 × 100 (3, 5)', 'Équipement : Paquetage d\'essai', 'Retiré : Équipement : Paquetage d\'essai', 'Nom : Iris Kade'])
  })
  test('la base importée dit son niveau', () => {
    const nomme = jouer([{ type: 'nom', nom: 'Iris Kade' }])
    const c = accepte(nomme, { type: 'base', base: base() })
    assert.equal(mots(nomme, c), 'Base importée : niveau 4')
    assert.equal(mots(c, accepte(c, { type: 'base', base: base({ niveau: 6 }) })), 'Base importée : niveau 6')
    assert.equal(mots(null, c), 'Brouillon commencé · Base importée : niveau 4 · Nom : Iris Kade')
  })
})
