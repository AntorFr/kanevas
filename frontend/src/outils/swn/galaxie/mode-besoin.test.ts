// kanevas-carte-rendu-modes-logique: the mode, its per-browser memory and the controller, read from the criterion (AD-modes-1, B-121).
// Expected values are written by hand; the controller plays against a hand-written fake env, no browser.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { ecrireModeAdresse, modeDeLAdresse, modeInitial, modesDe } from './mode.ts';
import { ecrireMemoire, lireMemoire } from './memoire.ts';
import { creerMode, type EnvMode } from './useMode.ts';

const DEFAUT = { mode: 'consulter', noms: true, orbites: true, heures: true, zones: 'defaut' };
const CJ = ['consulter', 'voyage'] as const;

interface Faux { env: EnvMode; search: string; remplacements: string[]; magasin: Map<string, string>; ecritures: number }
function faux(search = '', init: Record<string, string> = {}, opts: { leve?: boolean; sansStockage?: boolean } = {}): Faux {
  const f: Faux = { search, remplacements: [], magasin: new Map(Object.entries(init)), ecritures: 0, env: null as unknown as EnvMode };
  f.env = {
    adresse: () => f.search,
    remplacerAdresse: (s) => { f.search = s; f.remplacements.push(s); },
    stockage: () => {
      if (opts.sansStockage) return null;
      return {
        getItem: (k: string) => { if (opts.leve) throw new Error('refused'); return f.magasin.get(k) ?? null; },
        setItem: (k: string, v: string) => { if (opts.leve) throw new Error('quota'); f.ecritures++; f.magasin.set(k, v); },
      };
    },
  };
  return f;
}

describe('modesDe', () => {
  test('un MJ hors mode joueur a les trois', () => assert.deepEqual(modesDe('mj', false), ['consulter', 'voyage', 'edition']));
  test('un MJ en mode joueur n’a pas l’édition', () => assert.deepEqual(modesDe('mj', true), ['consulter', 'voyage']));
  test('un joueur n’a pas l’édition', () => assert.deepEqual(modesDe('joueur', false), ['consulter', 'voyage']));
  test('sans rôle, pas d’édition', () => assert.deepEqual(modesDe(null, false), ['consulter', 'voyage']));
});

describe('modeDeLAdresse', () => {
  test('un mode offert', () => assert.equal(modeDeLAdresse('?mode=voyage', [...CJ]), 'voyage'));
  test('un mode non offert → consulter', () => assert.equal(modeDeLAdresse('?mode=edition', [...CJ]), 'consulter'));
  test('valeur inconnue → consulter', () => assert.equal(modeDeLAdresse('?mode=zzz', [...CJ]), 'consulter'));
  test('absence → consulter', () => assert.equal(modeDeLAdresse('', [...CJ]), 'consulter'));
  test('valeur vide → consulter', () => assert.equal(modeDeLAdresse('?mode=', [...CJ]), 'consulter'));
});

describe('modeInitial', () => {
  test('adresse absente : la mémoire', () => assert.equal(modeInitial('', 'voyage', [...CJ]), 'voyage'));
  test('l’adresse gagne sur la mémoire', () => assert.equal(modeInitial('?mode=consulter', 'voyage', [...CJ]), 'consulter'));
  test('mémoire non offerte → consulter', () => assert.equal(modeInitial('', 'edition', [...CJ]), 'consulter'));
  test('adresse non offerte, mémoire offerte : consulter (l’adresse présente décide)', () => assert.equal(modeInitial('?mode=edition', 'voyage', [...CJ]), 'consulter'));
  test('ni adresse ni mémoire', () => assert.equal(modeInitial('', null, [...CJ]), 'consulter'));
  test('un MJ retrouve l’édition mémorisée', () => assert.equal(modeInitial('', 'edition', ['consulter', 'voyage', 'edition']), 'edition'));
});

describe('ecrireModeAdresse', () => {
  test('consulter ne s’écrit jamais', () => assert.equal(ecrireModeAdresse('?mode=voyage', 'consulter'), ''));
  test('voyage s’écrit', () => assert.equal(ecrireModeAdresse('', 'voyage'), '?mode=voyage'));
  test('les autres paramètres restent', () => assert.equal(ecrireModeAdresse('?a=1&mode=voyage&b=2', 'edition'), '?a=1&mode=edition&b=2'));
  test('consulter garde les autres paramètres', () => assert.equal(ecrireModeAdresse('?a=1&mode=voyage', 'consulter'), '?a=1'));
});

describe('mémoire', () => {
  test('null, illisible, partiel, inconnu → défauts', () => {
    assert.deepEqual(lireMemoire(null), DEFAUT);
    assert.deepEqual(lireMemoire('pas du json'), DEFAUT);
    assert.deepEqual(lireMemoire(''), DEFAUT);
    assert.deepEqual(lireMemoire('null'), DEFAUT);
    assert.deepEqual(lireMemoire('[]'), DEFAUT);
    assert.deepEqual(lireMemoire('{"mode":"voyage"}'), DEFAUT);
    assert.deepEqual(lireMemoire('{"mode":"zzz","noms":false,"orbites":false,"heures":false,"zones":"toutes"}'), DEFAUT);
    assert.deepEqual(lireMemoire('{"mode":"voyage","noms":false,"orbites":false,"heures":false,"zones":"zzz"}'), DEFAUT);
    assert.deepEqual(lireMemoire('{"mode":"voyage","noms":"non","orbites":false,"heures":false,"zones":"toutes"}'), DEFAUT);
  });
  test('un état valide fait l’aller-retour', () => {
    const e = { mode: 'voyage', noms: false, orbites: true, heures: false, zones: 'toutes' } as const;
    assert.deepEqual(lireMemoire(ecrireMemoire(e)), e);
    const f = { mode: 'edition', noms: true, orbites: false, heures: true, zones: 'aucune' } as const;
    assert.deepEqual(lireMemoire(ecrireMemoire(f)), f);
  });
  test('deux lectures ne partagent pas l’objet des défauts', () => {
    const a = lireMemoire(null); a.noms = false;
    assert.equal(lireMemoire(null).noms, true);
  });
});

