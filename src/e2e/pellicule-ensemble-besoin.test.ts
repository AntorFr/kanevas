// ecrans: fiche
// Browser check of kanevas-pellicule from the need (B-pellicule-1; docs/systemes/mediatheque/pellicule.md, « Reading »,
// « Editor » and the criteria), not from the code. Real server in stub mode, real Chromium. Selectors are roles and
// visible texts. The effects (who receives which image) are proved at their door, `src/routes/pellicule-ensemble-besoin.test.ts`;
// here only what the user sees.
//
// TEST PLAN (screen E-9, section text; E-pellicule-1 reading, E-pellicule-2 editor)
//   nominal   : Léa reads four images at 1280, 834 and 390 px: one image, « 1 / 4 », four thumbnails, thumbnail 3 -> « 3 / 4 »,
//               « Image suivante » -> « 4 / 4 » and disabled; a section without the block shows both images stacked
//   bords     : the keyboard (→, End, Home) with the sentence « Image 2 sur 4 » announced; one image -> no arrows, no count;
//               two strips in one section are independent; 40 images -> « 12 / 40 » and the page does not scroll sideways
//   exclusion : the GM reads « 1 / 4 » and « MJ seul » on thumbnail 2, Léa « 1 / 3 » and no word « MJ seul »
//   geste     : a swipe on a phone; a click on the image opens a window titled by its alternative text, Escape returns the focus
//   éditeur   : Antor ticks three images (order 3, 1, 2), « Insérer » is disabled with one; the text holds the block in that order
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
  ih.writeUInt32BE(64, 0);
  ih.writeUInt32BE(48, 4);
  ih[8] = 8;
  ih[9] = 2;
  const ligne = Buffer.concat([Buffer.from([0]), Buffer.from(Array(64).fill([(teinte * 53) % 256, 90, 160]).flat())]);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    bloc('IHDR', ih),
    bloc('IDAT', deflateSync(Buffer.concat(Array(48).fill(ligne)))),
    bloc('IEND', Buffer.alloc(0)),
  ]);
}

async function image(nom: string): Promise<number> {
  const r = await antor.request.post(`/api/univers/${uid}/fichiers`, { multipart: { fichier: { name: `${nom}.png`, mimeType: 'image/png', buffer: png() } } });
  assert.ok(r.status() < 300, String(r.status()));
  const id = (await r.json()).id as number;
  const p = await antor.request.patch(`/api/univers/${uid}/fichiers/${id}`, { data: { visibilite: 'joueurs' } });
  assert.ok(p.status() < 300, String(p.status()));
  return id;
}

let n = 0;
async function nouvelleSection(contenu: string): Promise<string> {
  n += 1;
  const titre = `Galerie ${n}`;
  const c = await antor.request.post(`/api/univers/${uid}/fiches/${ficheId}/sections`, { data: { titre, contenu: '' } });
  assert.ok(c.status() < 300, String(c.status()));
  const sid = (await c.json()).id as number;
  const url = `/api/univers/${uid}/fiches/${ficheId}/sections/${sid}`;
  assert.ok((await antor.request.patch(url, { data: { joueursLisent: true } })).status() < 300);
  const s = await (await antor.request.get(url)).json();
  const w = await antor.request.put(`${url}/contenu`, { data: { contenu, version: s.version } });
  assert.ok(w.status() < 300, String(w.status()));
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
  const c = await antor.request.post(`/api/univers/${uid}/fiches`, { data: { type: 'personnage', titre: 'Aldric en galerie', charge: { pj: false }, sections: [] } });
  assert.ok(c.status() < 300, String(c.status()));
  ficheId = (await c.json()).id;
}, { timeout: 180000 });
after(async () => {
  await browser?.close();
  srv?.stop();
});

async function lire(page: Any, titre: string, largeur = 1280) {
  await page.setViewportSize({ width: largeur, height: 900 });
  await page.goto(`/univers/${uid}/fiche/${ficheId}`);
  await attendre(page);
  const region = page.getByRole('region', { name: new RegExp(titre) });
  await region.waitFor();
  return region;
}
const compteur = (r: Any, texte: string) => r.getByText(texte, { exact: true }).first();

