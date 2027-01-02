// The equipment actions and offers at the module (kanevas-personnages-equiper-module, B-181, AD-personnages-equiper-1 to 5),
// written from the fiche's exit criterion. Invented catalogue; every expected figure and sentence is written by hand.
import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  appliquerAction, calculer, offresEquipement, offresMods, resumerEquipement, GESTES_EQUIPEMENT,
  type Action, type Catalogue, type Entree, type Histoire, type Jeu,
} from './index.js'

const lu = JSON.parse(readFileSync(new URL('../exemples/catalogue-essai-personnages.json', import.meta.url), 'utf8'))
const { catalogue: _outil, version, ...natures } = lu
const CATALOGUE: Catalogue = { version, natures }
const objets = CATALOGUE.natures.equipement!

const avecObjets = (...plus: Entree[]): Catalogue => ({ ...CATALOGUE, natures: { ...CATALOGUE.natures, equipement: [...objets, ...plus] } })
const sansObjets = (...cles: string[]): Catalogue => ({ ...CATALOGUE, natures: { ...CATALOGUE.natures, equipement: objets.filter((o) => !cles.includes(o.cle)) } })
const e = (cle: string, donnees: Record<string, unknown>): Entree => ({ cle, nom: cle, donnees })

/** Marta Venn as the seed has her: Force 14 (ready 7, stowed 14), ready 6 / 7. */
const marta = (): Histoire => ({
  version: 1, identite: { nom: 'Marta' }, classe: 'lame',
  creation: {
    methode: 'import',
    instantane: { niveau: 1, attributs: { FOR: 14, DEX: 10, CON: 10, INT: 10, SAG: 10, CHA: 10 }, competences: {}, talents: [], techniques: [], pv_max: 8 },
  },
  niveaux: [],
  equipement: [
    { ligne: 1, id: 'pistolet-d-essai' }, { ligne: 2, id: 'lame-d-essai' }, { ligne: 3, id: 'cuirasse-d-essai' },
    { ligne: 4, id: 'targe-d-essai' }, { ligne: 5, id: 'grenade-d-essai', qte: 3 },
  ],
  ligne_suivante: 6,
})

const contexte = (credits: number, catalogue = CATALOGUE) => ({ catalogue, xp: 1000, libre: true, credits })
const ok = (h: Histoire, a: Action, credits = 0, catalogue = CATALOGUE) => {
  const r = appliquerAction(h, a, contexte(credits, catalogue))
  assert.ok('histoire' in r, `${a.geste} refused: ${'refus' in r ? r.refus.raison : ''}`)
  return r
}
const non = (h: Histoire, a: Action, credits = 0, catalogue = CATALOGUE) => {
  const r = appliquerAction(h, a, contexte(credits, catalogue))
  assert.ok('refus' in r, `${a.geste} accepted`)
  return r.refus
}
const raison = (h: Histoire, a: Action, credits = 0, catalogue = CATALOGUE) => non(h, a, credits, catalogue).raison
const lire = (h: Histoire, catalogue = CATALOGUE, jeu?: Jeu) => calculer({ ...h, xp: 1000, libre: true }, catalogue, null, jeu)
const ligneDe = (h: Histoire, n: number, catalogue = CATALOGUE, jeu?: Jeu) => lire(h, catalogue, jeu).fiche.equipement.find((l: any) => l.ligne === n)
const achat = (id: string, payer = true, qte?: number): Action => ({ geste: 'ajouter_objet', id, payer, ...(qte === undefined ? {} : { qte }) })
const HORS = "Ce choix n'existe pas dans le catalogue."

