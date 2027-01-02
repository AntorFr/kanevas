// ecrans: administration, bibliotheque-agentique
// temoin: bibliotheque-agentique
import assert from 'node:assert/strict';
import { type ChildProcess, spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';
import { attendreServeurPret, withStartupLock } from './harnais.test.js';

// E-39 (B-146, P-39): the administrator opens the agentic library from E-5, reads the two delivered elements and
// their bodies, finds no write gesture; a GM typing the address reads « Page introuvable. ». The effect (what the
// route returns, for whom) is proven at the door, src/routes/instance-agentique-elements.test.ts. Screenshots: $E2E_SHOTS.

const require = createRequire(import.meta.url);
type PW = typeof import('playwright');
function chargerPlaywright(): PW | null {
  for (const chemin of ['playwright', '/usr/lib/node_modules/playwright', '/usr/local/lib/node_modules/playwright']) {
    try {
      return require(chemin) as PW;
    } catch {
      /* try the next one */
    }
  }
  return null;
}
const pw = chargerPlaywright();
const raisonSaut = pw ? false : 'playwright introuvable (ni local ni global)';
type Browser = import('playwright').Browser;
type BrowserContext = import('playwright').BrowserContext;
type Page = import('playwright').Page;

let browser: Browser;
const SHOTS = process.env.E2E_SHOTS ?? join(tmpdir(), 'kanevas-e2e-shots');

async function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = createServer();
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address() as { port: number };
      srv.close(() => resolve(port));
    });
    srv.on('error', reject);
  });
}

interface Serveur {
  base: string;
  stop: () => void;
}

// Startups share the harness lock: one server or browser launching at a time on the pod.
function demarrer(...args: Parameters<typeof demarrerSansVerrou>): ReturnType<typeof demarrerSansVerrou> {
  return withStartupLock(() => demarrerSansVerrou(...args));
}

async function demarrerSansVerrou(): Promise<Serveur> {
  const port = await freePort();
  const dossier = mkdtempSync(join(tmpdir(), 'kanevas-e2e-'));
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    PORT: String(port),
    NODE_ENV: 'development',
    KANEVAS_STUB: '1',
    KANEVAS_SANS_SEMIS: '1', // these tests build their own world
    DB_PATH: join(dossier, 'kanevas.db'),
    SESSION_SECRET: 'e2e-secret-0123456789',
  };
  for (const k of Object.keys(env)) if (k.startsWith('OIDC_')) delete env[k];
  const child: ChildProcess = spawn('node', ['--import', 'tsx', 'src/server.ts'], { env, stdio: 'ignore' });
  const base = `http://127.0.0.1:${port}`;
  try {
    await attendreServeurPret(child, base, () => '');
  } catch (e) {
    child.kill('SIGKILL');
    throw e;
  }
  return {
    base,
    stop: () => {
      child.kill('SIGKILL');
      rmSync(dossier, { recursive: true, force: true });
    },
  };
}

const NOMS: Record<string, string> = { antor: 'Antor', lea: 'Léa', teo: 'Teo', mira: 'Mira', admin: 'Admin' };

async function connecter(s: Serveur, compte: string): Promise<{ ctx: BrowserContext; page: Page }> {
  const ctx = await browser.newContext({ baseURL: s.base, viewport: { width: 1280, height: 900 } });
  ctx.setDefaultTimeout(8000);
  const page = await ctx.newPage();
  await page.goto('/connexion-bouchon');
  await page.getByRole('button', { name: `Se connecter en tant que ${NOMS[compte]}` }).click();
  await page.waitForLoadState('networkidle');
  return { ctx, page };
}

async function creerUnivers(ctx: BrowserContext, nom: string, description = ''): Promise<number> {
  const rep = await ctx.request.post('/api/univers', { data: { nom, description } });
  assert.equal(rep.status(), 201, 'seed: create universe');
  return ((await rep.json()) as { id: number }).id;
}

async function ajouter(ctx: BrowserContext, univers: number, username: string, role: 'mj' | 'joueur') {
  const rep = await ctx.request.post(`/api/univers/${univers}/membres`, { data: { username, role } });
  assert.equal(rep.status(), 201, `seed: add ${username}`);
}

async function capture(page: Page, nom: string) {
  await page.screenshot({ path: join(SHOTS, `${nom}.png`), fullPage: true });
}


async function ouvrirBibliotheque(page: Page) {
  await page.goto('/administration');
  await page.waitForLoadState('networkidle');
  const menu = page.getByRole('button', { name: 'Menu' });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole('link', { name: 'Bibliothèque agentique' }).last().click();
  await page.getByRole('heading', { name: 'Bibliothèque agentique' }).waitFor();
}

