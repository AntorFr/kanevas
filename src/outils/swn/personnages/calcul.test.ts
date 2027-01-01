// Values written by hand on an invented catalogue and invented characters (AD-personnages-6): nothing here is a figure of a book.
import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { calculer, niveauPourXp, SANS_PROGRESSION, xpPourNiveau, type Catalogue, type Histoire } from './index.js'
import { avecProgression, PROGRESSION_ESSAI } from '../exemples/progression-essai.js'

const e = (cle: string, nom: string, donnees: Record<string, any> = {}, plus: Record<string, any> = {}) => ({ cle, nom, donnees, ...plus })

const CATALOGUE: Catalogue = {
  version: 'essai-1',
  natures: {
    progression: [PROGRESSION_ESSAI],
    competences: [
      e('tir', 'Tir', { combat: true }), e('melee', 'Mêlée', { combat: true }), e('bagarre', 'Bagarre', { combat: true, mains_nues: true }),
      e('reparation', 'Réparation', { entretien: true }), e('discretion', 'Discrétion'), e('pilotage', 'Pilotage'),
      e('telepathie', 'Télépathie', { psychique: true }, { resume: 'Lire les esprits' }),
    ],
    origines: [e('nomade', 'Nomade', {
      code_competence_gratuite: 'discretion', codes_croissance: ['+1 ATTR', 'pilotage'], codes_apprentissage: ['reparation', 'pilotage'],
      codes_competences_rapides: ['discretion', 'pilotage', 'reparation'],
    })],
    classes: [
      e('guerrier', 'Guerrier', { code: 'guerrier', traits: [{ nom: 'Aguerri', resume: 'Tient bon' }] }),
      e('expert', 'Expert', { code: 'expert' }), e('psychique', 'Psychique', { code: 'psychique', traits: [{ nom: 'Esprit ouvert' }] }),
      e('aventurier', 'Aventurier', { code: 'aventurier' }), e('av_guerrier', 'Guerrier partiel', { code: 'guerrier_partiel' }),
      e('av_expert', 'Expert partiel', { code: 'expert_partiel' }),
    ],
    talents: [
      e('robuste', 'Robuste', { type: 'combat', effets_calc: { pv_par_niveau: 1 }, niveau_1: 'Un PV de plus par niveau' }),
      e('tireur', 'Tireur', { type: 'combat', competence_bonus: 'tir', effets_calc: { degats_competence: 'distance' } }),
      e('sociable', 'Sociable', { type: 'non_combat' }), e('athlete', 'Athlète', { type: 'non_combat' }),
      e('vif', 'Vif', { type: 'combat', effets_calc: { initiative: 2 } }),
    ],
    disciplines: [e('telepathie', 'Télépathie', { effort_seuils: [1] })],
    techniques: [
      e('contact', 'Contact', { discipline: 'telepathie', base: true }), e('surface', 'Lecture de surface', { discipline: 'telepathie', niveau: 1 }),
    ],
    equipement: [
      e('pistolet', 'Pistolet', { categorie: 'arme_distance', degats: '1d6', attribut: 'DEX', competence: 'tir', enc: 1, charges: 10 }),
      e('epee', 'Épée', { categorie: 'arme_melee', degats: '1d8', attribut: 'FOR/DEX', competence: 'melee', enc: 1 }),
      e('grenade', 'Grenade', { categorie: 'arme_lourde', degats: '2d6', degats_fixes: true, sans_jet: true, enc: '1#' }),
      e('armure', 'Armure', { categorie: 'armure', ca: 14, enc: 2 }), e('bouclier', 'Bouclier', { categorie: 'armure', bouclier: true, ca: 12, enc: 1 }),
      e('sac', 'Sac', { categorie: 'divers', enc: 1 }),
    ],
    especes: [e('humain', 'Humaine', {}, { description: 'Sans effet' })],
  },
}

