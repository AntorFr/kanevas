// ecrans: fiche, sons
// Review of kanevas-sons-table-ecran, from the exit criterion: E-35 « Table » (play, fades, bar across pages, 30 min file,
// missing sound, empty table, states of the click, rights seen). Effects (404 of the route) belong to sons-table-lecture-revue.test.ts.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { type Any, ajouterMembre, allerMembres, connecte, creerUnivers, launch, rx, rxExact, skipBrowser, startServer } from './harnais.test.js';

const opts = { skip: skipBrowser, timeout: 240000 };
let srv: Awaited<ReturnType<typeof startServer>>;
let browser: Any;
let antor: Any;
let lea: Any;
let uid = '';

/** A real WAV of `secondes` seconds (8 kHz, 8 bit mono, silence) that Chromium decodes; never versioned, built here. */
const wav = (secondes: number, graine = 1) => {
  const donnees = Buffer.alloc(8000 * secondes, 128);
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
  assert.ok(r.status < 300, `${method} ${url} -> ${r.status} ${JSON.stringify(r.corps)}`);
  return r.corps;
}

async function deposer(nom: string, type: string, octets: Buffer): Promise<string> {
  const r = await antor.request.post(`${srv.base}/api/univers/${uid}/sons?nom=${encodeURIComponent(nom)}&type=${type}&visibilite=joueurs`, {
    data: octets,
    headers: { 'content-type': 'application/octet-stream' },
    timeout: 120000,
  });
  assert.equal(r.status(), 200, await r.text());
  return (await r.json()).cle as string;
}

async function fiche(titre: string, type: string, sections: string[], charge?: object): Promise<{ id: number; sections: number[] }> {
  const f = await api(antor, 'POST', `/api/univers/${uid}/fiches`, { type, titre, ...(charge ? { charge } : {}) });
  const ids: number[] = [];
  for (const s of sections) ids.push((await api(antor, 'POST', `/api/univers/${uid}/fiches/${f.id}/sections`, { titre: s, contenu: `Texte ${s}.` })).id);
  return { id: f.id, sections: ids };
}
const poser = (f: { id: number }, section: number, sons: unknown[]) => api(antor, 'PUT', `/api/univers/${uid}/fiches/${f.id}/sections/${section}/sons`, { sons });
const table = async (page: Any, f: { id: number }) => {
  await page.goto(`/univers/${uid}/fiches/${f.id}/table`);
  await page.getByText('Retour à la fiche').waitFor();
};
const bouton = (page: Any, nom: string) => page.getByRole('button', { name: rxExact(nom) });
const appuye = (page: Any, nom: string) => bouton(page, nom).getAttribute('aria-pressed');
const nbAllumes = (page: Any) => page.evaluate(`document.querySelectorAll('.entree-son-bouton[aria-pressed="true"]').length`);
const allume = (page: Any, t: string) => page.evaluate(`[...document.querySelectorAll('.entree-son-bouton')].find((b) => b.textContent.includes(${JSON.stringify(t)}))?.getAttribute('aria-pressed') === 'true'`);
// The step between two reads of a condition (a poll that ends on the visible result, never a wait for a duration).
const intervalle = () => new Promise<void>((r) => setTimeout(r, 100));
const jusqua = async (cond: () => Promise<boolean>, ms = 8000) => {
  const fin = Date.now() + ms;
  while (Date.now() < fin) {
    if (await cond()) return;
    await intervalle();
  }
  assert.fail(`condition non atteinte en ${ms} ms : ${cond}`);
};
const barre = (page: Any) => page.getByRole('region', { name: 'Lecteur de sons' });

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

