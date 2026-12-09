// ecrans: fiche
// Review of kanevas-sons-sections-ecrans-fiche, from the exit criterion: the « Sons » block of a section (E-36) for the GM and the players.
// The effects (rights, import, order, bounds) belong to the list route's tests; here only what the user sees.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { type Any, ajouterMembre, allerMembres, connecte, creerUnivers, launch, rx, rxExact, skipBrowser, startServer } from './harnais.test.js';

const opts = { skip: skipBrowser, timeout: 180000 };
let srv: Awaited<ReturnType<typeof startServer>>;
let browser: Any;
let antor: Any;
let lea: Any;
let uid = '';

/** A real 20 s mono WAV (8 kHz, 8 bit, silence) that Chromium decodes: the fake « OggS » of other files is unreadable to it. The seed varies the bytes. */
const audio = (_n: number, graine = 1) => {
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

async function api(page: Any, method: string, url: string, body?: unknown, ok = true): Promise<Any> {
  const r = await page.evaluate(
    async ([m, u, b]: [string, string, unknown]) => {
      const res = await fetch(u, { method: m, headers: { 'content-type': 'application/json' }, body: b === undefined ? undefined : JSON.stringify(b) });
      return { status: res.status, corps: res.status === 204 ? null : await res.json().catch(() => null) };
    },
    [method, url, body] as [string, string, unknown],
  );
  if (ok) assert.ok(r.status < 300, `${method} ${url} -> ${r.status} ${JSON.stringify(r.corps)}`);
  return r.corps;
}

async function deposer(nom: string, graine: number, visibilite: 'joueurs' | 'mj'): Promise<string> {
  const octets = [...audio(4000, graine)];
  const r = await antor.evaluate(
    async ([u, n, v, o]: [string, string, string, number[]]) => {
      const res = await fetch(`/api/univers/${u}/sons?nom=${encodeURIComponent(n)}&type=fond&visibilite=${v}`, { method: 'POST', headers: { 'content-type': 'application/octet-stream' }, body: new Uint8Array(o) });
      return { status: res.status, corps: await res.json() };
    },
    [uid, nom, visibilite, octets] as [string, string, string, number[]],
  );
  assert.equal(r.status, 200);
  return r.corps.cle as string;
}

async function fiche(titre: string, contenu = 'Texte.'): Promise<{ id: number; section: number }> {
  const f = await api(antor, 'POST', `/api/univers/${uid}/fiches`, { type: 'lieu', titre });
  const c = await api(antor, 'POST', `/api/univers/${uid}/fiches/${f.id}/sections`, { titre: 'Ambiance', contenu });
  await api(antor, 'PATCH', `/api/univers/${uid}/fiches/${f.id}/sections/${c.id}`, { joueursLisent: true });
  return { id: f.id, section: c.id };
}
const liste = (f: { id: number; section: number }, sons: unknown[]) => api(antor, 'PUT', `/api/univers/${uid}/fiches/${f.id}/sections/${f.section}/sons`, { sons });
const ouvrir = async (page: Any, f: { id: number }, titre: string, suffixe = '') => {
  await page.goto(`/univers/${uid}/fiche/${f.id}${suffixe}`);
  await page.getByRole('heading', { name: titre, level: 1 }).waitFor();
};
/** The texts of the leaves of the sound list drawn in the amber of « MJ seul » (the colour of `--mj`), whatever else it holds. */
const ambre = (page: Any): Promise<string[]> =>
  page.evaluate(`(() => {
    const l = document.querySelector('ul[aria-label="Sons de la section"]');
    if (!l) return [];
    const p = document.createElement('span');
    p.style.color = getComputedStyle(document.documentElement).getPropertyValue('--mj').trim();
    document.body.append(p);
    const ref = getComputedStyle(p).color;
    p.remove();
    return [...l.querySelectorAll('*')].filter((e) => e.children.length === 0 && (getComputedStyle(e).color === ref || getComputedStyle(e).backgroundColor === ref)).map((e) => (e.textContent || '').trim());
  })()`);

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

test('E-36 MJ : ajoute un son de l’univers et un son manquant par le bloc, règle libellé, gain, boucle, consigne, joue, réordonne, retire', opts, async () => {
  const cle = await deposer('Pluie', 11, 'joueurs');
  const f = await fiche('Taverne');
  await ouvrir(antor, f, 'Taverne');
  await antor.getByText(rx('Aucun son sur cette section')).waitFor();

  assert.match(await antor.getByRole('button', { name: rxExact('Ajouter un son') }).getAttribute('class'), /principal/, '« Ajouter un son » est le bouton principal');
  assert.doesNotMatch(await antor.getByRole('button', { name: rxExact('Ajouter un son manquant') }).getAttribute('class'), /principal/);
  await antor.getByRole('button', { name: rxExact('Ajouter un son') }).click();
  const form = antor.getByRole('form', { name: rxExact('Ajouter un son') });
  const largeurs = async (p: Any, sel: string) => p.evaluate((s: string) => Math.round(document.querySelector(s)!.getBoundingClientRect().width), sel);
  const bloc = await antor.evaluate(() => Math.round(document.querySelector('ul[aria-label="Sons de la section"], .sons-form')!.parentElement!.getBoundingClientRect().width));
  assert.ok((await largeurs(antor, '.sons-form')) >= bloc - 2, 'le formulaire prend la largeur du bloc');
  await form.getByRole('button', { name: rx('Choisir Pluie') }).click();
  await form.getByRole('textbox', { name: rx('Libellé') }).fill('Averse');
  await form.getByRole('textbox', { name: rx('Gain') }).fill('-3');
  await form.getByRole('radio', { name: rxExact('Oui') }).check();
  await form.getByRole('textbox', { name: rx('Consigne') }).fill('Dès que la porte claque');
  const put = antor.waitForResponse((r: Any) => r.request().method() === 'PUT' && /\/sons$/.test(r.url()));
  await form.getByRole('button', { name: rxExact('Ajouter') }).click();
  assert.ok((await put).status() < 300);

  const ligneAverse = antor.getByRole('list', { name: rxExact('Sons de la section') }).getByRole('listitem').filter({ hasText: 'Averse' });
  await ligneAverse.waitFor();
  const txt = await ligneAverse.innerText();
  assert.match(txt, /boucle/);
  assert.match(txt, /−3 dB/);
  assert.match(txt, /Dès que la porte claque/);
  assert.equal(await ligneAverse.getByRole('button', { name: rxExact('Écouter Averse') }).count(), 1);

  await antor.getByRole('button', { name: rxExact('Ajouter un son manquant') }).click();
  const fm = antor.getByRole('form', { name: rxExact('Ajouter un son manquant') });
  await fm.getByRole('textbox', { name: rx('Nom du son') }).fill('Cri de la sirène');
  await fm.getByRole('textbox', { name: rx('Description') }).fill('Long, grave');
  await fm.getByRole('textbox', { name: rx('Où le trouver') }).fill('Dossier Port');
  const put2 = antor.waitForResponse((r: Any) => r.request().method() === 'PUT' && /\/sons$/.test(r.url()));
  await fm.getByRole('button', { name: rxExact('Ajouter') }).click();
  assert.ok((await put2).status() < 300);
  const manquante = antor.getByRole('listitem').filter({ hasText: 'Cri de la sirène' });
  await manquante.waitFor();
  const mt = await manquante.innerText();
  assert.match(mt, /Son manquant/);
  assert.match(mt, /Description : Long, grave/);
  assert.match(mt, /À trouver : Dossier Port/);
  assert.equal(await manquante.getByRole('button', { name: rx('^Écouter') }).count(), 0, 'rien ne joue pour un son manquant');
  assert.equal(await manquante.getByRole('button', { name: rx('Monter') }).count(), 1);
  assert.equal(await manquante.getByRole('button', { name: rx('Descendre') }).count(), 0, 'dernière : pas de ↓');
  assert.equal(await ligneAverse.getByRole('button', { name: rx('Monter') }).count(), 0, 'première : pas de ↑');

  // order: ↑ on the missing entry puts it first
  const put3 = antor.waitForResponse((r: Any) => r.request().method() === 'PUT' && /\/sons$/.test(r.url()));
  await manquante.getByRole('button', { name: rxExact('Monter Cri de la sirène') }).click();
  await put3;
  await antor.waitForFunction(() => document.querySelector('ul[aria-label="Sons de la section"] li')?.textContent?.includes('Cri de la sirène'));

  // play: the button toggles
  const bouton = antor.getByRole('button', { name: rxExact('Écouter Averse') });
  await bouton.click();
  await antor.getByRole('button', { name: rxExact('Arrêter Averse') }).waitFor();
  await antor.getByRole('button', { name: rxExact('Arrêter Averse') }).click();
  await antor.getByRole('button', { name: rxExact('Écouter Averse') }).waitFor();

  // remove
  const put4 = antor.waitForResponse((r: Any) => r.request().method() === 'PUT' && /\/sons$/.test(r.url()));
  await antor.getByRole('button', { name: rxExact('Retirer Cri de la sirène de la section') }).click();
  await put4;
  await antor.getByText('Cri de la sirène').waitFor({ state: 'detached' });
  await antor.screenshot({ path: '/tmp/rev-e36-mj.png' });
  assert.deepEqual(await ambre(antor), []);
  void cle;
});

test('E-36 : un son retiré de la bibliothèque se montre au MJ seul ; le bouton son:cle:K du texte joue', opts, async () => {
  const cle = await deposer('Vent', 12, 'joueurs');
  const f = await fiche('Falaise', `Le ${'`'}vent${'`'} ici. son:cle:${cle}`);
  await liste(f, [{ son: cle, libelle: '' }]);
  await ouvrir(antor, f, 'Falaise');
  const bt = antor.locator('button.son-lecture');
  await bt.first().waitFor();
  assert.equal(await bt.first().getAttribute('aria-pressed'), 'false');
  assert.equal(await bt.first().getAttribute('aria-label'), 'Écouter Vent');
  await bt.first().click();
  await antor.waitForFunction(() => document.querySelector('button.son-lecture')?.getAttribute('aria-pressed') === 'true');
  await bt.first().click();

  await antor.goto(`/univers/${uid}/sons/${cle}`);
  await antor.getByRole('button', { name: rxExact('Retirer de la bibliothèque') }).click();
  await antor.getByRole('alertdialog').getByRole('button', { name: rxExact('Retirer « Vent »') }).click();
  await antor.getByRole('heading', { name: 'Sons', level: 1 }).waitFor();
  await ouvrir(antor, f, 'Falaise');
  const l = antor.getByRole('list', { name: rxExact('Sons de la section') }).getByRole('listitem');
  await l.getByText(rx('Son retiré de la bibliothèque : Vent')).waitFor();
  assert.equal(await l.getByRole('button', { name: rxExact('Placer le son') }).count(), 1);
  assert.equal(await l.getByRole('button', { name: rx('^Écouter') }).count(), 0);
  await antor.screenshot({ path: '/tmp/rev-e36-retire.png' });
  assert.deepEqual(await ambre(antor), []);

  await ouvrir(lea, f, 'Falaise');
  assert.equal(await lea.getByText(rx('Son retiré')).count(), 0);
  assert.equal(await lea.getByRole('list', { name: rxExact('Sons de la section') }).count(), 0);
});

test('E-36 joueur : ne voit que les entrées qu’il lit, avec le bouton, sans contrôle ; le mode joueur du MJ de même ; 390 px sans débordement', opts, async () => {
  const ouvert = await deposer('Marée', 13, 'joueurs');
  const ferme = await deposer('Sirène de quai', 14, 'mj');
  const f = await fiche('Quai');
  await liste(f, [
    { son: ouvert, libelle: '' },
    { son: ferme, libelle: '' },
    { manquant: { nom: 'Cri lointain', description: 'à trouver', ou: 'ailleurs' }, libelle: '' },
  ]);
  await ouvrir(antor, f, 'Quai');
  const lm = antor.getByRole('list', { name: rxExact('Sons de la section') }).getByRole('listitem');
  assert.equal(await lm.count(), 3);
  const pastilleMj = lm.filter({ hasText: 'Sirène de quai' }).getByText('MJ seul', { exact: true });
  assert.equal(await pastilleMj.count(), 1);
  assert.deepEqual(await ambre(antor), ['MJ seul'], 'l’ambre est réservé à « MJ seul »');

  for (const [page, suffixe] of [[lea, ''], [antor, 'joueur']] as const) {
    await ouvrir(page, f, 'Quai');
    if (suffixe) {
      await page.getByRole('radio', { name: /Joueur/ }).click();
      await page.getByText('Mode Joueur : vous voyez ce que voit un joueur.').waitFor();
    }
    const l = page.getByRole('list', { name: rxExact('Sons de la section') }).getByRole('listitem');
    await l.first().waitFor();
    assert.equal(await l.count(), 1, `une seule entrée lisible (${suffixe || 'joueur'})`);
    const ul = await page.evaluate(() => { const u = document.querySelector('ul[aria-label="Sons de la section"]')!; return [Math.round(u.getBoundingClientRect().width), Math.round(u.parentElement!.getBoundingClientRect().width)]; });
    assert.ok(ul[0] >= ul[1] - 2, `la liste prend la largeur du bloc (${ul[0]} sur ${ul[1]})`);
    assert.equal(await l.getByRole('button', { name: rxExact('Écouter Marée') }).count(), 1);
    assert.equal(await page.getByText(rx('Sirène de quai')).count(), 0);
    assert.equal(await page.getByText(rx('Cri lointain|manquant')).count(), 0);
    for (const n of ['Modifier', 'Retirer', 'Monter', 'Descendre', 'Ajouter un son']) assert.equal(await page.getByRole('button', { name: rx(n) }).count(), 0, n);
  }

  await antor.setViewportSize({ width: 390, height: 800 });
  await ouvrir(antor, f, 'Quai');
  await antor.getByRole('radio', { name: /MJ/ }).first().click().catch(() => undefined);
  await antor.getByRole('list', { name: rxExact('Sons de la section') }).waitFor();
  const debord = await antor.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.ok(debord <= 0, `débordement horizontal de ${debord} px à 390 px`);
  const rangees = await antor.evaluate(() => [...document.querySelectorAll('.ligne-son-commandes')].map((c) => new Set([...c.children].map((b) => Math.round(b.getBoundingClientRect().top))).size));
  assert.ok(rangees.length > 0 && rangees.every((n: number) => n === 1), `commandes sur une seule rangée à 390 px : ${rangees}`);
  await antor.screenshot({ path: '/tmp/rev-e36-390.png' });
  await antor.setViewportSize({ width: 1280, height: 800 });
});
