// ecrans: cartes
// Browser test of the system portrait (kanevas-carte-rendu-apercus-portrait, B-119, AD-apercus-1, CG-13), written from the exit
// criterion. The component is mounted alone, on a neutral fixture (never a datum of Éneria, AD-131), by a Vite dev server started
// here from a temporary page: nothing of the product mounts it yet (the next task does). Screenshots go to /tmp/cap-carte-portrait.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { createServer, type ViteDevServer } from 'vite';
import { freePort, launch, skipBrowser, type Any } from './harnais.test.ts';

const RACINE = process.cwd();
const SHOTS = '/tmp/cap-carte-portrait';
const TYPES = ['tellurique', 'gazeuse', 'glace', 'lave', 'rocheux'];

const astre = (cle: string, genre: string, orbite: number | null, taille: number, parent: string | null = null, rang = 0) =>
  ({ cle, genre, parent_cle: parent, etoile_rang: rang, type: genre === 'etoile' ? 'jaune' : genre === 'comete' ? 'comete' : TYPES[orbite! % TYPES.length], nom: `Nom-${cle}`, orbite, heure: 0, taille });
const corps = (n: number) => Array.from({ length: n }, (_, i) => astre(`p${i}`, i === 3 ? 'comete' : 'planete', i + 1, 0.2 + (i % 4) * 0.2));
const interieur = (astres: Any[]) => ({ q: 0, r: 0, nom: 'Système-neutre', etat: 'defini', astres, formations: [] });
const ETOILE = astre('soleil', 'etoile', 0, 1);