test('E-35 : scénario de deux scènes — fond en boucle, musique, seconde musique en fondu, bruitage, second clic arrête, « Tout couper » ; la barre suit sur une fiche, la carte, une règle', opts, async () => {
  const fond = await deposer('Pluie', 'fond', wav(20, 1));
  const m1 = await deposer('Valse', 'musique', wav(20, 2));
  const m2 = await deposer('Marche', 'musique', wav(20, 3));
  const bru = await deposer('Porte', 'bruitage', wav(20, 4));
  const f = await fiche('Le bal', 'lieu', ['Scène 1', 'Scène 2', 'Notes sans son']);
  // The files last 20 s: a music without a loop would leave the bar by itself before the end of a run under load.
  await poser(f, f.sections[0]!, [
    { son: fond, libelle: 'Averse', boucle: true, consigne: 'Dès l’arrivée' },
    { son: m1, libelle: 'Valse lente', boucle: true },
  ]);
  await poser(f, f.sections[1]!, [
    { son: m2, libelle: 'Marche funèbre', boucle: true },
    { son: bru, libelle: 'Porte qui claque' },
  ]);

  // E-9 carries the button; the table groups by section, the section without a sound is no group
  await antor.goto(`/univers/${uid}/fiche/${f.id}`);
  await antor.getByRole('heading', { name: 'Le bal', level: 1 }).waitFor();
  await antor.getByRole('link', { name: rxExact('Table') }).click();
  await antor.getByText('Retour à la fiche').waitFor();
  assert.deepEqual(await antor.locator('main h2').allInnerTexts().then((t: string[]) => t.filter((x) => x !== 'Volumes')), ['Scène 1', 'Scène 2']);
  await antor.getByText('Dès l’arrivée').waitFor();
  assert.equal(await antor.getByRole('button', { name: rxExact('Son manquant') }).count(), 0);
  for (const n of ['Général', 'Fonds', 'Musiques', 'Bruitages']) await antor.getByRole('slider', { name: rx(n) }).waitFor();
  assert.equal(await appuye(antor, 'Averse'), 'false');
  await antor.screenshot({ path: '/tmp/rev-table-repos.png' });

  await bouton(antor, 'Averse').click();
  await jusqua(async () => (await nbAllumes(antor)) === 1);
  await bouton(antor, 'Valse lente').click();
  await jusqua(async () => (await nbAllumes(antor)) === 2);
  await bouton(antor, 'Porte qui claque').click();
  await jusqua(async () => (await nbAllumes(antor)) === 3);
  // a second music replaces the first in a crossfade: the first goes off after its fade, the second is on, the background goes on
  await bouton(antor, 'Marche funèbre').click();
  await jusqua(async () => !(await allume(antor, 'Valse lente')) && (await allume(antor, 'Marche funèbre')) && (await allume(antor, 'Averse')));
  await antor.screenshot({ path: '/tmp/rev-table-lecture.png' });

  // the bar follows over a sheet of a PNJ, the map list and a rule
  const pnj = await fiche('Maître Aldric', 'personnage', [], { v: 1, pj: false });
  const regle = await fiche('Règle du bal', 'regle', [], { v: 1 });
  const pages = [`/univers/${uid}/fiche/${pnj.id}`, `/univers/${uid}/cartes`, `/univers/${uid}/fiche/${regle.id}`];
  for (const p of pages) {
    await antor.getByRole('link', { name: rx('Retour à la fiche') }).count();
    await antor.evaluate((u: string) => { history.pushState({}, '', u); dispatchEvent(new PopStateEvent('popstate')); }, p);
    await barre(antor).waitFor();
    await barre(antor).getByRole('button', { name: rxExact('Arrêter Averse') }).waitFor();
    await barre(antor).getByRole('button', { name: rxExact('Arrêter Marche funèbre') }).waitFor();
    await barre(antor).getByRole('button', { name: rxExact('Tout couper') }).waitFor({ state: 'visible' });
  }
  // back on the table: what plays is « on », and a second click stops with its fade
  await antor.evaluate((u: string) => { history.pushState({}, '', u); dispatchEvent(new PopStateEvent('popstate')); }, `/univers/${uid}/fiches/${f.id}/table`);
  await antor.getByText('Retour à la fiche').waitFor();
  assert.equal(await appuye(antor, 'Averse'), 'true', 'une autre page n’a rien coupé');
  await bouton(antor, 'Porte qui claque').click().catch(() => undefined);
  await bouton(antor, 'Averse').click();
  await jusqua(async () => !(await allume(antor, 'Averse')));
  assert.equal(await appuye(antor, 'Averse'), 'false');
  await barre(antor).getByRole('button', { name: rxExact('Tout couper') }).click({ timeout: 5000 });
  await jusqua(async () => (await nbAllumes(antor)) === 0);
  assert.equal(await barre(antor).count(), 0, 'la barre se vide');
});

