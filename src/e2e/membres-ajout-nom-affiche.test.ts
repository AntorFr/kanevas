// ecrans: membres, administration
// AD-connexion-7, E-4 : le MJ tape « Zo », choisit « Zoé » (le nom affiché d'un compte), « Ajouter » : « Zoé » est listée Joueur.
// La suite du même test mesure l'aide du champ : sous le champ et au-dessus de « Rôle » sur E-4 (360, 390) et E-5 (360), la ligne alignée à 1280.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { type Any, allerMembres, attendre, connecte, creerUnivers, launch, rxExact, skipBrowser, startServer } from './harnais.test.js';

const AIDE = 'Identifiant, adresse email ou nom affiché.';
const opts = { skip: skipBrowser, timeout: 120000 };
let srv: Awaited<ReturnType<typeof startServer>>;
let browser: Any;
let p: Any;

type Rect = { left: number; right: number; top: number; bottom: number };
const coupe = (a: Rect, b: Rect) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/** Rectangles of the add form « Ajouter un membre » (E-4 and E-5) at a width. */
async function mesurer(page: Any, largeur: number) {
  await page.setViewportSize({ width: largeur, height: 900 });
  await attendre(page);
  const form = page.getByRole('form', { name: 'Ajouter un membre' });
  await form.getByText(AIDE).waitFor();
  return form.evaluate((f: Any, texte: string) => {
    const r = (e: Any) => { const b = e.getBoundingClientRect(); return { left: b.left, right: b.right, top: b.top, bottom: b.bottom }; };
    const role = f.querySelector('select');
    return {
      champ: r(f.querySelector('input')),
      aide: r([...f.querySelectorAll('p')].find((p: Any) => p.textContent === texte)),
      libelle: r([...f.querySelectorAll('label')].find((l: Any) => l.htmlFor === role.id)),
      role: r(role),
      bouton: r(f.querySelector('button[type=submit]')),
    };
  }, AIDE) as Promise<Record<'champ' | 'aide' | 'libelle' | 'role' | 'bouton', Rect>>;
}

async function aideEntreChampEtRole(page: Any, ecran: string, largeur: number) {
  const m = await mesurer(page, largeur);
  const ou = `${ecran} à ${largeur} px : ${JSON.stringify(m)}`;
  assert.ok(!coupe(m.aide, m.champ), `l’aide coupe le champ, ${ou}`);
  assert.ok(!coupe(m.aide, m.libelle), `l’aide coupe « Rôle », ${ou}`);
  assert.ok(!coupe(m.aide, m.role), `l’aide coupe la liste des rôles, ${ou}`);
  assert.ok(m.aide.top >= m.champ.bottom - 0.5 && m.aide.bottom <= m.libelle.top + 0.5, `l’aide n’est pas entre le champ et « Rôle », ${ou}`);
}

async function ligneAlignee(page: Any, ecran: string) {
  const m = await mesurer(page, 1280);
  const hauts = [m.champ.top, m.role.top, m.bouton.top];
  assert.ok(Math.max(...hauts) - Math.min(...hauts) <= 2, `${ecran} à 1280 px : champ, Rôle et Ajouter à ${hauts}`);
  assert.ok(m.aide.top >= m.champ.bottom - 0.5 && !coupe(m.aide, m.role), `${ecran} à 1280 px : l’aide n’est pas sous le champ`);
}

before(async () => {
  if (skipBrowser) return;
  srv = await startServer();
  browser = await launch();
  const zoe = await connecte(browser, srv.base, 'Léa');
  const r = await zoe.ctx.request.patch('/api/moi', { data: { pseudo: 'Zoé' } });
  assert.equal(r.status(), 200);
  p = (await connecte(browser, srv.base, 'Antor')).page;
  await creerUnivers(p, 'Nom affiché');
  await p.getByRole('heading', { name: 'Nom affiché', level: 1 }).waitFor();
  await allerMembres(p);
}, { timeout: 120000 });

after(async () => {
  await browser?.close();
  srv?.stop();
});

test('E-4 : « Zo » propose « Zoé », la choisir puis « Ajouter » liste « Zoé » Joueur ; le texte d’aide est affiché', opts, async () => {
  assert.ok(await p.getByText('Identifiant, adresse email ou nom affiché.').isVisible());
  const champ = p.getByRole('combobox', { name: 'Identifiant du compte' });
  await champ.fill('Zo');
  const option = p.getByRole('option', { name: 'Zoé' });
  await option.waitFor();
  assert.equal(await p.getByRole('option', { name: 'lea' }).count(), 0);
  await option.click();
  assert.equal(await champ.inputValue(), 'Zoé');
  await p.getByRole('button', { name: rxExact('Ajouter') }).click();
  await p.getByLabel('Rôle de Zoé').waitFor();
  assert.match(await p.getByLabel('Rôle de Zoé').evaluate((e: Any) => e.value ?? e.textContent), /joueur/i);
  await attendre(p);

  await ligneAlignee(p, 'E-4');
  for (const largeur of [360, 390]) await aideEntreChampEtRole(p, 'E-4', largeur);
  const liste = await (await p.context().request.get('/api/univers')).json();
  const univers = (liste.univers ?? liste).find((u: Any) => u.nom === 'Nom affiché')?.id;
  assert.ok(univers, JSON.stringify(liste));
  const admin = (await connecte(browser, srv.base, 'Admin')).page;
  await admin.goto(`/administration/univers/${univers}`);
  await ligneAlignee(admin, 'E-5');
  await aideEntreChampEtRole(admin, 'E-5', 360);
});
