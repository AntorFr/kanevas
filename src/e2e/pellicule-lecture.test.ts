// ecrans: fiche
// Browser check of the film strip viewer in reading (kanevas-pellicule-visionneuse, E-pellicule-1, B-pellicule-1),
// written from the exit criterion and docs/ecrans.md, not from the code. Real server in stub mode, real Chromium.
// Everything here is display: which image is shown, the count, the thumbnails, the chip, the focus.
//
// TEST PLAN
//   nominal   : four images read by a player at 1280, 834 and 390 px: one scene image, « 1 / 4 », four thumbnails;
//               thumbnail 3 -> « 3 / 4 »; « Image suivante » -> « 4 / 4 » and the arrow disabled; at 390 px a drag to
//               the right on the scene -> back one; a click on the scene opens the image window, Escape closes it, the
//               focus is back on the scene
//   exclusion : the second of four images in a `:::mj` block: the GM reads « 1 / 4 » with « MJ seul » on thumbnail 2,
//               the player « 1 / 3 » with no chip
//   échec     : the second of three requests fails: « Image indisponible. », « 2 / 3 », a click opens nothing, next -> « 3 / 3 »
//   bords     : one readable image -> the scene alone; the only image GM-only -> the frame to the player, no viewer;
//               two images outside any block in another section -> both visible, one under the other
import assert from 'node:assert/strict';
import { deflateSync } from 'node:zlib';
import { after, before, test } from 'node:test';
import { type Any, attendre, connecte, launch, skipBrowser, startServer } from './harnais.test.js';

const opts = { skip: skipBrowser, timeout: 240000 };
let srv: Awaited<ReturnType<typeof startServer>>;
let browser: Any;
let antor: Any;
let lea: Any;
let uid = 0;
let ficheId = 0;

function crc32(buf: Buffer): number {
  let r = 0xffffffff;
  for (const b of buf) {
    r ^= b;
    for (let k = 0; k < 8; k++) r = r & 1 ? 0xedb88320 ^ (r >>> 1) : r >>> 1;
  }
  return (r ^ 0xffffffff) >>> 0;
}
function bloc(type: string, data: Buffer): Buffer {
  const l = Buffer.alloc(4);
  l.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const c = Buffer.alloc(4);
  c.writeUInt32BE(crc32(td));
  return Buffer.concat([l, td, c]);
}
let teinte = 0;
function png(): Buffer {
  teinte += 1;
  const ih = Buffer.alloc(13);
  ih.writeUInt32BE(40, 0);
  ih.writeUInt32BE(30, 4);
  ih[8] = 8;
  ih[9] = 2;
  const ligne = Buffer.concat([Buffer.from([0]), Buffer.from(Array(40).fill([(teinte * 37) % 256, 120, 90]).flat())]);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    bloc('IHDR', ih),
    bloc('IDAT', deflateSync(Buffer.concat(Array(30).fill(ligne)))),
    bloc('IEND', Buffer.alloc(0)),
  ]);
}

/** Uploads an image and sets its visibility; returns its id. */
async function image(nom: string, visibilite: 'joueurs' | 'mj'): Promise<number> {
  const r = await antor.request.post(`/api/univers/${uid}/fichiers`, { multipart: { fichier: { name: `${nom}.png`, mimeType: 'image/png', buffer: png() } } });
  assert.ok(r.status() < 300, String(r.status()));
  const id = (await r.json()).id as number;
  const p = await antor.request.patch(`/api/univers/${uid}/fichiers/${id}`, { data: { visibilite } });
  assert.ok(p.status() < 300, String(p.status()));
  return id;
}

/** A new section of the NPC sheet, readable by players, holding `contenu`; returns its title. */
let n = 0;
async function section(contenu: string): Promise<string> {
  n += 1;
  const titre = `Pellicule ${n}`;
  const c = await antor.request.post(`/api/univers/${uid}/fiches/${ficheId}/sections`, { data: { titre, contenu: '' } });
  assert.ok(c.status() < 300, String(c.status()));
  const sid = (await c.json()).id as number;
  const b = await antor.request.patch(`/api/univers/${uid}/fiches/${ficheId}/sections/${sid}`, { data: { joueursLisent: true } });
  assert.ok(b.status() < 300, `bascule ${b.status()}`);
  const s = await (await antor.request.get(`/api/univers/${uid}/fiches/${ficheId}/sections/${sid}`)).json();
  const w = await antor.request.put(`/api/univers/${uid}/fiches/${ficheId}/sections/${sid}/contenu`, { data: { contenu, version: s.version } });
  assert.ok(w.status() < 300, `contenu ${w.status()}`);
  return titre;
}
const ref = (alt: string, id: number) => `![${alt}](fichier:${id})`;
const pel = (...lignes: string[]) => `+++pellicule\n${lignes.join('\n')}\n+++`;