test('E-35 : un fichier de 30 minutes démarre par ranges, sans être chargé en entier', opts, async () => {
  const cle = await deposer('Longue veillée', 'fond', wav(1800, 9));
  const f = await fiche('Veillée', 'lieu', ['Feu']);
  await poser(f, f.sections[0]!, [{ son: cle, libelle: 'Veillée' }]);
  const ranges: string[] = [];
  antor.on('request', (r: Any) => { if (r.url().includes(`/sons/${cle}/fichier`)) ranges.push(r.headers()['range'] ?? ''); });
  await table(antor, f);
  const t0 = Date.now();
  await bouton(antor, 'Veillée').click();
  await jusqua(async () => (await nbAllumes(antor)) === 1, 15000);
  assert.ok(Date.now() - t0 < 15000);
  await barre(antor).getByRole('button', { name: rxExact('Arrêter Veillée') }).waitFor();
  // the engine's one plain request only reads the size and is cancelled; the sound itself is read by ranges
  // the bar lights up before the engine's ranged request: wait for it, and show what was seen if it never comes
  try {
    await jusqua(async () => ranges.some((r) => /^bytes=0-/.test(r)), 15000);
  } catch {
    assert.fail(`demandé par ranges : ${JSON.stringify(ranges)}`);
  }
  assert.ok(ranges.filter((r) => r === '').length <= 1, `une seule requête sans range : ${JSON.stringify(ranges)}`);
  await antor.screenshot({ path: '/tmp/rev-table-longue.png' });
  await barre(antor).getByRole('button', { name: rxExact('Tout couper') }).click();
});

test('E-35 : un son manquant ne joue rien, une table sans son renvoie vers la fiche', opts, async () => {
  const f = await fiche('Marché', 'lieu', ['Étal']);
  await poser(f, f.sections[0]!, [{ manquant: { nom: 'Cri du marchand', description: 'Aigu', ou: 'Dossier Ville' } }]);
  await table(antor, f);
  const m = antor.getByRole('button', { name: rxExact('Son manquant : Cri du marchand') });
  await m.waitFor();
  assert.equal(await m.isDisabled(), true);
  await antor.getByText('Aigu').waitFor();
  await antor.getByText('Dossier Ville').waitFor();
  await antor.getByRole('link', { name: rxExact('Placer le son') }).waitFor();
  await m.click({ force: true }).catch(() => undefined);
  assert.equal(await barre(antor).count(), 0, 'rien ne joue');

  const vide = await fiche('Désert', 'lieu', ['Sable']);
  await table(antor, vide);
  await antor.getByText('Aucun son sur cette fiche.').waitFor();
  const lien = antor.getByRole('link', { name: rxExact('Ajouter des sons à une section') });
  await lien.waitFor();
  assert.match(await lien.getAttribute('href'), new RegExp(`/fiche/${vide.id}$`));
  await antor.screenshot({ path: '/tmp/rev-table-vide.png' });
});

