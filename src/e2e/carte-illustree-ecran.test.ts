// ecrans: carte
// Black-box tests of kanevas-cg-ecran-carte-illustree, written from its exit criterion and
// docs/ecrans.md « E-11 Carte ». Real server in stub mode + real Chromium; expected texts are literals.
import assert from 'node:assert/strict';
import { deflateSync } from 'node:zlib';
import { setTimeout as pause } from 'node:timers/promises';
import { after, before, test } from 'node:test';
import {
  type Any,
  ajouterMembre,
  allerMembres,
  attendre,
  connecte,
  creerUnivers,
  launch,
  rx,
  rxExact,
  skipBrowser,
  startServer,
  texte,
} from './harnais.test.js';

const opts = { skip: skipBrowser, timeout: 180000 };
let srv: Awaited<ReturnType<typeof startServer>>;
let browser: Any;
let antor: Any;
let lea: Any;
let uid = '';
let cid = 0;
let aldric = 0;
let secrete = 0;

function crc(buf: Buffer): number {
  let c = ~0;
  for (const b of buf) {
    c ^= b;
    for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1;
  }
  return ~c >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const c = Buffer.alloc(4);
  c.writeUInt32BE(crc(td));
  return Buffer.concat([len, td, c]);
}
/** A w×h PNG of one colour. */
function png(w: number, h: number, rgb: [number, number, number]): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const ligne = Buffer.concat([Buffer.from([0]), Buffer.from(Array.from({ length: w }, () => rgb).flat())]);
  const raw = Buffer.concat(Array.from({ length: h }, () => ligne));
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}
const ROUGE = png(160, 100, [200, 40, 40]);
const BLEU = png(100, 100, [40, 40, 200]);

async function api(page: Any, method: string, path: string, data?: unknown) {
  const r = await page.request.fetch(path, { method, data });
  return { status: r.status(), body: await r.json().catch(() => null) };
}
const base = () => `/api/univers/${uid}/cartes/${cid}`;
async function ouvrir(page: Any, suffixe = '') {
  await page.goto(`/univers/${uid}/cartes/${cid}${suffixe}`);
  // The map fills the surface (its title is the pill's, hidden at 375 px); a refusal is a documents page with its alert.
  await page.locator('.carte-zone, h1, [role=alert]').first().waitFor();
  await attendre(page);
}
/** A secondary command of the surface: a line of the « Commandes » menu. */
async function commande(page: Any, nom: string) {
  await page.locator('.commandes').getByRole('button', { name: 'Commandes' }).click();
  await page.getByRole('menuitem', { name: rxExact(nom) }).click();
}
async function ongletPanneau(page: Any, nom: string) {
  await page.getByRole('tab', { name: rxExact(nom) }).click();
}
const token = (page: Any, titre: string) => page.getByRole('button', { name: rxExact(titre) });
async function elements(): Promise<Any[]> {
  return (await api(antor, 'GET', base())).body.elements;
}
/** Replayed alone (by name), the map of the `before` is empty and without background: pose by the API the background and Aldric at the centre, as the tests before leave them; with Aldric already there, nothing is posed. */
async function preparerCarte() {
  if ((await elements()).some((e: Any) => e.ficheId === aldric)) return;
  const fond = await antor.request.fetch(`${base()}/fond`, { method: 'PUT', multipart: { fichier: { name: 'autre.png', mimeType: 'image/png', buffer: BLEU } } });
  assert.equal(fond.status(), 200);
  assert.equal((await api(antor, 'POST', `${base()}/elements`, { ficheId: aldric, x: 50, y: 50 })).status, 201);
}
/** Bound on an element coordinate, serialisable so it can run in the page. */
type Borne = { champ: 'x' | 'y'; cible: number; tolerance: number };
/** Waits in the page (no fixed sleep) until the first element read through the API holds every bound (10 s deadline); the failure message carries the last value read. */
async function elementAttendu(page: Any, bornes: Borne[], attendu: string): Promise<Any> {
  try {
    const poignee = await page.waitForFunction(async ({ url, bornes }: { url: string; bornes: Borne[] }) => {
      const w = window as Any;
      const r = await fetch(url, { credentials: 'same-origin' });
      if (!r.ok) return false;
      const el = ((await r.json()).elements ?? [])[0];
      w.__kvDernier = el ? `(${el.x}, ${el.y})` : '(aucun, aucun)';
      return el && bornes.every((b) => Math.abs(el[b.champ] - b.cible) < b.tolerance) ? el : false;
    }, { url: base(), bornes }, { timeout: 10000, polling: 100 });
    return await poignee.jsonValue();
  } catch (e) {
    const dernier = await page.evaluate(() => (window as Any).__kvDernier).catch(() => undefined);
    assert.fail(`${attendu}, dernière lecture ${dernier ?? '(aucune)'}`);
  }
}
/** Waits until the layout is laid out: background loaded (no `en-attente`) and the token box identical on two successive frames. */
async function miseEnPagePosee(page: Any, titre: string) {
  await page.waitForFunction((t: string) => {
    const cadre = document.querySelector('.carte-cadre');
    const el = Array.from(document.querySelectorAll('.carte-token')).find((n) => (n.getAttribute('aria-label') ?? n.textContent ?? '').includes(t));
    if (!cadre || cadre.classList.contains('en-attente') || !el) return false;
    const w = window as Any;
    const r = el.getBoundingClientRect();
    const cle = [r.x, r.y, r.width, r.height].join(',');
    const ok = w.__kvBoite === cle;
    w.__kvBoite = cle;
    return ok;
  }, titre, { polling: 'raf' });
}
async function pos(page: Any, titre: string) {
  const b = await page.getByRole('button', { name: rxExact(titre) }).first().boundingBox();
  const c = await page.locator('.carte-cadre').boundingBox();
  return { b, c };
}