test('E-9 lecture : quatre portraits lus par Léa à 1280, 834 et 390 px — une image, « 1 / 4 », quatre vignettes, vignette 3, flèche suivante', opts, async () => {
  const ids = [await image('p1'), await image('p2'), await image('p3'), await image('p4')];
  const titre = await nouvelleSection(pel(ref('Aldric jeune', ids[0]!), ref('Aldric en robe', ids[1]!), ref('Aldric blessé', ids[2]!), ref('Aldric âgé', ids[3]!)));
  for (const largeur of [1280, 834, 390]) {
    const r = await lire(lea, titre, largeur);
    const pell = r.getByRole('group', { name: 'Pellicule, 4 images' });
    await pell.waitFor();
    assert.equal(await compteur(pell, '1 / 4').isVisible(), true, `${largeur}: « 1 / 4 »`);
    assert.equal(await pell.getByRole('button', { name: /^Image \d sur 4/ }).count(), 4, `${largeur}: quatre vignettes`);
    assert.equal(await pell.getByRole('button', { name: 'Image précédente' }).isDisabled(), true, `${largeur}: pas de précédente au début`);
    await pell.getByRole('button', { name: 'Image 3 sur 4 : Aldric blessé' }).click();
    await compteur(pell, '3 / 4').waitFor();
    assert.equal(await pell.getByText('Aldric blessé').first().isVisible(), true, 'la légende dit l’image montrée');
    await pell.getByRole('button', { name: 'Image suivante' }).click();
    await compteur(pell, '4 / 4').waitFor();
    assert.equal(await pell.getByRole('button', { name: 'Image suivante' }).isDisabled(), true, `${largeur}: pas de bouclage`);
    await lea.screenshot({ path: `/tmp/scr/besoin-pellicule-${largeur}.png` }).catch(() => undefined);
  }
});

test('E-9 lecture : une section sans le bloc montre ses deux images l’une sous l’autre, sans visionneuse', opts, async () => {
  const [a, b] = [await image('s1'), await image('s2')];
  const titre = await nouvelleSection(`${ref('Première', a)}\n\n${ref('Seconde', b)}`);
  const r = await lire(lea, titre);
  await r.getByRole('img', { name: 'Seconde' }).waitFor();
  assert.equal(await r.getByRole('img', { name: 'Première' }).isVisible(), true);
  assert.equal(await r.getByRole('img', { name: 'Seconde' }).isVisible(), true);
  assert.equal(await r.getByRole('group', { name: /Pellicule/ }).count(), 0);
  const y1 = (await r.getByRole('img', { name: 'Première' }).boundingBox()).y;
  const y2 = (await r.getByRole('img', { name: 'Seconde' }).boundingBox()).y;
  assert.ok(y2 > y1, 'la seconde est sous la première');
});

test('E-pellicule-1 clavier : → , Fin, Début sur l’image ; la phrase « Image 2 sur 4 : … » est annoncée', opts, async () => {
  const ids = [await image('k1'), await image('k2'), await image('k3'), await image('k4')];
  const titre = await nouvelleSection(pel(ref('Un', ids[0]!), ref('Deux', ids[1]!), ref('Trois', ids[2]!), ref('Quatre', ids[3]!)));
  const r = await lire(lea, titre);
  const pell = r.getByRole('group', { name: 'Pellicule, 4 images' });
  await pell.getByRole('button', { name: 'Agrandir l’image' }).focus();
  await lea.keyboard.press('ArrowRight');
  await compteur(pell, '2 / 4').waitFor();
  assert.match(await pell.locator('[aria-live]').innerText(), /Image 2 sur 4 : Deux/);
  await lea.keyboard.press('End');
  await compteur(pell, '4 / 4').waitFor();
  await lea.keyboard.press('Home');
  await compteur(pell, '1 / 4').waitFor();
  await lea.keyboard.press('ArrowLeft');
  assert.equal(await compteur(pell, '1 / 4').isVisible(), true, 'pas de bouclage vers la fin');
});

