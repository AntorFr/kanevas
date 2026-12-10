// ecrans: fiche
// Revérification of kanevas-sons-sections, E-36 against its mockup (docs/maquettes/e36-sons-de-section.html):
// « Ajouter un son » is the primary button, the add form and the list take the block's full width for every role,
// at 390 px the name comes first then one single row of commands, « Retirer » never alone.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { type Any, ajouterMembre, allerMembres, connecte, creerUnivers, launch, rx, rxExact, skipBrowser, startServer } from './harnais.test.js';

const opts = { skip: skipBrowser, timeout: 180000 };
let srv: Awaited<ReturnType<typeof startServer>>;
let browser: Any;
let antor: Any;
let lea: Any;
let uid = '';
let graine = 40;

const audio = (graine: number) => {
  const donnees = Buffer.alloc(160000, 128);
  donnees[0] = graine;
  const e = Buffer.alloc(44);
  e.write('RIFF', 0);
  e.writeUInt32LE(36 + donnees.length, 4);
  e.write('WAVEfmt ', 8);
  e.writeUInt32LE(16, 16);
  e.writeUInt16LE(1, 20);
  e.writeUInt16LE(1, 22);
  e.writeUInt32LE(8000, 24);
  e.writeUInt32LE(8000, 28);
  e.writeUInt16LE(1, 32);
  e.writeUInt16LE(8, 34);
  e.write('data', 36);
  e.writeUInt32LE(donnees.length, 40);
  return Buffer.concat([e, donnees]);
};

async function api(page: Any, method: string, url: string, body?: unknown): Promise<Any> {
  const r = await page.evaluate(
    async ([m, u, b]: [string, string, unknown]) => {
      const res = await fetch(u, { method: m, headers: { 'content-type': 'application/json' }, body: b === undefined ? undefined : JSON.stringify(b) });
      return { status: res.status, corps: res.status === 204 ? null : await res.json().catch(() => null) };
    },
    [method, url, body] as [string, string, unknown],
  );
  assert.ok(r.status < 300, `${method} ${url} -> ${r.status}`);
  return r.corps;
}

async function deposer(nom: string, graine: number): Promise<string> {
  const octets = [...audio(graine)];
  const r = await antor.evaluate(
    async ([u, n, o]: [string, string, number[]]) => {
      const res = await fetch(`/api/univers/${u}/sons?nom=${encodeURIComponent(n)}&type=fond&visibilite=joueurs`, { method: 'POST', headers: { 'content-type': 'application/octet-stream' }, body: new Uint8Array(o) });
      return { status: res.status, corps: await res.json() };
    },
    [uid, nom, octets] as [string, string, number[]],
  );
  assert.equal(r.status, 200);
  return r.corps.cle as string;
}

async function ficheAvecSons(titre: string): Promise<number> {
  const a = await deposer(`${titre} fond`, ++graine);
  const b = await deposer(`${titre} musique`, ++graine);
  const f = await api(antor, 'POST', `/api/univers/${uid}/fiches`, { type: 'lieu', titre });
  const c = await api(antor, 'POST', `/api/univers/${uid}/fiches/${f.id}/sections`, { titre: 'Ambiance', contenu: 'Texte.' });
  await api(antor, 'PATCH', `/api/univers/${uid}/fiches/${f.id}/sections/${c.id}`, { joueursLisent: true });
  await api(antor, 'PUT', `/api/univers/${uid}/fiches/${f.id}/sections/${c.id}/sons`, {
    sons: [{ son: a, libelle: '' }, { son: b, libelle: '' }, { manquant: { nom: 'Cri lointain', description: 'aigu', ou: 'ailleurs' }, libelle: '' }],
  });
  return f.id as number;
}
const ouvrir = async (page: Any, id: number, titre: string) => {
  await page.goto(`/univers/${uid}/fiche/${id}`);
  await page.getByRole('heading', { name: titre, level: 1 }).waitFor();
};

/** Width of the sound list and of the block that holds it. */
const largeurListe = (page: Any): Promise<number[]> =>
  page.evaluate(() => {
    const u = document.querySelector('ul[aria-label="Sons de la section"]')!;
    return [Math.round(u.getBoundingClientRect().width), Math.round(u.parentElement!.getBoundingClientRect().width)];
  });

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
}, { timeout: 120000 });

after(async () => {
  await browser?.close();
  srv?.stop();
});

