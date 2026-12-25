// kanevas-personnages-jouer-ecran (E-45 in play, « Effort », « Charges », « Journal »): the pure gestures, written from docs/ecrans.md.
// Hand-written sheet: 24 hit points, strain 6, Effort 3, one object with 8 charges (line 4).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { appliquer, changementsJeu, chargesDe, effortDe, motsJeu, pointsEffort, pvDe } from './gestes-jeu.ts';
import type { FichePersonnage, Jeu } from './types.ts';

const fiche = {
  pv: { max: 24, actuels: 24 }, tension: { max: 6, actuelle: 0 }, effort: { max: 3, libres: 3, engage: { scene: 0, jour: 0 } },
  equipement: [{ ligne: 4, nom: 'Fusil', qte: 1, etat: 'pret', enc: 1, charges: { max: 8, restantes: 8 }, mods: [], resume: null, description: null }],
} as unknown as FichePersonnage;
const objet = fiche.equipement[0]!;

describe('Effort : jetons, « + scène », « + jour », « Fin de scène », « Après une nuit »', () => {
  it('« + scène » puis « Fin de scène » : le jeton passe de clair à vide', () => {
    let j: Jeu = appliquer(fiche, {}, { k: 'effort_scene' });
    assert.deepEqual(pointsEffort(fiche, j), ['demi', 'vide', 'vide']);
    j = appliquer(fiche, j, { k: 'fin_de_scene' });
    assert.deepEqual(pointsEffort(fiche, j), ['vide', 'vide', 'vide']);
    assert.deepEqual(j, {}, 'état par défaut : rien gardé');
  });
  it('« + jour » : un jeton plein, placé avant ceux de la scène ; « Fin de scène » le garde', () => {
    let j = appliquer(fiche, {}, { k: 'effort_scene' });
    j = appliquer(fiche, j, { k: 'effort_jour' });
    assert.deepEqual(pointsEffort(fiche, j), ['plein', 'demi', 'vide']);
    j = appliquer(fiche, j, { k: 'fin_de_scene' });
    assert.deepEqual(pointsEffort(fiche, j), ['plein', 'vide', 'vide']);
    assert.deepEqual(appliquer(fiche, j, { k: 'apres_une_nuit' }), {});
  });
  it('plus aucun point libre : « + scène » et « + jour » ne dépassent pas le maximum', () => {
    let j: Jeu = {};
    for (let i = 0; i < 5; i++) j = appliquer(fiche, j, { k: i % 2 ? 'effort_jour' : 'effort_scene' });
    assert.equal(effortDe(fiche, j).libres, 0);
    assert.equal(effortDe(fiche, j).scene + effortDe(fiche, j).jour, 3);
  });
  it('toucher un jeton engagé le libère : plein = jour, clair = scène', () => {
    const j: Jeu = { effort_engage: { scene: 1, jour: 1 } };
    assert.deepEqual(appliquer(fiche, j, { k: 'effort_point', etat: 'plein' }).effort_engage, { scene: 1 });
    assert.deepEqual(appliquer(fiche, j, { k: 'effort_point', etat: 'demi' }).effort_engage, { jour: 1 });
  });
});

describe('Charges : utiliser, rendre, recharger', () => {
  it('une charge utilisée : 7 / 8 ; « recharger » : 8 / 8 et rien gardé', () => {
    const j = appliquer(fiche, {}, { k: 'charge', ligne: 4, restantes: 7 });
    assert.equal(chargesDe(objet, j), 7);
    assert.deepEqual(j.lignes, { '4': { charges_restantes: 7 } });
    const plein = appliquer(fiche, j, { k: 'charge', ligne: 4, restantes: 8 });
    assert.equal(chargesDe(objet, plein), 8);
    assert.deepEqual(plein, {});
  });
  it('bornes : jamais sous 0 ni au-dessus du maximum ; une ligne inconnue est écartée', () => {
    assert.equal(chargesDe(objet, appliquer(fiche, {}, { k: 'charge', ligne: 4, restantes: -3 })), 0);
    assert.equal(chargesDe(objet, appliquer(fiche, {}, { k: 'charge', ligne: 4, restantes: 99 })), 8);
    assert.deepEqual(appliquer(fiche, {}, { k: 'charge', ligne: 77, restantes: 1 }), {});
  });
  it('un geste de charge garde l\'état d\'un autre objet et les PV', () => {
    const avant: Jeu = { pv_actuels: 5, lignes: { '4': { etat: 'range' } } };
    const j = appliquer(fiche, avant, { k: 'charge', ligne: 4, restantes: 6 });
    assert.equal(j.pv_actuels, 5);
    assert.deepEqual(j.lignes, { '4': { etat: 'range', charges_restantes: 6 } });
  });
});

describe('PV et tension : bornés, l\'état de départ n\'est pas gardé', () => {
  it('PV par défaut = maximum ; 18 est gardé ; revenir au maximum ne garde rien', () => {
    assert.equal(pvDe(fiche, {}), 24);
    const j = appliquer(fiche, {}, { k: 'pv', valeur: 18 });
    assert.equal(pvDe(fiche, j), 18);
    assert.deepEqual(appliquer(fiche, j, { k: 'pv', valeur: 24 }), {});
  });
  it('PV hors 0..max ramenés dans les bornes ; tension au-delà du maximum plafonnée', () => {
    assert.equal(appliquer(fiche, {}, { k: 'pv', valeur: -4 }).pv_actuels, 0);
    assert.equal(pvDe(fiche, appliquer(fiche, {}, { k: 'pv', valeur: 30 })), 24);
    assert.equal(appliquer(fiche, {}, { k: 'tension', valeur: 9 }).tension, 6);
  });
});

describe('Journal : les lignes jeu dites en mots, avant → après', () => {
  it('PV 24 → 18 : « Points de vie changés »', () => {
    const c = changementsJeu(fiche, {}, { pv_actuels: 18 });
    assert.deepEqual(c, [{ mot: 'Points de vie changés', avant: '24', apres: '18' }]);
  });
  it('deux clés dans une écriture : mots joints par « · », chacun une fois', () => {
    const c = changementsJeu(fiche, {}, { tension: 2, effort_engage: { scene: 1 }, lignes: { '4': { charges_restantes: 7 } } });
    assert.equal(motsJeu(c), 'Tension système changée · Effort changé · Charges changées');
    assert.equal(c.find((x) => x.mot === 'Charges changées')?.avant, '8');
    assert.equal(c.find((x) => x.mot === 'Charges changées')?.apres, '7');
    assert.equal(motsJeu([{ mot: 'a' }, { mot: 'a' }]), 'a');
  });
  it('rien de changé : aucune ligne de mots', () => {
    assert.deepEqual(changementsJeu(fiche, { pv_actuels: 5 }, { pv_actuels: 5 }), []);
  });
});