describe('acheter et ajouter', () => {
  test('acheter débite le prix × la quantité et ajoute la ligne suivante', () => {
    const r = ok(marta(), achat('grenade-d-essai', true, 3), 100)
    assert.equal(r.credits, 40)
    assert.deepEqual(r.histoire.equipement!.at(-1), { ligne: 6, id: 'grenade-d-essai', qte: 3 })
    assert.equal(r.histoire.equipement!.length, 6)
    assert.equal(r.histoire.ligne_suivante, 7)
    assert.equal(ok(marta(), achat('carabine-d-essai'), 300).credits, 0)
  })
  test('au-delà des crédits, le manque est dit', () => {
    assert.deepEqual(non(marta(), achat('carabine-d-essai'), 50), { code: 'credits_insuffisants', raison: 'Il vous manque 250 crédits.' })
    assert.equal(raison(marta(), achat('carabine-d-essai'), 299), 'Il vous manque 1 crédit.')
    // the price of one is covered, not the price of three
    assert.equal(raison(marta(), achat('grenade-d-essai', true, 3), 50), 'Il vous manque 10 crédits.')
  })
  test('un ajout gratuit ne débite rien, même sans prix', () => {
    assert.equal(ok(marta(), achat('carabine-d-essai', false), 50).credits, 50)
    assert.equal(ok(marta(), achat('besace', false), 0).credits, 0)
  })
  test('sans prix, paquetage, mod, inconnu : refusés avec leurs mots', () => {
    assert.deepEqual(non(marta(), achat('besace'), 1000), { code: 'sans_prix', raison: "Cet objet n'a pas de prix." })
    const kit = avecObjets(e('paquetage-d-essai', { categorie: 'paquetage', prix: 10 }))
    for (const payer of [true, false]) {
      assert.equal(raison(marta(), achat('paquetage-d-essai', payer), 1000, kit), HORS)
      assert.equal(raison(marta(), achat('visee-d-essai', payer), 1000), HORS)
      assert.equal(raison(marta(), achat('rien', payer), 1000), HORS)
      assert.equal(raison(marta(), achat('toString', payer), 1000), HORS)
    }
  })
  test('quantité de 1 à 999', () => {
    for (const qte of [0, 1000, -1, 1.5]) assert.deepEqual(non(marta(), achat('besace', false, qte)), { code: 'hors_bornes', raison: 'Entre 1 et 999.' }, `${qte}`)
    assert.equal(ok(marta(), achat('besace', false, 999)).histoire.equipement!.at(-1)!.qte, 999)
  })
  test('la 200e ligne passe, la 201e est refusée, payée ou non', () => {
    const plein = (n: number): Histoire => ({ ...marta(), equipement: Array.from({ length: n }, (_, i) => ({ ligne: i + 1, id: 'besace' })), ligne_suivante: n + 1 })
    assert.equal(ok(plein(199), achat('besace', false)).histoire.equipement!.length, 200)
    for (const payer of [true, false]) {
      assert.deepEqual(non(plein(200), achat('lame-d-essai', payer), 1000), { code: 'trop_de_lignes', raison: "Au plus 200 lignes d'équipement." })
    }
  })
  test('un numéro de ligne retiré n\'est jamais repris, même sans ligne_suivante écrite', () => {
    const { ligne_suivante: _n, ...sans } = marta()
    for (const depart of [marta(), sans as Histoire]) {
      const h = ok(depart, { geste: 'retirer_ligne', ligne: 5 }).histoire
      const apres = ok(h, achat('besace', false)).histoire
      assert.deepEqual(apres.equipement!.map((l) => l.ligne), [1, 2, 3, 4, 6])
    }
  })
  test('l\'histoire donnée n\'est pas modifiée', () => {
    const h = marta()
    ok(h, achat('besace', false))
    ok(h, { geste: 'changer_quantite', ligne: 5, qte: 6 })
    ok(h, { geste: 'ajouter_mod', ligne: 1, mod: 'visee-d-essai' })
    assert.deepEqual(h, marta())
  })
})

