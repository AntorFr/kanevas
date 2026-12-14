// ecrans: sons
// Black-box screen tests of kanevas-sons-mesures, written from the card, docs/ecrans.md « E-31 », « E-32 » (block « Mesures »)
// and the mockups, without reading the diff. Real server in stub mode (the bouchon measures: wav, 2 s, 48 000 Hz, 2 channels,
// −23 LUFS, −3 dBTP, 4 LU) + real Chromium. The states « en cours », « indisponible » and « partielle » are those the door answers,
// replayed on the sound's own read. The effects (measures, gain, duration filter) are proved by src/routes/sons-mesures-ensemble.test.ts.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { type Any, connecte, creerUnivers, launch, rx, rxExact, skipBrowser, startServer, texte } from './harnais.test.js';

const opts = { skip: skipBrowser, timeout: 180000 };
let srv: Awaited<ReturnType<typeof startServer>>;
let browser: Any;
let antor: Any;
let uid = '';
let cle = '';

const audio = (n: number, graine = 1) => {
  const b = Buffer.alloc(n, graine);
  Buffer.from('OggS').copy(b);
  return b;
};

before(async () => {
  if (skipBrowser) return;
  srv = await startServer();
  browser = await launch();
  antor = (await connecte(browser, srv.base, 'Antor')).page;
  await creerUnivers(antor, 'Brume');
  await antor.getByRole('heading', { name: 'Brume', level: 1 }).waitFor();
  uid = new URL(antor.url()).pathname.split('/').pop()!;
}, { timeout: 120000 });

after(async () => {
  await browser?.close();
  srv?.stop();
});

/** Replays the sound's read (list and sheet) with `modifier` applied to each sound, to show a state of the measure. */
async function rejouerEtat(page: Any, modifier: (s: Any) => void) {
  await page.route(/\/api\/univers\/[^/]+\/sons(\/[^/?]+)?(\?.*)?$/, async (route: Any) => {
    if (route.request().method() !== 'GET') return route.continue();
    const rep = await route.fetch();
    const corps = await rep.json();
    if (Array.isArray(corps.sons)) corps.sons.forEach(modifier);
    else modifier(corps);
    await route.fulfill({ response: rep, json: corps });
  });
}

test('E-32 : un son mesuré montre « Mesures » : format, sonie −23,0 LUFS, crête, plage, gain de lecture ; E-31 en montre la durée', opts, async () => {
  await antor.goto(`/univers/${uid}/sons`);
  await antor.getByRole('heading', { name: 'Sons', level: 1 }).waitFor();
  const dep = antor.waitForResponse((r: Any) => r.request().method() === 'POST' && /\/sons/.test(r.url()));
  await antor.locator('input[type=file]').setInputFiles({ name: 'Thème.ogg', mimeType: 'audio/ogg', buffer: audio(16 * 1024) });
  await dep;
  cle = await antor.evaluate(async (u: string) => (await (await fetch(`/api/univers/${u}/sons`)).json()).sons[0].cle, uid);
  // The bouchon writes its measure out of the request: wait until the door holds it.
  await antor.waitForFunction(
    async ([u, c]: string[]) => (await (await fetch(`/api/univers/${u}/sons/${c}`)).json()).mesure.etat === 'faite',
    [uid, cle],
  );
  await antor.goto(`/univers/${uid}/sons`);
  const ligne = antor.locator('li').filter({ has: antor.getByRole('link', { name: rxExact('Thème') }) });
  await ligne.waitFor();
  await antor.waitForFunction(() => /0{1,2}:02/.test(document.body.innerText));
  assert.ok(!(await ligne.innerText()).includes('Mesure en cours'), await ligne.innerText());
  await antor.screenshot({ path: '/tmp/e31-duree.png' });

  await antor.goto(`/univers/${uid}/sons/${cle}`);
  await antor.getByRole('heading', { name: 'Thème', level: 1 }).waitFor();
  await antor.getByText(rx('Sonie −23,0 LUFS')).waitFor();
  const t = await texte(antor);
  assert.ok(t.includes('Mesures'), 'bloc Mesures');
  assert.ok(t.includes('Crête −3,0 dBTP'), 'crête');
  assert.ok(t.includes('Plage 4,0 LU'), 'plage');
  assert.ok(/Gain de lecture\s*[+-]?\d/.test(t), 'gain de lecture');
  assert.ok(t.includes('48'), 'fréquence');
  assert.ok(!t.includes('Mesure en cours'), 'plus « en cours »');
  await antor.screenshot({ path: '/tmp/e32-mesures.png' });
});