test('E-35 : « Fichier introuvable » au clic sans jouer, puis le clic suivant réessaie, le texte part', opts, async () => {
  const cle = await deposer('Orage', 'bruitage', wav(10, 5));
  const f = await fiche('Tempête', 'lieu', ['Ciel']);
  await poser(f, f.sections[0]!, [{ son: cle, libelle: 'Tonnerre' }]);
  let panne = true;
  let demandes = 0;
  await antor.route(`**/sons/${cle}/fichier`, (r: Any) => {
    demandes++;
    return panne ? r.fulfill({ status: 404, body: 'x' }) : r.continue();
  });
  await table(antor, f);
  await bouton(antor, 'Tonnerre').click();
  await antor.getByText('Fichier introuvable').waitFor({ timeout: 15000 });
  assert.equal(await barre(antor).count(), 0, 'rien n’a joué : pas de barre');
  // the next click tries again; the text leaves, then the sound plays
  panne = false;
  await bouton(antor, 'Tonnerre').click();
  await jusqua(async () => (await nbAllumes(antor)) === 1, 15000);
  assert.equal(await antor.getByText('Fichier introuvable').count(), 0);
  assert.ok(demandes >= 2);
  await barre(antor).getByRole('button', { name: rxExact('Tout couper') }).click();
  await antor.unroute(`**/sons/${cle}/fichier`);
});

test('E-35 : « Démarrage… » — aria-busy tant que le son n’est pas entendu, un second clic est ignoré', opts, async () => {
  const cle = await deposer('Brise', 'bruitage', wav(10, 11));
  const f = await fiche('Plage', 'lieu', ['Sable']);
  await poser(f, f.sections[0]!, [{ son: cle, libelle: 'Brisette' }]);
  let relacher: () => void = () => undefined;
  const portail = new Promise<void>((r) => { relacher = r; });
  let demandes = 0;
  await antor.route(`**/sons/${cle}/fichier`, async (r: Any) => { demandes++; await portail; await r.continue(); });
  await table(antor, f);
  await jusqua(async () => demandes >= 1, 10000);
  const avant = demandes; // the preload, held
  await bouton(antor, 'Brisette').click();
  await antor.getByText('Démarrage…').waitFor();
  assert.equal(await bouton(antor, 'Brisette').getAttribute('aria-busy'), 'true');
  await bouton(antor, 'Brisette').click();
  await antor.evaluate(`new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`); // the click is handled, a frame has been drawn
  assert.equal(demandes, avant + 1, 'le second clic n’a lancé aucune lecture');
  await antor.screenshot({ path: '/tmp/rev-table-demarrage.png' });
  relacher();
  await jusqua(async () => (await nbAllumes(antor)) === 1, 15000);
  await jusqua(async () => (await antor.getByText('Démarrage…').count()) === 0 && (await bouton(antor, 'Brisette').getAttribute('aria-busy')) === null, 10000);
  await antor.unroute(`**/sons/${cle}/fichier`);
  await barre(antor).getByRole('button', { name: rxExact('Tout couper') }).click();
});

test('E-35 : « Fichier introuvable » — le bouton garde son ▶ et n’est pas « on » à l’instant où le texte paraît', opts, async () => {
  const cle = await deposer('Grêle', 'bruitage', wav(10, 10));
  const f = await fiche('Verger', 'lieu', ['Arbres']);
  await poser(f, f.sections[0]!, [{ son: cle, libelle: 'Grêlons' }]);
  await antor.route(`**/sons/${cle}/fichier`, (r: Any) => r.fulfill({ status: 404, body: 'x' }));
  await table(antor, f);
  await bouton(antor, 'Grêlons').click();
  await antor.getByText('Fichier introuvable').waitFor({ timeout: 15000 });
  assert.equal(await appuye(antor, 'Grêlons'), 'false', 'rien ne joue : le bouton n’est pas « on »');
  assert.equal(await antor.locator('.entree-son-bouton svg.lucide-play').count(), 1, 'il garde l’icône ▶');
  await antor.unroute(`**/sons/${cle}/fichier`);
});

