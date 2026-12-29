// The panel of the report in the REAL shell and the REAL surface frame, touched with a finger (Playwright's Chromium, as
// `notes/notes-dom.test.ts`; without it the file is skipped). The session is the example's, read online; the two calls of the
// report are answered by the invented server of `essai-report.ts`.
//
// `REPORT_CAPTURES=<folder>` also keeps the images of the screen there; nothing otherwise.
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';

import react from '@vitejs/plugin-react';
import { createServer, type ViteDevServer } from 'vite';

import { SEANCE_EXEMPLE } from '../../../../../../src/outils/swn/seance/exemples/seance-exemple';
import { CLE_SEANCE_EXEMPLE, UNIVERS_EXEMPLE } from '../../../../../../src/outils/table/seance/exemples/seance-exemple';
import { serveurReport } from './essai-report';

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
const opts = { skip: pw ? false : 'Playwright or its Chromium is missing' };
const CAPTURES = process.env.REPORT_CAPTURES;
const JEU = `/univers/${UNIVERS_EXEMPLE}/outils/table/seance/${CLE_SEANCE_EXEMPLE}/jeu`;

const ENTREE = `
import { createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Outlet, Route, Routes, useParams } from 'react-router-dom';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import { FournisseurCadre } from '/src/cadre-contexte.tsx';
import { FournisseurToasts } from '/src/ui/toast.tsx';
import { FournisseurOuverture } from '/src/cadre/OuvertureRapide.tsx';
import { CadreSurface } from '/src/cadre/CadreSurface.tsx';
import '/src/ui/tokens.css';
import '/src/ui/ui.css';
import '/src/ui/jetons.css';
import { MODES_SEANCE } from '/src/outils/table/seance/modes.ts';
import { seanceDuPaquet } from '/src/outils/table/seance/coquille/acces-essai.ts';
import { Coquille } from '/src/outils/table/seance/coquille/coquille.tsx';
import { rassemblerCoquille } from '/src/outils/table/seance/coquille/registre.ts';
import { FournisseurSeanceTenue, tenueFixe } from '/src/outils/table/seance/donnees/contexte.tsx';
import { COQUILLE_NOTES } from '/src/outils/table/seance/notes/registre.ts';
import { PANNEAUX_REPORT } from '/src/outils/table/seance/report/registre.ts';

const { paquet, univers, etat } = window.__essai;
const tenue = tenueFixe({ etat: 'ouverte', ...seanceDuPaquet(paquet, { univers, ...(etat ? { etat } : {}) }) });
const registre = rassemblerCoquille({ ...COQUILLE_NOTES, panneaux: PANNEAUX_REPORT }, []);
function Jeu() {
  const { id, cible } = useParams();
  return h(FournisseurSeanceTenue, { tenue }, h(Coquille, { univers: id, cible, registre }));
}
function Cadre() { return h(CadreSurface, { outil: 'table/seance', modes: MODES_SEANCE, role: 'mj' }, h(Outlet)); }
createRoot(document.getElementById('racine')).render(
  h(FournisseurCadre, null, h(FournisseurToasts, null, h(FournisseurOuverture, null,
    h(BrowserRouter, null, h(Routes, null, h(Route, { element: h(Cadre) },
      h(Route, { path: '/univers/:id/outils/table/seance/:cible/jeu', element: h(Jeu) }),
    )))))),
);
`;

let vite: ViteDevServer;
let cache = '';
let base = '';
let browser: Any;
const erreurs: string[] = [];