describe('quantité, nom, crédits, ligne', () => {
  test('quantité saisie, bornée', () => {
    assert.equal(ok(marta(), { geste: 'changer_quantite', ligne: 5, qte: 6 }).histoire.equipement![4]!.qte, 6)
    for (const qte of [0, 1000]) assert.equal(raison(marta(), { geste: 'changer_quantite', ligne: 5, qte }), 'Entre 1 et 999.')
    assert.deepEqual(ok(marta(), { geste: 'changer_quantite', ligne: 1, qte: 1 }).histoire, marta())
  })
  test('80 caractères passent, 81 non ; vide rend le nom du catalogue', () => {
    const long = 'a'.repeat(80)
    const h = ok(marta(), { geste: 'renommer_objet', ligne: 1, nom: long }).histoire
    assert.equal(h.equipement![0]!.nom, long)
    assert.deepEqual(non(marta(), { geste: 'renommer_objet', ligne: 1, nom: 'a'.repeat(81) }), { code: 'hors_bornes', raison: 'Au plus 80 caractères.' })
    assert.deepEqual([ligneDe(h, 1).nom, ligneDe(h, 1).nom_fiche, ligneDe(h, 1).nom_catalogue], [long, long, "Pistolet d'essai"])
    const vide = ok(h, { geste: 'renommer_objet', ligne: 1, nom: '  ' }).histoire
    assert.deepEqual(vide.equipement![0], { ligne: 1, id: 'pistolet-d-essai' })
    assert.deepEqual([ligneDe(vide, 1).nom, ligneDe(vide, 1).nom_fiche], ["Pistolet d'essai", null])
  })
  test('crédits de 0 à 10 000 000', () => {
    for (const credits of [0, 10_000_000]) assert.equal(ok(marta(), { geste: 'changer_credits', credits }, 10).credits, credits)
    for (const credits of [10_000_001, -1, 1.5]) {
      assert.deepEqual(non(marta(), { geste: 'changer_credits', credits }, 10), { code: 'hors_bornes', raison: 'Entre 0 et 10 000 000.' }, `${credits}`)
    }
  })
  test('une ligne qui n\'existe pas', () => {
    const gestes: Action[] = [
      { geste: 'retirer_ligne', ligne: 9 }, { geste: 'changer_quantite', ligne: 9, qte: 2 }, { geste: 'renommer_objet', ligne: 9, nom: 'x' },
      { geste: 'ajouter_mod', ligne: 9, mod: 'visee-d-essai' }, { geste: 'retirer_mod', ligne: 9, mod: 'visee-d-essai' },
    ]
    for (const g of gestes) assert.deepEqual(non(marta(), g), { code: 'ligne_inconnue', raison: "Cette ligne n'existe plus." }, g.geste)
  })
  test('une action de niveau rend les crédits reçus', () => assert.equal(ok(marta(), { geste: 'passer_niveau' }, 77).credits, 77))
})

const OBJETS_CIBLES = avecObjets(
  e('medikit', { categorie: 'materiel' }), e('munitions', { categorie: 'materiel', sans_mod: true }),
  ...['arme', 'arme_a_feu', 'armure', 'arme_ou_armure', 'appareil'].map((cible) => e(`mod-${cible}`, { categorie: 'mod', cible })),
)
const porteur = (id: string): Histoire => ({ ...marta(), equipement: [{ ligne: 1, id }], ligne_suivante: 2 })

