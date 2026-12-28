import assert from 'node:assert/strict'
import { test } from 'node:test'

import { profilCombat, traitsLus } from './profil-combat.js'
import { calculer, type CoqueResolue, type ElementResolu, type LigneResolue, type NatureVaisseau } from './vaisseau.js'

// Coques et équipements inventés ; les valeurs attendues sont écrites à la main.
const COQUE = { cle: 'cotre', nom: 'Cotre', classe: 2, cout: 1000, pv: 20, ca: 13, armure: 4, vitesse: 3, puissance: 40, masse: 40, emports: 6,
  facteur_cout: 1, facteur_puissance: 1, facteur_masse: 1 } as unknown as CoqueResolue
const ligne = (nature: NatureVaisseau, cle: string, nom: string, quantite = 1, plus: Record<string, unknown> = {}): LigneResolue => ({
  nature, cle, nom, quantite,
  element: { cout: 10, puissance: 1, masse: 1, x_cout: false, x_puissance: false, x_masse: false, pv: 0, ca: 0, limite: 0,
    ...(nature === 'armes' ? { emport: 1, munitions: 0, cout_munition: 0 } : {}), ...plus } as unknown as ElementResolu,
})
const MOTEUR = ligne('moteurs', 'moteur-2', 'Moteur 2', 1, { niveau: 2 })
const profil = (lignes: LigneResolue[], coque = COQUE) => profilCombat(calculer(coque, lignes), lignes, coque)

test('les chiffres de coque sont ceux du calcul de la conception', () => {
  const p = profil([MOTEUR, ligne('defenses', 'blindage', 'Blindage', 1, { pv: 5, ca: 1 })])
  assert.deepEqual([p.classe, p.pv, p.ca, p.armure, p.vitesse, p.rangMoteur], [2, 25, 14, 4, 3, 2])
  assert.deepEqual(p.systemes, [{ cle: 'blindage', nom: 'Blindage' }], 'ni moteur ni arme parmi les systèmes')
  assert.deepEqual(p.alertes, [])
})

test('deux armes identiques sont deux armes, avec dégâts, perforant et traits', () => {
  const p = profil([MOTEUR, ligne('armes', 'batterie', 'Batterie', 2, { degats: '2d6', perforation: 10, qualites: 'Flak, Encombrant, Tir lent' })])
  const une = { cle: 'batterie', nom: 'Batterie', degats: '2d6', perforant: 10, traits: ['flak', 'peu_maniable', 'Tir lent'] }
  assert.deepEqual(p.armes, [une, une])
})

test('un aménagement en plusieurs exemplaires reste un système, qui dit combien', () => {
  assert.deepEqual(profil([MOTEUR, ligne('amenagements', 'soute', 'Soute', 3)]).systemes, [{ cle: 'soute', nom: 'Soute ×3' }])
})

test('sans moteur de saut le rang vaut 0', () => {
  assert.equal(profil([]).rangMoteur, 0)
})

test('une arme retirée du catalogue est signalée et ne se joue pas', () => {
  const lignes = [MOTEUR, ligne('armes', 'batterie', 'Batterie', 1, { degats: '2d6' })]
  const p = profilCombat(calculer(COQUE, lignes), [MOTEUR, null], COQUE)
  assert.deepEqual([p.armes, p.alertes], [[], [{ code: 'arme_retiree', cle: 'batterie' }]])
  assert.equal(p.rangMoteur, 2, 'le rang ne dépend pas de l’arme')
})

test('un moteur ou une coque retirés : rang inconnu, jamais inventé', () => {
  const r = calculer(COQUE, [MOTEUR])
  assert.deepEqual(profilCombat(r, [null], COQUE).alertes, [{ code: 'rang_moteur_inconnu', cle: 'moteur-2' }])
  const sansCoque = profilCombat(r, [MOTEUR], null)
  assert.deepEqual([sansCoque.rangMoteur, sansCoque.pv, sansCoque.alertes], [null, 20, [{ code: 'rang_moteur_inconnu', cle: 'cotre' }]])
})

test('une arme sans dégâts au catalogue est gardée et signalée', () => {
  const p = profil([MOTEUR, ligne('armes', 'sonde', 'Sonde')])
  assert.deepEqual([p.armes[0]!.degats, p.armes[0]!.perforant, p.alertes], ['', 0, [{ code: 'arme_sans_degats', cle: 'sonde' }]])
})

test('un résultat d’avant la vitesse et l’armure se lit sans elles', () => {
  const { vitesse: _v, armure: _a, ...ancien } = calculer(COQUE, [MOTEUR])
  const p = profilCombat(ancien, [MOTEUR], COQUE)
  assert.deepEqual([p.vitesse, p.armure], [null, 0])
})

test('les traits connus deviennent des codes, les autres restent écrits, aucun deux fois', () => {
  assert.deepEqual(traitsLus(['FLAK', ' flak ', 'Peu maniable', 'nuage', 'chauffe', '']), ['flak', 'peu_maniable', 'nuage', 'chauffe'])
})