test('E-32 : le gain de lecture d’un fond à −23 LUFS se lit « −1,0 dB » (cible −24) et celui d’une musique « +5,0 dB » (cible −18)', opts, async () => {
  for (const [type, attendu] of [['Musique', '+5,0 dB'], ['Fond', '−1,0 dB']] as const) {
    await antor.goto(`/univers/${uid}/sons/${cle}`);
    await antor.getByRole('heading', { name: 'Thème', level: 1 }).waitFor();
    const reg = antor.waitForResponse((r: Any) => r.request().method() === 'PATCH' && /\/sons\//.test(r.url()));
    await antor.getByRole('combobox', { name: rx('Type') }).selectOption({ label: type });
    await reg;
    await antor.goto(`/univers/${uid}/sons/${cle}`);
    await antor.getByText(rx('Sonie −23,0 LUFS')).waitFor();
    const t = await texte(antor);
    assert.ok(t.replace(/\s+/g, ' ').includes(`Gain de lecture ${attendu}`), `${type} : ${t.slice(-400)}`);
  }
});

test('E-32 et E-31 : tant que la mesure est vide, « Mesure en cours » tient la place des lignes et le bouton Écouter reste là', opts, async () => {
  const page = (await connecte(browser, srv.base, 'Antor')).page;
  await rejouerEtat(page, (s) => {
    s.mesure = { etat: 'en_cours', debit: null, frequence: null, canaux: null, lufs: null, creteDbtp: null, lra: null };
    s.duree = null;
    s.gain = null;
  });
  await page.goto(`/univers/${uid}/sons/${cle}`);
  await page.getByRole('heading', { name: 'Thème', level: 1 }).waitFor();
  await page.getByText(rx('Mesure en cours')).first().waitFor();
  const t = await texte(page);
  assert.ok(!t.includes('Sonie'), 'aucune sonie affichée');
  assert.ok(!t.includes('LUFS'));
  assert.ok(await page.getByRole('button', { name: rx('Écouter') }).count(), 'le son reste jouable');
  await page.screenshot({ path: '/tmp/e32-en-cours.png' });
  await page.goto(`/univers/${uid}/sons`);
  const ligne = page.locator('li').filter({ has: page.getByRole('link', { name: rxExact('Thème') }) });
  await ligne.waitFor();
  await ligne.getByText(rx('Mesure en cours')).waitFor();
  await page.screenshot({ path: '/tmp/e31-en-cours.png' });
  await page.close();
});

test('E-32 : sur un hôte sans ffmpeg, « Mesure indisponible sur ce serveur » remplace les lignes', opts, async () => {
  const page = (await connecte(browser, srv.base, 'Antor')).page;
  await rejouerEtat(page, (s) => {
    s.mesure = { etat: 'indisponible', debit: null, frequence: null, canaux: null, lufs: null, creteDbtp: null, lra: null };
    s.duree = null;
    s.gain = null;
  });
  await page.goto(`/univers/${uid}/sons/${cle}`);
  await page.getByRole('heading', { name: 'Thème', level: 1 }).waitFor();
  await page.getByText(rx('Mesure indisponible sur ce serveur')).waitFor();
  assert.ok(!(await texte(page)).includes('Mesure en cours'));
  assert.ok(await page.getByRole('button', { name: rx('Écouter') }).count(), 'le son reste jouable');
  await page.screenshot({ path: '/tmp/e32-indisponible.png' });
  await page.close();
});

test('E-32 : sonie non mesurée (fichier sans niveau) : la première ligne seule et « Sonie non mesurée », pas de gain', opts, async () => {
  const page = (await connecte(browser, srv.base, 'Antor')).page;
  await rejouerEtat(page, (s) => {
    s.mesure = { etat: 'faite', debit: 1536000, frequence: 48000, canaux: 2, lufs: null, creteDbtp: null, lra: null };
    s.gain = null;
  });
  await page.goto(`/univers/${uid}/sons/${cle}`);
  await page.getByRole('heading', { name: 'Thème', level: 1 }).waitFor();
  await page.getByText(rx('Sonie non mesurée')).waitFor();
  const t = await texte(page);
  assert.ok(!t.includes('LUFS'));
  assert.ok(!t.includes('Gain de lecture'));
  await page.screenshot({ path: '/tmp/e32-partielle.png' });
  await page.close();
});

test('E-31 : le filtre « Durée » (Min, Max en minutes) retient les sons dans la plage', opts, async () => {
  await antor.goto(`/univers/${uid}/sons`);
  const ligne = antor.locator('li').filter({ has: antor.getByRole('link', { name: rxExact('Thème') }) });
  await ligne.waitFor();
  // The bouchon measures 2 s = 0.03 min: a minimum of 1 minute hides it, a maximum of 1 minute keeps it.
  const min = antor.getByRole('textbox', { name: rx('Min') }).or(antor.getByRole('spinbutton', { name: rx('Min') })).first();
  await min.fill('1');
  await ligne.waitFor({ state: 'detached' });
  await min.fill('');
  await ligne.waitFor();
  const max = antor.getByRole('textbox', { name: rx('Max') }).or(antor.getByRole('spinbutton', { name: rx('Max') })).first();
  await max.fill('1');
  await ligne.waitFor();
  await antor.screenshot({ path: '/tmp/e31-filtre-duree.png' });
});
