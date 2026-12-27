// Full screen (AD-pleinecran-1), reviewer's tests: pure states and sizes on literals, the controller with a hand-written `env`.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { HAUTEUR_PAGE_MIN, apresRefus, apresSortieNative, basculer, hauteurPage } from './plein-ecran.ts';
import { CLASSE_FENETRE, CLASSE_VERROU, creerPleinEcran, type EnvPleinEcran } from './usePleinEcran.ts';
import { ROUE_GALAXIE, ZOOM_CENTRAGE, ZOOM_GALAXIE_MAX } from '../outils/swn/galaxie/ciel-galaxie.ts';
import { U } from '../outils/swn/galaxie/carte-geometrie.ts';
import { U_REF, ZOOM_REF_MAX, ZOOM_REF_MIN, ajusteReference } from '../outils/swn/galaxie/ciel-systeme.ts';

describe('plein écran pur', () => {
  it('basculer', () => {
    assert.equal(basculer('page', true), 'natif');
    assert.equal(basculer('page', false), 'fenetre');
    for (const e of ['natif', 'fenetre'] as const) for (const a of [true, false]) assert.equal(basculer(e, a), 'page');
  });
  it('apresRefus et apresSortieNative', () => {
    assert.equal(apresRefus('natif'), 'fenetre');
    assert.equal(apresRefus('page'), 'page');
    assert.equal(apresRefus('fenetre'), 'fenetre');
    assert.equal(apresSortieNative('natif'), 'page');
    assert.equal(apresSortieNative('fenetre'), 'fenetre');
    assert.equal(apresSortieNative('page'), 'page');
  });
  it('hauteurPage', () => {
    assert.equal(HAUTEUR_PAGE_MIN, 320);
    assert.equal(hauteurPage(900, 120), 780);
    assert.equal(hauteurPage(400, 300), 320);
    assert.equal(hauteurPage(440, 120), 320);
    assert.equal(hauteurPage(0, 0), 320);
  });
});

describe('bornes de zoom', () => {
  it('galaxie : la borne haute, la molette et le zoom d’une recherche de la référence (carte-allure)', () => {
    assert.equal(ZOOM_GALAXIE_MAX, 3);
    assert.equal(ROUE_GALAXIE, 0.0015);
    assert.equal(ZOOM_CENTRAGE, 0.8);
  });
  it('carte d’un système : le cadrage et les bornes de la référence (carte-allure)', () => {
    // Transition 4: R = rayonOrbite(5,05) = 5,55 U ; 1440 × 900: min(1440 / (2R + 160 × U / 260), (900 − 150) / 2R).
    const R = 5.55 * U;
    assert.equal(ajusteReference(4, 1440, 900), Math.min(1440 / (2 * R + (160 * U) / U_REF), 750 / (2 * R)));
    assert.ok(ajusteReference(4, 390, 780) < ajusteReference(4, 1440, 900), 'plus petit sur un téléphone');
    assert.ok(ajusteReference(8, 1440, 900) < ajusteReference(4, 1440, 900), 'une transition plus grande cadre plus loin');
    assert.ok(ajusteReference(4, 1440, 200) > 0, 'une carte basse reste positive');
    // restored from zoom-systeme-revue.test.ts (v0.64.0): a null or non-finite dimension never gives NaN nor less than the floor
    for (const [l, h] of [[0, 0], [Number.NaN, 500], [1000, Number.NaN], [Infinity, Infinity], [-5, -5]] as const) {
      const a = ajusteReference(4, l, h);
      assert.ok(Number.isFinite(a) && a >= 1e-3, `${l} × ${h} → ${a}`);
    }
    assert.deepEqual([ZOOM_REF_MIN, ZOOM_REF_MAX], [0.12, 6]);
  });

});

function faux(opts: { api?: 'ok' | 'refuse' | 'absente'; enabled?: boolean } = {}) {
  const classes = new Set<string>();
  const ecouteurs = new Map<string, Set<(e: never) => void>>();
  const appels = { scrollTo: [] as Array<[number, number]>, exit: 0, request: 0 };
  const win = { scrollY: 250, scrollTo: (x: number, y: number) => { appels.scrollTo.push([x, y]); } };
  const doc: any = {
    fullscreenElement: null,
    fullscreenEnabled: opts.enabled,
    body: { classList: { add: (...c: string[]) => c.forEach((k) => classes.add(k)), remove: (...c: string[]) => c.forEach((k) => classes.delete(k)) } },
    addEventListener: (t: string, f: (e: never) => void) => { (ecouteurs.get(t) ?? ecouteurs.set(t, new Set()).get(t)!).add(f); },
    removeEventListener: (t: string, f: (e: never) => void) => { ecouteurs.get(t)?.delete(f); },
    exitFullscreen: () => { appels.exit++; doc.fullscreenElement = null; return Promise.resolve(); },
  };
  if (opts.api && opts.api !== 'absente') {
    doc.requestFullscreen = () => {
      appels.request++;
      if (opts.api === 'refuse') return Promise.reject(new Error('non'));
      doc.fullscreenElement = {};
      return Promise.resolve();
    };
  }
  const emettre = (t: string, e: object) => ecouteurs.get(t)?.forEach((f) => f(e as never));
  const nb = () => [...ecouteurs.values()].reduce((s, x) => s + x.size, 0);
  return { env: { document: doc, window: win } as unknown as EnvPleinEcran, doc, classes, appels, emettre, nb, win };
}
const tick = () => new Promise((r) => setTimeout(r, 0));