/** The panel, opened by its key of the bar, on the reference tablet: 1366 × 1024, a finger for a pointer. */
async function page(serveur: ReturnType<typeof serveurReport>, etat?: object): Promise<Any> {
  const contexte = await browser.newContext({ viewport: { width: 1366, height: 1024 }, hasTouch: true, colorScheme: 'light' });
  const p = await contexte.newPage();
  await p.route('**/api/**', (r: Any) => {
    const demande = r.request();
    if (demande.url().endsWith(`/seances/${CLE_SEANCE_EXEMPLE}/report`)) {
      const reponse = serveur.repondre(demande.method(), demande.postDataJSON());
      return r.fulfill({ status: reponse.statut, contentType: 'application/json', body: JSON.stringify(reponse.corps) });
    }
    return r.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify(demande.url().includes('/api/moi') ? { username: 'antor', groups: [], limites: { contenuSection: 1 } } : [{ id: UNIVERS_EXEMPLE, cle: 'essai', nom: 'Univers d’essai', description: '', role: 'mj' }]),
    });
  });
  await p.addInitScript((essai: unknown) => { (window as Any).__essai = essai; }, { paquet: SEANCE_EXEMPLE.paquet, univers: UNIVERS_EXEMPLE, etat });
  p.on('pageerror', (e: Error) => erreurs.push(e.message));
  await p.goto(`${base}${JEU}`);
  await p.getByRole('button', { name: 'Report sur les fiches', exact: true }).click();
  await p.waitForSelector('[role=dialog] .ts-report-mot');
  await p.evaluate('document.fonts.ready');
  return p;
}
const fermerPage = (p: Any): Promise<void> => p.context().close();
const bloc = (p: Any, nom: string) => p.locator('.ts-bloc', { has: p.getByRole('heading', { name: nom }) });
const choisir = (p: Any, ligne: string, choix: string) => p.getByRole('radiogroup', { name: `${ligne} : que garder ?` }).getByRole('radio', { name: choix, exact: true }).click();
const ecrire = (p: Any, nom: string) => p.getByRole('button', { name: `Écrire sur la fiche de ${nom}`, exact: true });
const capturer = async (p: Any, nom: string): Promise<void> => {
  if (!CAPTURES) return;
  mkdirSync(CAPTURES, { recursive: true });
  await p.screenshot({ path: join(CAPTURES, `${nom}.png`), animations: 'disabled' });
};
/** What a finger may touch in the panel: never under 44 px, a zone wider than its drawing included. */
const cibles = (p: Any): Promise<string[]> => p.evaluate(`[...document.querySelectorAll('[role=dialog] :is(button, input, [role=radio])')].filter((e) => e.getClientRects().length).map((e) => {
  const r = e.getBoundingClientRect(), z = getComputedStyle(e, '::after');
  const zone = z.content !== 'none' && z.position === 'absolute' ? { l: parseFloat(z.width) || 0, h: parseFloat(z.height) || 0 } : { l: 0, h: 0 };
  const c = e.closest('.ts-champ'), b = c ? c.getBoundingClientRect() : r;
  return { nom: (e.getAttribute('aria-label') || e.textContent).trim(), l: Math.max(b.width, zone.l), h: Math.max(b.height, zone.h) };
}).filter((c) => c.l < 43.9 || c.h < 43.9).map((c) => c.nom + ' ' + c.l + ' × ' + c.h)`);
/** Nothing goes out sideways, and no text is under 14 px. */
const tenue = (p: Any): Promise<string[]> => p.evaluate(`[
  ...[...document.querySelectorAll('.ts-centre .ts-panneau, .ts-centre .ts-panneau-corps, .ts-report-ligne')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.className + ' overflows'),
  ...[...document.querySelectorAll('[role=dialog] *')].filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()) && parseFloat(getComputedStyle(e).fontSize) < 14).map((e) => e.textContent.trim() + ' is under 14 px'),
]`);
const verifier = async (p: Any): Promise<void> => { assert.deepEqual([await cibles(p), await tenue(p)], [[], []]); };

