// ecrans: cartes
// Shared gestures on the map of a system (E-23) in the surface frame (AD-cartes-rendu-4): the page's header and lists are the
// « Contenu » panel, pressed at the opening from 760 px and released below. No test of its own.
import type { Any } from './harnais.test.ts';

const etroit = (page: Any): boolean => (page.viewportSize()?.width ?? 1280) < 760;

/** The system is read and drawn: from 760 px its contents panel shows the heading; below, the sheet is closed and the map is waited for. */
export async function attendreSysteme(page: Any, titre: string | RegExp = /^Corps \(\d+\)$/): Promise<void> {
  if (etroit(page)) await page.locator('.cs-ciel[data-pret="oui"]').waitFor();
  else await page.getByRole('heading', { name: titre }).waitFor();
}

/** « Contenu » pressed: the row's button from 760 px, a line of « Commandes » below. */
export async function ouvrirContenu(page: Any): Promise<void> {
  if (etroit(page)) {
    await page.locator('.commandes').getByRole('button', { name: 'Commandes', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Contenu', exact: true }).click();
    await page.getByRole('complementary', { name: 'Contenu', exact: true }).waitFor();
    return;
  }
  const bouton = page.locator('.commandes').getByRole('button', { name: 'Contenu', exact: true });
  if ((await bouton.getAttribute('aria-pressed')) !== 'true') await bouton.click();
}

/** The selection's panel closed by its « Fermer »: the contents come back. */
export async function fermerSelection(page: Any): Promise<void> {
  await page.locator('aside.panneau-lateral').getByRole('button', { name: 'Fermer', exact: true }).first().click();
}

/** « Commandes » of the frame, menu open: the system's writes are its lines in « Éditer ». */
export async function ouvrirCommandes(page: Any): Promise<void> {
  await page.locator('.commandes').getByRole('button', { name: 'Commandes', exact: true }).click();
}
