// The frame of a display in a REAL browser (Playwright's Chromium, as `joueurs/joueurs-dom.test.ts`; without it the file is skipped),
// against the REAL routes of the server: the redirect, the ticket, the files beside the page, the messages. This is the check « the
// files beside the page, in an isolated frame » of AD-seance-5, on the site's side.
//
// `ARTEFACTS_CAPTURES=<folder>` also keeps the images there; nothing otherwise.
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';

import react from '@vitejs/plugin-react';
import { createServer, type ViteDevServer } from 'vite';

process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
const dossier = mkdtempSync(join(tmpdir(), 'kanevas-cadre-'));
process.env.ATTACHMENTS_DIR = join(dossier, 'fichiers');
const { mondeTable, SEANCE } = await import('../../../../../../src/outils/table/monde-table');
const { ARTEFACT_EXEMPLE: CLE } = await import('../../../../../../src/outils/table/seance/exemples/seance-exemple');

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;

function chargerPlaywright(): Any | null {
  const forcees = process.env.HARNAIS_RACINES_PLAYWRIGHT;
  const racines = forcees !== undefined ? forcees.split(':').filter(Boolean) : [process.cwd(), '/usr/lib/node_modules', '/usr/local/lib/node_modules'];
  for (const r of racines) {
    try {
      const pw = createRequire(r.replace(/\/?$/, '/'))('playwright');
      const chemin = pw.chromium.executablePath();
      if (chemin && existsSync(chemin)) return pw;
    } catch {
      /* next */
    }
  }
  return null;
}
const pw = chargerPlaywright();
const CAPTURES = process.env.ARTEFACTS_CAPTURES;

/** Two copies of the display, as the page draws them: the players' one through the view, the GM's one that is listened to. */
const ENTREE = `
import { createElement as h, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '/src/ui/index.ts';
import { RacineTable } from '/src/outils/table/seance/ui/index.ts';
import { adressesSeance } from '/src/outils/table/seance/donnees/http.ts';
import { CadreArtefact } from '/src/outils/table/seance/joueurs/artefact.tsx';
import { VueJoueurs } from '/src/outils/table/seance/joueurs/vue-joueurs.tsx';

const { univers, seance, cle, etat } = window.__essai;
const a = adressesSeance(univers);
window.__demandes = [];
function Essai() {
  const [tour, setTour] = useState(1);
  window.__tour = setTour;
  const { note_mj, ...public_ } = { ...etat, tour };
  const vue = { v: 1, vue: { genre: 'artefact', artefact: cle, reglages: { titre: 'Course des épaves' }, etat: public_ }, calques: {}, annuaire: {}, efface: [], calme: true };
  return h(RacineTable, null,
    h('div', { id: 'joueurs', style: { width: '800px' } }, h(VueJoueurs, { vue, adresseMedia: (j) => a.mediaVue(seance, j), adresseArtefact: (c, f) => a.artefactVue(seance, c, f) })),
    h('div', { id: 'mj', style: { width: '800px', height: '450px', position: 'relative' } }, h(CadreArtefact, { nom: 'Copie du MJ', adresse: a.fichierArtefact(cle, ''), pour: 'mj', reglages: { titre: 'Course des épaves' }, etat: { ...etat, tour }, onDemande: (e) => window.__demandes.push(e) })));
}
createRoot(document.getElementById('racine')).render(h(Essai));
`;
const ETAT = { classement: [{ nom: 'Le Butor', points: 5 }, { nom: 'La Mante', points: 3 }], note_mj: 'La Mante triche au deuxième tour.' };

