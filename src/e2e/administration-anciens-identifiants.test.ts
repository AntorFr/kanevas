// ecrans: administration
// E-5 « Anciens identifiants et adresses » (B-connexion-10, P-2 step 5): what the instance admin sees and does.
// Named failures: the panel is missing or not last; a row lacks the value, its badge, the name or the date; the release
// keeps the row or says nothing; an already free value leaves the row; a failed release closes the dialog; offline the
// button stays active; a long value widens the panel; at 360 px the page scrolls sideways or the button is narrow.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { type Any, attendre, connecte, launch, rxExact, skipBrowser, startServer } from './harnais.test.js';

const opts = { skip: skipBrowser, timeout: 180000 };
const TITRE = 'Anciens identifiants et adresses';
const VIDE = 'Aucun ancien identifiant ni adresse réservé.';
let srv: Awaited<ReturnType<typeof startServer>>;
let browser: Any;
let admin: Any;
const comptes: Record<string, Any> = {};

before(async () => {
  if (skipBrowser) return;
  srv = await startServer();
  browser = await launch();
  admin = await connecte(browser, srv.base, 'Admin');
  for (const nom of ['Léa', 'Teo', 'Mira']) comptes[nom] = await connecte(browser, srv.base, nom);
}, { timeout: 180000 });

after(async () => {
  await browser?.close();
  srv?.stop();
});

async function ecrire(qui: string, data: Record<string, string>) {
  const r = await comptes[qui].ctx.request.patch('/api/moi', { data });
  assert.equal(r.status(), 200, await r.text());
}

const panneau = (p: Any) => p.getByRole('region', { name: TITRE });
const ligne = (p: Any, valeur: string) => panneau(p).locator('tbody tr').filter({ has: p.getByText(valeur, { exact: true }) });
const dans30Jours = () =>
  new Date(Date.now() + 30 * 86_400_000).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });

async function ouvrir(largeur = 1280) {
  const p = admin.page;
  await p.setViewportSize({ width: largeur, height: 900 });
  await p.goto('/administration');
  await p.getByRole('heading', { name: 'Administration', level: 1 }).waitFor();
  await panneau(p).waitFor();
  await attendre(p);
  return p;
}

/** Releases every listed value through the door, so that a test starts from an empty panel. */
async function vider() {
  const { cles } = await (await admin.ctx.request.get('/api/instance/cles-connexion')).json();
  for (const c of cles) assert.equal((await admin.ctx.request.delete(`/api/instance/cles-connexion/${c.id}`)).status(), 204);
}

/** The mockup's button (docs/maquettes/e05-administration.html): bordered, filled, small, with a 14 px Lucide icon. */
async function boutonBordeAvecIcone(bouton: Any, hauteur: number) {
  const vu = await bouton.evaluate((b: Element) => {
    const s = getComputedStyle(b);
    const icone = b.querySelector('svg')?.getBoundingClientRect();
    return { bord: s.borderTopColor, epaisseur: s.borderTopWidth, fond: s.backgroundColor, hauteur: b.getBoundingClientRect().height, icone: icone?.width };
  });
  const transparent = 'rgba(0, 0, 0, 0)';
  assert.equal(vu.epaisseur, '1px');
  assert.notEqual(vu.bord, transparent, 'la bordure de « Libérer » ne se voit pas');
  assert.notEqual(vu.fond, transparent, '« Libérer » est un texte nu');
  assert.equal(vu.hauteur, hauteur, 'petite taille (26 px, 36 px sur téléphone)');
  assert.equal(vu.icone, 14, '« Libérer » porte son icône');
}

test('la valeur quittée se lit sur le dernier panneau, se libère après confirmation', opts, async () => {
  await ecrire('Léa', { login: 'lea.b', pseudo: 'Léa la Grande' });
  const date = dans30Jours();
  const p = await ouvrir();

  const titres = await p.getByRole('heading', { level: 2 }).allInnerTexts();
  assert.equal(titres.at(-1).toLowerCase(), TITRE.toLowerCase(), titres.join(' | '));
  await p.getByRole('heading', { name: 'Jetons d’API' }).waitFor();
  await panneau(p).getByText('Il se libère seul 30 jours après ce changement').waitFor();

  const l = ligne(p, 'lea');
  await l.waitFor();
  assert.equal(await panneau(p).locator('tbody tr').count(), 1);
  const cellules = (await l.locator('td').allInnerTexts()).map((t: string) => t.replace(/\s+/g, ' ').trim());
  assert.equal(cellules[0], 'lea Identifiant');
  assert.equal(cellules[1], 'Léa la Grande');
  assert.equal(cellules[3], date);
  assert.equal(cellules[4], 'Libérer');
  await boutonBordeAvecIcone(l.getByRole('button', { name: /^Libérer/ }), 26);
  // The panel shows no current login.
  assert.equal(await panneau(p).getByText('lea.b').count(), 0);

  await l.getByRole('button', { name: /^Libérer/ }).click();
  const boite = p.getByRole('alertdialog', { name: 'Libérer cette ancienne valeur ?' });
  await boite.getByText('« lea » ne mènera plus au compte de Léa la Grande, et un autre compte pourra la prendre.').waitFor();
  await boite.getByRole('button', { name: rxExact('Annuler') }).click();
  await boite.waitFor({ state: 'hidden' });
  assert.equal(await ligne(p, 'lea').count(), 1);

  await l.getByRole('button', { name: /^Libérer/ }).click();
  await boite.getByRole('button', { name: rxExact('Libérer la valeur') }).click();
  await p.getByText('Ancienne valeur libérée.').waitFor();
  await panneau(p).getByText(VIDE).waitFor();
  assert.equal(await boite.count(), 0);
});

