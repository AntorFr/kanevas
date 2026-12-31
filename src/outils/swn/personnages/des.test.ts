// Dice of play on invented values, expected figures written by hand and fixed dice (AD-personnages-jouer-1, -3, AD-personnages-6).
import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { PROGRESSION_ESSAI } from '../exemples/progression-essai.js'
import {
  analyserDes, attaque, calculer, degats, initiative, lancer, normaliserJeu, optionsCompetence, seLance, sauvegarde, testCompetence,
  type Catalogue, type Histoire,
} from './index.js'

/** A generator that gives these dice in turn: `[valeur, faces]` → the fraction that rolls `valeur` on `faces`. */
const graine = (...des: Array<[number, number]>) => {
  let i = 0
  return () => { const d = des[i++]; if (!d) throw new Error('plus de dé prévu'); return (d[0] - 0.5) / d[1] }
}

const fiche = (plus: Record<string, any> = {}): any => ({
  mods: { FOR: 1, DEX: 2, CON: 0, INT: -1, SAG: 0, CHA: 0 }, malus_tests: {}, sauvegardes: { physique: 12, evasion: 15, mentale: 10 },
  initiative: 1, competences: [{ cle: 'pilotage', nom: 'Pilotage', niveau: 2 }, { cle: 'piratage', nom: 'Piratage', niveau: 0 }],
  talents: [], classe: null, partielles: [], ...plus,
})

describe('formules', () => {
  test('lancer : chaque dé est entre 1 et ses faces, bornes comprises', () => {
    assert.deepEqual(lancer(3, 6, graine([1, 6], [6, 6], [4, 6])), [1, 6, 4])
    assert.deepEqual(lancer(2, 6, () => 0), [1, 1]); assert.deepEqual(lancer(2, 6, () => 0.999999), [6, 6])
    assert.deepEqual(lancer(0, 6, () => 0), [])
  })
  test('lancer : un nombre de dés ou de faces absurde est refusé', () => {
    assert.throws(() => lancer(-1, 6, () => 0)); assert.throws(() => lancer(2, 1, () => 0)); assert.throws(() => lancer(1.5, 6, () => 0))
  })
  test('analyserDes', () => {
    assert.deepEqual(analyserDes('2d8+4'), { n: 2, faces: 8, bonus: 4 })
    assert.deepEqual(analyserDes('d6'), { n: 1, faces: 6, bonus: 0 })
    assert.deepEqual(analyserDes(' 1D10 - 2 '), { n: 1, faces: 10, bonus: -2 })
    for (const mauvais of ['', 'abc', '2d', '0d6', '2d1', '2d6+', '12']) assert.equal(analyserDes(mauvais), null, mauvais)
  })
  test('degats : somme des dés et du bonus, signé', () => {
    const d = degats('2d8+4', graine([3, 8], [8, 8])); assert.equal(d.total, 15); assert.deepEqual(d.des.map(x => x.valeur), [3, 8])
    assert.equal(degats('1d6-2', graine([1, 6])).total, -1)
  })
  test('degats : une formule illisible lève, jamais un zéro silencieux', () => assert.throws(() => degats('beaucoup', () => 0)))
})