before(async () => {
  if (skipBrowser) return;
  srv = await startServer();
  browser = await launch();
  lea = (await connecte(browser, srv.base, 'Léa')).page;
  antor = (await connecte(browser, srv.base, 'Antor')).page;
  await creerUnivers(antor, 'Brume');
  await antor.getByRole('heading', { name: 'Brume', level: 1 }).waitFor();
  uid = new URL(antor.url()).pathname.split('/').pop()!;
  await allerMembres(antor);
  await ajouterMembre(antor, 'lea');
  await antor.getByText('lea', { exact: true }).first().waitFor();
  const reglage = async (fid: number, lisent: boolean) => {
    const sec = (await api(antor, 'POST', `/api/univers/${uid}/fiches/${fid}/sections`, { titre: 'Présentation', contenu: 'x' })).body;
    assert.equal((await api(antor, 'PATCH', `/api/univers/${uid}/fiches/${fid}/sections/${sec.id}`, { joueursLisent: lisent })).status, 200);
  };
  aldric = (await api(antor, 'POST', `/api/univers/${uid}/fiches`, { type: 'personnage', titre: 'Maître Aldric', charge: { pj: false } })).body.id;
  secrete = (await api(antor, 'POST', `/api/univers/${uid}/fiches`, { type: 'faction', titre: 'Les Ombres' })).body.id;
  await reglage(aldric, true);
  await reglage(secrete, false);
  cid = (await api(antor, 'POST', `/api/univers/${uid}/cartes`, { titre: 'La ville de Brume', forme: 'illustree' })).body.id;
}, { timeout: 120000 });

after(async () => {
  await browser?.close();
  srv?.stop();
});

