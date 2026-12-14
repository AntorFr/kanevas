// ecrans: jetons
// E-23: at 390 px the three segments of « Niveau » hold on one line AND each label reads on one line (docs/ecrans.md, B-134).
// Written from the need: « Lecture + écriture » must not wrap inside its segment.
// The real app runs in stub mode on in-memory SQLite, driven by a real Chromium.
// Screenshots go to $JETONS_ADMIN_NIVEAU_CAPTURES (default /tmp/jetons-niveau-admin-captures), outside the tree.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { after, before, test } from 'node:test';
import { type Any, attendre, connecte, launch, skipBrowser } from './harnais.test.js';

process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
process.env.FRONTEND_DIR = process.cwd() + '/dist/public';
delete process.env.DB_PATH;
delete process.env.KANEVAS_SANS_SEMIS;

const { buildApp } = await import('../app.js');
const { semerBouchon } = await import('../bouchon/depart.js');

const opts = { skip: skipBrowser };
const CAP = process.env.JETONS_ADMIN_NIVEAU_CAPTURES ?? '/tmp/jetons-niveau-admin-captures';
let browser: Any;
const ouverts: Array<{ close: () => Promise<unknown> }> = [];
before(async () => {
  mkdirSync(CAP, { recursive: true });
  if (!skipBrowser) browser = await launch();
});
after(async () => {
  await browser?.close();
  for (const a of ouverts) await a.close().catch(() => {});
});

async function monde() {
  const app = await buildApp();
  assert.ok(semerBouchon(app.db));
  ouverts.push(app);
  await app.listen({ host: '127.0.0.1', port: 0 });
  const base = `http://127.0.0.1:${(app.server.address() as { port: number }).port}`;
  return { app, base };
}
async function ouvrirFormulaire(page: Any) {
  await page.goto('/compte/jetons');
  await attendre(page);
  await page.getByRole('button', { name: 'Créer un jeton' }).first().click();
  await page.getByLabel('Nom').fill('Jeton de test');
}
const niveau = (page: Any) => page.getByRole('radiogroup', { name: 'Niveau' });

test('390_px_chaque_libelle_de_segment_tient_sur_une_ligne_clair_et_sombre', opts, async () => {
  const m = await monde();
  const { ctx, page } = await connecte(browser, m.base, 'Admin');
  await page.setViewportSize({ width: 390, height: 844 });
  await ouvrirFormulaire(page);
  for (const theme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme: theme });
    const r = await niveau(page).evaluate((el: Any) =>
      [...el.querySelectorAll('[role=radio]')].map((x: Any) => {
        const range = document.createRange();
        range.selectNodeContents(x);
        const lignes = new Set([...range.getClientRects()].map((q: Any) => Math.round(q.top))).size;
        return { texte: (x.textContent ?? '').trim(), lignes, rogne: x.scrollWidth > x.clientWidth + 1 };
      }),
    );
    assert.deepEqual(r.map((x: Any) => x.texte), ['Lecture', 'Lecture + écriture', 'Administrateur']);
    assert.deepEqual(r.map((x: Any) => x.lignes), [1, 1, 1], `${theme} : chaque libellé sur une ligne`);
    assert.deepEqual(r.map((x: Any) => x.rogne), [false, false, false], `${theme} : aucun libellé rogné`);
    await page.screenshot({ path: `${CAP}/390-libelles-${theme}.png` });
  }
  await ctx.close();
});