describe('Portrait d’un système monté seul', { skip: skipBrowser, timeout: 300000 }, () => {
  let vite: ViteDevServer;
  let browser: Any;
  let base = '';

  before(async () => {
    mkdirSync(SHOTS, { recursive: true });
    const dossier = mkdtempSync(join(tmpdir(), 'kanevas-portrait-'));
    const g = `${RACINE}/frontend/src/outils/swn/galaxie`;
    writeFileSync(join(dossier, 'index.html'), '<!doctype html><html><head><meta charset="utf-8"></head><body><div id="racine"></div><script type="module" src="./main.tsx"></script></body></html>');
    writeFileSync(join(dossier, 'main.tsx'), `
      import { createRoot } from 'react-dom/client';
      import '${RACINE}/frontend/src/ui/tokens.css';
      import CarteSysteme from '${g}/CarteSysteme.tsx';
      const p = new URLSearchParams(location.search);
      document.documentElement.dataset.theme = p.get('theme') === 'clair' ? 'light' : 'dark';
      document.body.style.margin = '0'; document.body.style.padding = '16px';
      const donnees = JSON.parse(p.get('d') ?? 'null');
      createRoot(document.getElementById('racine')!).render(<div style={{ width: Number(p.get('w') ?? 358) }}><CarteSysteme portrait interieur={donnees} echec={p.get('echec') === '1'} /></div>);
    `);
    const port = await freePort();
    vite = await createServer({
      root: dossier, configFile: false, logLevel: 'silent',
      esbuild: { jsx: 'automatic' },
      resolve: { alias: { 'react-dom': `${RACINE}/node_modules/react-dom`, react: `${RACINE}/node_modules/react` }, dedupe: ['react', 'react-dom'] },
      server: { port, strictPort: true, host: '127.0.0.1', fs: { allow: [RACINE, dossier] } },
    });
    await vite.listen();
    base = `http://127.0.0.1:${port}`;
    browser = await launch();
  });
  after(async () => { await browser?.close(); await vite?.close(); });

  const ouvrir = async (donnees: Any, { largeur = 358, theme = 'sombre', echec = false } = {}) => {
    const page = await browser.newPage({ viewport: { width: largeur + 32, height: 700 } });
    const q = new URLSearchParams({ d: JSON.stringify(donnees), w: String(largeur), theme, ...(echec ? { echec: '1' } : {}) });
    await page.goto(`${base}/index.html?${q}`);
    if (!echec) await page.waitForSelector('.rg-portrait-cadre canvas');
    return page;
  };
  /** Bright pixels of the canvas in the box [x0, x1) × the whole height, in CSS pixels: the portrait paints its night sky
   *  everywhere (carte-allure, the reference's picture), so « painted » is a light above the sky's, not an opaque pixel. */
  const CLAIR = 110;
  const clairs = (page: Any, x0: number, x1: number) => page.evaluate(([a, b, seuil]: number[]) => {
    const c = document.querySelector('canvas') as HTMLCanvasElement;
    const k = c.width / c.getBoundingClientRect().width;
    const d = c.getContext('2d')!.getImageData(Math.floor(a * k), 0, Math.max(1, Math.floor((b - a) * k)), c.height).data;
    let n = 0; for (let i = 0; i < d.length; i += 4) if ((d[i] + d[i + 1] + d[i + 2]) / 3 > seuil) n++;
    return n;
  }, [x0, x1, CLAIR]);
  /** Waits for two painted frames: what a loading or failed state would have drawn is on the canvas by then. */
  const deuxImages = (page: Any) => page.evaluate(() => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
  /** At least this many bright pixels is a body or a star; the sky's dust alone stays well under it. */
  const PEINT = 150;
  const attendreClairs = async (page: Any, x0: number, x1: number) => { await page.waitForFunction(([a, b, seuil, n]: number[]) => {
    const c = document.querySelector('canvas') as HTMLCanvasElement;
    const k = c.width / c.getBoundingClientRect().width;
    const d = c.getContext('2d')!.getImageData(Math.floor(a * k), 0, Math.max(1, Math.floor((b - a) * k)), c.height).data;
    let m = 0; for (let i = 0; i < d.length; i += 4) if ((d[i] + d[i + 1] + d[i + 2]) / 3 > seuil) m++;
    return m >= n;
  }, [x0, x1, CLAIR, PEINT], { timeout: 30000 }); };

  // carte-allure (Monsieur, 16/12: the system's picture is the reference's): a 16:9 frame on the night sky, the main star's limb
  // at the left, every planet in a row, no « + n astres », no name and no control.
  const onzeCorps = async (largeur: number, theme: string) => {
      const page = await ouvrir(interieur([ETOILE, ...corps(11)]), { largeur, theme });
      try {
        await attendreClairs(page, largeur * 0.55, largeur);
        const cadre = page.locator('.rg-portrait-cadre');
        assert.equal(await cadre.getAttribute('data-corps'), '10', 'les dix planètes, la comète hors du rang');
        assert.equal(await cadre.getAttribute('aria-hidden'), 'true');
        assert.equal(await cadre.getAttribute('aria-busy'), null);
        assert.equal(await page.locator('.rg-portrait-omis').count(), 0);
        // the frame is 16:9 on the dark sky, in both themes
        const b = await cadre.boundingBox();
        assert.ok(Math.abs(b.width / b.height - 16 / 9) < 0.03, `ratio ${b.width / b.height}`);
        assert.equal(await cadre.evaluate((e: Element) => getComputedStyle(e).backgroundColor), 'rgb(11, 11, 16)');
        // the star's limb at the left, bodies to its right
        assert.ok(await clairs(page, 0, largeur * 0.12) >= PEINT, 'bord de l’étoile');
        assert.ok(await clairs(page, largeur * 0.55, largeur * 0.98) >= PEINT, 'corps');
        // no label, no orbit name, no control, nothing focusable, no word at all
        assert.equal((await page.locator('.rg-portrait').innerText()).trim(), '');
        assert.equal(await page.locator('button, a, input, select, textarea, [tabindex], [role="button"]').count(), 0);
        const html = await page.locator('#racine').innerHTML();
        for (const nom of ['Nom-p0', 'Nom-soleil', 'Système-neutre']) assert.ok(!html.includes(nom), nom);
        await page.screenshot({ path: `${SHOTS}/portrait-${largeur + 32}-${theme}.png` });
      } finally { await page.close(); }
  };
  it('390 px, thème sombre : 11 corps, le bord de l’étoile et les 10 planètes en rang, sans « + n astres », sans nom ni contrôle', () => onzeCorps(358, 'sombre'));
  it('390 px, thème clair : 11 corps, le bord de l’étoile et les 10 planètes en rang, sans « + n astres », sans nom ni contrôle', () => onzeCorps(358, 'clair'));
  it('1280 px, thème sombre : 11 corps, le bord de l’étoile et les 10 planètes en rang, sans « + n astres », sans nom ni contrôle', () => onzeCorps(1248, 'sombre'));
  it('1280 px, thème clair : 11 corps, le bord de l’étoile et les 10 planètes en rang, sans « + n astres », sans nom ni contrôle', () => onzeCorps(1248, 'clair'));

  it('un système sans corps : l’étoile seule, au milieu, rien sur les bords, pas de « + n astres »', async () => {
    const page = await ouvrir(interieur([ETOILE]));
    try {
      await attendreClairs(page, 358 * 0.4, 358 * 0.6);
      assert.equal(await page.locator('.rg-portrait-cadre').getAttribute('data-corps'), '0');
      assert.ok(await clairs(page, 0, 358 * 0.08) < PEINT && await clairs(page, 358 * 0.92, 358) < PEINT, 'rien sur les bords');
      assert.equal(await page.locator('.rg-portrait-omis').count(), 0);
      await page.screenshot({ path: `${SHOTS}/portrait-sans-corps.png` });
    } finally { await page.close(); }
  });

  it('huit corps : les huit en rang, aucun « + n astres »', async () => {
    const page = await ouvrir(interieur([ETOILE, ...corps(9)]));
    try {
      assert.equal(await page.locator('.rg-portrait-cadre').getAttribute('data-corps'), '8');
      assert.equal(await page.locator('.rg-portrait-omis').count(), 0);
    } finally { await page.close(); }
  });

  it('lecture en cours : cadre sur le ciel, aria-busy, ni étoile ni corps, aucun spinner ni texte', async () => {
    const page = await ouvrir(null);
    try {
      const cadre = page.locator('.rg-portrait-cadre');
      await page.waitForFunction(() => document.querySelector('.rg-portrait-cadre')?.getAttribute('aria-busy') === 'true');
      assert.equal(await cadre.evaluate((e: Element) => getComputedStyle(e).backgroundColor), 'rgb(11, 11, 16)');
      await deuxImages(page);
      assert.ok(await clairs(page, 0, 358) < PEINT, 'le ciel seul');
      assert.equal((await page.locator('.rg-portrait').innerText()).trim(), '');
      await page.screenshot({ path: `${SHOTS}/portrait-chargement.png` });
    } finally { await page.close(); }
  });

  it('lecture échouée : rien du tout, ni cadre ni message', async () => {
    const page = await ouvrir(null, { echec: true });
    try {
      await page.waitForSelector('#racine > div', { state: 'attached' });
      assert.equal(await page.locator('#racine').innerHTML(), '<div style="width: 358px;"></div>');
    } finally { await page.close(); }
  });

  it('noyau non chargé : le cadre garde le bord de l’étoile, sans corps', async () => {
    const page = await browser.newPage({ viewport: { width: 390, height: 700 } });
    try {
      await page.route('**/*.wasm', (r: Any) => r.abort());
      const q = new URLSearchParams({ d: JSON.stringify(interieur([ETOILE, ...corps(5)])), w: '358' });
      await page.goto(`${base}/index.html?${q}`);
      await page.waitForSelector('.rg-portrait-cadre canvas');
      await page.waitForEvent('requestfailed', (r: Any) => r.url().endsWith('.wasm'), { timeout: 30000 }).catch(() => undefined);
      await attendreClairs(page, 0, 358 * 0.12);
      await deuxImages(page);
      assert.ok(await clairs(page, 358 * 0.5, 358) < PEINT, 'aucun corps');
    } finally { await page.close(); }
  });

  it('sans l’astre secret dans l’intérieur reçu, le portrait n’en dessine aucun (même largeur de fente, une seule planète)', async () => {
    const page = await ouvrir(interieur([ETOILE, astre('visible', 'planete', 1, 0.8)]));
    try {
      assert.equal(await page.locator('.rg-portrait-cadre').getAttribute('data-corps'), '1');
      assert.equal(await page.locator('.rg-portrait-omis').count(), 0);
    } finally { await page.close(); }
  });
});