describe('creerMode', () => {
  test('départ : la mémoire du navigateur, l’adresse suit', () => {
    const f = faux('', { 'kanevas.carte': ecrireMemoire({ mode: 'voyage', noms: false, orbites: true, heures: true, zones: 'toutes' }) });
    const c = creerMode(f.env, 'joueur', false);
    assert.equal(c.etat().mode, 'voyage');
    assert.equal(c.etat().noms, false);
    assert.equal(f.search, '?mode=voyage');
  });
  test('l’adresse gagne sur la mémoire', () => {
    const f = faux('?mode=consulter', { 'kanevas.carte': ecrireMemoire({ ...DEFAUT, mode: 'voyage' } as never) });
    assert.equal(creerMode(f.env, 'joueur', false).etat().mode, 'consulter');
  });
  test('un stockage qui lève laisse le choix à la page', () => {
    const f = faux('', {}, { leve: true });
    const c = creerMode(f.env, 'mj', false);
    assert.deepEqual({ ...c.etat(), modes: undefined }, { ...DEFAUT, modes: undefined });
    c.choisirMode('voyage');
    assert.equal(c.etat().mode, 'voyage');
    c.choisir({ noms: false });
    assert.equal(c.etat().noms, false);
    assert.equal(f.search, '?mode=voyage');
  });
  test('sans stockage du tout', () => {
    const c = creerMode(faux('', {}, { sansStockage: true }).env, 'mj', false);
    c.choisirMode('edition');
    assert.equal(c.etat().mode, 'edition');
  });
  test('changer de mode : aucune entrée d’historique, seulement replaceState, les autres paramètres gardés', () => {
    const f = faux('?a=1');
    const c = creerMode(f.env, 'mj', false);
    c.choisirMode('voyage');
    assert.equal(f.search, '?a=1&mode=voyage');
    c.choisirMode('consulter');
    assert.equal(f.search, '?a=1');
    assert.deepEqual(f.remplacements, ['?a=1&mode=voyage', '?a=1']);
  });
  test('le choix est mémorisé', () => {
    const f = faux();
    const c = creerMode(f.env, 'mj', false);
    c.choisirMode('edition');
    c.choisir({ zones: 'aucune', heures: false });
    assert.deepEqual(lireMemoire(f.magasin.get('kanevas.carte')), { mode: 'edition', noms: true, orbites: true, heures: false, zones: 'aucune' });
  });
  test('un mode non offert est ignoré', () => {
    const f = faux();
    const c = creerMode(f.env, 'joueur', false);
    c.choisirMode('edition');
    assert.equal(c.etat().mode, 'consulter');
    assert.equal(f.search, '');
    assert.equal(f.ecritures, 0);
  });
  test('basculer le mode joueur d’un MJ en édition rend consulter, l’adresse suit sans rechargement', () => {
    const f = faux('?mode=edition&a=1');
    const c = creerMode(f.env, 'mj', false);
    assert.equal(c.etat().mode, 'edition');
    let appels = 0; c.abonner(() => { appels++; });
    c.majRole('mj', true);
    assert.equal(c.etat().mode, 'consulter');
    assert.deepEqual(c.etat().modes, ['consulter', 'voyage']);
    assert.equal(f.search, '?a=1');
    assert.ok(appels >= 1);
  });
  test('le repli forcé ne détruit pas la mémoire : le choix du MJ revient quand le mode joueur s’éteint', () => {
    const f = faux();
    const c = creerMode(f.env, 'mj', false);
    c.choisirMode('edition');
    c.majRole('mj', true);
    assert.equal(lireMemoire(f.magasin.get('kanevas.carte')).mode, 'edition');
    const c2 = creerMode(faux('', Object.fromEntries(f.magasin)).env, 'mj', false);
    assert.equal(c2.etat().mode, 'edition');
  });
  test('un mode toujours offert reste au changement de rôle', () => {
    const f = faux('?mode=voyage');
    const c = creerMode(f.env, 'mj', false);
    c.majRole('mj', true);
    assert.equal(c.etat().mode, 'voyage');
    assert.equal(f.search, '?mode=voyage');
  });
  test('une adresse en édition pour un joueur est nettoyée', () => {
    const f = faux('?mode=edition');
    const c = creerMode(f.env, 'joueur', false);
    assert.equal(c.etat().mode, 'consulter');
    assert.equal(f.search, '');
  });
  test('se désabonner', () => {
    const c = creerMode(faux().env, 'mj', false);
    let n = 0; const off = c.abonner(() => { n++; });
    c.choisirMode('voyage'); off(); c.choisirMode('consulter');
    assert.equal(n, 1);
  });
});

describe('frontières', () => {
  test('mode.ts et memoire.ts n’importent pas React', async () => {
    const { readFileSync } = await import('node:fs');
    for (const f of ['mode.ts', 'memoire.ts']) assert.doesNotMatch(readFileSync(new URL(`./${f}`, import.meta.url), 'utf8'), /from 'react/);
  });
});
