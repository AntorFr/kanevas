// Tests d'ensemble de kanevas-personnages-monter : le calcul des PV du niveau tel qu'il s'écrit, mot pour mot (P-51 étape 3 ;
// personnages-monter.md « The dice » et la maquette de référence : « 5 + 2, CON +0 = 7 : le maximum passe de 7 à 11 (+2 par niveau :
// Guerrier) » — le nom de la classe est celui du catalogue, « Lame »). Rendu du composant sans navigateur.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { createServer } from 'vite';

const require = createRequire(import.meta.url);
const { createElement: h } = require('react') as typeof import('react');
const { renderToStaticMarkup } = require('react-dom/server') as typeof import('react-dom/server');
const vite = await createServer({ configFile: false, ssr: { external: ['react-router-dom', 'react-router'] }, root: import.meta.dirname, server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent',
  plugins: [{ name: 'connexion-tenue', enforce: 'pre', resolveId: (id) => (id === '../api' ? '\0api' : null), load: (id) => (id === '\0api' ? 'export const useConnexionPerdue = () => false;' : null) }],
});
test.after(() => vite.close());
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const { PvDuNiveau } = (await vite.ssrLoadModule('./pv-niveau.tsx')) as any;

const ecrit = (con: number, total: number) => {
  const html = renderToStaticMarkup(h(PvDuNiveau as never, {
    pv: { niveau: 2, des: [5, 2], pv: null, con, par_niveau: [{ nom: 'Lame', valeur: 2 }], total, ancien: 7, nouveau: total + 4 },
    fait: true, relancer: false, n: { agir: async () => {}, enCours: null, inerte: false, perdue: false },
  } as never));
  return /<p class="pj-pv-calcul">([^<]*)<\/p>/.exec(html)?.[1];
};

test('P-51 : un modificateur de CON positif ou négatif s’écrit signé dans le calcul des PV', () => {
  assert.equal(ecrit(1, 9), '5 + 2, CON +1 = 9 : le maximum passe de 7 à 13 (+2 par niveau : Lame)');
  assert.equal(ecrit(-1, 5), '5 + 2, CON −1 = 5 : le maximum passe de 7 à 9 (+2 par niveau : Lame)');
});

test('P-51 : un modificateur de CON nul s’écrit « CON +0 » dans le calcul des PV', () => {
  assert.equal(ecrit(0, 7), '5 + 2, CON +0 = 7 : le maximum passe de 7 à 11 (+2 par niveau : Lame)');
});
