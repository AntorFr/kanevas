// ecrans: bibliotheque-agentique
import assert from 'node:assert/strict';
import { type ChildProcess, spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';
import { attendreServeurPret, withStartupLock } from './harnais.test.js';

// E-39 on the stub's own world (AD-ajout-6): the three added skills the seed lays down are read as the administrator sees
// them. The effect (who an import opens to) is proven at the door, src/routes/agentique-livres-ensemble-besoin.test.ts.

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
  db: string;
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
    db: join(dossier, 'kanevas.db'),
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


async function capture(page: Page, nom: string) {
  await page.screenshot({ path: join(SHOTS, `${nom}.png`), fullPage: true });
}

describe('E-39 sur le monde du bouchon : les skills ajoutées', { skip: raisonSaut }, () => {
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

  test('E-39 · « Préparer une séance » pour tous, « Notes du MJ » MJ uniquement, « Brouillon » nulle part, aucun geste d’écriture', async () => {
    const s = await demarrer();
    try {
      const { page } = await connecter(s, 'admin');
      await page.goto('/administration/bibliotheque');
      await page.getByRole('heading', { name: 'Bibliothèque agentique' }).waitFor();
      const lignes = page.getByRole('table', { name: 'Éléments agentiques' }).locator('tbody tr');
      const seance = lignes.filter({ hasText: 'Préparer une séance' });
      const notes = lignes.filter({ hasText: 'Notes du MJ' });
      const brouillon = lignes.filter({ hasText: 'Brouillon' });
      await seance.getByText('Ajouté', { exact: true }).waitFor();
      await seance.getByText('Non globale', { exact: true }).waitFor();
      await seance.getByText('Essai Kanka · pour tous').waitFor();
      await notes.getByText('Essai Kanka · MJ uniquement').waitFor();
      await brouillon.getByText('Nulle part', { exact: true }).waitFor();
      assert.equal(await notes.getByText('pour tous').count(), 0);
      // Panel closed at 1440 px: every row has the same height (« Non globale » stays on one line).
      await page.setViewportSize({ width: 1440, height: 900 });
      const hauteursFermees = await page.getByRole('table', { name: 'Éléments agentiques' }).locator('tbody tr').evaluateAll((trs) => trs.map((t) => Math.round(t.getBoundingClientRect().height)));
      assert.ok(hauteursFermees.length >= 4, 'several rows');
      assert.ok(Math.max(...hauteursFermees) - Math.min(...hauteursFermees) <= 4, `rows of regular height with the panel closed (${hauteursFermees.join(', ')})`);
      await notes.getByRole('button', { name: /Notes du MJ/ }).click();
      await page.getByRole('heading', { name: 'Actif dans' }).waitFor();
      await page.getByText('Essai Kanka · MJ uniquement').nth(1).waitFor();
      for (const nom of [/^Ajouter/, /^Modifier/, /^Importer/, /^Supprimer/]) assert.equal(await page.getByRole('button', { name: nom }).count(), 0, String(nom));
      await capture(page, 'e39-bouchon-ajoutes');
      // AD-sourcesys-4 / B-146: the seed's system import reads as a chip, with its universe count, and no gesture imports.
      const rappel = lignes.filter({ hasText: 'Rappel du système' });
      await rappel.getByText("Système d'essai — 2 univers · pour tous").waitFor();
      await rappel.getByRole('button', { name: /Rappel du système/ }).click();
      await page.getByRole('heading', { name: 'Actif dans' }).waitFor();
      assert.equal(await page.getByText("Système d'essai — 2 univers · pour tous").count(), 2);
      assert.equal(await page.getByRole('button', { name: /import/i }).count(), 0);
      await capture(page, 'e39-bouchon-chip-systeme');
      // E-39 (maquette): the panel sits beside the table, never over it, and the chip reads whole at 1440 px.
      await page.setViewportSize({ width: 1440, height: 900 });
      const liste = await page.locator('.biblio-liste').boundingBox();
      const lateral = await page.locator('aside.panneau-lateral').boundingBox();
      const chip = await rappel.getByText("Système d'essai — 2 univers · pour tous").boundingBox();
      assert.ok(liste && lateral && chip, 'list, panel and chip are laid out');
      assert.ok(lateral.x >= liste.x + liste.width - 1, `the panel (x=${lateral.x}) starts after the list (right=${liste.x + liste.width})`);
      assert.ok(chip.x + chip.width <= liste.x + liste.width + 1, 'the chip stays inside the list, not under the panel');
      const defile = await page.locator('.biblio-liste').evaluate((el) => el.scrollWidth - el.clientWidth);
      assert.ok(defile <= 1, `the list does not scroll sideways at 1440 px (${defile})`);
      // Panel open: the chips stay on one line, so the rows keep a regular height (no 2-3 line chip).
      const hauteurs = await page.getByRole('table', { name: 'Éléments agentiques' }).locator('tbody tr').evaluateAll((trs) => trs.map((t) => Math.round(t.getBoundingClientRect().height)));
      assert.ok(hauteurs.length >= 4, 'several rows');
      assert.ok(Math.max(...hauteurs) - Math.min(...hauteurs) <= 4, `rows of regular height with the panel open (${hauteurs.join(', ')})`);
      const hChip = await rappel.getByText("Système d'essai — 2 univers · pour tous").evaluate((e) => e.getBoundingClientRect().height);
      assert.ok(hChip <= 30, `the system chip is on one line (${hChip})`);
      await capture(page, 'e39-bouchon-chip-systeme-1440');
      // The system's row goes (a bare one, universes detached first): the chip is gone after a reload, the element stays.
      const Base = (await import('better-sqlite3')).default;
      const base = new Base(s.db);
      try {
        base.pragma('foreign_keys = ON');
        const sid = Number(base.prepare("INSERT INTO systemes_jeu (nom, cree_le) VALUES ('Système nu', '2026-01-01')").run().lastInsertRowid);
        const eid = String((base.prepare("SELECT id FROM elements_agentiques WHERE nom = 'Rappel du système'").get() as { id: number }).id);
        const put = await page.request.put(`/api/instance/agentique/elements/${eid}/imports/systemes/${sid}`, { data: { visibilite: 'mj' } });
        assert.equal(put.status(), 201);
        await page.reload();
        await lignes.filter({ hasText: 'Rappel du système' }).getByText('Système nu — 0 univers · MJ uniquement').waitFor();
        base.prepare('DELETE FROM systemes_jeu WHERE id = ?').run(sid);
        await page.reload();
        const apres = page.getByRole('table', { name: 'Éléments agentiques' }).locator('tbody tr').filter({ hasText: 'Rappel du système' });
        await apres.getByText("Système d'essai — 2 univers · pour tous").waitFor();
        assert.equal(await page.getByText('Système nu').count(), 0);
      } finally {
        base.close();
      }
    } finally {
      s.stop();
    }
  });
});