describe('les mods', () => {
  const ACCEPTE: Record<string, string[]> = {
    'pistolet-d-essai': ['arme', 'arme_a_feu', 'arme_ou_armure'],
    'lame-d-essai': ['arme', 'arme_ou_armure'],
    'grenade-d-essai': ['arme', 'arme_ou_armure'],
    'cuirasse-d-essai': ['armure', 'arme_ou_armure'],
    'targe-d-essai': ['armure', 'arme_ou_armure'],
    medikit: ['appareil'],
    munitions: [],
    besace: [],
  }
  test('chaque cible accepte et refuse les objets qu\'elle dit', () => {
    for (const [objet, cibles] of Object.entries(ACCEPTE)) {
      for (const cible of ['arme', 'arme_a_feu', 'armure', 'arme_ou_armure', 'appareil']) {
        const r = appliquerAction(porteur(objet), { geste: 'ajouter_mod', ligne: 1, mod: `mod-${cible}` }, contexte(0, OBJETS_CIBLES))
        if (cibles.includes(cible)) assert.ok('histoire' in r, `${objet} / ${cible}`)
        else assert.deepEqual('refus' in r && r.refus, { code: 'mod_incompatible', raison: 'Ce mod ne va pas sur cet objet.' }, `${objet} / ${cible}`)
      }
    }
  })
  test('posé deux fois : refusé ; posé puis retiré : la même histoire ; aucun crédit ne bouge', () => {
    const pose = ok(marta(), { geste: 'ajouter_mod', ligne: 1, mod: 'visee-d-essai' }, 10)
    assert.equal(pose.credits, 10)
    assert.deepEqual(non(pose.histoire, { geste: 'ajouter_mod', ligne: 1, mod: 'visee-d-essai' }), { code: 'mod_deja_pose', raison: 'Ce mod est déjà installé.' })
    const retire = ok(pose.histoire, { geste: 'retirer_mod', ligne: 1, mod: 'visee-d-essai' }, 10)
    assert.deepEqual(retire.histoire, marta())
    assert.equal(retire.credits, 10)
  })
  test('un objet n\'est pas un mod', () => assert.equal(raison(marta(), { geste: 'ajouter_mod', ligne: 1, mod: 'besace' }), HORS))
  test('la visée ajoute 1 à l\'attaque, la doublure 1 à la classe d\'armure', () => {
    const attaque = (h: Histoire) => lire(h).fiche.armes.find((a: any) => a.nom === "Pistolet d'essai").toucher
    const visee = ok(marta(), { geste: 'ajouter_mod', ligne: 1, mod: 'visee-d-essai' }).histoire
    assert.equal(attaque(visee) - attaque(marta()), 1)
    const doublure = ok(marta(), { geste: 'ajouter_mod', ligne: 3, mod: 'doublure-d-essai' }).histoire
    assert.equal(lire(doublure).fiche.ca - lire(marta()).fiche.ca, 1)
  })
  test('un mod disparu ou masqué, tenu par la ligne, est dans les offres, coché, et se retire', () => {
    const h = ok(marta(), { geste: 'ajouter_mod', ligne: 1, mod: 'visee-d-essai' }).histoire
    const sans = sansObjets('visee-d-essai')
    // gone from the catalogue of the sheet itself
    const disparu = ligneDe(h, 1, sans)
    assert.deepEqual(disparu.mods, [{ cle: 'visee-d-essai', nom: 'visee-d-essai', resume: null, description: null, inconnu: true }])
    assert.deepEqual(offresMods(disparu, sans), [{ id: 'visee-d-essai', nom: 'visee-d-essai', resume: null, prix: null, installe: true }])
    // hidden: the sheet names it, the catalogue the browser reads does not hold it
    assert.deepEqual(offresMods(ligneDe(h, 1), sans), [{ id: 'visee-d-essai', nom: "Visée d'essai", resume: '+1 au toucher', prix: null, installe: true }])
    assert.deepEqual(ok(h, { geste: 'retirer_mod', ligne: 1, mod: 'visee-d-essai' }, 0, sans).histoire, marta())
    assert.deepEqual([lire(h, sans).problemes, ok(h, { geste: 'passer_niveau' }, 0, sans).histoire.niveaux!.length], [[], 1])
  })
})

describe('un objet disparu du catalogue', () => {
  const h = (): Histoire => ({
    ...marta(), equipement: [...marta().equipement!, { ligne: 6, id: 'relique', qte: 2, mods: ['visee-d-essai'] }], ligne_suivante: 7,
  })
  test('il reste dans la liste, sans poids', () => {
    const l = ligneDe(h(), 6)
    assert.deepEqual([l.cle, l.nom, l.nom_catalogue, l.qte, l.inconnu, l.enc, l.charges], ['relique', 'relique', null, 2, true, 0, null])
    assert.equal(lire(h()).fiche.enc.pret, 6)
    assert.deepEqual(offresMods(l, CATALOGUE).map((m) => [m.id, m.installe]), [['visee-d-essai', true]])
  })
  test('seuls les retraits sont acceptés', () => {
    const gestes: Action[] = [
      { geste: 'changer_quantite', ligne: 6, qte: 3 }, { geste: 'renommer_objet', ligne: 6, nom: 'x' }, { geste: 'ajouter_mod', ligne: 6, mod: 'visee-d-essai' },
    ]
    for (const g of gestes) assert.equal(raison(h(), g), "Cet objet n'est plus au catalogue.", g.geste)
    assert.deepEqual(ok(h(), { geste: 'retirer_ligne', ligne: 6 }).histoire.equipement, marta().equipement)
    assert.deepEqual(ok(h(), { geste: 'retirer_mod', ligne: 6, mod: 'visee-d-essai' }).histoire.equipement!.at(-1), { ligne: 6, id: 'relique', qte: 2 })
  })
  test('une action de niveau passe, problemes reste []', () => {
    assert.deepEqual(lire(h()).problemes, [])
    assert.equal(ok(h(), { geste: 'passer_niveau' }).histoire.niveaux!.length, 1)
  })
})

