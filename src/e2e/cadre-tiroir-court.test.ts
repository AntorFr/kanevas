// ecrans: fiche
// sujet: cadre
// Black-box re-check of kanevas-rv-cadre, finding « E-9 MJ, 390×526 : « Paramètres » est sous le pied », carried to the
// universe's bar of the documents frame (docs/ecrans.md « The documents frame »): the sidebar and its drawer are gone
// from a universe (B-170); the last line of the GM's menu E-42 (« Paramètres ») and its account block must stay reachable
// on a short phone, where the menu is one full-screen column that scrolls.
//
// TEST PLAN (expected values are written by hand, from the need)
//   nominal   : MJ on a sheet (E-9), 390×526, light theme and dark theme: after scrolling the menu, « Paramètres »
//               is inside the viewport and is the topmost element at its centre
//   bords     : heights 480 (shorter), 640 and 641: « Paramètres » reachable too; width 390 only
//   joueur    : a player's menu has no « Paramètres »; « Se déconnecter », its last control, is reachable at 390×526
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import {
  type Any,
  ajouterMembre,
  allerMembres,
  attendre,
  ouvrirMenuUnivers,
  connecte,
  creerFiche,
  creerUnivers,
  launch,
  skipBrowser,
  startServer,
} from './harnais.test.js';

const opts = { skip: skipBrowser };
let srv: Awaited<ReturnType<typeof startServer>>;
let browser: Any;
let antor: Any;
let lea: Any;
const FICHE = '/univers/1/fiche/1';

before(async () => {
  if (skipBrowser) return;
  srv = await startServer();
  browser = await launch();
  antor = (await connecte(browser, srv.base, 'Antor')).page;
  lea = (await connecte(browser, srv.base, 'Léa')).page;
  await creerUnivers(antor, 'Lame d’Ébène');
  await allerMembres(antor);
  await ajouterMembre(antor, 'lea', 'Joueur');
  await creerFiche(antor, 'personnage', 'Maître Aldric');
});

after(async () => {
  if (skipBrowser) return;
  await browser?.close();
  srv?.stop();
});

const menuUnivers = (p: Any) => p.getByRole('dialog', { name: /^Menu de l.univers$/ });

// A player cannot read the sheet (no section for the players): the server answers its bare « Page introuvable. » to the
// numeric address (B-101), without the bar; the menu is then opened on the universe page.
async function ouvrirMenu(p: Any, hauteur: number, adresse = FICHE): Promise<void> {
  await p.setViewportSize({ width: 390, height: hauteur });
  await p.goto(adresse);
  await attendre(p);
  await ouvrirMenuUnivers(p);
}

async function choisirTheme(p: Any, nom: 'Clair' | 'Sombre'): Promise<void> {
  await p.setViewportSize({ width: 1440, height: 900 });
  await p.goto(FICHE);
  await attendre(p);
  const menu = await ouvrirMenuUnivers(p);
  await menu.getByRole('group', { name: 'Thème' }).getByRole('button', { name: nom, exact: true }).click();
  assert.equal(await p.evaluate(() => document.documentElement.dataset.theme), nom === 'Clair' ? 'light' : 'dark');
}

/** Scrolls the line into view, then says whether it is on screen and topmost at its centre. */
async function atteignable(p: Any, cible: Any): Promise<{ ok: boolean; info: string }> {
  await cible.scrollIntoViewIfNeeded();
  const e = await cible.evaluate((el: Any) => {
    const r = el.getBoundingClientRect();
    const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return { haut: r.top, bas: r.bottom, vh: window.innerHeight, dessus: !!t && (el === t || el.contains(t)) };
  });
  return { ok: e.haut >= 0 && e.bas <= e.vh && e.dessus, info: JSON.stringify(e) };
}

for (const [theme, hauteur] of [['Clair', 526], ['Sombre', 526], ['Sombre', 480], ['Clair', 640], ['Sombre', 640], ['Sombre', 641], ['Clair', 641]] as const) {
  test(`tiroir MJ ${theme}, 390×${hauteur} : « Paramètres » atteignable et non masqué par le pied`, opts, async () => {
    await choisirTheme(antor, theme);
    await ouvrirMenu(antor, hauteur);
    const menu = menuUnivers(antor);
    const r = await atteignable(antor, menu.getByRole('link', { name: /^Paramètres/ }));
    assert.ok(r.ok, `Paramètres inatteignable : ${r.info}`);
    const membres = await atteignable(antor, menu.getByRole('link', { name: /^Membres/ }));
    assert.ok(membres.ok, `Membres inatteignable : ${membres.info}`);
    if (hauteur === 526) await antor.screenshot({ path: `/tmp/tiroir-${theme}-${hauteur}.png` });
  });
}

test('tiroir MJ sombre 390×526 : le compte du pied reste atteignable', opts, async () => {
  await choisirTheme(antor, 'Sombre');
  await ouvrirMenu(antor, 526);
  const r = await atteignable(antor, menuUnivers(antor).getByRole('button', { name: 'Se déconnecter' }));
  assert.ok(r.ok, `Se déconnecter inatteignable : ${r.info}`);
});

test('tiroir Joueur 390×526 : pas de « Paramètres », la dernière entrée « Quêtes » est atteignable', opts, async () => {
  await ouvrirMenu(lea, 526, '/univers/1');
  const menu = menuUnivers(lea);
  assert.equal(await menu.getByRole('link', { name: /^Paramètres/ }).count(), 0);
  const r = await atteignable(lea, menu.getByRole('button', { name: 'Se déconnecter' }));
  assert.ok(r.ok, `Se déconnecter inatteignable : ${r.info}`);
});