before(async () => {
  srv = await startServer({ KANEVAS_SANS_SEMIS: '' });
  browser = await launch();
  antor = (await connecte(browser, srv.base, 'Antor')).page;
  lea = (await connecte(browser, srv.base, 'Léa')).page;
  const l = await (await antor.request.get('/api/univers')).json();
  uid = l.find((u: Any) => u.nom === "Lame d'Ébène").id;
  const c = await antor.request.post(`/api/univers/${uid}/fiches`, { data: { type: 'personnage', titre: 'Capitaine Pellicule', charge: { pj: false }, sections: [] } });
  assert.ok(c.status() < 300, String(c.status()));
  ficheId = (await c.json()).id;
}, { timeout: 180000 });
after(async () => {
  await browser?.close();
  srv?.stop();
});

async function ouvrir(page: Any, titre: string, largeur = 1280) {
  await page.setViewportSize({ width: largeur, height: 900 });
  await page.goto(`/univers/${uid}/fiche/${ficheId}`);
  await attendre(page);
  const region = page.getByRole('region', { name: new RegExp(titre) });
  await region.waitFor();
  return region;
}
const visibles = async (region: Any) => (await region.locator('.pel-scene img').count());

test('quatre images lues par un joueur à 1280, 834 et 390 px : une scène, « 1 / 4 », quatre vignettes ; vignette 3, suivante, flèche inactive', opts, async () => {
  const ids = [await image('quais', 'joueurs'), await image('cave', 'joueurs'), await image('aldric', 'joueurs'), await image('phare', 'joueurs')];
  const titre = await section(pel(ref('Quais', ids[0]!), ref('Cave', ids[1]!), ref('Aldric blessé', ids[2]!), ref('Phare', ids[3]!)));
  for (const [largeur, hauteur] of [[1280, 480], [834, 420], [390, 300]] as const) {
    const r = await ouvrir(lea, titre, largeur);
    assert.equal(await visibles(r), 1, `${largeur}: une seule image de scène`);
    assert.equal(await r.locator('.pel-scene img').isVisible(), true);
    assert.equal((await r.locator('.pel-compteur').innerText()).trim(), '1 / 4');
    assert.equal(await r.locator('.pel-vignette').count(), 4);
    const h = await r.locator('.pel-scene').evaluate((e: HTMLElement) => e.getBoundingClientRect().height);
    assert.equal(Math.round(h), hauteur, `${largeur}: hauteur de scène`);
    assert.equal(await r.getByRole('button', { name: 'Image précédente' }).isDisabled(), true);
    await r.locator('.pel-vignette').nth(2).click();
    assert.equal((await r.locator('.pel-compteur').innerText()).trim(), '3 / 4');
    assert.match(await r.locator('.pel-legende').innerText(), /Aldric blessé/);
    await r.getByRole('button', { name: 'Image suivante' }).click();
    assert.equal((await r.locator('.pel-compteur').innerText()).trim(), '4 / 4');
    assert.equal(await r.getByRole('button', { name: 'Image suivante' }).isDisabled(), true);
    assert.equal(await visibles(r), 1);
    await lea.screenshot({ path: `/tmp/scr/pellicule-lecture-${largeur}.png` }).catch(() => undefined);
  }
});

test('à 390 px un glissement vers la droite sur la scène revient d’une image sans ouvrir la vue agrandie', opts, async () => {
  const ids = [await image('g1', 'joueurs'), await image('g2', 'joueurs'), await image('g3', 'joueurs'), await image('g4', 'joueurs')];
  const titre = await section(pel(...ids.map((id, i) => ref(`G${i + 1}`, id))));
  const r = await ouvrir(lea, titre, 390);
  await r.locator('.pel-vignette').nth(3).click();
  assert.equal((await r.locator('.pel-compteur').innerText()).trim(), '4 / 4');
  const b = await r.locator('.pel-scene').boundingBox();
  const y = b.y + b.height / 2;
  const x0 = b.x + b.width / 2;
  await lea.mouse.move(x0 - 60, y);
  await lea.mouse.down();
  await lea.mouse.move(x0 + 40, y, { steps: 8 });
  await lea.mouse.up();
  assert.equal((await r.locator('.pel-compteur').innerText()).trim(), '3 / 4');
  assert.equal(await lea.locator('dialog, [role=dialog]').count(), 0, 'un glissement n’ouvre pas la vue agrandie');
});

test('un clic sur la scène ouvre la fenêtre image, Échap la ferme, le focus revient à la scène', opts, async () => {
  const ids = [await image('c1', 'joueurs'), await image('c2', 'joueurs')];
  const titre = await section(pel(ref('Premier', ids[0]!), ref('Second', ids[1]!)));
  const r = await ouvrir(lea, titre);
  await r.locator('.pel-image').click();
  const d = lea.getByRole('dialog');
  await d.waitFor();
  assert.equal(await d.locator('img').count() >= 1, true);
  await lea.keyboard.press('Escape');
  await d.waitFor({ state: 'detached' });
  assert.equal(await r.locator('.pel-image').evaluate((e: Element) => e === document.activeElement), true, 'focus rendu à la scène');
});