const HIST_1: Histoire = {
  classe: 'guerrier',
  identite: { nom: 'Aldara' },
  creation: {
    methode: 'repartition', attributs: { FOR: 14, DEX: 12, CON: 11, INT: 10, SAG: 9, CHA: 7 },
    espece: 'humain', historique: 'nomade', mode_historique: 'rapide',
    gains_historique: [{ table: 'rapide', code: 'pilotage' }, { table: 'rapide', code: 'reparation' }],
    talents: [{ id: 'robuste' }, { id: 'tireur', competence_bonus: 'tir', source: 'guerrier' }],
    loisir: 'tir', de_pv: 4, pv: 7,
  },
  equipement: [{ ligne: 1, id: 'pistolet' }, { ligne: 2, id: 'epee' }, { ligne: 3, id: 'armure' }, { ligne: 4, id: 'bouclier' }, { ligne: 5, id: 'grenade', qte: 3 }],
  xp: 1, credits: 10,
}

const HIST_3: Histoire = {
  ...HIST_1, xp: 7,
  niveaux: [
    { niveau: 2, talent: { id: 'athlete' }, achats: [{ type: 'competence', id: 'melee' }, { type: 'competence', id: 'pilotage' }], des: [3, 4] },
    { niveau: 3, achats: [{ type: 'attribut', id: 'CHA' }], des: [2, 5, 6] },
  ],
}

const comp = (f: any, cle: string) => f.competences.find((c: any) => c.cle === cle)?.niveau

describe('personnage de niveau 1 (guerrier)', () => {
  const r = calculer(HIST_1, CATALOGUE, null)
  test('aucune erreur', () => assert.deepEqual(r.erreurs, []))
  test('caractéristiques et modificateurs', () => {
    assert.deepEqual(r.fiche.attributs, [
      { id: 'FOR', score: 14, mod: 1 }, { id: 'DEX', score: 12, mod: 0 }, { id: 'CON', score: 11, mod: 0 },
      { id: 'INT', score: 10, mod: 0 }, { id: 'SAG', score: 9, mod: 0 }, { id: 'CHA', score: 7, mod: -1 },
    ])
  })
  test('compétences : gratuite, rapides, talent puis loisir au niveau 1', () => {
    assert.equal(comp(r.fiche, 'discretion'), 0); assert.equal(comp(r.fiche, 'pilotage'), 0); assert.equal(comp(r.fiche, 'reparation'), 0)
    assert.equal(comp(r.fiche, 'tir'), 1); assert.equal(comp(r.fiche, 'melee'), undefined)
  })
  test('sauvegardes, bonus d\'attaque, initiative', () => {
    assert.deepEqual(r.fiche.sauvegardes, { physique: 14, evasion: 15, mentale: 15 })
    assert.equal(r.fiche.bonus_attaque, 1); assert.equal(r.fiche.initiative, 0)
  })
  test('PV : dé 4 + 2 guerrier + 1 talent', () => { assert.equal(r.fiche.pv.max, 7); assert.equal(r.fiche.pv.actuels, 7) })
  test('CA : armure 14, bouclier plus faible = +1, DEX 0', () => { assert.equal(r.fiche.ca, 15); assert.equal(r.fiche.ca_source, 'Armure') })
  test('armes : attaque et dégâts, arme sans formation, grenade sans jet', () => {
    const a = Object.fromEntries(r.fiche.armes.map((x: any) => [x.id, x]))
    assert.equal(a.pistolet.toucher, 2); assert.equal(a.pistolet.degats, '1d6+1')   // 1 + tir 1 + DEX 0 ; talent tireur +1
    assert.equal(a.epee.toucher, 0); assert.equal(a.epee.degats, '1d8+1')           // 1 − 2 sans formation + FOR 1
    assert.equal(a.grenade.toucher, null); assert.equal(a.grenade.degats, '2d6')
  })
  test('charges pleines par défaut', () => {
    const l = r.fiche.equipement.find((x: any) => x.ligne === 1)
    assert.deepEqual(l.charges, { max: 10, restantes: 10 })
  })
  test('charges : restantes bornées entre 0 et le maximum', () => {
    const f = (v: number) => calculer(HIST_1, CATALOGUE, null, { lignes: { '1': { charges_restantes: v } } }).fiche.equipement.find((x: any) => x.ligne === 1).charges
    assert.deepEqual(f(4), { max: 10, restantes: 4 }); assert.deepEqual(f(99), { max: 10, restantes: 10 }); assert.deepEqual(f(-3), { max: 10, restantes: 0 })
  })
  test('encombrement : prêts 6 sur 7 (FOR 14), rangés 0 sur 14', () => {
    assert.deepEqual(r.fiche.enc, { pret: 6, pret_max: 7, range: 0, range_max: 14, etat: 'normal', mouvement: 10 })
  })
  test('XP restants pour le niveau suivant', () => { assert.equal(r.fiche.xp_prochain, 2); assert.equal(r.fiche.xp_restants, 1); assert.equal(r.fiche.niveau, 1) })
  test('talents et traits de classe', () => {
    assert.deepEqual(r.fiche.talents.map((t: any) => [t.cle, t.nom, t.niveau, t.type, t.texte]), [
      ['robuste', 'Robuste', 1, 'combat', ['Un PV de plus par niveau']], ['tireur', 'Tireur (Tir)'.replace(' (Tir)', ''), 1, 'combat', []],
    ])
    assert.deepEqual(r.fiche.traits_classe.map((t: any) => [t.source, t.nom, t.resume]), [['guerrier', 'Aguerri', 'Tient bon']])
  })
  test('pas d\'effort ni d\'options hors montée de niveau', () => { assert.equal(r.fiche.effort.max, 0); assert.equal(r.options, null); assert.equal(r.perime, undefined) })
  test('pas de XP fournie : restants inconnus, jamais zéro', () => {
    assert.equal(calculer({ ...HIST_1, xp: undefined }, CATALOGUE, null).fiche.xp_restants, null)
  })
})

