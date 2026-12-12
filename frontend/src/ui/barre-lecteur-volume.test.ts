// Volume by sound on the player bar (E-34): one compact slider per entry; it sets that sound only.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createRequire } from 'node:module';
import { createServer } from 'vite';

const require = createRequire(import.meta.url);
const React = require('react');
const uses = React.useSyncExternalStore;
React.useSyncExternalStore = (s: never, g: never) => uses(s, g, g);
const { createElement } = React as typeof import('react');
const { renderToStaticMarkup } = require('react-dom/server') as typeof import('react-dom/server');

const vite = await createServer({ configFile: false, root: import.meta.dirname, server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' });
const { BarreLecteur, EntreeLecteur } = (await vite.ssrLoadModule('./barre-lecteur.tsx')) as typeof import('./barre-lecteur');
test.after(() => vite.close());

const noeud = () => ({ connect() {}, disconnect() {} });
const param = () => ({ value: 1, cancelScheduledValues() {}, setValueAtTime() {}, linearRampToValueAtTime() {} });
// The bar reads the module's one player: it gets a fake audio context and a fake fetch through the globals.
const g = globalThis as Record<string, unknown>;
g.AudioContext = function () {
  return {
    currentTime: 0, state: 'running', destination: {}, createGain: () => ({ ...noeud(), gain: param() }),
    createBufferSource: () => ({ ...noeud(), buffer: null, loop: false, onended: null, start() {}, stop() {} }),
    createMediaElementSource: () => noeud(), decodeAudioData: async () => ({}), resume: async () => {}, onstatechange: null,
  };
};
g.fetch = async () => ({ ok: true, status: 200, headers: { get: () => '10' }, body: { cancel() {} }, arrayBuffer: async () => new ArrayBuffer(8) });

test('la barre met un curseur de volume dans la pastille de chaque son, en plus des trois volumes', async () => {
  const l = (await vite.ssrLoadModule('../sons/lecteur.ts') as typeof import('../sons/lecteur')).lecteur();
  await l.jouer({ id: 'a', nom: 'Pluie', type: 'fond', url: '/a' });
  await l.jouer({ id: 'b', nom: 'Orage', type: 'fond', url: '/b' });
  const h = renderToStaticMarkup(createElement(BarreLecteur));
  assert.match(h, /aria-label="Volume de Pluie"/);
  assert.match(h, /aria-label="Volume de Orage"/);
  assert.equal((h.match(/type="range"/g) ?? []).length, 2 + 4);
  l.toutCouper();
});

test('le curseur d’une entrée appelle onVolume avec la valeur, et sans onVolume il n’y a pas de curseur', () => {
  const entree = { id: '1', nom: 'Pluie', type: 'fond', mode: 'fond', boucle: false, statut: 'joue', url: '/x', gain: null, gainMesure: null, volume: 0.4 };
  const vus: number[] = [];
  const arbre = EntreeLecteur({ entree, onArreter() {}, onReessayer() {}, onVolume: (v: number) => vus.push(v) } as never) as unknown as { props: { children: unknown } };
  const cherche = (n: unknown): { props: Record<string, unknown> } | null => {
    if (!n || typeof n !== 'object') return null;
    if (Array.isArray(n)) { for (const x of n) { const r = cherche(x); if (r) return r; } return null; }
    const e = n as { props?: Record<string, unknown> };
    if (e.props?.etiquette === 'Volume de Pluie') return e as never;
    return cherche(e.props?.children);
  };
  const c = cherche(arbre)!;
  assert.equal(c.props.valeur, 0.4);
  (c.props.onChange as (v: number) => void)(0.7);
  assert.deepEqual(vus, [0.7]);
  assert.doesNotMatch(renderToStaticMarkup(createElement(EntreeLecteur, { entree, onArreter() {}, onReessayer() {} } as never)), /Volume de/);
});

test('un son réglé sur fond montre l’icône de boucle, un fond réglé sur bruitage non', () => {
  const e = (p: Record<string, unknown>) => renderToStaticMarkup(createElement(EntreeLecteur, { entree: { id: '1', nom: 'X', type: 'bruitage', mode: 'bruitage', boucle: false, statut: 'joue', url: '/x', volume: 1, ...p }, onArreter() {}, onReessayer() {} } as never));
  assert.match(e({ mode: 'fond' }), /En boucle/);
  assert.doesNotMatch(e({ type: 'fond', mode: 'bruitage' }), /En boucle/);
});