test('E-35 : le navigateur bloque le son — la barre propose « Cliquer pour activer le son » et « Démarrage… » cède à « Fichier introuvable »', opts, async () => {
  const cle = await deposer('Vent', 'fond', wav(10, 6));
  const f = await fiche('Colline', 'lieu', ['Crête']);
  await poser(f, f.sections[0]!, [{ son: cle, libelle: 'Bise' }]);
  const ctx = await browser.newContext({ baseURL: srv.base });
  const page = await ctx.newPage();
  // a browser that keeps every audio context suspended, whatever the click
  await page.addInitScript(`(() => {
    Object.defineProperty(AudioContext.prototype, 'resume', { value: () => Promise.resolve() });
    Object.defineProperty(AudioContext.prototype, 'state', { get: () => 'suspended' });
  })()`);
  await ctx.addCookies(await antor.context().cookies());
  await page.goto(`/univers/${uid}/fiches/${f.id}/table`);
  await page.getByText('Retour à la fiche').waitFor();
  await page.getByRole('button', { name: rxExact('Bise') }).click();
  await page.getByRole('button', { name: rxExact('Cliquer pour activer le son') }).waitFor({ timeout: 15000 });
  await page.getByText('Fichier introuvable').waitFor();
  assert.equal(await page.getByText('Démarrage…').count(), 0);
  await page.screenshot({ path: '/tmp/rev-table-bloque.png' });
  await ctx.close();
});

test('E-35 : un joueur n’a pas le bouton « Table » et l’adresse répond « Page introuvable. » ; le MJ en mode joueur de même', opts, async () => {
  const cle = await deposer('Écho', 'fond', wav(5, 7));
  const f = await fiche('Grotte', 'lieu', ['Fond']);
  await poser(f, f.sections[0]!, [{ son: cle, libelle: 'Écho' }]);
  await api(antor, 'PATCH', `/api/univers/${uid}/fiches/${f.id}/sections/${f.sections[0]}`, { joueursLisent: true });

  await lea.goto(`/univers/${uid}/fiche/${f.id}`);
  await lea.getByRole('heading', { name: 'Grotte', level: 1 }).waitFor();
  assert.equal(await lea.getByRole('link', { name: rxExact('Table') }).count(), 0);
  await lea.goto(`/univers/${uid}/fiches/${f.id}/table`);
  await lea.getByText('Page introuvable.').waitFor();
  assert.equal(await lea.getByText('Retour à la fiche').count(), 0);
  assert.equal(await lea.getByRole('button', { name: rxExact('Écho') }).count(), 0, 'aucun son de la table n’est montré');

  await antor.goto(`/univers/${uid}/fiche/${f.id}`);
  await antor.getByRole('heading', { name: 'Grotte', level: 1 }).waitFor();
  await antor.getByRole('link', { name: rxExact('Table') }).waitFor();
  await antor.getByRole('radio', { name: 'Mode Joueur' }).click();
  await antor.getByRole('link', { name: rxExact('Table') }).waitFor({ state: 'detached' });
  await antor.goto(`/univers/${uid}/fiches/${f.id}/table`);
  await antor.getByRole('radio', { name: 'Mode Joueur' }).click().catch(() => undefined);
  await antor.getByText('Page introuvable.').waitFor({ timeout: 10000 });
  await antor.getByRole('radio', { name: 'Mode MJ' }).click().catch(() => undefined);
});

test('E-35 : à 390 px et dans les deux thèmes, pas de débordement', opts, async () => {
  const f = await fiche('Étroit', 'lieu', ['Une section au titre assez long pour tester le retour à la ligne']);
  const cle = await deposer('Long nom de son pour la largeur', 'musique', wav(5, 8));
  await poser(f, f.sections[0]!, [{ son: cle, libelle: 'Un libellé de bouton vraiment très long pour la largeur étroite', consigne: 'Une consigne longue '.repeat(8) }]);
  await antor.setViewportSize({ width: 390, height: 800 });
  for (const theme of ['clair', 'sombre']) {
    await antor.emulateMedia({ colorScheme: theme === 'clair' ? 'light' : 'dark' });
    await table(antor, f);
    const deborde = await antor.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    assert.equal(deborde, false, `pas de défilement horizontal (${theme})`);
    await antor.screenshot({ path: `/tmp/rev-table-390-${theme}.png` });
  }
  await antor.setViewportSize({ width: 1280, height: 800 });
});