describe('test de compétence', () => {
  test('2d6 + niveau + modificateur : 4 + 5 + 2 + 2 = 13', () => {
    const j = testCompetence(fiche(), 'pilotage', 'DEX', [], graine([4, 6], [5, 6]))
    assert.equal(j.total, 13); assert.deepEqual(j.bonus.map(b => b.valeur), [2, 2]); assert.equal(j.des.length, 2); assert.ok(j.des.every(d => d.garde))
  })
  test('niveau 0 compte 0, une compétence que le personnage n\'a pas compte −1', () => {
    assert.equal(testCompetence(fiche(), 'piratage', 'INT', [], graine([3, 6], [3, 6])).total, 6 + 0 - 1)
    const sans = testCompetence(fiche(), 'inconnue', 'INT', [], graine([3, 6], [3, 6]))
    assert.equal(sans.total, 6 - 1 - 1); assert.equal(sans.bonus[0]!.valeur, -1)
  })
  test('le malus d\'armure ne pèse que sur la caractéristique choisie', () => {
    const f = fiche({ malus_tests: { DEX: -2 } })
    const dex = testCompetence(f, 'pilotage', 'DEX', [], graine([4, 6], [4, 6])); assert.equal(dex.total, 8 + 2 + 2 - 2)
    assert.ok(dex.bonus.some(b => b.nom === 'armure' && b.valeur === -2))
    const fo = testCompetence(f, 'pilotage', 'FOR', [], graine([4, 6], [4, 6])); assert.equal(fo.total, 8 + 2 + 1)
    assert.ok(!fo.bonus.some(b => b.nom === 'armure'))
  })
  test('une caractéristique inconnue est refusée', () => assert.throws(() => testCompetence(fiche(), 'pilotage', 'XXX', [], () => 0)))

  const hacker = fiche({ talents: [{ cle: 'h', nom: 'Pirate', niveau: 1, effets: { des_test: { competence: 'piratage', des: 3, situation: 'sur un système' } } }] })
  test('l\'option 3d6 n\'est appliquée que demandée : 2 dés sans, 3 dés dont les 2 meilleurs avec', () => {
    const sans = testCompetence(hacker, 'piratage', 'INT', [], graine([2, 6], [5, 6]))
    assert.equal(sans.des.length, 2); assert.equal(sans.total, 7 + 0 - 1); assert.deepEqual(sans.options, [])
    const avec = testCompetence(hacker, 'piratage', 'INT', ['h'], graine([2, 6], [5, 6], [6, 6]))
    assert.deepEqual(avec.des.map(d => d.garde), [false, true, true]); assert.equal(avec.total, 11 - 1); assert.deepEqual(avec.options, ['h'])
  })
  test('une option cochée d\'un talent d\'une autre compétence ou inconnue ne change rien', () => {
    const j = testCompetence(hacker, 'pilotage', 'DEX', ['h', 'zzz'], graine([2, 6], [5, 6]))
    assert.equal(j.des.length, 2); assert.deepEqual(j.options, [])
  })
  test('sans situation, l\'option s\'applique toujours ; 4 dés au niveau 2 du talent', () => {
    const t = (niveau: number) => fiche({ talents: [{ cle: 's', nom: 'Spé', niveau, competence: 'pilotage', effets: { des_test: { competence: 'choisie', des: 3, des_niveau_2: 4 } } }] })
    assert.equal(testCompetence(t(1), 'pilotage', 'DEX', [], graine([1, 6], [2, 6], [6, 6])).des.length, 3)
    const n2 = testCompetence(t(2), 'pilotage', 'DEX', [], graine([1, 6], [2, 6], [6, 6], [5, 6]))
    assert.equal(n2.des.length, 4); assert.equal(n2.total, 6 + 5 + 2 + 2)
    assert.equal(optionsCompetence(t(1), 'pilotage').toujours.length, 1); assert.equal(optionsCompetence(t(1), 'pilotage').situation.length, 0)
    assert.equal(testCompetence(t(1), 'piratage', 'INT', [], graine([1, 6], [2, 6])).des.length, 2)   // « choisie » : seulement la compétence choisie
  })
  test('optionsCompetence : situations proposées, relance de la classe', () => {
    const o = optionsCompetence(hacker, 'piratage'); assert.equal(o.situation[0]!.situation, 'sur un système'); assert.equal(o.relance, false)
    const e = fiche({ classe: { cle: 'x', nom: 'X', codes: { relance_competence: true } } })
    assert.equal(optionsCompetence(e, 'pilotage').relance, true); assert.equal(testCompetence(e, 'pilotage', 'DEX', [], graine([1, 6], [1, 6])).relancable, true)
    assert.equal(optionsCompetence(fiche({ partielles: [{ cle: 'p', nom: 'P', codes: { relance_competence: true } }] }), 'pilotage').relance, true)
  })
})