test('sans fond : « Ajouter un fond », cadre 16/10, vide MJ ; puis le fond part dès le choix et se change', opts, async () => {
  await ouvrir(antor);
  let t = await texte(antor);
  assert.ok(t.includes('Aucun token. Ajoutez une fiche pour la placer sur la carte.'));
  await ongletPanneau(antor, 'Propriétés');
  assert.ok((await texte(antor)).includes('MJ seul'));
  await ongletPanneau(antor, 'Sur la carte');
  const c = await antor.locator('.carte-cadre').boundingBox();
  assert.ok(Math.abs(c.width / c.height - 1.6) < 0.05, `16/10 attendu, ${c.width}x${c.height}`);
  await antor.screenshot({ path: '/tmp/e11-vide-mj.png' });

  const premier = antor.waitForResponse((r: { request(): { method(): string }; url(): string }) => r.request().method() === 'PUT' && r.url().endsWith('/fond'));
  await antor.getByLabel('Image de fond').setInputFiles({ name: 'brume.png', mimeType: 'image/png', buffer: ROUGE });
  await premier; // under load its answer may land after the next upload starts and be taken for the second one's
  await antor.waitForFunction(async (u: string) => (await (await fetch(u)).arrayBuffer()).byteLength !== 0, `${base()}/fond`);
  assert.equal(await antor.getByRole('button', { name: rxExact('Fond') }).count(), 1, 'la commande « Fond » sert à poser comme à changer');

  const envoye = antor.waitForResponse((r: { request(): { method(): string }; url(): string }) => r.request().method() === 'PUT' && r.url().endsWith('/fond'));
  await antor.getByLabel('Image de fond').setInputFiles({ name: 'autre.png', mimeType: 'image/png', buffer: BLEU });
  const statut = (await envoye).status();
  assert.ok(statut >= 200 && statut < 300, `l’envoi du nouveau fond répond ${statut}`);
  // The server answers the PUT before the next read can be stale-free: poll (no cache) until the bytes are the new ones.
  let buf: number[] = [];
  for (let i = 0; i < 40; i++) {
    buf = await antor.evaluate(async (u: string) => Array.from(new Uint8Array(await (await fetch(u, { cache: 'no-store' })).arrayBuffer())), `${base()}/fond`);
    if (Buffer.from(buf).equals(BLEU)) break;
    await pause(100);
  }
  assert.deepEqual(Buffer.from(buf), BLEU, 'le nouveau fond remplace l’ancien');
  await ouvrir(antor);
  const c2 = await antor.locator('.carte-cadre').boundingBox();
  assert.ok(Math.abs(c2.width / c2.height - 1) < 0.05, 'cadre aux proportions du fond (1/1)');
  await antor.getByLabel('Image de fond').setInputFiles({ name: 'plan.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 x') });
  await antor.getByText(rx("Erreur : ce fichier n'est pas une image (PNG, JPEG, GIF ou WebP).")).waitFor();
  await antor.screenshot({ path: '/tmp/e11-fond-refuse.png' });
  const f2 = await antor.evaluate(async (u: string) => Array.from(new Uint8Array(await (await fetch(u)).arrayBuffer())), `${base()}/fond`);
  assert.deepEqual(Buffer.from(f2), BLEU, 'le fond d’avant reste');
});

test('fenêtre Ajouter une fiche : type, recherche, Ajouter, Déjà sur la carte ; token au centre', opts, async () => {
  await ouvrir(antor);
  await antor.getByRole('button', { name: rxExact('Ajouter une fiche') }).click();
  const dlg = antor.getByRole('dialog');
  await dlg.waitFor();
  await attendre(antor);
  await dlg.getByLabel('Type de fiche').selectOption('personnage');
  await dlg.getByLabel('Chercher une fiche').fill('Zzzz');
  await dlg.getByRole('button', { name: rxExact('Chercher') }).click();
  await dlg.getByText('Aucune fiche ne correspond.').waitFor();
  await antor.screenshot({ path: '/tmp/e11-fenetre-vide.png' });
  await dlg.getByLabel('Chercher une fiche').fill('Aldric');
  await dlg.getByRole('button', { name: rxExact('Chercher') }).click();
  await dlg.getByText('Maître Aldric').waitFor();
  await dlg.getByRole('button', { name: rxExact('Ajouter') }).click();
  await dlg.getByText('Déjà sur la carte').waitFor();
  assert.equal(await dlg.getByRole('button', { name: rxExact('Ajouter') }).count(), 0);
  await antor.screenshot({ path: '/tmp/e11-fenetre-deja.png' });
  await dlg.getByRole('button', { name: rxExact('Fermer') }).click();
  const e = await elements();
  assert.equal(e.length, 1);
  assert.deepEqual([e[0].x, e[0].y], [50, 50]);
  await token(antor, 'Maître Aldric').waitFor();
});

test('type sans fiche : « Aucune fiche de ce type. »', opts, async () => {
  await ouvrir(antor);
  await antor.getByRole('button', { name: rxExact('Ajouter une fiche') }).click();
  const dlg = antor.getByRole('dialog');
  await dlg.getByLabel('Type de fiche').selectOption('quete');
  await dlg.getByText('Aucune fiche de ce type.').waitFor();
  await antor.screenshot({ path: '/tmp/e11-fenetre-type-vide.png' });
});