describe('E-39 Bibliothèque agentique (B-146, P-39)', { skip: raisonSaut }, () => {
  before(async () => {
    if (!existsSync(join(process.cwd(), 'dist/public/index.html'))) {
      const r = spawnSync('npm', ['run', 'build'], { stdio: 'inherit' });
      assert.equal(r.status, 0, 'npm run build');
    }
    browser = await withStartupLock(() => pw!.chromium.launch());
  });
  after(async () => {
    await browser?.close();
  });

  for (const [theme, largeur] of [['light', 1280], ['dark', 1280], ['light', 390], ['dark', 390]] as const) {
    test(`E-39 · ${theme} ${largeur} px : de E-5 à la bibliothèque, les deux éléments livrés, leur corps, aucun geste d’écriture`, async () => {
      const s = await demarrer();
      try {
        const admin = await connecter(s, 'admin');
        const ctx = await browser.newContext({ storageState: await admin.ctx.storageState(), colorScheme: theme, baseURL: s.base, viewport: { width: largeur, height: 900 } });
        ctx.setDefaultTimeout(8000);
        const page = await ctx.newPage();
        await ouvrirBibliotheque(page);
        assert.match(page.url(), /\/administration\/bibliotheque$/);
        await page.getByText('L’ajout, la modification et l’import se font par l’API ou le MCP.').waitFor();
        const tableau = page.getByRole('table', { name: 'Éléments agentiques' });
        const lignes = tableau.locator('tbody tr');
        assert.equal(await lignes.count(), 2);
        const base = lignes.filter({ hasText: 'Instruction de base' });
        const trajet = lignes.filter({ hasText: 'Trajet dans la galaxie' });
        await base.getByText('Partout', { exact: true }).waitFor();
        await base.getByText('Globale', { exact: true }).waitFor();
        await trajet.getByText('Non globale', { exact: true }).waitFor();
        await trajet.getByText(/Là où l.outil Galaxie est activé/).waitFor();
        assert.equal(await tableau.getByText('Livré', { exact: true }).count(), 2);
        await capture(page, `e39-liste-${theme}-${largeur}`);

        await base.getByRole('button', { name: /Instruction de base/ }).click();
        const panneau = page.getByRole('complementary', { name: 'Élément Instruction de base' });
        await panneau.getByText('Livré avec le produit').waitFor();
        await panneau.getByRole('heading', { name: 'Texte' }).waitFor();
        assert.ok(((await panneau.locator('.biblio-texte').innerText()) ?? '').trim().length > 20, 'the body of the base instruction is shown');
        await capture(page, `e39-base-${theme}-${largeur}`);

        await trajet.getByRole('button', { name: /Trajet dans la galaxie/ }).click();
        const panneau2 = page.getByRole('complementary', { name: 'Élément Trajet dans la galaxie' });
        await panneau2.getByText('Livré avec le produit').waitFor();
        assert.ok(((await panneau2.locator('.biblio-texte').innerText()) ?? '').trim().length > 20, 'the body of the skill is shown');
        assert.equal(await page.locator('aside.panneau-lateral').count(), 1);
        await capture(page, `e39-trajet-${theme}-${largeur}`);

        // read-only: no add, edit, import or delete control anywhere on the page
        const gestes = page.getByRole('button', { name: /ajouter|modifier|importer|supprimer|enregistrer|créer/i });
        assert.equal(await gestes.count(), 0);
        assert.equal(await page.locator('input[type=file], textarea, form').count(), 0);
        await ctx.close();
      } finally {
        s.stop();
      }
    });
  }

  test('E-39 · filtres : « Ajouté » sans rien d’ajouté dit « Aucun élément ajouté. », la note reste ; « Agent » dit « Aucun élément ne correspond. »', async () => {
    const s = await demarrer();
    try {
      const { page } = await connecter(s, 'admin');
      await page.goto('/administration/bibliotheque');
      await page.getByRole('heading', { name: 'Bibliothèque agentique' }).waitFor();
      await page.getByRole('radio', { name: 'Ajouté' }).check({ force: true }).catch(async () => page.getByText('Ajouté', { exact: true }).click());
      await page.getByText('Aucun élément ajouté.').first().waitFor();
      await page.getByText('L’ajout, la modification et l’import se font par l’API ou le MCP.').waitFor();
      await page.getByText('Aucun élément ajouté.').first().waitFor();
      await capture(page, 'e39-filtre-ajoute');
      await page.getByRole('button', { name: 'Effacer les filtres' }).click();
      assert.equal(await page.locator('table.tableau-donnees tbody tr').count(), 2);
      await page.getByText('Agent', { exact: true }).click();
      await page.getByText('Aucun élément ne correspond.').waitFor();
    } finally {
      s.stop();
    }
  });

  test('E-39 · exclusion : le MJ et la joueuse qui tapent l’adresse lisent « Page introuvable. » et rien de la bibliothèque', async () => {
    const s = await demarrer();
    try {
      const antor = await connecter(s, 'antor');
      const lea = await connecter(s, 'lea');
      for (const { page } of [antor, lea]) {
        await page.goto('/administration/bibliotheque');
        await page.getByText('Page introuvable.').waitFor();
        const texte = await page.locator('body').innerText();
        for (const mot of ['Instruction de base', 'Trajet dans la galaxie', 'Bibliothèque agentique', 'Partout']) assert.equal(texte.includes(mot), false, mot);
        assert.equal(await page.getByRole('link', { name: 'Bibliothèque agentique' }).count(), 0);
      }
      await capture(antor.page, 'e39-mj-introuvable');
    } finally {
      s.stop();
    }
  });
});