test('image du bloc :::mj : le MJ lit « 1 / 4 » avec « MJ seul » sur la vignette 2, le joueur « 1 / 3 » sans pastille', opts, async () => {
  const ids = [await image('m1', 'joueurs'), await image('m2', 'joueurs'), await image('m3', 'joueurs'), await image('m4', 'joueurs')];
  const titre = await section(`+++pellicule\n${ref('Un', ids[0]!)}\n:::mj\n${ref('Deux', ids[1]!)}\n:::\n${ref('Trois', ids[2]!)}\n${ref('Quatre', ids[3]!)}\n+++`);
  const m = await ouvrir(antor, titre);
  assert.equal((await m.locator('.pel-compteur').innerText()).trim(), '1 / 4');
  assert.equal(await m.locator('.pel-vignette').nth(1).getAttribute('title'), 'MJ seul');
  assert.equal(await m.locator('.pel-vignette').nth(0).getAttribute('title'), null);
  // la pastille de la vignette est celle de la maquette : fond opaque, bordure 1px de la couleur MJ, arrondi plein
  const st = await m.locator('.pel-vignette').nth(1).locator('.pel-cadenas').evaluate((e: Element) => {
    const c = getComputedStyle(e);
    const fond = c.backgroundColor;
    return { fond, bord: c.borderTopWidth, bordCouleur: c.borderTopColor, couleur: c.color, rayon: c.borderTopLeftRadius };
  });
  assert.match(st.fond, /^rgb\(/, 'fond opaque');
  assert.equal(st.bord, '1px');
  assert.equal(st.bordCouleur, st.couleur, 'bordure de la couleur MJ');
  assert.equal(st.rayon, '999px');
  const j =await ouvrir(lea, titre);
  assert.equal((await j.locator('.pel-compteur').innerText()).trim(), '1 / 3');
  assert.equal(await j.locator('.pel-vignette').count(), 3);
  assert.equal(await j.locator('[title="MJ seul"]').count(), 0);
  assert.equal(await j.getByText('MJ seul').count(), 0);
});

test('requête d’une image en échec : « Image indisponible. » avec « 2 / 3 », clic sans effet, suivante → « 3 / 3 »', opts, async () => {
  const ids = [await image('e1', 'joueurs'), await image('e2', 'joueurs'), await image('e3', 'joueurs')];
  const titre = await section(pel(ref('A', ids[0]!), ref('B', ids[1]!), ref('C', ids[2]!)));
  await lea.route(new RegExp(`/fichiers/${ids[1]}(/|\\?|$)`), (route: Any) => route.abort());
  try {
    const r = await ouvrir(lea, titre);
    await r.locator('.pel-vignette').nth(1).click();
    await r.getByText('Image indisponible.').first().waitFor();
    assert.equal((await r.locator('.pel-compteur').innerText()).trim(), '2 / 3');
    await r.locator('.pel-scene').click();
    assert.equal(await lea.getByRole('dialog').count(), 0, 'rien ne s’ouvre');
    await r.getByRole('button', { name: 'Image suivante' }).click();
    assert.equal((await r.locator('.pel-compteur').innerText()).trim(), '3 / 3');
  } finally {
    await lea.unroute(new RegExp(`/fichiers/${ids[1]}(/|\\?|$)`));
  }
});

test('une seule image lisible : la scène seule, sans flèches, compte ni bande', opts, async () => {
  const id = await image('s1', 'joueurs');
  const titre = await section(pel(ref('Seule', id)));
  const r = await ouvrir(lea, titre);
  assert.equal(await visibles(r), 1);
  assert.equal(await r.getByRole('button', { name: /Image (suivante|précédente)/ }).count(), 0);
  assert.equal(await r.locator('.pel-compteur').count(), 0);
  assert.equal(await r.locator('.pel-vignette').count(), 0);
});

test('la seule image est réservée au MJ : le joueur lit le cadre, aucune visionneuse', opts, async () => {
  const id = await image('r1', 'mj');
  const titre = await section(pel(ref('Secrète', id)));
  const r = await ouvrir(lea, titre);
  await r.getByText('Image réservée au MJ.').waitFor();
  assert.equal(await r.locator('.pellicule-vue').count(), 0);
  assert.equal(await r.locator('.pel-scene').count(), 0);
});

test('images hors pellicule : deux images sans bloc, toutes deux visibles l’une sous l’autre', opts, async () => {
  const ids = [await image('h1', 'joueurs'), await image('h2', 'joueurs')];
  const titre = await section(`${ref('Haut', ids[0]!)}\n\n${ref('Bas', ids[1]!)}`);
  const r = await ouvrir(lea, titre);
  const imgs = r.locator('img');
  await imgs.first().scrollIntoViewIfNeeded();
  await imgs.first().waitFor();
  assert.equal(await imgs.count(), 2);
  assert.equal(await r.locator('.pellicule-vue').count(), 0);
  const [a, b] = [await imgs.nth(0).boundingBox(), await imgs.nth(1).boundingBox()];
  assert.ok(a && b && b.y >= a.y + a.height - 1, 'l’une sous l’autre');
});