test('E-36 MJ : « Ajouter un son » est le bouton principal, « Ajouter un son manquant » le secondaire, et le formulaire d’ajout prend la largeur du bloc', opts, async () => {
  const id = await ficheAvecSons('Maquette');
  await ouvrir(antor, id, 'Maquette');
  const ajouter = antor.getByRole('button', { name: rxExact('Ajouter un son') });
  const manquant = antor.getByRole('button', { name: rxExact('Ajouter un son manquant') });
  await ajouter.waitFor();
  const fond = (b: Any) => b.evaluate((e: Element) => getComputedStyle(e).backgroundColor);
  const fondAjouter = await fond(ajouter);
  assert.notEqual(fondAjouter, await fond(manquant), 'les deux boutons ne portent pas le même fond');
  const [liste, bloc] = await largeurListe(antor);
  await ajouter.click();
  const form = antor.getByRole('form', { name: rxExact('Ajouter un son') });
  await form.waitFor();
  await form.getByRole('button', { name: rx('Choisir Maquette fond') }).click();
  // the primary button of the form (« Ajouter ») is drawn in the same accent as the opening button
  assert.equal(await fond(form.getByRole('button', { name: rxExact('Ajouter') })), fondAjouter, '« Ajouter un son » a le fond du bouton principal');
  const lf = await form.evaluate((e: Element) => Math.round(e.getBoundingClientRect().width));
  assert.ok(lf >= bloc - 2 && lf >= liste - 2, `formulaire ${lf} px, bloc ${bloc} px, liste ${liste} px`);
  assert.ok(lf >= 500, `formulaire pleine largeur à 1280 px : ${lf}`);
  await antor.screenshot({ path: '/tmp/rev-e36-maquette-form.png' });
});

test('E-36 : la liste des sons prend la largeur du bloc pour le MJ, le joueur et le MJ en mode joueur', opts, async () => {
  const id = await ficheAvecSons('Largeur');
  for (const page of [antor, lea]) {
    await ouvrir(page, id, 'Largeur');
    await page.getByRole('list', { name: rxExact('Sons de la section') }).waitFor();
    const [l, b] = await largeurListe(page);
    assert.ok(l >= b - 2 && b >= 500, `liste ${l} px sur bloc ${b} px`);
    const ligne = await page.evaluate(() => Math.round(document.querySelector('ul[aria-label="Sons de la section"] li')!.getBoundingClientRect().width));
    assert.ok(ligne >= b - 20, `entrée ${ligne} px sur bloc ${b} px`);
  }
  await ouvrir(antor, id, 'Largeur');
  await antor.getByRole('radio', { name: /Joueur/ }).click();
  await antor.getByText('Mode Joueur : vous voyez ce que voit un joueur.').waitFor();
  const [l, b] = await largeurListe(antor);
  assert.ok(l >= b - 2, `mode joueur : liste ${l} px sur bloc ${b} px`);
  await antor.screenshot({ path: '/tmp/rev-e36-maquette-largeur.png' });
});

test('E-36 à 390 px, MJ : le nom d’abord, puis une seule rangée de commandes, « Retirer » jamais seul', opts, async () => {
  const id = await ficheAvecSons('Mobile');
  await antor.setViewportSize({ width: 390, height: 800 });
  try {
    await ouvrir(antor, id, 'Mobile');
    await antor.getByRole('list', { name: rxExact('Sons de la section') }).waitFor();
    const lignes = await antor.evaluate(() =>
      [...document.querySelectorAll('ul[aria-label="Sons de la section"] > li')].map((li) => {
        const r = li.getBoundingClientRect();
        const nom = [...li.querySelectorAll('*')].find((e) => e.children.length === 0 && /Mobile (fond|musique)|Cri lointain/.test(e.textContent || ''))!.getBoundingClientRect();
        const cmd = [...li.querySelectorAll('button')]
          .filter((b) => /^(Monter|Descendre|Modifier|Retirer|Placer)/.test(b.getAttribute('aria-label') || b.textContent || ''))
          .map((b) => { const q = b.getBoundingClientRect(); return { top: Math.round(q.top), right: Math.round(q.right), left: Math.round(q.left) }; });
        return { nomBas: Math.round(nom.bottom), cmd, droite: Math.round(r.right) };
      }),
    );
    assert.equal(lignes.length, 3);
    for (const [i, l] of lignes.entries()) {
      assert.ok(l.cmd.length >= 3, `entrée ${i} : ${l.cmd.length} commandes`);
      assert.equal(new Set(l.cmd.map((c: Any) => c.top)).size, 1, `entrée ${i} : commandes sur une seule rangée : ${JSON.stringify(l.cmd)}`);
      assert.ok(l.cmd[0].top >= l.nomBas - 1, `entrée ${i} : les commandes passent sous le nom (${l.cmd[0].top} contre bas du nom ${l.nomBas})`);
      assert.ok(Math.max(...l.cmd.map((c: Any) => c.right)) <= 390, `entrée ${i} : commandes dans l’écran`);
    }
    const debord = await antor.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(debord <= 0, `débordement horizontal ${debord} px`);
    await antor.screenshot({ path: '/tmp/rev-e36-maquette-390.png' });
  } finally {
    await antor.setViewportSize({ width: 1280, height: 800 });
  }
});