describe('attaque', () => {
  const arme = { nom: 'Pistolet', toucher: 3, degats: '1d6+1', competence: 'tir', choc: '2/12' }
  test('1d20 + toucher, dégâts lancés avec', () => {
    const a = attaque(fiche(), arme, graine([12, 20], [4, 6]))
    assert.equal(a.total, 15); assert.equal(a.degats?.total, 5); assert.equal(a.choc, '2/12'); assert.deepEqual(a.si_rate, [])
  })
  test('rappels « si c\'est raté » : rate_degats selon la compétence et le niveau, rate_touche de la classe', () => {
    const f = fiche({
      talents: [{ cle: 't', nom: 'Tireur d\'élite', niveau: 2, effets: { rate_degats: { formule: '1d4', competence: 'tir', niveau_min: 2 } } }],
      classe: { cle: 'g', nom: 'Guerrier', codes: { rate_touche: true } },
    })
    assert.deepEqual(attaque(f, arme, graine([2, 20], [1, 6])).si_rate, [
      { code: 'rate_degats', source: 'Tireur d\'élite', formule: '1d4' }, { code: 'rate_touche', source: 'Guerrier' },
    ])
    assert.deepEqual(attaque(f, { ...arme, competence: 'melee' }, graine([2, 20], [1, 6])).si_rate.map(r => r.code), ['rate_touche'])
    const bas = fiche({ talents: [{ cle: 't', nom: 'T', niveau: 1, effets: { rate_degats: { formule: '1d4', competence: 'tir', niveau_min: 2 } } }] })
    assert.deepEqual(attaque(bas, arme, graine([2, 20], [1, 6])).si_rate, [])
  })
  test('une arme sans jet de toucher ne lance que ses dégâts', () => {
    const a = attaque(fiche(), { nom: 'Grenade', toucher: null, degats: '2d6' }, graine([3, 6], [4, 6]))
    assert.equal(a.total, null); assert.equal(a.des.length, 0); assert.equal(a.degats?.total, 7)
  })
  test('une arme sans dégâts en dés (grenade paralysante, fumigène) ne lève rien : seule son attaque est lancée', () => {
    for (const degats of ['', 'Spécial', undefined, null]) {
      const a = attaque(fiche(), { nom: 'Grenade paralysante', toucher: 2, degats }, graine([11, 20]))
      assert.equal(a.total, 13); assert.equal(a.degats, null)
      const f = attaque(fiche(), { nom: 'Fumigène', toucher: null, degats }, graine())
      assert.deepEqual([f.total, f.des, f.degats], [null, [], null])
    }
  })
  test('seLance : ce qui a une attaque ou des dégâts en dés', () => {
    assert.deepEqual([{ toucher: 2, degats: '' }, { toucher: null, degats: '2d6' }, { toucher: null, degats: '' }, { toucher: null, degats: 'Spécial' }, {}].map(seLance), [true, true, false, false, false])
  })
})

describe('sauvegarde', () => {
  test('≥ score réussit, en dessous échoue', () => {
    assert.deepEqual([12, 11].map(v => sauvegarde(fiche(), 'physique', graine([v, 20])).reussi), [true, false])
  })
  test('20 naturel réussit même sous un score impossible, 1 naturel échoue même au-dessus', () => {
    const f = fiche({ sauvegardes: { physique: 25, evasion: 1 } })
    const s20 = sauvegarde(f, 'physique', graine([20, 20])); assert.ok(s20.reussi && s20.naturel)
    const s1 = sauvegarde(f, 'evasion', graine([1, 20])); assert.ok(!s1.reussi && s1.naturel)
    assert.equal(sauvegarde(f, 'evasion', graine([2, 20])).naturel, false)
  })
  test('une sauvegarde inconnue est refusée', () => assert.throws(() => sauvegarde(fiche(), 'foi', () => 0)))
})