describe('Le report dans la vraie coquille (DOM réel)', { ...opts, timeout: 600000 }, () => {
  before(async () => {
    if (!pw) return;
    cache = mkdtempSync(join(tmpdir(), 'kanevas-vite-report-'));
    vite = await createServer({
      configFile: false,
      cacheDir: cache,
      root: `${import.meta.dirname}/../../../../..`,
      plugins: [
        react(),
        {
          name: 'essai-report',
          resolveId: (id) => (id === '/essai-report-page.tsx' ? '\0essai-report-page.tsx' : null),
          load: (id) => (id === '\0essai-report-page.tsx' ? ENTREE : null),
          configureServer(s) {
            s.middlewares.use(async (req, res, next) => {
              if (!(req.url ?? '').startsWith('/univers/')) return next();
              res.setHeader('content-type', 'text/html');
              res.end(await s.transformIndexHtml('/essai.html', '<!doctype html><html><head></head><body><div id="racine"></div><script type="module" src="/@id/__x00__essai-report-page.tsx"></script></body></html>'));
            });
          },
        },
      ],
      server: { port: 0, host: '127.0.0.1' },
      logLevel: 'silent',
    });
    await vite.listen();
    base = `http://127.0.0.1:${(vite.httpServer!.address() as { port: number }).port}`;
    browser = await pw.chromium.launch({ args: ['--no-sandbox'] });
  });
  after(async () => {
    await browser?.close();
    await vite?.close();
    if (cache) rmSync(cache, { recursive: true, force: true });
  });

  test('une séance close se reporte : chaque ligne montre ses deux côtés, un objet au nom libre se dit à faire à la main', async () => {
    const serveur = serveurReport();
    const p = await page(serveur);
    const ilse = bloc(p, 'Ilse Varn');
    assert.match(await ilse.textContent(), /Séance : 9 → 5 · Fiche : 9 → 10/);
    assert.match(await ilse.textContent(), /Les deux ont changé : à vous de choisir\./);
    assert.match(await ilse.textContent(), /Déjà pareil des deux côtés : 1/);
    const main = p.getByRole('region', { name: 'Ilse Varn : à la main' });
    assert.match(await main.textContent(), /ne se reportent pas toutes seules : un objet au nom libre.*« Carnet du relais Kestrel » \(nom libre\)/);
    assert.match(await bloc(p, 'Osric Tallow').textContent(), /Sa fiche n’est plus là\./);
    assert.match(await p.getByRole('dialog').textContent(), /Rien à reporter pour Dorian Hale et Mina Ostrow\./);
    assert.match(await ecrire(p, 'Ilse Varn').textContent(), /6 lignes, 2 pour plus tard/);
    await verifier(p);
    assert.equal(await p.locator('[role=dialog] .ts-principal').count(), 1, 'un seul bouton plein');
    await capturer(p, 'report');
    await p.evaluate("document.querySelector('.ts-panneau-corps').scrollTo(0, 1e6)");
    await capturer(p, 'report-bas');
    await fermerPage(p);
  });

  test('choisir puis écrire : les choix partent pour ce participant seul, et rien n’est plus proposé pour lui', async () => {
    const serveur = serveurReport();
    const p = await page(serveur);
    await choisir(p, 'Points de vie', 'Les deux : 6');
    await choisir(p, 'Ajouter 80 crédits', 'Laisser de côté');
    await p.waitForSelector('text=La fiche ne changera pas');
    await choisir(p, '« Carnet du relais Kestrel » (nom libre) : à noter à la main sur la fiche', 'C’est noté');
    await capturer(p, 'report-choisi');
    await ecrire(p, 'Ilse Varn').click();
    await p.waitForSelector('[role=status]:has-text("Ilse Varn : 8 lignes réglées.")');
    assert.deepEqual(serveur.recus.map((r) => [r.participant, r.choix.map((c) => (c.sorte === 'champ' ? c.choix : c.statut))]),
      [['pj.ilse-varn', ['difference', 'seance', 'seance', 'fiche', 'fait', 'ecarte', 'fait', 'defait']]]);
    assert.equal(await bloc(p, 'Ilse Varn').count(), 0);
    // The ship: nothing is ticked, so nothing can be written until the GM ticks it, one line at a time.
    const colibri = bloc(p, 'Le Colibri');
    assert.equal(await colibri.locator('[role=checkbox][aria-checked=true]').count(), 0);
    assert.equal(await ecrire(p, 'Le Colibri').isDisabled(), true);
    const cocher = (ligne: string) => p.getByRole('checkbox', { name: `${ligne} : reporter`, exact: true }).click();
    await cocher('CA');
    await cocher('Coque');
    await cocher('Coque');
    await p.getByRole('button', { name: 'Brouilleur : garder la fiche', exact: true }).click();
    assert.match(await ecrire(p, 'Le Colibri').textContent(), /2 lignes, 3 pour plus tard/);
    assert.equal(await p.locator('[role=dialog] .ts-principal').count(), 1, 'un seul bouton plein');
    await verifier(p);
    await capturer(p, 'report-vaisseau');
    await ecrire(p, 'Le Colibri').click();
    await p.waitForSelector('[role=status]:has-text("Le Colibri : 2 lignes réglées.")');
    assert.deepEqual(serveur.recus.at(-1)!.choix.map((c) => (c.sorte === 'champ' ? [c.chemin, c.choix] : c.statut)), [['/chiffres/ca', 'seance'], ['/systemes/brouilleur', 'fiche']]);
    await choisir(p, 'Vitesse', 'Fiche : 2');
    await cocher('Arme : Lance de fortune');
    await cocher('Coque');
    await ecrire(p, 'Le Colibri').click();
    await p.waitForSelector('text=Rien à reporter pour Ilse Varn, Le Colibri, Dorian Hale et Mina Ostrow.');
    await verifier(p);
    await capturer(p, 'report-ecrit');
    await fermerPage(p);
  });

  test('une fiche qui a bougé entre-temps : rien n’est écrit, les nouvelles valeurs s’affichent et le choix est à refaire', async () => {
    const serveur = serveurReport();
    const p = await page(serveur);
    await choisir(p, 'Points de vie', 'Séance : 5');
    serveur.bouger('pj.ilse-varn');
    await ecrire(p, 'Ilse Varn').click();
    await p.waitForSelector('[role=alert]:has-text("Rien n’a été écrit")');
    assert.deepEqual(serveur.recus, []);
    assert.equal(await p.getByRole('radiogroup', { name: 'Points de vie : que garder ?' }).getByRole('radio', { name: 'Plus tard' }).getAttribute('aria-checked'), 'true');
    assert.match(await bloc(p, 'Ilse Varn').textContent(), /Fiche : 9 → 8/);
    await verifier(p);
    await capturer(p, 'report-perime');
    await fermerPage(p);
  });

  test('emportée, hors ligne, ou plus rien à rendre : le panneau dit pourquoi, sans aucune touche qui écrit', async () => {
    const emportee = serveurReport();
    emportee.poser({ emportee: 'Tablette de la table', participants: [] });
    const vide = serveurReport();
    vide.poser({ participants: vide.lu().participants.slice(3) });
    for (const [nom, serveur, etat, dit] of [
      ['report-emportee', emportee, undefined, /emportée sur « Tablette de la table »/],
      ['report-hors-ligne', serveurReport(), { mode: 'local', aRemonter: 3, bail: 'actif' }, /Le report se fait sur le site/],
      ['report-vide', vide, undefined, /Rien à reporter : les fiches disent déjà la même chose que la séance\./],
    ] as const) {
      const p = await page(serveur, etat);
      assert.match(await p.getByRole('dialog').textContent(), dit);
      assert.equal(await p.getByRole('button', { name: /Écrire/ }).count(), 0);
      await verifier(p);
      await capturer(p, nom);
      await fermerPage(p);
    }
  });

  test('rien ne casse en route : aucune erreur dans la page', () => assert.deepEqual(erreurs, []));
});