test('E-pellicule-1 : une seule image lisible — l’image seule, sans flèches, sans compte ; deux pellicules d’une section sont indépendantes', opts, async () => {
  const ids = [await image('u1'), await image('u2'), await image('u3'), await image('u4'), await image('u5')];
  const seule = await nouvelleSection(pel(ref('Seule', ids[0]!)));
  const r = await lire(lea, seule);
  await r.getByRole('img', { name: 'Seule' }).waitFor();
  assert.equal(await r.getByRole('button', { name: 'Image suivante' }).count(), 0);
  assert.equal(await r.getByRole('button', { name: 'Image précédente' }).count(), 0);
  assert.equal(await r.getByText(/^\d+ \/ \d+$/).count(), 0);
  const deux = await nouvelleSection(`${pel(ref('A1', ids[1]!), ref('A2', ids[2]!))}\n\nentre\n\n${pel(ref('B1', ids[3]!), ref('B2', ids[4]!))}`);
  const d = await lire(lea, deux);
  const groupes = d.getByRole('group', { name: 'Pellicule, 2 images' });
  await groupes.nth(1).waitFor();
  await groupes.nth(0).getByRole('button', { name: 'Image suivante' }).click();
  await compteur(groupes.nth(0), '2 / 2').waitFor();
  assert.equal(await compteur(groupes.nth(1), '1 / 2').isVisible(), true, 'la seconde n’a pas bougé');
});

test('E-pellicule-1 contenu extrême : 40 images — « 12 / 40 » sur la douzième, la page ne défile pas de côté', opts, async () => {
  const ids: number[] = [];
  for (let i = 0; i < 40; i++) ids.push(await image(`x${i}`));
  const titre = await nouvelleSection(pel(...ids.map((id, i) => ref(`Vue ${i + 1}`, id))));
  const r = await lire(lea, titre, 390);
  const pell = r.getByRole('group', { name: 'Pellicule, 40 images' });
  await pell.waitFor();
  await pell.getByRole('button', { name: 'Image 12 sur 40 : Vue 12' }).click();
  await compteur(pell, '12 / 40').waitFor();
  assert.equal(await lea.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, 'aucun défilement latéral de la page');
});

test('E-pellicule-1 MJ seul : Antor lit « 1 / 4 » et « MJ seul » sur la vignette 2 ; Léa lit « 1 / 3 » et nulle part « MJ seul »', opts, async () => {
  const ids = [await image('m1'), await image('m2'), await image('m3'), await image('m4')];
  const titre = await nouvelleSection(`+++pellicule\n${ref('Un', ids[0]!)}\n:::mj\n${ref('Secret', ids[1]!)}\n:::\n${ref('Trois', ids[2]!)}\n${ref('Quatre', ids[3]!)}\n+++`);
  const m = await lire(antor, titre);
  const pm = m.getByRole('group', { name: 'Pellicule, 4 images' });
  await pm.waitFor();
  await compteur(pm, '1 / 4').waitFor();
  assert.equal(await pm.getByRole('button', { name: 'Image 2 sur 4 : Secret, MJ seul' }).count(), 1);
  const j = await lire(lea, titre);
  const pj = j.getByRole('group', { name: 'Pellicule, 3 images' });
  await pj.waitFor();
  await compteur(pj, '1 / 3').waitFor();
  assert.equal(await j.getByText('MJ seul').count(), 0);
  assert.equal(await j.getByText('Secret').count(), 0);
  await lea.screenshot({ path: '/tmp/scr/besoin-pellicule-joueur-mj.png' }).catch(() => undefined);
});

