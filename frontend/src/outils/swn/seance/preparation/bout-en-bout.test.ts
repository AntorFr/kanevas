// The ground fight, the space fight and the race prepared from end to end: the page of the preparation in a real DOM, over the
// REAL routes and services on a database in memory (`app.inject`). What is written is read back from the database.
//
// Needs Playwright and its Chromium (`HARNAIS_RACINES_PLAYWRIGHT`, colon-separated, else the usual places); skipped without
// them. `CAPTURES_PREPARATION` names a folder to keep a picture of each form in.
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';

import react from '@vitejs/plugin-react';
import { createServer, type ViteDevServer } from 'vite';

process.env.NODE_ENV = 'test';
process.env.KANEVAS_STUB = '1';
const { monterApi, semerMondeApi } = await import('../../../../../../src/routes/monde-routes-api');
const { SEMIS_CARTE_SPATIALE, swn } = await import('../../../../../../src/outils/swn/monde-carte-spatiale');
const { table } = await import('../../../../../../src/outils/table/index');
const { FICHES_COMBAT_EXEMPLE, PROFILS_EXEMPLE, SEANCE_EXEMPLE } = await import('../../../../../../src/outils/swn/seance/exemples/seance-exemple');
const { poserActivation } = await import('../../../../../../src/services/outils');
const { lireElements, poserElements } = await import('../../../../../../src/services/table/elements');
const { poserParticipants, poserSeance } = await import('../../../../../../src/services/table/seances');
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;

const SOIR = { seance: 'soir' };
/** A prepared session with two characters and the ship of the players, and what the catalogues of the universe hold. */
async function monde() {
  const app = await monterApi({ modules: [swn, table] });
  semerMondeApi(app.db, SEMIS_CARTE_SPATIALE);
  const un = <T>(sql: string, ...p: unknown[]) => app.db.prepare(sql).get(...p) as T;
  const { id: u } = un<{ id: number }>('SELECT id FROM univers WHERE nom = ?', "Éneria d'essai");
  const mj = { compteId: un<{ id: number }>("SELECT id FROM comptes WHERE username = 'antor'").id };
  for (const cle of ['table/seance', 'swn/vaisseaux', 'swn/personnages', 'swn/seance']) poserActivation(app.db, mj, { niveau: 'univers', id: u }, cle, true);
  const entree = await app.inject({ method: 'POST', url: '/connexion-bouchon', headers: { 'content-type': 'application/x-www-form-urlencoded' }, payload: 'compte=antor' });
  const cookie = `kanevas_session=${entree.cookies.find((c) => c.name === 'kanevas_session')!.value}`;
  const repondre = async (method: string, url: string, corps?: unknown) => {
    const r = await app.inject({ method: method as 'GET', url, headers: { cookie }, ...(corps === undefined ? {} : { payload: corps as object }) });
    return { statut: r.statusCode, type: String(r.headers['content-type'] ?? ''), brut: r.body };
  };
  const importer = async (outil: string, fichier: Record<string, unknown>) => {
    const r = await repondre('POST', `/api/univers/${u}/outils/${outil}/catalogue/application`, { catalogue: outil, version: 'essai', ...fichier });
    assert.deepEqual([r.statut, JSON.parse(r.brut).refus], [200, []], r.brut);
  };
  await importer('swn/personnages', { equipement: [
    { cle: 'fusil-du-relais', nom: 'Fusil du relais', donnees: { categorie: 'arme_distance', degats: '1d10' } },
    { cle: 'pistolet-court', nom: 'Pistolet court', donnees: { categorie: 'arme_distance', degats: '1d6' } },
  ] });
  // Without their lore sheets, which this universe does not have.
  const sansFiche = ({ fiche: _f, appartient: _a, portrait: _p, ...reste }: Any) => reste;
  await importer('swn/seance', {
    profils: Object.entries(PROFILS_EXEMPLE).map(([cle, p]) => ({ cle, ...p, donnees: sansFiche(p.donnees) })),
    vaisseaux_combat: Object.entries(FICHES_COMBAT_EXEMPLE).filter(([cle]) => cle !== 'le-colibri').map(([cle, f]) => ({ cle, ...f, donnees: sansFiche(f.donnees) })),
  });
  poserSeance(app.db, mj, u, 'soir', { titre: 'Le soir' });
  poserParticipants(app.db, mj, u, 'soir', { version_lue: 1, participants: [
    { genre: 'swn/pj', source: 'ilse-varn', nom: 'Ilse Varn' }, { genre: 'swn/pj', source: 'dorian-hale', nom: 'Dorian Hale' }, { genre: 'swn/vaisseau', source: 'le-colibri', nom: 'Le Colibri' }] });
  const lire = (genre: string): Any => lireElements(app.db, mj, u, SOIR).elements.find((e) => e.genre === genre);
  const poser = (elements: Any[]) => poserElements(app.db, mj, u, SOIR, { elements });
  return { app, u, repondre, lire, poser };
}
type Monde = Awaited<ReturnType<typeof monde>>;

