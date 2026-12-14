// kanevas-espace-systeme-barre-ecrans-reglages: the « Types de fiche » block of the Paramètres page of a system, without a browser.
// The logic (the switch of a type, the callbacks of the page) is tested as plain functions with an injected PUT; the markup is
// rendered on the server (`renderToStaticMarkup`, modules loaded by Vite in middleware mode, as in `table/vue.test.ts`).
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { describe, test } from 'node:test';
import { createServer } from 'vite';

const require = createRequire(import.meta.url);
const React = require('react');
const uses = React.useSyncExternalStore;
React.useSyncExternalStore = (s: never, g: never) => uses(s, g, g);
const { createElement: h } = React as typeof import('react');
const { renderToStaticMarkup } = require('react-dom/server') as typeof import('react-dom/server');

const vite = await createServer({ configFile: false, ssr: { external: ['react-router-dom', 'react-router'] }, root: `${import.meta.dirname}/../..`, server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' });
const { basculerType } = (await vite.ssrLoadModule('/src/ecrans/types-reglage/onglet-systeme.tsx')) as typeof import('./types-reglage/onglet-systeme');
const { BlocsParametres, rappelsTypes } = (await vite.ssrLoadModule('/src/ecrans/systeme-parametres.tsx')) as typeof import('./systeme-parametres');
const { EnteteSysteme } = (await vite.ssrLoadModule('/src/ecrans/systeme/entete.tsx')) as typeof import('./systeme/entete');
const { ErreurApi } = (await vite.ssrLoadModule('/src/api.ts')) as typeof import('../api');
const { FournisseurToasts } = (await vite.ssrLoadModule('/src/ui/toast.tsx')) as typeof import('../ui/toast');
const { MemoryRouter } = await import('react-router-dom');
const { after } = await import('node:test');
after(() => vite.close());

function essai(reponse: 'ok' | number) {
  const journal: string[] = [];
  const requetes: { methode: string; chemin: string; corps: unknown }[] = [];
  const appel = async (methode: string, chemin: string, corps: unknown) => {
    requetes.push({ methode, chemin, corps });
    journal.push('PUT');
    await Promise.resolve();
    if (reponse !== 'ok') throw new ErreurApi(reponse, 'refus');
    return undefined;
  };
  const rappels = {
    onChange: (t: string, a: boolean) => journal.push(`change:${t}:${a}`),
    onAccepte: () => journal.push('accepte'),
    onEnregistre: () => journal.push('enregistre'),
    onDroitPerdu: () => journal.push('droit'),
  };
  return { journal, requetes, args: { systemeId: '7', type: 'lieu', appel, ...rappels } };
}

describe('Paramètres d’un système : basculer un type (fonction, PUT injecté)', () => {
  for (const active of [true, false]) {
    test(`PUT accepté (active=${active}) : une requête, puis le toast puis l’enregistrement, après la réponse`, async () => {
      const { journal, requetes, args } = essai('ok');
      assert.equal(await basculerType({ ...args, active }), undefined);
      assert.deepEqual(requetes, [{ methode: 'PUT', chemin: '/api/systemes/7/types/lieu', corps: { active } }]);
      assert.deepEqual(journal, [`change:lieu:${active}`, 'PUT', 'accepte', 'enregistre']);
    });
  }

  test('PUT en 500 : ni toast ni enregistrement, l’interrupteur revient, message d’échec', async () => {
    const { journal, args } = essai(500);
    assert.equal(await basculerType({ ...args, active: true }), 'L’action n’a pas abouti. Réessayez.');
    assert.deepEqual(journal, ['change:lieu:true', 'PUT', 'change:lieu:false']);
  });

  for (const statut of [403, 404]) {
    test(`PUT en ${statut} : le droit perdu est signalé une fois, message dédié`, async () => {
      const { journal, args } = essai(statut);
      assert.equal(await basculerType({ ...args, active: false }), 'Vous ne pouvez plus modifier ce système.');
      assert.deepEqual(journal, ['change:lieu:false', 'PUT', 'change:lieu:true', 'droit']);
    });
  }
});

describe('Paramètres d’un système : rappels de la page', () => {
  function rappels() {
    const appels = { recharger: 0, plusDroit: [] as boolean[], surcharges: [] as Record<string, boolean>[] };
    const r = rappelsTypes(
      () => void (appels.recharger += 1),
      (v) => void appels.plusDroit.push(v),
      (f) => void appels.surcharges.push(f({ personnage: true })),
    );
    return { appels, r };
  }

  test('enregistré : recharge une fois', () => {
    const { appels, r } = rappels();
    r.onEnregistre();
    assert.equal(appels.recharger, 1);
  });

  test('droit perdu : pose « plus de droit » et recharge une fois', () => {
    const { appels, r } = rappels();
    r.onDroitPerdu();
    assert.deepEqual(appels.plusDroit, [true]);
    assert.equal(appels.recharger, 1);
  });

  test('changement : surcharge le type, sans recharger', () => {
    const { appels, r } = rappels();
    r.onChange('lieu', true);
    assert.equal(appels.recharger, 0);
    assert.deepEqual(appels.surcharges, [{ personnage: true, lieu: true }]);
  });
});

describe('Paramètres d’un système : rendu serveur du bloc des types', () => {
  const mots = (type: string, singulier: string) => ({ type, singulier, pluriel: `${singulier}s`, icone: 'file' });
  const systeme = (peutEcrire: boolean) => ({
    id: 7, nom: 'Zeta', nbUnivers: 2, peutEcrire, mesUnivers: [], fiches: [],
    types: [{ type: 'personnage', active: true }, { type: 'lieu', active: false }],
    mots: [mots('personnage', 'Personnage'), mots('lieu', 'Lieu')],
  });
  const rendre = (el: unknown) => renderToStaticMarkup(h(MemoryRouter, null, h(FournisseurToasts, null, el as never)));

  test('le bloc est un h2 « Types de fiche » ; sans univers rattaché, ni « Outils » ni « Transférer la responsabilité »', () => {
    const html = rendre(h(BlocsParametres, { systeme: systeme(true), mode: null, recharger: () => undefined } as never));
    assert.match(html, /<h2[^>]*>Types de fiche<\/h2>/);
    assert.doesNotMatch(html, /Outils/);
    assert.doesNotMatch(html, /Transférer la responsabilité/);
  });

  test('un lecteur : deux interrupteurs, tous désactivés, ni fetch ni recharger au rendu', () => {
    let recharges = 0;
    let envois = 0;
    const fetchInitial = globalThis.fetch;
    globalThis.fetch = (async () => {
      envois += 1;
      return new Response('{}');
    }) as typeof fetch;
    try {
      const html = rendre(h(BlocsParametres, { systeme: systeme(false), mode: null, recharger: () => void (recharges += 1) } as never));
      const sw = html.match(/<button[^>]*role="switch"[^>]*>/g) ?? [];
      assert.equal(sw.length, 2);
      for (const s of sw) assert.match(s, /disabled/);
    } finally {
      globalThis.fetch = fetchInitial;
    }
    assert.equal(envois, 0);
    assert.equal(recharges, 0);
  });

  test('l’en-tête d’un lecteur : « Lecture seule » une fois, absente avec sansLectureSeule, le référentiel reste', () => {
    const avec = rendre(h(EnteteSysteme, { systeme: systeme(false) } as never));
    const sans = rendre(h(EnteteSysteme, { systeme: systeme(false), sansLectureSeule: true } as never));
    assert.equal(avec.split('Lecture seule').length - 1, 1);
    assert.equal(sans.split('Lecture seule').length - 1, 0);
    assert.match(sans, /Référentiel commun · utilisé par 2 univers/);
  });
});
