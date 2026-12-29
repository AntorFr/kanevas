// Where the page runs, and what follows: in the app the network never declares the connection lost, and the page covers the
// screen; on the site nothing changes.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { test } from 'node:test';

import { porteDeLApp } from './choix';
import { BALISE_APP, PORTES_APP } from './contrat';

const balise = (nom: string, contenu: string | null) => ({ querySelector: (s: string) => (s === `meta[name="${nom}"]` && contenu !== null ? { getAttribute: () => contenu } : null) }) as unknown as Document;

test('la balise lue est celle du contrat, et ses portes sont les siennes', () => {
  for (const porte of PORTES_APP) assert.equal(porteDeLApp(balise(BALISE_APP, porte)), porte);
  for (const autre of [null, '', 'MJ', 'admin']) assert.equal(porteDeLApp(balise(BALISE_APP, autre)), null);
  assert.equal(porteDeLApp(balise('autre-balise', 'mj')), null);
  assert.equal(porteDeLApp(undefined), null);
});

/**
 * Loads the client of the API afresh in a page of this kind, and says at each step whether it holds the connection to be lost:
 * it then asks for the server at intervals, and stops as soon as it holds it to be back.
 */
async function page(contenu: string | null, enLigne: boolean, fois: string) {
  const ecouteurs = new Map<string, () => void>();
  const sondes = new Set<number>();
  const reseau = { onLine: enLigne };
  const poses: Record<string, unknown> = {
    window: { addEventListener: (nom: string, f: () => void) => ecouteurs.set(nom, f) }, document: balise(BALISE_APP, contenu), navigator: reseau, fetch: async () => new Response('{}'),
    setInterval: () => { const n = sondes.size + 1; sondes.add(n); return n; }, clearInterval: (n: number) => sondes.delete(n),
  };
  const avant = Object.keys(poses).map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)] as const);
  for (const [k, value] of Object.entries(poses)) Object.defineProperty(globalThis, k, { value, configurable: true, writable: true });
  const perdue = (): boolean => sondes.size > 0;
  try {
    const api = (await import(`../../../../api.ts?${fois}`)) as typeof import('../../../../api');
    const etats = [perdue()];
    reseau.onLine = false;
    ecouteurs.get('offline')?.();
    etats.push(perdue());
    await api.appeler('GET', '/healthz');
    etats.push(perdue());
    reseau.onLine = true;
    ecouteurs.get('online')?.();
    etats.push(perdue());
    return etats;
  } finally {
    for (const [k, d] of avant) if (d) Object.defineProperty(globalThis, k, d); else Reflect.deleteProperty(globalThis, k);
  }
}

test('dans l’app, sans réseau, la connexion n’est jamais dite perdue ; sur le site, comme avant', async () => {
  assert.deepEqual(await page(null, true, 'site'), [false, true, true, false], 'site: at the start, cut off, after an answer in flight, back');
  assert.deepEqual(await page(null, false, 'site-coupe'), [true, true, true, false]);
  assert.deepEqual(await page('mj', false, 'app'), [false, false, false, false]);
  assert.deepEqual(await page('joueurs', true, 'joueurs'), [false, false, false, false]);
});

test('la page couvre tout l’écran dans l’app, et garde sa taille ordinaire sur le site', () => {
  const html = readFileSync('frontend/index.html', 'utf8');
  const ecrit = /<meta name="viewport" content="([^"]*)"/.exec(html)![1]!;
  assert.equal(ecrit, 'width=device-width, initial-scale=1');
  const script = /<script>([\s\S]*?)<\/script>/.exec(html)![1]!;
  const jouer = (app: boolean): string => {
    const vue = { content: ecrit };
    runInNewContext(script, { document: { querySelector: (s: string) => (s === 'meta[name="viewport"]' ? vue : s === `meta[name="${BALISE_APP}"]` && app ? {} : null) } });
    return vue.content;
  };
  assert.equal(jouer(false), ecrit);
  assert.equal(jouer(true), `${ecrit}, viewport-fit=cover`);
  assert.ok(html.indexOf('<script>') > html.indexOf('</head>'), 'the app writes its tag in the head: it is read after');
});