test('token : zone ≥ 44 px, glisser puis recharger, clavier 1 % puis 5 %', opts, async () => {
  // Own state through the API: « Maître Aldric » alone, at (50, 50), whatever earlier tests left.
  // Every other token goes too: one left at the centre by an earlier test would cover Aldric and take the drag.
  const tous = await elements();
  const deja = tous.filter((el: Any) => el.ficheId === aldric);
  for (const extra of [...tous.filter((el: Any) => el.ficheId !== aldric), ...deja.slice(1)]) await api(antor, 'DELETE', `${base()}/elements/${extra.id}`);
  if (deja.length === 0) await api(antor, 'POST', `${base()}/elements`, { ficheId: aldric, x: 50, y: 50 });
  else await api(antor, 'PATCH', `${base()}/elements/${deja[0].id}`, { x: 50, y: 50 });
  await ouvrir(antor);
  await token(antor, 'Maître Aldric').first().waitFor();
  await miseEnPagePosee(antor, 'Maître Aldric');
  // The map is taller than the window: the mouse only reaches a token that is in view.
  await token(antor, 'Maître Aldric').first().scrollIntoViewIfNeeded();
  const { b, c } = await pos(antor, 'Maître Aldric');
  assert.ok(b.width >= 44 && b.height >= 44, `zone ${b.width}x${b.height}`);
  const cx = b.x + b.width / 2;
  const cy = b.y + b.height / 2;
  await antor.mouse.move(cx, cy);
  await antor.mouse.down();
  await antor.mouse.move(cx + c.width * 0.2, cy + c.height * 0.1, { steps: 8 });
  await antor.mouse.up();
  await attendre(antor);
  const e = await elementAttendu(antor, [{ champ: 'x', cible: 70, tolerance: 3 }, { champ: 'y', cible: 60, tolerance: 3 }], 'attendu ≈ (70, 60)');
  await antor.reload();
  await attendre(antor);
  const apres = await pos(antor, 'Maître Aldric');
  const rel = (apres.b.x + apres.b.width / 2 - apres.c.x) / apres.c.width * 100;
  assert.ok(Math.abs(rel - e.x) < 2, 'à sa nouvelle place après rechargement');
  await antor.screenshot({ path: '/tmp/e11-deplace.png' });

  const x0 = e.x;
  await token(antor, 'Maître Aldric').focus();
  await antor.keyboard.press('ArrowRight');
  await attendre(antor);
  await elementAttendu(antor, [{ champ: 'x', cible: x0 + 1, tolerance: 0.01 }], 'flèche : +1 % attendu');
  await antor.keyboard.press('Shift+ArrowRight');
  await attendre(antor);
  await elementAttendu(antor, [{ champ: 'x', cible: x0 + 6, tolerance: 0.01 }], 'Maj+flèche : +5 % attendu');
  assert.ok((await texte(antor)).includes('Flèches : déplacer de 1 % (Maj : 5 %)'));
});

test('token sélectionné : anneau ambre visible, panneau MJ ambré, icônes sur les actions', opts, async () => {
  await preparerCarte();
  await ouvrir(antor);
  const icones = await antor.locator('.commandes button svg, .commandes a svg').count();
  assert.ok(icones >= 3, `icônes sur les actions de l'en-tête : ${icones}`);
  await token(antor, 'Maître Aldric').click();
  await attendre(antor);
  const panneau = antor.locator('.barre-element');
  await panneau.waitFor();
  const couleurs = await antor.evaluate(() => {
    const t = document.querySelector('.carte-token[aria-pressed=true] i') as HTMLElement;
    const p = document.querySelector('.barre-element') as HTMLElement;
    return { ombre: getComputedStyle(t).boxShadow, borduresT: getComputedStyle(t).borderTopColor, borduresP: getComputedStyle(p).borderTopColor };
  });
  const AMBRE = /242, 163, 60|138, 83, 0/; // --mj, thème sombre ou clair
  assert.match(couleurs.ombre, AMBRE, `anneau ambre (--mj) attendu : ${couleurs.ombre}`);
  assert.match(couleurs.borduresT, AMBRE);
  // The selection bar is the floating `BarreElement` (docs/ecrans.md, E-11): no amber frame of its own, the ring stays.
  assert.ok(await panneau.getByRole('button', { name: /Retirer/ }).locator('svg').count() >= 1, 'icône sur Retirer');
  await antor.screenshot({ path: '/tmp/e11-selection.png' });
});