describe('encombrement', () => {
  test('un objet prêt de trop passe à l\'état rangé, sans erreur', () => {
    const h = { ...HIST_1, equipement: [...HIST_1.equipement!, { ligne: 6, id: 'sac', qte: 3 }] }   // prêts 6 + 3 > 7 : rangé
    const r = calculer(h, CATALOGUE, null)
    assert.equal(r.fiche.equipement.find((x: any) => x.ligne === 6).etat, 'range')
    assert.deepEqual(r.fiche.enc, { pret: 6, pret_max: 7, range: 3, range_max: 14, etat: 'normal', mouvement: 10 })
  })
  test('trop d\'objets rangés : légèrement encombré, 7 m', () => {
    const h = { ...HIST_1, equipement: [...HIST_1.equipement!, { ligne: 6, id: 'sac', qte: 18 }] }  // rangés 18 > 14 : 4 de trop = 1 palier
    const r = calculer(h, CATALOGUE, null)
    assert.equal(r.fiche.enc.etat, 'légèrement encombré'); assert.equal(r.fiche.enc.mouvement, 7)
    assert.equal(r.erreurs.length, 0); assert.equal(r.avertissements.length, 1)
  })
  test('au-delà du second palier : erreur', () => {
    const h = { ...HIST_1, equipement: [...HIST_1.equipement!, { ligne: 6, id: 'sac', qte: 30 }] }
    assert.ok(calculer(h, CATALOGUE, null).erreurs.some(x => x.startsWith('Encombrement')))
  })
  test('un objet laissé à bord ne pèse rien et n\'est pas une arme du moment', () => {
    const r = calculer(HIST_1, CATALOGUE, null, { lignes: { '1': { etat: 'bord' } } })
    assert.equal(r.fiche.enc.pret, 5); assert.ok(!r.fiche.armes.some((a: any) => a.id === 'pistolet'))
  })
})

