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
  /** Pixels of the canvas, in CSS pixels: is anything painted in the box [x0, x1) × the whole height? */
  const peint = (page: Any, x0: number, x1: number) => page.evaluate(([a, b]: number[]) => {
    const c = document.querySelector('canvas') as HTMLCanvasElement;
    const k = c.width / c.getBoundingClientRect().width;
    const d = c.getContext('2d')!.getImageData(Math.floor(a * k), 0, Math.max(1, Math.floor((b - a) * k)), c.height).data;
    let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++;
    return n;
  }, [x0, x1]);
  const bordPeint = (page: Any) => page.waitForFunction(() => {
    const c = document.querySelector('canvas') as HTMLCanvasElement;
    const d = c.getContext('2d')!.getImageData(0, 0, Math.floor(c.width * 0.2), c.height).data;
    for (let i = 3; i < d.length; i += 4) if (d[i] > 0) return true;
    return false;
  }, undefined, { timeout: 30000 });
  const sprites = async (page: Any, x0: number, x1: number) => { await page.waitForFunction(([a, b]: number[]) => {
    const c = document.querySelector('canvas') as HTMLCanvasElement;
    const k = c.width / c.getBoundingClientRect().width;
    const d = c.getContext('2d')!.getImageData(Math.floor(a * k), 0, Math.floor((b - a) * k), c.height).data;
    for (let i = 3; i < d.length; i += 4) if (d[i] > 0) return true;
    return false;
  }, [x0, x1], { timeout: 30000 }); };

  const onzeCorps = async (largeur: number, theme: string) => {
      const page = await ouvrir(interieur([ETOILE, ...corps(11)]), { largeur, theme });
      try {
        await sprites(page, largeur * 0.55, largeur);
        const cadre = page.locator('.rg-portrait-cadre');
        assert.equal(await cadre.getAttribute('data-corps'), '8');
        assert.equal(await cadre.getAttribute('aria-hidden'), 'true');
        assert.equal(await cadre.getAttribute('aria-busy'), null);
        assert.equal((await page.locator('.rg-portrait-omis').innerText()).trim(), '+ 3 astres');
        // the frame is 3:2 on the dark sky, in both themes
        const b = await cadre.boundingBox();
        assert.ok(Math.abs(b.width / b.height - 1.5) < 0.02, `ratio ${b.width / b.height}`);
        assert.equal(await cadre.evaluate((e: Element) => getComputedStyle(e).backgroundColor), 'rgb(11, 11, 16)');
        // the star's edge at the left, bodies to its right
        assert.ok(await peint(page, 0, largeur * 0.3) > 0, 'bord de l’étoile');
        assert.ok(await peint(page, largeur * 0.55, largeur * 0.98) > 0, 'corps');
        // no label, no orbit, no control, nothing focusable; the only words are « + 3 astres »
        assert.equal((await page.locator('.rg-portrait').innerText()).trim(), '+ 3 astres');
        assert.equal(await page.locator('button, a, input, select, textarea, [tabindex], [role="button"]').count(), 0);
        const html = await page.locator('#racine').innerHTML();
        for (const nom of ['Nom-p0', 'Nom-soleil', 'Système-neutre']) assert.ok(!html.includes(nom), nom);
        await page.screenshot({ path: `${SHOTS}/portrait-${largeur + 32}-${theme}.png` });
      } finally { await page.close(); }
  };
  it('390 px, thème sombre : 11 corps, le bord de l’étoile et 8 corps en rang, « + 3 astres » sous le cadre, sans nom ni contrôle', () => onzeCorps(358, 'sombre'));
  it('390 px, thème clair : 11 corps, le bord de l’étoile et 8 corps en rang, « + 3 astres » sous le cadre, sans nom ni contrôle', () => onzeCorps(358, 'clair'));
  it('1280 px, thème sombre : 11 corps, le bord de l’étoile et 8 corps en rang, « + 3 astres » sous le cadre, sans nom ni contrôle', () => onzeCorps(1248, 'sombre'));
  it('1280 px, thème clair : 11 corps, le bord de l’étoile et 8 corps en rang, « + 3 astres » sous le cadre, sans nom ni contrôle', () => onzeCorps(1248, 'clair'));

  it('un système sans corps : le bord de l’étoile seul, rien à droite, pas de « + n astres »', async () => {
    const page = await ouvrir(interieur([ETOILE]));
    try {
      await bordPeint(page);
      assert.equal(await page.locator('.rg-portrait-cadre').getAttribute('data-corps'), '0');
      assert.ok(await peint(page, 0, 358 * 0.3) > 0);
      assert.equal(await peint(page, 358 * 0.5, 358), 0);
      assert.equal(await page.locator('.rg-portrait-omis').count(), 0);
      await page.screenshot({ path: `${SHOTS}/portrait-sans-corps.png` });
    } finally { await page.close(); }
  });

  it('huit corps ou moins : aucun « + n astres »', async () => {
    const page = await ouvrir(interieur([ETOILE, ...corps(8)]));
    try {
      assert.equal(await page.locator('.rg-portrait-cadre').getAttribute('data-corps'), '8');
      assert.equal(await page.locator('.rg-portrait-omis').count(), 0);
    } finally { await page.close(); }
  });

  it('lecture en cours : cadre sur le ciel, aria-busy, le bord de l’étoile seul, aucun spinner ni texte', async () => {
    const page = await ouvrir(null);
    try {
      await bordPeint(page);
      const cadre = page.locator('.rg-portrait-cadre');
      assert.equal(await cadre.getAttribute('aria-busy'), 'true');
      assert.equal(await cadre.evaluate((e: Element) => getComputedStyle(e).backgroundColor), 'rgb(11, 11, 16)');
      assert.ok(await peint(page, 0, 358 * 0.3) > 0);
      assert.equal(await peint(page, 358 * 0.5, 358), 0);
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
      await bordPeint(page);
      assert.ok(await peint(page, 0, 358 * 0.3) > 0);
      assert.equal(await peint(page, 358 * 0.5, 358), 0);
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
