// kanevas-carte-rendu-modes-voyage: the browser twin `porteeDuSaut` gives the line « Portée d'un saut » and only that line;
// it must say what `portee` of the server's rule says. Expected values are literal.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { porteeDuSaut } from './portee-saut.js'
import { portee, plusCourtChemin } from '../../../../../src/outils/swn/regles/chemin.js'

test('portée d’un saut : 10 à moteur 1, 15 à moteur 2, 5 × (moteur + 1) jusqu’à 6', () => {
  assert.equal(porteeDuSaut(1), 10)
  assert.equal(porteeDuSaut(2), 15)
  assert.deepEqual([1, 2, 3, 4, 5, 6].map((m) => porteeDuSaut(m)), [10, 15, 20, 25, 30, 35])
})

test('la jumelle du navigateur et la règle du serveur disent la même portée, moteurs 1 à 6, portée de saut réglée ou non', () => {
  for (const reglee of [undefined, 1, 5, 6, 7.5]) {
    for (let m = 1; m <= 6; m++) assert.equal(porteeDuSaut(m, reglee), portee(m, reglee), `moteur ${m}, portée ${reglee}`)
  }
  assert.equal(porteeDuSaut(1, 6), 12)
  assert.equal(porteeDuSaut(3, 2), 8)
})

test('le serveur accepte un saut de 10 cases à moteur 1 et refuse 11 : la portée affichée est la limite réelle', () => {
  const route = (longueur: number) => [{ a: 'x', b: 'y', longueur }]
  assert.equal(plusCourtChemin(route(porteeDuSaut(1)), 'x', 'y', 1).trouve, true)
  assert.equal(plusCourtChemin(route(porteeDuSaut(1) + 1), 'x', 'y', 1).trouve, false)
  assert.equal(plusCourtChemin(route(porteeDuSaut(2)), 'x', 'y', 2).trouve, true)
  assert.equal(plusCourtChemin(route(porteeDuSaut(2) + 1), 'x', 'y', 2).trouve, false)
})