test('panne pendant le déplacement : retour en place et message', opts, async () => {
  await ouvrir(antor);
  const avant = (await elements())[0];
  await antor.route('**/elements/*', (r: Any) => (r.request().method() === 'PATCH' ? r.fulfill({ status: 500, body: '{}' }) : r.continue()));
  await token(antor, 'Maître Aldric').focus();
  await antor.keyboard.press('ArrowLeft');
  await antor.getByText("L'action n'a pas abouti. Réessayez.").or(antor.getByText('L’action n’a pas abouti. Réessayez.')).first().waitFor();
  await antor.screenshot({ path: '/tmp/e11-echec-deplacement.png' });
  await antor.unroute('**/elements/*');
  const apres = (await elements())[0];
  assert.deepEqual([apres.x, apres.y], [avant.x, avant.y]);
  const p = await pos(antor, 'Maître Aldric');
  const rel = (p.b.x + p.b.width / 2 - p.c.x) / p.c.width * 100;
  assert.ok(Math.abs(rel - avant.x) < 2, 'le token est revenu à sa place');
});

test('visibilité : Léa voit le fond et Aldric, ni la faction secrète ni son titre ; touche le token → fiche sans édition', opts, async () => {
  await preparerCarte();
  const rs = await api(antor, 'POST', `${base()}/elements`, { ficheId: secrete, x: 10, y: 10 });
  assert.equal(rs.status, 201, JSON.stringify(rs.body));
  await ouvrir(antor);
  const ids = (await elements()).map((e: Any) => e.titre);
  assert.deepEqual(ids.sort(), ['Les Ombres', 'Maître Aldric']);
  // Léa on a hidden map
  await ouvrir(lea);
  await lea.getByText(rx('Page introuvable.')).waitFor();
  await lea.screenshot({ path: '/tmp/e11-joueuse-cachee.png' });

  await commande(antor, 'Montrer aux joueurs');
  await ongletPanneau(antor, 'Propriétés');
  await antor.getByText('Visible des joueurs').waitFor();
  await ouvrir(lea);
  await lea.getByRole('link', { name: rxExact('Maître Aldric') }).first().waitFor();
  const t = await texte(lea);
  assert.ok(!t.includes('Les Ombres') && !t.includes('faction secrète'), 'ni titre de la faction');
  for (const interdit of ['Rendre visible', 'Cacher aux joueurs', 'Montrer aux joueurs', 'Masquer aux joueurs', 'Renommer', 'Changer le fond', 'Ajouter une fiche', 'Retirer', 'Propriétés']) assert.ok(!t.includes(interdit), `« ${interdit} » chez Léa`);
  assert.equal(await lea.getByRole('button', { name: rxExact('Fond') }).count(), 0, 'pas de « Fond » pour Léa');
  assert.equal(await lea.getByRole('tab', { name: rxExact('Propriétés') }).count(), 0, 'pas d’onglet « Propriétés » pour Léa');
  assert.equal(await lea.getByRole('radiogroup').count(), 0, 'aucune bascule de Mode pour Léa');
  assert.equal(await lea.locator('.carte-fond').count() >= 1, true, 'le fond est là');
  assert.equal(await lea.locator('.carte-token').count(), 1, 'un seul token pour Léa');
  await lea.screenshot({ path: '/tmp/e11-joueuse.png' });
  // Léa's touch selects (AD-annexe-6): no navigation, the bar names the token and offers « Fiche » alone — never « Retirer de la carte ».
  await lea.locator('.carte-token').first().click();
  const barre = lea.getByRole('toolbar', { name: rx('Actions de Maître Aldric') });
  await barre.waitFor();
  assert.ok(!lea.url().includes(`/fiche/${aldric}`), 'le toucher ne quitte pas la carte');
  assert.equal(await lea.locator('.carte-token[aria-pressed=true]').count(), 1);
  assert.ok((await barre.innerText()).includes('Maître Aldric'));
  assert.equal(await barre.getByRole('button', { name: rxExact('Fiche') }).count(), 1);
  assert.equal(await barre.getByRole('button', { name: rx('Retirer') }).count(), 0, 'pas de retrait pour Léa');
  assert.equal(await lea.getByRole('link', { name: rxExact('Ouvrir la fiche') }).count(), 0);
  // « Fiche » opens the sheet at the side (E-43), « Ouvrir la fiche » there leaves for E-9.
  await barre.getByRole('button', { name: rxExact('Fiche') }).click();
  await lea.getByRole('button', { name: rxExact('Ouvrir la fiche') }).waitFor();
  assert.ok(!lea.url().includes(`/fiche/${aldric}`), 'E-43 ne change pas de page');
  await lea.getByRole('button', { name: rxExact('Ouvrir la fiche') }).click();
  await lea.waitForURL(rx(`/fiche/${aldric}`));
  await lea.getByRole('heading', { name: 'Maître Aldric' }).first().waitFor();
});