describe('personnage de niveau 3 rejoué niveau par niveau', () => {
  const r = calculer(HIST_3, CATALOGUE, null)
  test('aucune erreur', () => assert.deepEqual(r.erreurs, []))
  test('niveau jamais stocké : base + niveaux', () => assert.equal(r.fiche.niveau, 3))
  test('PV : les dés du dernier niveau seuls les dérivent (2+5+6, +6 guerrier, +3 talent)', () => assert.equal(r.fiche.pv.max, 22))
  test('compétences achetées', () => {
    assert.equal(comp(r.fiche, 'melee'), 0); assert.equal(comp(r.fiche, 'pilotage'), 1); assert.equal(comp(r.fiche, 'tir'), 1)
  })
  test('attribut acheté : CHA 8, modificateur 0', () => {
    assert.deepEqual(r.fiche.attributs.find((a: any) => a.id === 'CHA'), { id: 'CHA', score: 8, mod: 0 })
  })
  test('sauvegardes et bonus d\'attaque du niveau 3', () => {
    assert.deepEqual(r.fiche.sauvegardes, { physique: 12, evasion: 13, mentale: 13 }); assert.equal(r.fiche.bonus_attaque, 3)
  })
  test('armes au niveau 3', () => {
    const a = Object.fromEntries(r.fiche.armes.map((x: any) => [x.id, x]))
    assert.equal(a.pistolet.toucher, 4); assert.equal(a.epee.toucher, 4)   // 3 + 1 + 0 ; 3 + 0 + FOR 1
  })
  test('XP restants : 9 pour le niveau 4, 7 gagnés', () => { assert.equal(r.fiche.xp_prochain, 9); assert.equal(r.fiche.xp_restants, 2) })
  test('journal des achats', () => {
    assert.ok(r.fiche.journal.includes('Niveau 2 : Mêlée-0 (1 pt)')); assert.ok(r.fiche.journal.includes('Niveau 3 : +1 CHA (3 pts)'))
  })
  test('XP insuffisants : erreur, sauf personnage libre', () => {
    assert.ok(calculer({ ...HIST_3, xp: 4 }, CATALOGUE, null).erreurs.some(x => x.includes('4 XP ne suffisent pas pour le niveau 3 (il en faut 5)')))
    assert.deepEqual(calculer({ ...HIST_3, xp: 4, libre: true }, CATALOGUE, null).erreurs, [])
  })
  test('points dépensés en trop : erreur', () => {
    const h = { ...HIST_3, niveaux: [{ ...HIST_3.niveaux![0]!, achats: [...HIST_3.niveaux![0]!.achats!, { type: 'competence', id: 'reparation' }] }, HIST_3.niveaux![1]!] }
    assert.ok(calculer(h, CATALOGUE, null).erreurs.some(x => x.startsWith('Niveau 2 : 2 point(s) de compétence dépensé(s) en trop')))
  })
  test('PV tapés impossibles : erreur chiffrée', () => {
    const h = { ...HIST_3, niveaux: [HIST_3.niveaux![0]!, { niveau: 3, achats: [{ type: 'attribut' as const, id: 'CHA' }], pv: 99 }] }
    assert.ok(calculer(h, CATALOGUE, null).erreurs.some(x => x.startsWith('Niveau 3 : PV 99 impossibles')))
  })
})

describe('bornes des modificateurs et bonus d\'attaque', () => {
  test('modificateur de chaque borne de score (3, 4, 7, 8, 13, 14, 17, 18)', () => {
    const mods = (a: number, b: number) => {
      const r = calculer({ classe: 'expert', creation: { methode: 'tirage', attributs: { FOR: a, DEX: b, CON: 10, INT: 10, SAG: 10, CHA: 10 } } }, CATALOGUE, null)
      return [r.fiche.mods.FOR, r.fiche.mods.DEX]
    }
    assert.deepEqual(mods(3, 4), [-2, -1]); assert.deepEqual(mods(7, 8), [-1, 0]); assert.deepEqual(mods(13, 14), [0, 1]); assert.deepEqual(mods(17, 18), [1, 2])
  })
  test('hors de 3 à 18 : erreur nommant l\'attribut', () => {
    const r = calculer({ classe: 'expert', creation: { methode: 'tirage', attributs: { FOR: 19, DEX: 2, CON: 10, INT: 10, SAG: 10, CHA: 10 } } }, CATALOGUE, null)
    assert.ok(r.erreurs.some(x => x.includes('score de FOR hors de 3 à 18'))); assert.ok(r.erreurs.some(x => x.includes('score de DEX hors de 3 à 18')))
  })
  const imp = (classe: string, niveau: number, partielles?: string[]): Histoire => ({
    classe, partielles, creation: { methode: 'import', instantane: { niveau, attributs: { FOR: 10, DEX: 10, CON: 10, INT: 10, SAG: 10, CHA: 10 }, competences: {}, talents: [], techniques: [], pv_max: 10 } },
    niveaux: Array.from({ length: niveau - 1 }, (_, i) => ({ niveau: i + 2 })).slice(0, 0),
  })
  test('bonus d\'attaque : moitié du niveau, +1 puis +2 (niveau 5) pour un guerrier partiel, niveau entier pour un guerrier', () => {
    assert.equal(calculer(imp('expert', 4), CATALOGUE, null).fiche.bonus_attaque, 2)
    assert.equal(calculer(imp('guerrier', 4), CATALOGUE, null).fiche.bonus_attaque, 4)
    assert.equal(calculer(imp('aventurier', 4, ['av_guerrier', 'av_expert']), CATALOGUE, null).fiche.bonus_attaque, 3)
    assert.equal(calculer(imp('aventurier', 5, ['av_guerrier', 'av_expert']), CATALOGUE, null).fiche.bonus_attaque, 4)
  })
})