describe('initiative', () => {
  test('1d8 + la figure de la fiche', () => { const i = initiative(fiche(), graine([5, 8])); assert.equal(i.total, 6); assert.equal(i.des.length, 1) })
  test('initiative_garde_meilleur : deux dés, le meilleur gardé', () => {
    const f = fiche({ talents: [{ cle: 'v', nom: 'Vigilant', niveau: 1, effets: { initiative_garde_meilleur: true } }] })
    const i = initiative(f, graine([3, 8], [7, 8])); assert.equal(i.total, 8); assert.deepEqual(i.des.map(d => d.garde), [false, true])
    assert.equal(initiative(f, graine([7, 8], [3, 8])).total, 8)
  })
})

describe('les codes passent du catalogue à la fiche calculée', () => {
  const e = (cle: string, nom: string, donnees: Record<string, any> = {}) => ({ cle, nom, donnees })
  const cat = (codes: boolean): Catalogue => ({
    version: 'essai-1',
    natures: {
      progression: [PROGRESSION_ESSAI],
      competences: [e('tir', 'Tir', { combat: true }), e('pilotage', 'Pilotage', codes ? { attribut: 'DEX' } : {})],
      origines: [e('nomade', 'Nomade', { code_competence_gratuite: 'pilotage', codes_croissance: ['pilotage'], codes_apprentissage: ['pilotage'], codes_competences_rapides: ['pilotage', 'tir'] })],
      classes: [e('guerrier', 'Guerrier', { code: 'guerrier', ...(codes ? { rate_touche: true } : {}) })],
      talents: [
        e('veille', 'Veille', { type: 'non_combat', ...(codes ? { effets_calc: { initiative_garde_meilleur: true, des_test: { competence: 'pilotage', des: 3 } } } : {}) }),
        e('adroit', 'Adroit', { type: 'combat', ...(codes ? { effets_calc: { rate_degats: { formule: '1d4', competence: 'tir', niveau_min: 1 } } } : {}) }),
      ],
      disciplines: [], techniques: [],
      equipement: [e('pistolet', 'Pistolet', { categorie: 'arme_distance', degats: '1d6', attribut: 'DEX', competence: 'tir', enc: 1 })],
      especes: [e('humain', 'Humaine')],
    },
  })
  const H: Histoire = {
    classe: 'guerrier', identite: { nom: 'Aldara' },
    creation: {
      methode: 'repartition', attributs: { FOR: 14, DEX: 12, CON: 11, INT: 10, SAG: 9, CHA: 7 }, espece: 'humain', historique: 'nomade', mode_historique: 'rapide',
      gains_historique: [{ table: 'rapide', code: 'pilotage' }, { table: 'rapide', code: 'tir' }],
      talents: [{ id: 'veille' }, { id: 'adroit' }], loisir: 'tir', de_pv: 4, pv: 7,
    },
    equipement: [{ ligne: 1, id: 'pistolet' }], xp: 0, credits: 0,
  }
  test('avec les codes : la fiche porte attribut, effets et codes, les jets les lisent', () => {
    const r = calculer(H, cat(true), null)
    assert.equal(r.fiche.competences.find((c: any) => c.cle === 'pilotage').attribut, 'DEX')
    assert.equal(initiative(r.fiche, graine([2, 8], [6, 8])).des.length, 2)
    assert.equal(optionsCompetence(r.fiche, 'pilotage').toujours.length, 1)
    const a = attaque(r.fiche, r.fiche.armes[0], graine([10, 20], [2, 6]))
    assert.deepEqual(a.si_rate.map(x => x.code).sort(), ['rate_degats', 'rate_touche'])
  })
  test('sans les codes : on lance comme sans talent, ni erreur ni rappel', () => {
    const r = calculer(H, cat(false), null)
    assert.equal(r.fiche.competences.find((c: any) => c.cle === 'pilotage').attribut, null)
    assert.equal(initiative(r.fiche, graine([2, 8])).des.length, 1)
    const o = optionsCompetence(r.fiche, 'pilotage'); assert.deepEqual([o.toujours, o.situation, o.relance], [[], [], false])
    assert.equal(testCompetence(r.fiche, 'pilotage', 'DEX', [], graine([1, 6], [1, 6])).des.length, 2)
    assert.deepEqual(attaque(r.fiche, r.fiche.armes[0], graine([10, 20], [2, 6])).si_rate, [])
  })
  test('une fiche vide (sans talents ni classe) ne fait pas planter les jets', () => {
    assert.equal(initiative({}, graine([2, 8])).total, 2)
    assert.equal(optionsCompetence({}, 'x').relance, false)
  })
})