function chargerPlaywright(): Any | null {
  const forcees = process.env.HARNAIS_RACINES_PLAYWRIGHT;
  const racines = forcees !== undefined ? forcees.split(':').filter(Boolean) : [process.cwd(), '/usr/lib/node_modules', '/usr/local/lib/node_modules'];
  for (const r of racines) {
    try {
      const pw = createRequire(r.replace(/\/?$/, '/'))('playwright');
      const chemin = pw.chromium.executablePath();
      if (chemin && existsSync(chemin)) return pw;
    } catch {
      /* next */
    }
  }
  return null;
}
const pw = chargerPlaywright();

const ENTREE = `
import { createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes, useParams } from 'react-router-dom';
import { FournisseurToasts } from '/src/ui/toast.tsx';
import '/src/ui/index.ts';
import '/src/ecrans/liste.css';
import { OUTILS_SEANCE } from '/src/outils/table/seance/modules.ts';
import { GENRES_ELEMENT, jetsCitables } from '/src/outils/swn/seance/preparation/genres.ts';
import Seance from '/src/outils/table/seance/index.tsx';
Object.assign(OUTILS_SEANCE.find((o) => o.outil === 'swn/seance'), { genresElement: GENRES_ELEMENT, jetsCitables });
function Ecran() { const { id, cible } = useParams(); return h(Seance, { universId: Number(id), cible, description: {}, suffixeMode: '' }); }
createRoot(document.getElementById('racine')).render(h(FournisseurToasts, null, h(BrowserRouter, null, h(Routes, null,
  h(Route, { path: '/univers/:id/outils/table/seance/:cible', element: h(Ecran) }),
))));
`;