describe('arme sans dégâts en dés', () => {
  test('la fiche n\'écrit aucun dégât : jamais un bonus seul', () => {
    const cat: Catalogue = { ...CATALOGUE, natures: { ...CATALOGUE.natures, equipement: [...CATALOGUE.natures.equipement!,
      e('paralysante', 'Grenade paralysante', { categorie: 'arme_distance', attribut: 'FOR', competence: 'tir', enc: 1 })] } }
    const a = calculer({ ...HIST_1, equipement: [{ ligne: 1, id: 'paralysante' }] }, cat, null).fiche.armes.find((x: any) => x.id === 'paralysante')
    assert.equal(a.degats, ''); assert.equal(typeof a.toucher, 'number')
  })
})

describe('niveauPourXp et la progression du catalogue', () => {
  const P = PROGRESSION_ESSAI.donnees
  test('la table du catalogue donne le niveau', () => {
    assert.equal(niveauPourXp(0, P), 1); assert.equal(niveauPourXp(1, P), 1); assert.equal(niveauPourXp(2, P), 2); assert.equal(niveauPourXp(4, P), 2)
    assert.equal(niveauPourXp(5, P), 3); assert.equal(niveauPourXp(66, P), 10)
  })
  test('au-delà de la table : un palier fixe par niveau, dans les deux sens', () => {
    assert.equal(niveauPourXp(85, P), 10); assert.equal(niveauPourXp(86, P), 11); assert.equal(niveauPourXp(106, P), 12)
    for (let n = 1; n <= 14; n++) {
      const xp = xpPourNiveau(n, P)
      assert.equal(niveauPourXp(xp, P), n)
      if (n > 1) assert.equal(niveauPourXp(xp - 1, P), n - 1)
    }
  })
  test('deux progressions rendent deux fiches : seuil d\'expérience et niveaux de talent suivent le catalogue', () => {
    const autre = avecProgression(CATALOGUE, { table_xp: [{ niveau: 1, xp: 0 }, { niveau: 2, xp: 10 }], xp_par_niveau_suivant: 5 })
    const Q = autre.natures.progression![0]!.donnees as typeof P
    assert.equal(niveauPourXp(9, Q), 1); assert.equal(niveauPourXp(10, Q), 2); assert.equal(niveauPourXp(15, Q), 3)
    const un = calculer({ ...HIST_1, xp: 3 }, CATALOGUE, null).fiche, deux = calculer({ ...HIST_1, xp: 3 }, autre, null).fiche
    assert.equal(deux.xp_prochain, 10); assert.equal(deux.xp_restants, 7)
    assert.notEqual(un.xp_prochain, deux.xp_prochain)
  })
  test('un talent pris au niveau que la progression ne prévoit pas est refusé, accepté quand elle le prévoit', () => {
    const pris = { ...HIST_3, niveaux: HIST_3.niveaux!.map((n, i) => i === 0 ? { ...n, talent: { id: 'vif' } } : { ...n, talent: undefined }) } as Histoire
    const des = (niveaux: number[]) => calculer(pris, avecProgression(CATALOGUE, { niveaux_talents: niveaux }), null).erreurs.filter(x => /talent/i.test(x))
    assert.deepEqual(des([2]), []); assert.notDeepEqual(des([3]), [])
  })
})