describe('Le cadre d’un affichage, contre les vraies routes', { skip: pw ? false : 'Playwright or its Chromium is missing', timeout: 600000 }, () => {
  let w: Awaited<ReturnType<typeof mondeTable>>;
  let vite: ViteDevServer;
  let browser: Any;
  let base = '';
  before(async () => {
    w = await mondeTable();
    await w.ouvrir();
    await w.jouer({ sorte: 'table/fil:montrer', donnees: { vue: { genre: 'artefact', artefact: CLE, reglages: { titre: 'Course des épaves' } } } });
    await w.app.listen({ port: 0, host: '127.0.0.1' });
    const serveur = `http://127.0.0.1:${(w.app.server.address() as AddressInfo).port}`;
    vite = await createServer({
      configFile: false, cacheDir: join(dossier, 'vite'), root: `${import.meta.dirname}/../../../../..`,
      plugins: [react(), {
        name: 'essai-cadre', resolveId: (id) => (id === '/essai-cadre.tsx' ? '\0essai-cadre.tsx' : null), load: (id) => (id === '\0essai-cadre.tsx' ? ENTREE : null),
        configureServer(s) {
          s.middlewares.use(async (req, res, next) => {
            if (req.url !== '/essai.html') return next();
            res.setHeader('content-type', 'text/html');
            res.end(await s.transformIndexHtml('/essai.html', '<!doctype html><html><head><style>body{margin:0}</style></head><body><div id="racine"></div><script type="module" src="/@id/__x00__essai-cadre.tsx"></script></body></html>'));
          });
        },
      }],
      // One origin for the page and for the API, as in production.
      server: { port: 0, host: '127.0.0.1', proxy: { '/api': serveur } }, logLevel: 'silent',
    });
    await vite.listen();
    base = `http://127.0.0.1:${(vite.httpServer!.address() as AddressInfo).port}`;
    browser = await pw.chromium.launch({ args: ['--no-sandbox'] });
  });
  after(async () => {
    await browser?.close();
    await vite?.close();
    await w?.app.close();
    rmSync(dossier, { recursive: true, force: true });
  });

  async function ouvrir(): Promise<{ p: Any; lus: { chemin: string; statut: number; cookie: boolean }[] }> {
    const contexte = await browser.newContext({ viewport: { width: 820, height: 940 } });
    await contexte.addCookies([{ name: 'kanevas_session', value: w.entetes.antor!.cookie.slice('kanevas_session='.length), url: base, httpOnly: true, sameSite: 'Lax' }]);
    const p = await contexte.newPage();
    const lus: { chemin: string; statut: number; cookie: boolean }[] = [];
    p.on('response', async (r: Any) => {
      const chemin = new URL(r.url()).pathname;
      if (chemin.startsWith('/api/affichages/')) lus.push({ chemin: chemin.split('/').slice(4).join('/'), statut: r.status(), cookie: 'cookie' in (await r.request().allHeaders()) });
    });
    await p.addInitScript((e: unknown) => Object.assign(window as Any, { __essai: e }), { univers: w.u, seance: SEANCE, cle: CLE, etat: ETAT });
    await p.goto(`${base}/essai.html`);
    return { p, lus };
  }

  test('la page d’entrée, son style et son module arrivent dans les deux copies ; celle des joueurs n’a pas le champ réservé', async () => {
    const { p, lus } = await ouvrir();
    const [joueurs, mj] = [p.frameLocator('#joueurs iframe'), p.frameLocator('#mj iframe')];
    for (const cadre of [joueurs, mj]) {
      await cadre.getByText('Le Butor 5').waitFor();
      assert.equal(await cadre.locator('#titre').textContent(), 'Course des épaves');
      assert.deepEqual(await cadre.locator('#rangs li').allTextContents(), ['Le Butor 5', 'La Mante 3'], 'in the order of the list');
      assert.equal(await cadre.locator('#note').evaluate((e: HTMLElement) => getComputedStyle(e.parentElement!).fontWeight), '600', 'the style sheet is applied');
    }
    assert.deepEqual([await joueurs.locator('#note').textContent(), await mj.locator('#note').textContent()], ['', ETAT.note_mj]);
    for (const f of ['index.html', 'style/tableau.css', 'tableau.js']) assert.deepEqual(lus.filter((x) => x.chemin === f).map((x) => x.statut), [200, 200], f);
    // Why the ticket exists: the module is asked for without the session, by a page that has no origin.
    assert.ok(lus.filter((x) => x.chemin === 'tableau.js').every((x) => !x.cookie));
    await p.evaluate(() => (window as Any).__tour(2));
    await joueurs.getByText('Tour 2').first().waitFor();
    if (CAPTURES) { mkdirSync(CAPTURES, { recursive: true }); await p.screenshot({ path: join(CAPTURES, 'deux-copies.png') }); }
    await p.context().close();
  });

  test('le cadre ne lit ni la page, ni son rangement, ni le réseau', async () => {
    const { p } = await ouvrir();
    const cadre = p.frameLocator('#mj iframe');
    await cadre.getByText('Le Butor 5').waitFor();
    // As a text: what the test runner adds to a function does not exist in the frame.
    const tente = await cadre.locator('body').evaluate(`(async () => {
      const essai = async (f) => { try { await f(); return 'passé'; } catch { return 'refusé'; } };
      return {
        origine: self.origin, parent: await essai(() => parent.document.title), rangement: await essai(() => localStorage.length), cookie: await essai(() => document.cookie),
        api: await essai(() => fetch('/api/moi')), ailleurs: await essai(() => { top.location.href = 'about:blank'; }),
      };
    })()`);
    assert.deepEqual(tente, { origine: 'null', parent: 'refusé', rangement: 'refusé', cookie: 'refusé', api: 'refusé', ailleurs: 'refusé' });
    await p.context().close();
  });

  test('seule la copie du MJ est entendue : ni celle des joueurs, ni une autre fenêtre, ni la page elle-même', async () => {
    const { p } = await ouvrir();
    const [joueurs, mj] = [p.frameLocator('#joueurs iframe'), p.frameLocator('#mj iframe')];
    for (const cadre of [joueurs, mj]) await cadre.getByText('Le Butor 5').waitFor();
    // Every request that REACHES the page is counted: the one that is heard is told from those that are not.
    await p.evaluate(`{
      window.__recues = 0;
      addEventListener('message', (e) => { if (e.data?.type === 'kanevas.artefact.demande') window.__recues += 1; });
      const demande = { type: 'kanevas.artefact.demande', etat: { tour: 99 } };
      window.postMessage(demande, '*');
      const autre = document.createElement('iframe');
      autre.setAttribute('sandbox', 'allow-scripts');
      autre.srcdoc = '<script>parent.postMessage(' + JSON.stringify(demande) + ', "*")</' + 'script>';
      document.body.append(autre);
    }`);
    for (const cadre of [joueurs, mj]) await cadre.locator('#suite').evaluate((b: HTMLElement) => b.click());
    await p.waitForFunction(() => (window as Any).__recues === 4);
    assert.deepEqual(await p.evaluate(() => (window as Any).__demandes), [{ tour: 2 }]);
    await p.context().close();
  });
});