describe('un sac trop lourd', () => {
  // Ready limit 7: 11 ready is still heavily encumbered, 12 is past it.
  const charge = (n: number): Histoire => ({ ...marta(), equipement: [{ ligne: 1, id: 'besace', qte: n }], ligne_suivante: 2 })
  const tout: Jeu = { lignes: { '1': { etat: 'pret' } } }
  test('enc.trop seulement au-delà du plus lourd', () => {
    assert.equal(lire(charge(11), CATALOGUE, tout).fiche.enc.trop, undefined)
    assert.equal(lire(charge(12), CATALOGUE, tout).fiche.enc.trop, true)
  })
  test('ni refus d\'ajout, ni niveau bloqué, ni problème', () => {
    const lourd = charge(999)
    assert.equal(lire(lourd).fiche.enc.trop, true)
    assert.deepEqual(lire(lourd).problemes, [])
    ok(lourd, { geste: 'passer_niveau' })
    ok(lourd, achat('carabine-d-essai', false))
    ok(lourd, { geste: 'changer_quantite', ligne: 1, qte: 998 })
  })
})

describe('la raison d\'un objet rangé', () => {
  const h = () => ok(marta(), achat('carabine-d-essai'), 350).histoire
  test('« rangé : plus de place prête (6 / 7) » sur la carabine de Marta', () => {
    const l = ligneDe(h(), 6)
    assert.deepEqual([l.etat, l.raison_etat], ['range', 'rangé : plus de place prête (6 / 7)'])
    for (const n of [1, 2, 3, 4, 5]) assert.equal(ligneDe(h(), n).raison_etat, null, `${n}`)
  })
  test('rien une fois son état écrit', () => {
    for (const etat of ['pret', 'range', 'bord'] as const) {
      const l = ligneDe(h(), 6, CATALOGUE, { lignes: { '6': { etat } } })
      assert.deepEqual([l.etat, l.raison_etat], [etat, null])
    }
  })
})

// A level bought « Conduite », which the catalogue has since made psychic.
const achete = () => ok(ok(marta(), { geste: 'passer_niveau' }).histoire, { geste: 'acheter', type: 'competence', id: 'conduite' }).histoire
const CASSE: Catalogue = {
  ...CATALOGUE,
  natures: { ...CATALOGUE.natures, competences: CATALOGUE.natures.competences!.map((c) => (c.cle === 'conduite' ? { ...c, donnees: { psychique: true } } : c)) },
}
const ROMPU = "Le niveau 2 achète Conduite-0, qui n'est plus possible."
const GESTES_SUR_HISTOIRE: Action[] = [
  achat('besace', false), achat('carabine-d-essai'), { geste: 'retirer_ligne', ligne: 1 }, { geste: 'changer_quantite', ligne: 5, qte: 2 },
  { geste: 'renommer_objet', ligne: 1, nom: 'x' }, { geste: 'ajouter_mod', ligne: 1, mod: 'visee-d-essai' }, { geste: 'retirer_mod', ligne: 1, mod: 'visee-d-essai' },
]