describe('sans progression au catalogue', () => {
  const { progression: _p, ...sans } = CATALOGUE.natures
  for (const [quoi, natures] of [['nature absente', sans], ['nature vide', { ...sans, progression: [] }], ['entrée d\'une autre clé', { ...sans, progression: [{ ...PROGRESSION_ESSAI, cle: 'autre' }] }], ['catalogue vide', {}]] as const) {
    test(`${quoi} : une seule erreur nommée, aucune fiche, aucun chiffre inventé, pas d'exception`, () => {
      const r = calculer(HIST_1, { version: 1, natures } as Catalogue, null)
      assert.deepEqual(r, { fiche: {}, options: null, erreurs: ['La progression n\'est pas au catalogue.'], avertissements: [], problemes: null, manque: 'progression' })
      assert.equal(r.erreurs[0], SANS_PROGRESSION)
    })
  }
  test('avec elle, le résultat ne dit aucun manque', () => assert.equal(calculer(HIST_1, CATALOGUE, null).manque, undefined))
})

describe('clé inconnue : erreur nommée, jamais un défaut silencieux', () => {
  const nomme = (h: Histoire, cle: string) => {
    const r = calculer(h, CATALOGUE, null)
    assert.ok(r.erreurs.some(x => x.includes(`« ${cle} »`) && x.includes('absent')), `${cle} : ${JSON.stringify(r.erreurs)}`)
  }
  test('classe', () => nomme({ ...HIST_1, classe: 'ninja' }, 'ninja'))
  test('origine', () => nomme({ ...HIST_1, creation: { ...HIST_1.creation!, historique: 'pirate' } }, 'pirate'))
  test('espèce', () => nomme({ ...HIST_1, creation: { ...HIST_1.creation!, espece: 'dragon' } }, 'dragon'))
  test('talent de départ', () => nomme({ ...HIST_1, creation: { ...HIST_1.creation!, talents: [{ id: 'robuste' }, { id: 'vol', source: 'guerrier' }] } }, 'vol'))
  test('compétence de loisir', () => nomme({ ...HIST_1, creation: { ...HIST_1.creation!, loisir: 'danse' } }, 'danse'))
  test('objet d\'équipement', () => nomme({ ...HIST_1, equipement: [{ ligne: 1, id: 'canon' }] }, 'canon'))
  test('modification d\'équipement', () => nomme({ ...HIST_1, equipement: [{ ligne: 1, id: 'pistolet', mods: ['laser'] }] }, 'laser'))
  test('achat de compétence d\'un niveau', () => nomme({ ...HIST_3, niveaux: [{ ...HIST_3.niveaux![0]!, achats: [{ type: 'competence', id: 'chant' }] }, HIST_3.niveaux![1]!] }, 'chant'))
  test('talent d\'un niveau', () => nomme({ ...HIST_3, niveaux: [{ ...HIST_3.niveaux![0]!, talent: { id: 'vol' } }, HIST_3.niveaux![1]!] }, 'vol'))
  test('le résultat reste rendu : pas d\'exception, une fiche vide ou partielle', () => {
    const r = calculer({ classe: 'ninja' } as Histoire, CATALOGUE, null)
    assert.ok(r.erreurs.length > 0); assert.ok(r.erreurs.some(x => x.includes('ninja')))
  })
  test('catalogue vide : erreurs, pas d\'exception', () => {
    const r = calculer(HIST_1, { version: 1, natures: { progression: [PROGRESSION_ESSAI] } }, null)
    assert.ok(r.erreurs.some(x => x.includes('guerrier')))
  })
})