describe('creerPleinEcran', () => {
  it('API refusée : repli fenêtre avec classe et verrou, sortie les retire et rend le défilement', async () => {
    const f = faux({ api: 'refuse' });
    const c = creerPleinEcran(f.env);
    c.basculer();
    await tick();
    assert.equal(c.etat(), 'fenetre');
    assert.ok(f.classes.has(CLASSE_FENETRE) && f.classes.has(CLASSE_VERROU));
    c.basculer();
    assert.equal(c.etat(), 'page');
    assert.equal(f.classes.size, 0);
    assert.deepEqual(f.appels.scrollTo.at(-1), [0, 250]);
    assert.equal(f.nb(), 0);
  });
  it('API absente : fenêtre tout de suite', () => {
    const f = faux();
    const c = creerPleinEcran(f.env);
    c.basculer({});
    assert.equal(c.etat(), 'fenetre');
    assert.ok(f.classes.has(CLASSE_FENETRE) && f.classes.has(CLASSE_VERROU));
    c.detruire();
    assert.equal(f.classes.size, 0);
    assert.deepEqual(f.appels.scrollTo.at(-1), [0, 250]);
  });
  it('Échap sort ; Échap defaultPrevented ne sort pas ; autre touche non', () => {
    const f = faux();
    const c = creerPleinEcran(f.env);
    c.basculer();
    f.emettre('keydown', { key: 'Escape', defaultPrevented: true });
    f.emettre('keydown', { key: 'a' });
    assert.equal(c.etat(), 'fenetre');
    assert.ok(f.classes.has(CLASSE_VERROU));
    f.emettre('keydown', { key: 'Escape', defaultPrevented: false });
    assert.equal(c.etat(), 'page');
    assert.equal(f.classes.size, 0);
    assert.equal(f.nb(), 0);
  });
  it('natif : sortie native rend la page, sans rappeler exitFullscreen', async () => {
    const f = faux({ api: 'ok' });
    const c = creerPleinEcran(f.env);
    c.basculer(f.doc);
    await tick();
    assert.equal(c.etat(), 'natif');
    f.doc.fullscreenElement = null;
    f.emettre('fullscreenchange', {});
    assert.equal(c.etat(), 'page');
    assert.equal(f.classes.size, 0);
    assert.equal(f.appels.exit, 0);
    assert.deepEqual(f.appels.scrollTo.at(-1), [0, 250]);
  });
  it('natif : le bouton et le démontage quittent le natif et rendent le défilement', async () => {
    for (const voie of ['bouton', 'demontage'] as const) {
      const f = faux({ api: 'ok' });
      const c = creerPleinEcran(f.env);
      c.basculer(f.doc);
      await tick();
      f.win.scrollY = 999; // a scroll during full screen must not replace the saved one
      if (voie === 'bouton') c.basculer(); else c.detruire();
      assert.equal(c.etat(), 'page');
      assert.equal(f.appels.exit, 1);
      assert.equal(f.classes.size, 0);
      assert.deepEqual(f.appels.scrollTo.at(-1), [0, 250]);
      assert.equal(f.nb(), 0);
    }
  });
  it('sortir en page et sortir deux fois : sans effet', () => {
    const f = faux();
    const c = creerPleinEcran(f.env);
    c.sortir();
    assert.equal(f.appels.scrollTo.length, 0);
    c.basculer();
    c.sortir();
    c.sortir();
    assert.equal(f.appels.scrollTo.length, 1);
  });
  it('refus tardif après sortie : pas de classe orpheline', async () => {
    const f = faux();
    let rejeter!: (e: unknown) => void;
    f.doc.requestFullscreen = () => new Promise((_, r) => { rejeter = r; });
    const c = creerPleinEcran(f.env);
    c.basculer(f.doc);
    c.sortir();
    rejeter(new Error('non'));
    await tick();
    assert.equal(c.etat(), 'page');
    assert.equal(f.classes.size, 0);
  });
  it('requestFullscreen qui lève de façon synchrone : repli fenêtre', () => {
    const f = faux();
    f.doc.requestFullscreen = () => { throw new Error('non'); };
    const c = creerPleinEcran(f.env);
    c.basculer(f.doc);
    assert.equal(c.etat(), 'fenetre');
    assert.ok(f.classes.has(CLASSE_FENETRE));
  });
  it('fullscreenEnabled false : fenêtre sans demander', () => {
    const f = faux({ api: 'ok', enabled: false });
    const c = creerPleinEcran(f.env);
    c.basculer(f.doc);
    assert.equal(c.etat(), 'fenetre');
    assert.equal(f.appels.request, 0);
  });
});