describe('normaliserJeu', () => {
  const F: any = {
    pv: { max: 10 }, tension: { max: 3 }, effort: { max: 3 },
    equipement: [{ ligne: 1, charges: { max: 10 } }, { ligne: 2 }],
  }
  test('des PV égaux au maximum sont retirés, en dessous gardés, au-dessus bornés, négatifs à 0', () => {
    assert.deepEqual(normaliserJeu(F, { pv_actuels: 10 }), {}); assert.deepEqual(normaliserJeu(F, { pv_actuels: 99 }), {})
    assert.deepEqual(normaliserJeu(F, { pv_actuels: 4 }), { pv_actuels: 4 }); assert.deepEqual(normaliserJeu(F, { pv_actuels: -5 }), { pv_actuels: 0 })
  })
  test('une tension au-dessus du maximum est bornée, 0 retirée', () => {
    assert.deepEqual(normaliserJeu(F, { tension: 7 }), { tension: 3 }); assert.deepEqual(normaliserJeu(F, { tension: 0 }), {})
    assert.deepEqual(normaliserJeu(F, { tension: 2 }), { tension: 2 })
  })
  test('Effort engagé : 0 retiré, scène + jour bornés au maximum', () => {
    assert.deepEqual(normaliserJeu(F, { effort_engage: { scene: 0, jour: 0 } }), {})
    assert.deepEqual(normaliserJeu(F, { effort_engage: { scene: 2, jour: 5 } }), { effort_engage: { scene: 2, jour: 1 } })
    assert.deepEqual(normaliserJeu(F, { effort_engage: { jour: 1 } }), { effort_engage: { jour: 1 } })
  })
  test('l\'entrée d\'une ligne disparue est retirée, les autres gardées', () => {
    assert.deepEqual(normaliserJeu(F, { lignes: { '9': { charges_restantes: 1 }, '1': { charges_restantes: 3 } } }), { lignes: { '1': { charges_restantes: 3 } } })
    assert.deepEqual(normaliserJeu(F, { lignes: { '9': { etat: 'bord' } } }), {})
  })
  test('charges pleines retirées, au-dessus bornées ; sans charges au catalogue, retirées', () => {
    assert.deepEqual(normaliserJeu(F, { lignes: { '1': { charges_restantes: 10 } } }), {}); assert.deepEqual(normaliserJeu(F, { lignes: { '1': { charges_restantes: 50 } } }), {})
    assert.deepEqual(normaliserJeu(F, { lignes: { '2': { charges_restantes: 1 } } }), {})
    assert.deepEqual(normaliserJeu(F, { lignes: { '1': { etat: 'range', charges_restantes: 10 } } }), { lignes: { '1': { etat: 'range' } } })
  })
  test('idempotent, ne modifie pas son entrée, garde les versions enregistrées', () => {
    const entree = { pv_actuels: 4, tension: 9, versions_enregistrees: { catalogue: 'a' } }
    const copie = JSON.parse(JSON.stringify(entree))
    const une = normaliserJeu(F, entree); assert.deepEqual(entree, copie)
    assert.deepEqual(normaliserJeu(F, une), une); assert.deepEqual(une, { pv_actuels: 4, tension: 3, versions_enregistrees: { catalogue: 'a' } })
  })
  test('un personnage sans PV maximum connu : PV 0 gardés comme 0 = maximum', () => {
    assert.deepEqual(normaliserJeu({ pv: { max: 0 } }, { pv_actuels: 5 }), {})
  })
})