describe('Préparer un combat ou une course sur les vraies routes (DOM réel)', { skip: pw ? false : 'Playwright or its Chromium is missing', timeout: 600000 }, () => {
  let vite: ViteDevServer;
  let cache = '';
  let base = '';
  let navigateur: Any;
  const erreurs: string[] = [];

  before(async () => {
    if (!pw) return;
    // Its own cache of dependencies: two servers that optimise into the same folder at the same time break each other's page.
    cache = mkdtempSync(join(tmpdir(), 'kanevas-vite-preparation-'));
    vite = await createServer({
      configFile: false, cacheDir: cache, root: `${import.meta.dirname}/../../../../..`, server: { port: 0, host: '127.0.0.1' }, logLevel: 'silent',
      plugins: [react(), {
        name: 'essai-preparation',
        resolveId: (id) => (id === '/essai-preparation.tsx' ? '\0essai-preparation.tsx' : null),
        load: (id) => (id === '\0essai-preparation.tsx' ? ENTREE : null),
        configureServer(s) {
          s.middlewares.use(async (req, res, next) => {
            if (!(req.url ?? '').startsWith('/univers/')) return next();
            res.setHeader('content-type', 'text/html');
            res.end(await s.transformIndexHtml('/essai.html', '<!doctype html><html lang="fr"><head></head><body><div id="racine"></div><script type="module" src="/@id/__x00__essai-preparation.tsx"></script></body></html>'));
          });
        },
      }],
    });
    await vite.listen();
    base = `http://127.0.0.1:${(vite.httpServer!.address() as { port: number }).port}`;
    navigateur = await pw.chromium.launch({ args: ['--no-sandbox'] });
  });
  after(async () => {
    await navigateur?.close();
    await vite?.close();
    if (cache) rmSync(cache, { recursive: true, force: true });
  });

  async function ouvrir(m: Monde, enPanne: { catalogues: boolean } = { catalogues: false }, doigt = false): Promise<Any> {
    const p = await (await navigateur.newContext({ viewport: { width: 1366, height: 1024 }, ...(doigt ? { hasTouch: true, isMobile: true } : {}) })).newPage();
    p.setDefaultTimeout(10000);
    p.on('pageerror', (e: Error) => erreurs.push(e.message));
    await p.route('**/api/**', async (r: Any) => {
      const q = r.request();
      const url = new URL(q.url());
      if (enPanne.catalogues && url.pathname.includes('/swn/seance/')) return r.fulfill({ status: 503, contentType: 'application/json', body: '{"message":"essai"}' });
      const rendu = await m.repondre(q.method(), url.pathname + url.search, q.postData() === null ? undefined : q.postDataJSON());
      return r.fulfill({ status: rendu.statut, contentType: rendu.type, body: rendu.brut });
    });
    await p.goto(`${base}/univers/${m.u}/outils/table/seance/soir?onglet=elements`);
    return p;
  }
  const bouton = (p: Any, name: string | RegExp) => p.getByRole('button', { name, exact: typeof name === 'string' });
  const champ = (p: Any, nom: string) => p.getByLabel(nom, { exact: true });
  async function nouveau(p: Any, genre: string): Promise<void> {
    await bouton(p, 'Nouvel élément').click();
    await p.getByRole('dialog').getByLabel('Genre').selectOption({ label: genre });
    await p.getByRole('dialog').getByRole('button', { name: 'Continuer' }).click();
    await p.getByRole('heading', { level: 2, name: `Nouvel élément : ${genre.toLowerCase()}` }).waitFor();
  }
  async function prendre(p: Any, liste: string, mots: string, nom: string): Promise<void> {
    await bouton(p, liste).click();
    await p.getByRole('searchbox').fill(mots);
    await bouton(p, `Ajouter « ${nom} »`).click();
    await bouton(p, 'Fermer la liste').click();
  }
  const creer = async (p: Any) => { await bouton(p, 'Créer l’élément').click(); await bouton(p, 'Créer l’élément').waitFor({ state: 'detached' }); };
  const capturer = async (p: Any, nom: string) => { if (process.env.CAPTURES_PREPARATION) await p.screenshot({ path: join(process.env.CAPTURES_PREPARATION, `${nom}.png`), fullPage: true }); };

  test('un combat au sol : les adversaires pris au catalogue, une ligne incomplète n’est pas envoyée', async () => {
    const m = await monde();
    const p = await ouvrir(m);
    await nouveau(p, 'Combat au sol');
    await bouton(p, 'Créer l’élément').click();
    await p.getByRole('alert').first().waitFor();
    assert.equal(m.lire('swn/rencontre'), undefined);
    await champ(p, 'Titre du combat').fill('Embuscade au relais');
    await prendre(p, 'Ajouter un adversaire', 'relais', 'Gardes du relais');
    await champ(p, 'Combien').fill('3');
    await champ(p, 'Les joueurs voient').selectOption({ label: 'Une silhouette, sans nom' });
    await champ(p, 'Arme prête').selectOption({ label: 'Matraque' });
    await champ(p, 'Entre au round').fill('2');
    await capturer(p, 'kanevas-preparer-rencontre');
    await creer(p);
    assert.deepEqual([m.lire('swn/rencontre').cle, m.lire('swn/rencontre').donnees], ['embuscade-au-relais', {
      titre: 'Embuscade au relais', lignes: [{ cle: 'gardes-du-relais', profil: 'gardes-du-relais', nombre: 3, camp: 'ennemi', vue: 'silhouette', arme: 'matraque', entre_au_round: 2 }] }]);
    assert.deepEqual(erreurs, []);
  });

  test('un combat spatial : le vaisseau de la séance et ses postes, un adversaire et ses chiffres, un canon au sol', async () => {
    const m = await monde();
    const p = await ouvrir(m);
    await nouveau(p, 'Combat spatial');
    await champ(p, 'Titre du combat').fill('Accrochage');
    await prendre(p, 'Ajouter un vaisseau', 'colibri', 'Le Colibri');
    await champ(p, 'Artillerie').selectOption({ label: 'Dorian Hale' });
    await champ(p, 'Capitaine').selectOption({ label: 'Ilse Varn' });
    await p.getByRole('button', { name: /^Le Colibri/ }).click();
    await prendre(p, 'Ajouter un vaisseau', 'mante', 'La Mante');
    await champ(p, 'Points de commandement').fill('5');
    assert.equal(await champ(p, 'Pour toucher : Lance à ions').getAttribute('placeholder'), '+5');
    await capturer(p, 'kanevas-preparer-engagement');
    await bouton(p, 'Ajouter une installation').click();
    await champ(p, 'Nom').fill('Batterie du quai');
    await champ(p, 'Nom de l’arme').fill('Canon');
    await champ(p, 'Dégâts').fill('beaucoup');
    await bouton(p, 'Créer l’élément').click();
    await p.getByText('des dés attendus', { exact: false }).first().waitFor();
    await champ(p, 'Dégâts').fill('2d6');
    await creer(p);
    assert.deepEqual(m.lire('swn/engagement').donnees, {
      titre: 'Accrochage',
      lignes: [
        { cle: 'le-colibri', source: { participant: 'vaisseau.le-colibri' }, camp: 'joueurs', vue: 'portrait', equipiers: [{ participant: 'pj.dorian-hale', postes: ['artillerie'] }, { participant: 'pj.ilse-varn', postes: ['capitaine'] }] },
        { cle: 'la-mante', source: { combat: 'la-mante' }, camp: 'ennemi', vue: 'portrait', pc: 5 },
      ],
      installations: [{ cle: 'installation-3', nom: 'Batterie du quai', camp: 'ennemi', armes: [{ cle: 'arme-1', nom: 'Canon', degats: '2d6' }] }],
    });
    assert.deepEqual(erreurs, []);
  });

  test('une course : ses concurrents, une étape et ses routes, une carte ; réordonner et retirer', async () => {
    const m = await monde();
    const p = await ouvrir(m);
    await nouveau(p, 'Course');
    await champ(p, 'Titre de la course').fill('La course des épaves');
    await prendre(p, 'Ajouter un concurrent', 'colibri', 'Le Colibri');
    await p.getByRole('button', { name: /^Le Colibri/ }).click();
    await prendre(p, 'Ajouter un concurrent', 'butor', 'Le Butor');
    await champ(p, 'Sa conduite').selectOption({ index: 2 });
    await p.getByRole('button', { name: /^Le Butor/ }).click();
    await bouton(p, 'Ajouter une étape').click();
    await champ(p, 'Titre').fill('La carcasse');
    await champ(p, 'Obstacle').fill('la carcasse');
    await bouton(p, 'Ajouter une route').click();
    const routes = p.getByRole('group', { name: 'Routes' });
    await routes.getByLabel('Nom', { exact: true }).last().fill('Dedans');
    await routes.getByLabel('Ajoute au jet').last().fill('2');
    await routes.getByLabel('Choc sous le total de').last().fill('12');
    await capturer(p, 'kanevas-preparer-course');
    await p.getByRole('button', { name: /^1\. La carcasse/ }).click();
    await bouton(p, 'Ajouter une étape').click();
    await champ(p, 'Titre').fill('La nuée');
    await bouton(p, 'Monter « 2. La nuée »').click();
    await bouton(p, 'Retirer la 5e place').click();
    await creer(p);
    const { donnees } = m.lire('swn/course');
    assert.deepEqual(donnees.concurrents, [
      { cle: 'le-colibri', nom: 'Le Colibri', source: { participant: 'vaisseau.le-colibri' }, a_nous: true },
      { cle: 'le-butor', nom: 'Le Butor', source: { combat: 'le-butor' }, profil: 'champion' }]);
    assert.deepEqual(donnees.etapes.map((e: Any) => [e.cle, e.titre, e.routes]), [
      ['etape-2', 'La nuée', [{ cle: 'route-1', nom: 'Au large', bonus: 0 }]],
      ['etape-1', 'La carcasse', [{ cle: 'route-1', nom: 'Au large', bonus: 0 }, { cle: 'route-2', nom: 'Dedans', bonus: 2, choc: 12 }]]]);
    assert.deepEqual(donnees.bareme, [10, 8, 6, 4]);
    assert.deepEqual(erreurs, []);
  });

  test('changer un titre ne touche à rien d’autre ; les catalogues en panne se disent et se relisent', async () => {
    const m = await monde();
    const elements = SEANCE_EXEMPLE.paquet.elements.filter((e) => e.genre.startsWith('swn/')).map(({ cle, genre, forme, donnees }) => ({ cle, genre, forme, donnees }));
    const ecrits = m.poser(elements) as Any;
    assert.equal(ecrits.refusees, 0, JSON.stringify(ecrits));
    const enPanne = { catalogues: false };
    const p = await ouvrir(m, enPanne, true);
    for (const [genre, champTitre] of [['swn/rencontre', 'Titre du combat'], ['swn/engagement', 'Titre du combat'], ['swn/course', 'Titre de la course']] as const) {
      const avant = m.lire(genre).donnees;
      await p.locator('.sp-element').filter({ hasText: avant.titre }).click();
      await champ(p, champTitre).fill('Un autre titre');
      await bouton(p, 'Enregistrer').click();
      await bouton(p, 'Enregistrer').waitFor({ state: 'detached' });
      assert.deepEqual(m.lire(genre).donnees, { ...avant, titre: 'Un autre titre' }, genre);
    }
    enPanne.catalogues = true;
    await p.locator('.sp-element').filter({ hasText: 'Combat au sol' }).click();
    await p.getByText('Les catalogues n’ont pas pu être lus', { exact: false }).waitFor();
    enPanne.catalogues = false;
    await bouton(p, 'Réessayer').click();
    await p.getByText('Rhea Maddox').first().waitFor();
    await p.getByRole('button', { name: /^Gardes du relais/ }).click();
    await champ(p, 'Combien').waitFor();
    // Under a finger, everything the form lets touch is 44 px high.
    const petits = await p.evaluate(`[...document.querySelectorAll('.sp-editeur :is(button, input:not([type="checkbox"]), select, summary, .case)')].filter((x) => x.offsetParent !== null && x.getBoundingClientRect().height < 43.5).map((x) => x.className + ' ' + (x.getAttribute('aria-label') ?? x.textContent))`);
    assert.deepEqual(petits, []);
    assert.deepEqual(erreurs, []);
  });
});