describe('histoire rompue', () => {
  test('seuls les crédits s\'écrivent', () => {
    for (const g of GESTES_SUR_HISTOIRE) assert.deepEqual(non(achete(), g, 1000, CASSE), { code: 'action_refusee', raison: ROMPU }, g.geste)
    const r = ok(achete(), { geste: 'changer_credits', credits: 500 }, 10, CASSE)
    assert.deepEqual([r.credits, r.histoire], [500, achete()])
  })
  test('le niveau est toujours nommé avec un objet disparu dans le sac', () => {
    const h = achete()
    h.equipement = [...h.equipement!, { ligne: 6, id: 'relique' }]
    h.ligne_suivante = 7
    assert.deepEqual(lire(h, CASSE).problemes, [ROMPU])
    assert.equal(raison(h, { geste: 'retirer_ligne', ligne: 6 }, 0, CASSE), ROMPU)
  })
  test('sans progression au catalogue, les crédits aussi sont refusés', () => {
    const sans: Catalogue = { ...CATALOGUE, natures: { ...CATALOGUE.natures, progression: [] } }
    assert.equal(non(marta(), { geste: 'changer_credits', credits: 1 }, 0, sans).code, 'action_refusee')
  })
})

describe('l\'offre dit ce que l\'action répond, avec les mêmes mots', () => {
  const catalogue = avecObjets(e('paquetage-d-essai', { categorie: 'paquetage', prix: 1 }), e('relique-a-texte', { categorie: 'divers', prix: '5/50' }))
  const plein: Histoire = { ...marta(), equipement: Array.from({ length: 200 }, (_, i) => ({ ligne: i + 1, id: 'besace' })), ligne_suivante: 201 }

  test('pour chaque objet, dans chaque situation', () => {
    const situations: [Histoire, number, Catalogue, string | null][] = [
      [marta(), 0, catalogue, null], [marta(), 20, catalogue, null], [marta(), 300, catalogue, null], [plein, 10_000, catalogue, null],
      [achete(), 1000, { ...CASSE, natures: { ...CASSE.natures, equipement: catalogue.natures.equipement! } }, ROMPU],
    ]
    for (const [h, credits, cat, probleme] of situations) {
      const offres = offresEquipement({ credits, lignes: lire(h, cat).fiche.equipement, probleme }, cat)
      assert.deepEqual(offres.map((o) => o.id).sort(), [
        'besace', 'carabine-d-essai', 'cuirasse-d-essai', 'grenade-d-essai', 'lame-d-essai', 'pistolet-d-essai', 'relique-a-texte', 'targe-d-essai',
      ])
      for (const o of offres) {
        for (const [verdict, payer] of [[o.ajouter, false], [o.acheter, true]] as const) {
          if (verdict === null) { assert.ok(['besace', 'relique-a-texte'].includes(o.id)); continue }
          const r = appliquerAction(h, achat(o.id, payer), contexte(credits, cat))
          assert.deepEqual(verdict, 'refus' in r ? { ok: false, raison: r.refus.raison } : { ok: true }, `${o.id} ${payer} ${credits}`)
        }
      }
    }
  })
  test('genres, prix et texte de prix', () => {
    const o = new Map(offresEquipement({ credits: 0, lignes: [], probleme: null }, catalogue).map((x) => [x.id, x]))
    assert.deepEqual(['carabine-d-essai', 'targe-d-essai', 'besace'].map((id) => o.get(id)!.genre), ['arme', 'armure', 'objet'])
    assert.deepEqual([o.get('carabine-d-essai')!.prix, o.get('carabine-d-essai')!.prix_texte], [300, null])
    assert.deepEqual([o.get('relique-a-texte')!.prix, o.get('relique-a-texte')!.prix_texte, o.get('relique-a-texte')!.acheter], [null, '5/50', null])
  })
  test('pour chaque mod, sur chaque ligne', () => {
    const objetsPortes = ['pistolet-d-essai', 'lame-d-essai', 'cuirasse-d-essai', 'targe-d-essai', 'grenade-d-essai', 'besace', 'medikit', 'munitions']
    const mods = OBJETS_CIBLES.natures.equipement!.filter((o) => o.donnees!.categorie === 'mod').map((o) => o.cle)
    assert.equal(mods.length, 7)
    for (const objet of objetsPortes) {
      const h: Histoire = { ...porteur(objet) }
      h.equipement = [{ ligne: 1, id: objet, mods: ['mod-arme'] }]
      const offres = new Map(offresMods(ligneDe(h, 1, OBJETS_CIBLES), OBJETS_CIBLES).map((m) => [m.id, m]))
      for (const mod of mods) {
        const r = appliquerAction(h, { geste: 'ajouter_mod', ligne: 1, mod }, contexte(0, OBJETS_CIBLES))
        const offre = offres.get(mod)
        if (offre && !offre.installe) assert.ok('histoire' in r, `${objet} ${mod}`)
        else assert.equal('refus' in r && r.refus.raison, offre ? 'Ce mod est déjà installé.' : 'Ce mod ne va pas sur cet objet.', `${objet} ${mod}`)
      }
    }
  })
})