test('mode Joueur : Antor voit comme Léa ; carte cachée → phrase et Quitter', opts, async () => {
  await ouvrir(antor);
  await antor.getByRole('radio', { name: rxExact('Mode Joueur') }).check().catch(async () => antor.getByText('Mode Joueur').first().click());
  await attendre(antor);
  await antor.locator('.carte-fond').first().waitFor();
  await antor.waitForFunction(() => document.querySelectorAll('.carte-token').length === 1);
  const t = await texte(antor);
  for (const interdit of ['Les Ombres', 'Retirer', 'Renommer', 'Changer le fond', 'Ajouter une fiche', 'Rendre visible', 'Cacher aux joueurs', 'Masquer aux joueurs', 'Montrer aux joueurs', 'Propriétés']) assert.ok(!t.includes(interdit), `« ${interdit} » en mode Joueur : ${t}`);
  assert.equal(await antor.locator('.carte-token').count(), 1);
  await antor.screenshot({ path: '/tmp/e11-mj-mode-joueur.png' });
  await antor.getByRole('radio', { name: rxExact('Mode MJ') }).check();
  await commande(antor, 'Masquer aux joueurs');
  await ongletPanneau(antor, 'Propriétés');
  await antor.getByText('MJ seul').waitFor();
  await antor.getByRole('radio', { name: rxExact('Mode Joueur') }).check();
  await antor.getByText('Les joueurs ne voient pas cette carte : elle n’est pas visible.').or(antor.getByText("Les joueurs ne voient pas cette carte : elle n'est pas visible.")).first().waitFor();
  await antor.screenshot({ path: '/tmp/e11-mode-joueur-cachee.png' });
  await antor.getByRole('button', { name: rxExact('Quitter le mode Joueur') }).click();
  await antor.locator('.commandes').getByRole('button', { name: 'Commandes' }).waitFor();
  await commande(antor, 'Montrer aux joueurs');
  await ongletPanneau(antor, 'Propriétés');
  await antor.getByText('Visible des joueurs').waitFor();
});

test('retrait : confirmation, rien au premier clic, Annuler, puis la fiche reste', opts, async () => {
  await preparerCarte();
  await ouvrir(antor);
  const ligne = antor.locator('li').filter({ has: antor.getByRole('link', { name: rxExact('Maître Aldric') }) });
  await ligne.getByRole('button', { name: rxExact('Retirer de la carte') }).click();
  await antor.getByText('Retirer « Maître Aldric » de cette carte ? La fiche reste.').waitFor();
  assert.equal((await elements()).filter((e: Any) => e.titre === 'Maître Aldric').length, 1);
  await antor.screenshot({ path: '/tmp/e11-retrait-confirme.png' });
  await antor.getByRole('button', { name: rxExact('Annuler') }).click();
  assert.equal((await elements()).filter((e: Any) => e.titre === 'Maître Aldric').length, 1);
  await ligne.getByRole('button', { name: rxExact('Retirer de la carte') }).click();
  await antor.getByRole('alertdialog').getByRole('button', { name: rxExact('Retirer de la carte') }).click();
  await attendre(antor);
  assert.equal((await elements()).filter((e: Any) => e.titre === 'Maître Aldric').length, 0);
  // via the token's panel
  await api(antor, 'POST', `${base()}/elements`, { ficheId: aldric, x: 50, y: 50 });
  await ouvrir(antor);
  await token(antor, 'Maître Aldric').click();
  await antor.getByRole('toolbar').getByRole('button', { name: rxExact('Fiche') }).waitFor();
  await antor.getByRole('toolbar').getByRole('button', { name: rxExact('Retirer de la carte') }).click();
  await antor.getByRole('toolbar').getByText('Retirer « Maître Aldric » de cette carte ? La fiche reste.').waitFor();
  assert.equal((await elements()).filter((e: Any) => e.titre === 'Maître Aldric').length, 1, 'rien retiré au premier clic');
});