test('une valeur libérée entre-temps : « Cette valeur est déjà libre. » et la ligne part', opts, async () => {
  await vider();
  await ecrire('Teo', { login: 'teo.b' });
  const p = await ouvrir();
  await ligne(p, 'teo').waitFor();
  await vider();
  await ligne(p, 'teo').getByRole('button', { name: /^Libérer/ }).click();
  await p.getByRole('button', { name: rxExact('Libérer la valeur') }).click();
  await p.getByText('Cette valeur est déjà libre.').waitFor();
  await panneau(p).getByText(VIDE).waitFor();
  assert.equal(await p.getByRole('alertdialog').count(), 0);
});

test('chargement, erreur de lecture puis « Réessayer », présent aussi quand les univers ne se chargent pas', opts, async () => {
  const p = admin.page;
  let lacher!: () => void;
  const retenue = new Promise<void>((r) => { lacher = r; });
  const motif = '**/api/instance/cles-connexion';
  await p.route(motif, async (route: Any) => {
    await retenue;
    await route.fulfill({ status: 500, contentType: 'application/json', body: '{}' });
  });
  await p.route('**/api/instance/univers', (route: Any) => route.fulfill({ status: 500, contentType: 'application/json', body: '{}' }));
  await p.goto('/administration');
  await panneau(p).getByText('Chargement des anciens identifiants et adresses…').waitFor();
  lacher();
  await panneau(p).getByText('Impossible de charger les anciens identifiants et adresses.').waitFor();
  await p.getByText('Impossible de charger les univers.').waitFor();
  await p.unroute(motif);
  await panneau(p).getByRole('button', { name: 'Réessayer' }).click();
  await panneau(p).getByText(VIDE).waitFor();
  await p.unroute('**/api/instance/univers');
});

test('libération en échec : la boîte reste et le dit ; hors connexion « Libérer » est inactif', opts, async () => {
  await vider();
  await ecrire('Mira', { login: 'mira.b' });
  const p = await ouvrir();
  const motif = '**/api/instance/cles-connexion/*';
  await p.route(motif, (route: Any) => route.fulfill({ status: 500, contentType: 'application/json', body: '{}' }));
  await ligne(p, 'mira').getByRole('button', { name: /^Libérer/ }).click();
  const boite = p.getByRole('alertdialog');
  await boite.getByRole('button', { name: rxExact('Libérer la valeur') }).click();
  await boite.getByText('L’action n’a pas abouti. Réessayez.').waitFor();
  assert.equal(await boite.count(), 1);
  await boite.getByRole('button', { name: rxExact('Annuler') }).click();
  await boite.waitFor({ state: 'hidden' });
  assert.equal(await ligne(p, 'mira').count(), 1);
  await p.unroute(motif);

  const bouton = ligne(p, 'mira').getByRole('button', { name: /^Libérer/ });
  assert.equal(await bouton.isDisabled(), false);
  await admin.ctx.setOffline(true);
  await p.waitForFunction(() => !navigator.onLine);
  await p.waitForFunction(() => {
    const b = document.querySelector<HTMLButtonElement>('.anciens-identifiants tbody button')!;
    return b.disabled || b.getAttribute('aria-disabled') === 'true';
  });
  await admin.ctx.setOffline(false);
});

test('à 360 px : chaque cellule sous son en-tête, « Libérer » sur toute la ligne, aucun défilement horizontal, même avec de longues valeurs', opts, async () => {
  // A long mail that signed someone in cannot be had from the stub sign-in: the list is served to the screen.
  const mail = 'une-adresse-vraiment-tres-longue-sans-aucune-coupure-possible@exemple.org';
  const nomLong = 'Mira des Très Longues Marches du Nord';
  const libreLe = '2027-02-09T12:00:00.000Z';
  await admin.page.route('**/api/instance/cles-connexion', (route: Any) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ cles: [{ id: 1, champ: 'mail', valeur: mail, compte: { id: 1, nom: nomLong }, vueLe: null, libreLe }] }),
  }));

  for (const largeur of [360, 800, 1280]) {
    const p = await ouvrir(largeur);
    await ligne(p, mail).waitFor();
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true, `${largeur} px : la page défile`);
    assert.equal(await panneau(p).getByText('Adresse email', { exact: true }).count(), 1);
    assert.equal(await panneau(p).getByText('inconnue', { exact: true }).count(), 1);
  }

  const p = await ouvrir(360);
  const l = ligne(p, mail);
  await l.waitFor();
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true);
  const rangee = await l.boundingBox();
  const bouton = await l.getByRole('button', { name: /^Libérer/ }).boundingBox();
  assert.ok(bouton.width >= rangee.width - 32, `bouton ${bouton.width} px pour une ligne de ${rangee.width} px`);
  await boutonBordeAvecIcone(l.getByRole('button', { name: /^Libérer/ }), 36);
  const prefixes = await l.locator('td').evaluateAll((tds: Element[]) => tds.map((td) => getComputedStyle(td, '::before').content));
  assert.deepEqual(prefixes, ['"Ancienne valeur"', '"Compte"', '"Dernière connexion"', '"Libre le"', 'none']);
  const nom = l.getByTitle(nomLong);
  assert.equal(await nom.evaluate((e: Element) => getComputedStyle(e).textOverflow), 'ellipsis');
  await p.unroute('**/api/instance/cles-connexion');
});