describe('classe psychique : effort et techniques', () => {
  const h: Histoire = {
    classe: 'psychique',
    creation: {
      methode: 'repartition', attributs: { FOR: 7, DEX: 10, CON: 9, INT: 11, SAG: 14, CHA: 12 }, historique: 'nomade', mode_historique: 'rapide',
      gains_historique: [{ table: 'rapide', code: 'pilotage' }, { table: 'rapide', code: 'reparation' }],
      talents: [{ id: 'sociable' }], competences_psy: ['telepathie', 'telepathie'], techniques: ['surface'], loisir: 'tir', de_pv: 3, pv: 3,
    },
  }
  const r = calculer(h, CATALOGUE, null)
  test('aucune erreur', () => assert.deepEqual(r.erreurs, []))
  test('télépathie niveau 1, pouvoir de base accordé avec la discipline', () => {
    assert.equal(comp(r.fiche, 'telepathie'), 1)
    assert.deepEqual(r.fiche.techniques.map((t: any) => t.id), ['contact', 'surface'])
  })
  test('effort : 1 + niveau 1 + SAG (+1) + un seuil de discipline', () => assert.equal(r.fiche.effort.max, 4))
  test('effort engagé borné par le maximum', () => {
    const f = calculer(h, CATALOGUE, null, { effort_engage: { scene: 3, jour: 9 } }).fiche.effort
    assert.deepEqual(f, { max: 4, engage: { scene: 3, jour: 1 }, libres: 0 })
  })
  test('technique gratuite manquante : erreur', () => {
    assert.ok(calculer({ ...h, creation: { ...h.creation!, techniques: [] } }, CATALOGUE, null).erreurs.some(x => x.includes('technique gratuite à choisir')))
  })
  test('un non-psychique ne peut pas viser une discipline psychique', () => {
    const g = { ...HIST_3, niveaux: [{ ...HIST_3.niveaux![0]!, achats: [{ type: 'competence', id: 'telepathie' }] }, HIST_3.niveaux![1]!] }
    assert.ok(calculer(g, CATALOGUE, null).erreurs.some(x => x.includes('Télépathie est réservé aux psychiques')))
  })
})

describe('règle maison : surplus au-delà de 18 (B-185)', () => {
  const h: Histoire = {
    classe: 'expert',
    creation: {
      methode: 'tirage', attributs: { FOR: 10, DEX: 10, CON: 10, INT: 10, SAG: 10, CHA: 18 }, historique: 'nomade', mode_historique: 'tirage',
      gains_historique: [{ table: 'croissance', code: '+1 ATTR', attributs: { CHA: 1 } }, { table: 'croissance', code: 'pilotage' }, { table: 'apprentissage', code: 'reparation' }],
      talents: [{ id: 'sociable', source: 'expert' }, { id: 'athlete' }], loisir: 'tir', pv: 5, de_pv: 5,
    },
  }
  test('par défaut le surplus est à reporter : erreur', () => {
    assert.ok(calculer(h, CATALOGUE, null).erreurs.some(x => x.includes('1 point(s) au-delà de 18')))
  })
  test('les six attributs à 18 : le surplus est perdu, score 18, sans erreur', () => {
    const pleins = { ...h, creation: { ...h.creation!, attributs: { FOR: 18, DEX: 18, CON: 18, INT: 18, SAG: 18, CHA: 18 }, pv: 7 } }
    const r = calculer(pleins, CATALOGUE, null)
    assert.deepEqual(r.erreurs, []); assert.equal(r.fiche.attributs.find((a: any) => a.id === 'CHA').score, 18)
  })
})