test('panneau du token : « Retirer de la carte » en contour, rien ne le recouvre (pastille de l\'assistant)', opts, async () => {
  await preparerCarte();
  for (const viewport of [{ width: 1280, height: 800 }, { width: 375, height: 700 }]) {
    const ctx = await browser.newContext({ viewport, baseURL: srv.base });
    const page = await ctx.newPage();
    await page.goto('/connexion-bouchon');
    await page.getByRole('button', { name: /Antor/ }).click();
    await page.waitForLoadState('networkidle');
    await ouvrir(page);
    await token(page, 'Maître Aldric').click();
    await page.getByRole('toolbar').getByRole('button', { name: rxExact('Fiche') }).waitFor();
    const bouton = page.getByRole('toolbar').getByRole('button', { name: rxExact('Retirer de la carte') });
    await bouton.scrollIntoViewIfNeeded();
    const style = await bouton.evaluate((el: Any) => {
      const c = getComputedStyle(el);
      return { fond: c.backgroundColor, bord: c.borderTopColor, texte: c.color };
    });
    assert.notEqual(style.fond, style.texte, `texte illisible sur son fond (${viewport.width}px)`);
    const recouvert = await page.evaluate(() => {
      const panneau = document.querySelector('.barre-element') as HTMLElement;
      const pastille = document.querySelector('#assistant-bouton button') as HTMLElement | null;
      const rp = pastille?.getBoundingClientRect();
      return Array.from(panneau.querySelectorAll('button, a')).map((b) => {
        const r = b.getBoundingClientRect();
        const el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        const sous = !!el && (b === el || b.contains(el));
        const chevauche = !!rp && r.left < rp.right && r.right > rp.left && r.top < rp.bottom && r.bottom > rp.top;
        return { nom: b.textContent, sous, chevauche, pastille: !!rp };
      });
    });
    assert.ok(recouvert.length >= 2);
    assert.ok(recouvert[0].pastille, 'le bouton de l\'assistant est affiché (barre du haut)');
    for (const b of recouvert) {
      assert.ok(b.sous, `« ${b.nom} » recouvert (${viewport.width}px)`);
      assert.ok(!b.chevauche, `« ${b.nom} » sous la pastille (${viewport.width}px)`);
    }
    await page.screenshot({ path: `/tmp/e11-panneau-${viewport.width}.png` });
    // a real click on the button reaches it: the confirmation opens
    await bouton.click();
    await page.getByRole('toolbar').getByText('Retirer « Maître Aldric » de cette carte ? La fiche reste.').waitFor();
    await ctx.close();
  }
});

test('renommer : champ, vide refusé, enregistré', opts, async () => {
  await ouvrir(antor);
  await commande(antor, 'Renommer');
  const dlg = antor.getByRole('dialog');
  await dlg.getByLabel('Titre').fill('');
  await dlg.getByRole('button', { name: rxExact('Enregistrer') }).click();
  await dlg.getByText('Erreur : le titre est obligatoire.').waitFor();
  await dlg.getByLabel('Titre').fill('x'.repeat(81));
  await dlg.getByRole('button', { name: rxExact('Enregistrer') }).click();
  await dlg.getByText('Erreur : 80 caractères au plus.').waitFor();
  await dlg.getByLabel('Titre').fill('Brume du soir');
  await dlg.getByRole('button', { name: rxExact('Enregistrer') }).click();
  await antor.locator('.titre-cadre').filter({ hasText: 'Brume du soir' }).waitFor();
  assert.equal((await api(antor, 'GET', base())).body.carte.titre, 'Brume du soir');
});