test('E-pellicule-1 gestes : un glissement vers la gauche passe à l’image suivante sans ouvrir la fenêtre ; un clic ouvre l’image titrée, Échap rend le focus', opts, async () => {
  const ids = [await image('t1'), await image('t2'), await image('t3')];
  const titre = await nouvelleSection(pel(ref('Premier plan', ids[0]!), ref('Second plan', ids[1]!), ref('Troisième plan', ids[2]!)));
  const r = await lire(lea, titre, 390);
  const pell = r.getByRole('group', { name: 'Pellicule, 3 images' });
  await pell.waitFor();
  const scene = pell.getByRole('button', { name: 'Agrandir l’image' });
  await scene.locator('img').waitFor();
  await scene.locator('img').evaluate((i: HTMLImageElement) => (i.complete && i.naturalWidth > 0 ? true : new Promise((ok) => i.addEventListener('load', () => ok(true), { once: true }))));
  await scene.scrollIntoViewIfNeeded();
  const b = await scene.boundingBox();
  const y = b.y + b.height / 2;
  await lea.mouse.move(b.x + b.width / 2 + 50, y);
  await lea.mouse.down();
  await lea.mouse.move(b.x + b.width / 2 - 50, y, { steps: 8 });
  await lea.mouse.up();
  await compteur(pell, '2 / 3').waitFor();
  assert.equal(await lea.getByRole('dialog').count(), 0, 'un glissement n’agrandit pas');
  await scene.click();
  const d = lea.getByRole('dialog', { name: 'Second plan' });
  await d.waitFor();
  await lea.keyboard.press('Escape');
  await d.waitFor({ state: 'detached' });
  assert.equal(await scene.evaluate((e: Element) => e === document.activeElement), true, 'le focus revient à l’image');
});

test('E-pellicule-2 éditeur : trois images cochées dans l’ordre 3, 1, 2 — « Insérer » inactif à une coche, le texte porte le bloc dans cet ordre', opts, async () => {
  const noms = ['ed-a', 'ed-b', 'ed-c'];
  for (const nom of noms) await image(nom);
  const titre = await nouvelleSection('Introduction');
  await antor.setViewportSize({ width: 1280, height: 900 });
  await antor.goto(`/univers/${uid}/fiche/${ficheId}`);
  await attendre(antor);
  const region = antor.getByRole('region', { name: new RegExp(titre) });
  await region.getByRole('button', { name: 'Modifier', exact: true }).click();
  const champ = antor.getByLabel(`Contenu de « ${titre} »`);
  await champ.waitFor();
  await region.getByRole('button', { name: 'Pellicule', exact: true }).click();
  const d = antor.getByRole('dialog');
  await d.getByRole('heading', { name: 'Choisir des images' }).waitFor();
  await d.getByRole('checkbox').first().waitFor();
  const choisis: string[] = [];
  const tuiles = d.getByRole('checkbox');
  const total = await tuiles.count();
  const trouves: Record<string, number> = {};
  for (let i = 0; i < total; i++) {
    const lib = (await tuiles.nth(i).getAttribute('aria-label')) ?? '';
    for (const nom of noms) if (lib.includes(nom)) trouves[nom] = i;
  }
  assert.equal(Object.keys(trouves).length, 3, 'les trois images de test sont dans le sélecteur');
  for (const nom of ['ed-c', 'ed-a', 'ed-b']) {
    await tuiles.nth(trouves[nom]!).click();
    choisis.push(nom);
    if (choisis.length === 1) {
      await d.getByText('1 image choisie').waitFor();
      assert.equal(await d.getByRole('button', { name: /^Insérer/ }).isDisabled(), true, 'une seule image : pas d’insertion');
    }
  }
  await d.getByText('3 images choisies').waitFor();
  await d.getByRole('button', { name: 'Insérer 3 images' }).click();
  await d.waitFor({ state: 'detached' });
  const texte: string = await champ.inputValue();
  const lignes = texte.split('\n');
  const debut = lignes.indexOf('+++pellicule');
  assert.ok(debut >= 0, texte);
  assert.equal(lignes[debut + 4], '+++', texte);
  const alts = lignes.slice(debut + 1, debut + 4).map((l) => /^!\[([^\]]*)\]\(fichier:\d+\)$/.exec(l)?.[1] ?? l);
  assert.deepEqual(alts.map((a) => a.replace(/\.png$/, '')), ['ed-c', 'ed-a', 'ed-b']);
  await antor.screenshot({ path: '/tmp/scr/besoin-pellicule-editeur.png' }).catch(() => undefined);
});