describe('options de la montée de niveau et leur raison de refus', () => {
  // Imported base: level 2, then level 3 opened with nothing chosen yet.
  const h: Histoire = {
    classe: 'guerrier',
    creation: {
      methode: 'import',
      instantane: { niveau: 2, attributs: { FOR: 10, DEX: 10, CON: 10, INT: 10, SAG: 10, CHA: 18 }, competences: { tir: 4, melee: 1, reparation: 0 }, talents: [], techniques: [], pv_max: 10, ameliorations_attributs: 0, points_gardes: 0 },
    },
    niveaux: [{ niveau: 3 }],
  }
  const r = calculer(h, CATALOGUE, null)
  const opt = (liste: any[], id: string) => liste.find(x => x.id === id)
  test('ce qui reste à faire (PV du niveau) est la seule mention, pas une faute de choix', () => assert.deepEqual(r.erreurs, ['Niveau 3 : PV maximum du niveau non indiqués']))
  test('compétence au maximum : refusée avec sa raison', () => {
    assert.deepEqual([opt(r.options!.competences, 'tir').ok, opt(r.options!.competences, 'tir').raison], [false, 'déjà au maximum'])
  })
  test('compétence nouvelle : permise, coût 1', () => {
    const o = opt(r.options!.competences, 'pilotage'); assert.equal(o.ok, true); assert.equal(o.cout, 1); assert.equal(o.vers, 0)
  })
  test('palier de niveau de personnage : raison dite', () => {
    const o = opt(r.options!.competences, 'melee')   // 1 → 2 : cost 3, character level 3 required: allowed at level 3
    assert.equal(o.ok, true); assert.equal(o.cout, 3)
  })
  test('attribut à 18 : refus ; autre : permis au coût du premier rang', () => {
    const cha = opt(r.options!.attributs, 'CHA'), fo = opt(r.options!.attributs, 'FOR')
    assert.deepEqual([cha.ok, cha.raison], [false, 'déjà à 18 : c\'est le maximum'])
    assert.deepEqual([fo.ok, fo.cout, fo.mod, fo.mod_apres], [true, 3, 0, 0])
  })
  test('les disciplines psychiques ne sont pas offertes à un non-psychique', () => assert.equal(opt(r.options!.competences, 'telepathie'), undefined))
  test('pas de talent au niveau 3 (table : 2, 4, 6, 9)', () => assert.equal(r.options!.talents, null))
  test('trop peu de points : la raison dit le manque', () => {
    const g: Histoire = { ...h, niveaux: [{ niveau: 3, achats: [{ type: 'attribut', id: 'FOR' }] }] }
    const o = opt(calculer(g, CATALOGUE, null).options!.competences, 'pilotage')
    assert.equal(o.ok, false); assert.equal(o.raison, 'il faut 1 point, il en reste 0')
  })
  test('talents offerts aux niveaux de la table', () => {
    const g: Histoire = { ...h, creation: { ...h.creation!, instantane: { ...h.creation!.instantane, niveau: 1 } }, niveaux: [{ niveau: 2 }] }
    const t = calculer(g, CATALOGUE, null).options!.talents
    assert.ok(t.permis.some((x: any) => x.id === 'athlete'))
    assert.equal(t.choisi, null)
  })
  test('pas d\'options quand aucun niveau n\'est en cours', () => assert.equal(calculer({ ...h, niveaux: [] }, CATALOGUE, null).options, null))
  test('une option permise passe la même validation que son achat (offerte et refusée, impossible)', () => {
    for (const o of r.options!.attributs.filter((x: any) => x.ok)) {
      const g: Histoire = { ...h, niveaux: [{ niveau: 3, achats: [{ type: 'attribut', id: o.id }] }] }
      assert.deepEqual(calculer(g, CATALOGUE, null).erreurs.filter(x => !x.includes('PV maximum')), [], o.id)
    }
  })
})

describe('périmé et état de jeu', () => {
  test('perime : versions enregistrées différentes du catalogue ou des réglages', () => {
    assert.equal(calculer(HIST_1, CATALOGUE, { version: 3 }, { versions_enregistrees: { catalogue: 'essai-1', reglages: 3 } }).perime, false)
    assert.equal(calculer(HIST_1, CATALOGUE, { version: 3 }, { versions_enregistrees: { catalogue: 'essai-0', reglages: 3 } }).perime, true)
    assert.equal(calculer(HIST_1, CATALOGUE, { version: 4 }, { versions_enregistrees: { catalogue: 'essai-1', reglages: 3 } }).perime, true)
  })
  test('PV actuels bornés entre 0 et le maximum', () => {
    assert.equal(calculer(HIST_1, CATALOGUE, null, { pv_actuels: 3 }).fiche.pv.actuels, 3)
    assert.equal(calculer(HIST_1, CATALOGUE, null, { pv_actuels: 500 }).fiche.pv.actuels, 7)
    assert.equal(calculer(HIST_1, CATALOGUE, null, { pv_actuels: -5 }).fiche.pv.actuels, 0)
  })
  test('le calcul ne modifie pas son entrée', () => {
    const avant = JSON.stringify([HIST_3, CATALOGUE]); calculer(HIST_3, CATALOGUE, null); assert.equal(JSON.stringify([HIST_3, CATALOGUE]), avant)
  })
  test('deux calculs identiques rendent le même résultat', () => assert.deepEqual(calculer(HIST_3, CATALOGUE, null), calculer(HIST_3, CATALOGUE, null)))
})