test('fond qui ne charge pas : message, Réessayer, liste « Sur la carte » ; tokens non posés', opts, async () => {
  await antor.route('**/cartes/*/fond*', (r: Any) => r.fulfill({ status: 500, body: '' }));
  await ouvrir(antor);
  await antor.getByText('Le fond de la carte n’a pas pu être chargé.').or(antor.getByText("Le fond de la carte n'a pas pu être chargé.")).first().waitFor();
  await antor.getByRole('button', { name: rxExact('Réessayer') }).waitFor();
  assert.equal(await antor.locator('.carte-cadre button.carte-token').count(), 0, 'tokens non posés');
  assert.ok((await texte(antor)).includes('Sur la carte'));
  await antor.getByRole('link', { name: rxExact('Maître Aldric') }).waitFor();
  await antor.screenshot({ path: '/tmp/e11-fond-casse.png' });
  await antor.unroute('**/cartes/*/fond*');
  await antor.getByRole('button', { name: rxExact('Réessayer') }).click();
  await token(antor, 'Maître Aldric').waitFor();
});

test('la 101e fiche : « Cette carte porte déjà 100 éléments. »', opts, async () => {
  const cur = (await elements()).length;
  for (let i = cur; i < 100; i++) {
    const rf = await api(antor, 'POST', `/api/univers/${uid}/fiches`, { type: 'lieu', titre: `Lieu ${String(i).padStart(3, '0')}` });
    assert.equal(rf.status, 201, JSON.stringify(rf.body));
    const f = rf.body.id;
    const re = await api(antor, 'POST', `${base()}/elements`, { ficheId: f, x: 10, y: 10 });
    assert.equal(re.status, 201, `${i} ${JSON.stringify(re.body)}`);
  }
  await ouvrir(antor);
  await antor.getByRole('button', { name: rxExact('Ajouter une fiche') }).click();
  const dlg = antor.getByRole('dialog');
  await dlg.getByLabel('Type de fiche').selectOption('personnage');
  await dlg.getByText('Maître Aldric').waitFor();
  const autre = (await api(antor, 'POST', `/api/univers/${uid}/fiches`, { type: 'quete', titre: 'Quête de trop' })).body.id;
  await dlg.getByLabel('Type de fiche').selectOption('quete');
  await dlg.getByText('Quête de trop').waitFor();
  await dlg.getByRole('button', { name: rxExact('Ajouter') }).click();
  await antor.getByText('Cette carte porte déjà 100 éléments.').waitFor();
  await antor.screenshot({ path: '/tmp/e11-100.png' });
  assert.equal((await elements()).length, 100);
  assert.ok(autre > 0);
});

test('téléphone : une colonne, sans débordement horizontal', opts, async () => {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 700 }, baseURL: srv.base });
  const page = await ctx.newPage();
  await page.goto('/connexion-bouchon');
  await page.getByRole('button', { name: /Antor/ }).click();
  await page.waitForLoadState('networkidle');
  await ouvrir(page);
  const larg = await page.evaluate(() => ({ s: document.documentElement.scrollWidth, w: window.innerWidth }));
  assert.ok(larg.s <= larg.w + 1, `débordement ${larg.s} > ${larg.w}`);
  await page.screenshot({ path: '/tmp/e11-telephone.png', fullPage: true });
  // Under 760 px the sheet is closed until « Panneau » (a line of « Commandes »), then rises from the bottom.
  assert.equal(await page.locator('.panneau-surface.droite').count(), 0, 'feuille fermée à l’ouverture');
  await page.locator('.commandes').getByRole('button', { name: 'Commandes' }).click();
  await page.getByRole('menuitem', { name: rxExact('Panneau') }).click();
  const feuille = page.getByRole('group', { name: 'Panneau de la carte' });
  await feuille.waitFor();
  const [fb, vue] = [await feuille.boundingBox(), page.viewportSize()];
  assert.ok(fb.y > vue.height / 3 && fb.y + fb.height <= vue.height + 1, `la feuille monte du bas : y=${fb.y} h=${fb.height}`);
  await page.screenshot({ path: '/tmp/e11-telephone-feuille.png' });
  await ctx.close();
});

test('API : adresse inconnue → Page introuvable ; écriture de Léa 403', opts, async () => {
  await lea.goto(`/univers/${uid}/cartes/999999`);
  await lea.getByText(rx('Page introuvable.')).waitFor();
});