describe('les mots du journal', () => {
  const dire = (h: Histoire, action: Action & { geste: keyof typeof GESTES_EQUIPEMENT }, credits = 0) => {
    const r = ok(h, action, credits)
    return resumerEquipement(action.geste, { histoire: h, credits }, { histoire: r.histoire, credits: r.credits }, CATALOGUE)
  }
  test('chaque geste a sa phrase', () => {
    const mod = ok(marta(), { geste: 'ajouter_mod', ligne: 1, mod: 'visee-d-essai' }).histoire
    const nomme = ok(marta(), { geste: 'renommer_objet', ligne: 1, nom: 'Vieux compagnon' }).histoire
    assert.equal(dire(marta(), { geste: 'ajouter_objet', id: 'carabine-d-essai', payer: true }, 350), "Objet acheté : Carabine d'essai (−300 cr)")
    assert.equal(dire(marta(), { geste: 'ajouter_objet', id: 'carabine-d-essai', payer: false, qte: 2 }), "Objet ajouté : Carabine d'essai ×2")
    assert.equal(dire(marta(), { geste: 'retirer_ligne', ligne: 5 }), "Objet retiré : Grenade d'essai ×3")
    assert.equal(dire(marta(), { geste: 'changer_quantite', ligne: 5, qte: 6 }), "Quantité : Grenade d'essai 3 → 6")
    assert.equal(dire(marta(), { geste: 'renommer_objet', ligne: 1, nom: 'Vieux compagnon' }), "Objet renommé : Pistolet d'essai → Vieux compagnon")
    assert.equal(dire(nomme, { geste: 'renommer_objet', ligne: 1, nom: '' }), "Objet renommé : Vieux compagnon → Pistolet d'essai")
    assert.equal(dire(marta(), { geste: 'ajouter_mod', ligne: 1, mod: 'visee-d-essai' }), "Mod installé : Visée d'essai sur Pistolet d'essai")
    assert.equal(dire(mod, { geste: 'retirer_mod', ligne: 1, mod: 'visee-d-essai' }), "Mod retiré : Visée d'essai sur Pistolet d'essai")
    assert.equal(dire(marta(), { geste: 'changer_credits', credits: 50 }, 350), 'Crédits : 350 → 50')
  })
  test('le geste seul, valeur d\'avant purgée', () => {
    assert.deepEqual(GESTES_EQUIPEMENT, {
      ajouter_objet: 'Objet ajouté', retirer_ligne: 'Objet retiré', changer_quantite: 'Quantité changée', renommer_objet: 'Objet renommé',
      ajouter_mod: 'Mod installé', retirer_mod: 'Mod retiré', changer_credits: 'Crédits changés',
    })
  })
})

describe('l’état par défaut se décide dans l’ordre des lignes (AD-personnages-equiper-4)', () => {
  test('la carabine, dernière ligne, mise « prêt » : les grenades plus haut restent prêtes, la charge passe à 8 / 7', () => {
    const h = ok(marta(), achat('carabine-d-essai', false)).histoire
    const r = lire(h, CATALOGUE, { lignes: { '6': { etat: 'pret' } } })
    assert.deepEqual(r.fiche.equipement.map((l: any) => [l.ligne, l.etat, l.raison_etat ?? null]),
      [[1, 'pret', null], [2, 'pret', null], [3, 'pret', null], [4, 'pret', null], [5, 'pret', null], [6, 'pret', null]])
    assert.equal(r.fiche.enc.pret, 8)
  })
})
