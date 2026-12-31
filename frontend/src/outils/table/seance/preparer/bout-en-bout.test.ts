// The preparation from end to end: the accesses of the page, then the page itself in a real DOM, over the REAL services of the
// session on a database in memory. Only the doors are stood in for (`servir`): each address of `ROUTES_SEANCE` the page asks
// is answered by its service, and an address nobody serves fails the test.
//
// The second part needs Playwright and its Chromium (`HARNAIS_RACINES_PLAYWRIGHT`, colon-separated, else the usual places);
// without them it is skipped.
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';

import react from '@vitejs/plugin-react';
import { createServer, type ViteDevServer } from 'vite';

import { entourageHttp } from '../donnees/entourage';
import { accesPreparationHttp } from '../donnees/http';
import * as C from './composition';

process.env.NODE_ENV = 'test';
delete process.env.KANEVAS_STUB;
const { emporter, monde } = await import('../../../../../../src/services/table/monde-essai');
const { lireElements, poserElements, retirerElement } = await import('../../../../../../src/services/table/elements');
const { lireManques } = await import('../../../../../../src/services/table/manques');
const { lirePreparation } = await import('../../../../../../src/services/table/preparation');
const S = await import('../../../../../../src/services/table/seances');
const { lireFiche, listerFiches } = await import('../../../../../../src/services/fiches');
const { listerFichiers } = await import('../../../../../../src/services/fichiers');
const { listerMembres } = await import('../../../../../../src/services/membres');
type Monde = ReturnType<typeof monde>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;

const STATUTS: Record<string, number> = { introuvable: 404, refuse: 403, invalide: 400, conflit: 409, indisponible: 503 };

/** One request of the page, answered by the service its route calls. `appels` keeps what was asked. */
function servir(m: Monde, appels: string[]) {
  const { db, mj, u } = m;
  return (methode: string, adresse: string, corps?: unknown): { statut: number; corps: unknown } => {
    const url = new URL(adresse, 'http://essai');
    const chemin = decodeURIComponent(url.pathname);
    appels.push(`${methode} ${chemin}`);
    const racine = `/api/univers/${u}`;
    const outil = `${racine}/outils/table/seance`;
    const routes: [string, RegExp, (...p: string[]) => unknown][] = [
      ['GET', /^\/fiches$/, () => listerFiches(db, mj, u, { type: url.searchParams.get('type')! } as Any)],
      ['GET', /^\/fiches\/(\d+)$/, (id) => lireFiche(db, mj, u, Number(id))],
      ['GET', /^\/fichiers$/, () => listerFichiers(db, mj, u, Object.fromEntries(url.searchParams) as Any)],
      ['GET', /^\/membres$/, () => listerMembres(db, mj.compteId, u)],
      ['GET', /^\/outils\/table\/seance\/seances$/, () => S.listerSeances(db, mj, u, url.searchParams.get('curseur') ?? undefined)],
      ['PUT', /^\/outils\/table\/seance\/seances\/([^/]+)$/, (cle) => S.poserSeance(db, mj, u, cle!, corps)],
      ['DELETE', /^\/outils\/table\/seance\/seances\/([^/]+)$/, (cle) => S.supprimerSeance(db, mj, u, cle!)],
      ['PUT', /^\/outils\/table\/seance\/seances\/([^/]+)\/scenarios$/, (cle) => S.poserScenarios(db, mj, u, cle!, corps)],
      ['PUT', /^\/outils\/table\/seance\/seances\/([^/]+)\/scenes$/, (cle) => S.poserScenes(db, mj, u, cle!, corps)],
      ['PUT', /^\/outils\/table\/seance\/seances\/([^/]+)\/participants$/, (cle) => S.poserParticipants(db, mj, u, cle!, corps)],
      ['PUT', /^\/outils\/table\/seance\/seances\/([^/]+)\/participants\/([^/]+)\/confie$/, (cle, p) => S.confierParticipant(db, mj, u, cle!, p!, corps)],
      ['GET', /^\/outils\/table\/seance\/seances\/([^/]+)\/preparation$/, (cle) => lirePreparation(db, mj, u, cle!)],
      ['GET', /^\/outils\/table\/seance\/seances\/([^/]+)\/manques$/, (cle) => lireManques(db, mj, u, cle!)],
      ['GET', /^\/outils\/table\/seance\/(seances|scenarios)\/([^/]+)\/elements$/, (q, cle) => lireElements(db, mj, u, q === 'seances' ? { seance: cle! } : { scenario: cle! })],
      ['PUT', /^\/outils\/table\/seance\/(seances|scenarios)\/([^/]+)\/elements$/, (q, cle) => poserElements(db, mj, u, q === 'seances' ? { seance: cle! } : { scenario: cle! }, corps)],
      ['DELETE', /^\/outils\/table\/seance\/(seances|scenarios)\/([^/]+)\/elements\/([^/]+)$/, (q, cle, e) => retirerElement(db, mj, u, q === 'seances' ? { seance: cle! } : { scenario: cle! }, e!)],
      // What a game system registered on the page may ask to name the rolls.
      ['GET', /^\/outils\/swn\/personnages\/catalogue$/, () => ({ natures: {} })],
      ['GET', /^\/outils\/table\/seance\/artefacts$/, () => ({ artefacts: [] })],
      ['GET', /^\/outils\/table\/seance\/(?:orphelins|seances\/[^/]+\/journaux)$/, () => ({ journaux: [] })],
    ];
    assert.ok(chemin.startsWith(racine) || chemin.startsWith(outil), adresse);
    for (const [quoi, motif, repondre] of routes) {
      const lu = motif.exec(chemin.slice(racine.length));
      if (quoi !== methode || !lu) continue;
      try {
        return { statut: 200, corps: repondre(...lu.slice(1)) ?? {} };
      } catch (e) {
        const { code, detail, champ, message } = e as { code?: string; detail?: string; champ?: string; message: string };
        if (code === undefined || !(code in STATUTS)) throw e;
        return { statut: STATUTS[code]!, corps: { message, ...(detail ? { code: detail } : {}), ...(champ ? { champ } : {}) } };
      }
    }
    throw new Error(`no service for ${methode} ${chemin}`);
  };
}

function acces(m: Monde, appels: string[] = []) {
  const repondre = servir(m, appels);
  const appeler = async <T>(methode: string, chemin: string, corps?: unknown): Promise<T> => {
    const r = repondre(methode, chemin, corps === undefined ? undefined : JSON.parse(JSON.stringify(corps)));
    if (r.statut >= 400) throw { statut: r.statut, code: (r.corps as { code?: string }).code, message: (r.corps as { message: string }).message, details: r.corps };
    return JSON.parse(JSON.stringify(r.corps)) as T;
  };
  return { prep: accesPreparationHttp(m.u, { appeler }), autour: entourageHttp(m.u, { appeler }) };
}

/** A session « soir » with two scenarios, a scene of each, a scene without a text, and two people expected. */
async function soir(): Promise<{ m: Monde } & ReturnType<typeof acces>> {
  const m = monde();
  const a = acces(m);
  await a.prep.poserSeance('soir', { titre: 'Le soir' });
  await a.prep.poserScenarios('soir', { version_lue: 1, scenarios: C.prefixer([{ fiche: m.balise.cle }, { fiche: m.dette.cle, prefixe: 'dette' }]) });
  await a.prep.poserScenes('soir', { version_lue: 2, scenes: [
    { cle: 'quai', titre: 'Le quai 9', fiche: m.balise.cle, section: 'le-quai' }, { cle: 'comptoir', titre: 'Le comptoir', fiche: m.dette.cle, section: 'le-comptoir' }, { cle: 'pause', titre: 'La pause' }] });
  await a.prep.poserParticipants('soir', { version_lue: 3, participants: [{ genre: 'jeu/heros', source: 'ilse-varn' }, { genre: 'jeu/barque', source: 'le-colibri', nom: 'Le Colibri' }] });
  return { m, ...a };
}

test('ce que la page relit puis réécrit tel quel ne change rien à la séance, version comprise', async () => {
  const { prep, m } = await soir();
  const { seance, scenarios, preparation } = await prep.lirePreparation('soir');
  assert.equal(seance.version, 4);
  const connus = C.scenariosAPoser(scenarios).map((s) => s!);
  assert.deepEqual(connus, [{ fiche: m.balise.cle }, { fiche: m.dette.cle, prefixe: 'dette' }]);
  assert.equal((await prep.poserScenarios('soir', { version_lue: 4, scenarios: C.prefixer(connus) })).version, 4);
  const scenes = C.scenesAPoser(preparation.scenes, scenarios);
  assert.deepEqual(scenes.map((s) => s.section), ['le-quai', 'le-comptoir', undefined]);
  assert.equal((await prep.poserScenes('soir', { version_lue: 4, scenes })).version, 4);
  const lus = C.participantsAPoser(preparation.participants);
  assert.ok('participants' in lus);
  assert.equal((await prep.poserParticipants('soir', { version_lue: 4, participants: lus.participants })).version, 4);
});

test('déclarer un affichage propose les archives de la médiathèque par leur nom, toutes, la plus récente d’abord', async () => {
  const { autour, m } = await soir();
  const poser = m.db.prepare("INSERT INTO fichiers (univers_id, nom, type, taille, disque, visibilite, ajoute_par, ajoute_le) VALUES (?, ?, ?, 1, ?, 'mj', ?, '2031-01-01T00:00:00.000Z')");
  for (let i = 1; i <= 120; i += 1) poser.run(m.u, `tableau-${i}.ZIP`, 'application/octet-stream', `d${i}`, m.mj.compteId);
  poser.run(m.u, 'plan.zip.png', 'image/png', 'image', m.mj.compteId);
  poser.run(m.u, 'notes.zip.txt', 'text/plain', 'texte', m.mj.compteId);
  const archives = await autour.listerArchives();
  assert.equal(archives.length, 120, 'au-delà d’une page, et rien d’autre que des archives');
  assert.deepEqual(archives[0]!.nom, 'tableau-120.ZIP');
  assert.match(archives[0]!.cle, /^\d+$/);
});

test('retirer quelqu’un garde aux autres leur clé, leur identité et qui les tient', async () => {
  const { prep, m } = await soir();
  const avant = (await prep.lirePreparation('soir')).preparation.participants;
  await prep.confier('soir', avant[1]!.cle, m.lea);
  const lus = C.participantsAPoser(avant);
  assert.ok('participants' in lus);
  await prep.poserParticipants('soir', { version_lue: 4, participants: lus.participants.slice(1) });
  const apres = (await prep.lirePreparation('soir')).preparation.participants;
  assert.deepEqual(apres, [{ ...avant[1]!, confie: m.lea }]);
});

test('un élément d’un scénario annexe s’écrit chez lui, sous sa clé nue ; celui de la séance passe devant', async () => {
  const { prep, m } = await soir();
  const donnees = { nom: 'Échéance', presentation: 'case', max: 3, etendue: 'seance', pour: 'tous', aux_joueurs: false };
  await prep.poserElements({ scenario: m.dette.cle }, [{ cle: 'echeance', genre: 'compteur', forme: 1, donnees }, { cle: 'creancier', genre: 'hote', forme: 1, section: 'le-comptoir', donnees: { fiche: 'garrick-pell', suspect: { sur: 'echeance', delta: 1 } } }]);
  await prep.poserElements({ seance: 'soir' }, [{ cle: 'propre', genre: 'son', forme: 1, donnees: { son: 'alarme', favori: true } }]);
  const { scenarios, preparation } = await prep.lirePreparation('soir');
  const propres = new Set((await prep.lireElements({ seance: 'soir' })).elements.map((e) => e.cle));
  const places = preparation.elements.map((e) => C.situer(e, 'soir', propres, scenarios)!);
  assert.deepEqual(places.map((p) => [p.element.cle, p.porteur, p.cle]), [
    ['dette.echeance', { scenario: m.dette.cle }, 'echeance'], ['dette.creancier', { scenario: m.dette.cle }, 'creancier'], ['propre', { seance: 'soir' }, 'propre']]);
  // The list of the scenario says its own keys: written back whole, the citation keeps no prefix and nothing changes.
  const { elements, empreinte } = await prep.lireElements({ scenario: m.dette.cle });
  assert.deepEqual(elements.find((e) => e.cle === 'creancier')!.donnees.suspect, { sur: 'echeance', delta: 1 });
  assert.equal((await prep.poserElements({ scenario: m.dette.cle }, elements.map((e) => C.elementAPoser(e)), empreinte)).inchangees, 2);
  assert.equal((await prep.poserElements({ scenario: m.dette.cle }, C.echanger(elements, 'echeance', 'creancier'), empreinte)).mises_a_jour, 2);
  assert.deepEqual((await prep.lireElements({ scenario: m.dette.cle })).elements.map((e) => [e.cle, e.section]), [['creancier', 'le-comptoir'], ['echeance', null]]);
});

test('autour de la séance : les aventures avec leur clé, leurs sections, les membres', async () => {
  const { autour, m } = await soir();
  const aventures = await autour.listerAventures();
  assert.deepEqual(aventures.map((a) => a.cle).sort(), [m.balise.cle, m.dette.cle].sort());
  assert.deepEqual(await autour.lireSections(aventures.find((a) => a.cle === m.balise.cle)!), [{ cle: 'le-quai', titre: 'Le quai' }, { cle: 'le-relais', titre: 'Le relais' }]);
  assert.deepEqual((await autour.listerMembres()).map((x) => [x.nom, x.mj]).sort(), [['antor', true], ['lea', false]]);
});

// ───────────────────────────────────────────────────────────── the page, in a real DOM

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
import Seance from '/src/outils/table/seance/index.tsx';
function Ecran() { const { id, cible } = useParams(); return h(Seance, { universId: Number(id), cible, description: {}, suffixeMode: '' }); }
createRoot(document.getElementById('racine')).render(h(FournisseurToasts, null, h(BrowserRouter, null, h(Routes, null,
  h(Route, { path: '/univers/:id/outils/table/seance', element: h(Ecran) }),
  h(Route, { path: '/univers/:id/outils/table/seance/:cible', element: h(Ecran) }),
))));
`;

describe('La page de préparation sur les vrais services (DOM réel)', { skip: pw ? false : 'Playwright or its Chromium is missing', timeout: 600000 }, () => {
  let vite: ViteDevServer;
  let cache = '';
  let base = '';
  let navigateur: Any;
  const erreurs: string[] = [];

  before(async () => {
    if (!pw) return;
    // Its own cache of dependencies: two servers that optimise into the same folder at the same time break each other's page.
    cache = mkdtempSync(join(tmpdir(), 'kanevas-vite-preparer-'));
    vite = await createServer({
      configFile: false, cacheDir: cache, root: `${import.meta.dirname}/../../../../..`, server: { port: 0, host: '127.0.0.1' }, logLevel: 'silent',
      plugins: [react(), {
        name: 'essai-preparer',
        resolveId: (id) => (id === '/essai-preparer.tsx' ? '\0essai-preparer.tsx' : null),
        load: (id) => (id === '\0essai-preparer.tsx' ? ENTREE : null),
        configureServer(s) {
          s.middlewares.use(async (req, res, next) => {
            if (!(req.url ?? '').startsWith('/univers/')) return next();
            res.setHeader('content-type', 'text/html');
            res.end(await s.transformIndexHtml('/essai.html', '<!doctype html><html lang="fr"><head></head><body><div id="racine"></div><script type="module" src="/@id/__x00__essai-preparer.tsx"></script></body></html>'));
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

  async function ouvrir(m: Monde, suite = ''): Promise<{ p: Any; appels: string[] }> {
    const appels: string[] = [];
    const repondre = servir(m, appels);
    const p = await (await navigateur.newContext({ viewport: { width: 1366, height: 1024 } })).newPage();
    p.on('pageerror', (e: Error) => erreurs.push(e.message));
    await p.route('**/api/**', (r: Any) => {
      const q = r.request();
      const rendu = repondre(q.method(), q.url(), q.postData() === null ? undefined : q.postDataJSON());
      return r.fulfill({ status: rendu.statut, contentType: 'application/json', body: JSON.stringify(rendu.corps) });
    });
    await p.goto(`${base}/univers/${m.u}/outils/table/seance${suite}`);
    return { p, appels };
  }
  const bouton = (p: Any, name: string | RegExp) => p.getByRole('button', { name, exact: typeof name === 'string' });
  const dans = (p: Any) => p.getByRole('dialog');
  const dit = (p: Any, texte: string) => p.getByText(texte, { exact: true }).first().waitFor();

  test('déclarer un affichage : l’archive se choisit par son nom, et donne sa clé', async () => {
    const { m } = await soir();
    const poser = m.db.prepare("INSERT INTO fichiers (univers_id, nom, type, taille, disque, visibilite, ajoute_par, ajoute_le) VALUES (?, ?, 'application/octet-stream', 1, ?, 'mj', ?, '2031-01-01T00:00:00.000Z')");
    poser.run(m.u, 'Tableau de course.zip', 'a', m.mj.compteId);
    const { p } = await ouvrir(m, '/soir?onglet=affichages');
    await bouton(p, 'Déclarer un affichage').click();
    assert.equal(await dans(p).getByRole('button', { name: 'Déclarer l’affichage' }).isDisabled(), true);
    await dans(p).getByLabel('Archive', { exact: true }).selectOption({ label: 'Tableau de course.zip' });
    assert.equal(await dans(p).getByLabel('Clé de l’affichage').inputValue(), 'tableau-de-course');
    assert.equal(await dans(p).getByRole('button', { name: 'Déclarer l’affichage' }).isDisabled(), false);
  });

  test('de la liste vide à une séance composée : créer, scénarios, scènes, participants, éléments, manques, supprimer', async () => {
    const m = monde();
    const lire = () => lirePreparation(m.db, m.mj, m.u, 'le-soir-du-relais');
    const { p } = await ouvrir(m);

    await bouton(p, 'Nouvelle séance').click();
    await dans(p).getByLabel('Titre').fill('Le soir du relais');
    assert.equal(await dans(p).getByLabel('Clé, dans son adresse').inputValue(), 'le-soir-du-relais');
    await dans(p).getByRole('button', { name: 'Créer la séance' }).click();
    await p.getByRole('heading', { level: 1, name: 'Le soir du relais' }).waitFor();

    // Two scenarios: the second receives its prefix.
    for (const titre of ['La balise muette', 'Une dette à solder']) {
      await bouton(p, 'Ajouter un scénario').click();
      await dans(p).getByLabel('Scénario', { exact: true }).selectOption({ label: titre });
      await dans(p).getByRole('button', { name: 'Ajouter le scénario' }).click();
      await dans(p).waitFor({ state: 'detached' });
    }
    assert.deepEqual(lire().scenarios.map((s) => [s.fiche, s.prefixe]), [[m.balise.cle, ''], [m.dette.cle, 'une-dette-a-solder']]);
    await bouton(p, 'Changer le préfixe de « Une dette à solder »').click();
    await dans(p).getByLabel('Préfixe').fill('dette');
    await dans(p).getByRole('button', { name: 'Changer le préfixe' }).click();
    await dans(p).waitFor({ state: 'detached' });

    await bouton(p, 'Ajouter des scènes').click();
    await dans(p).getByLabel('Le quai', { exact: true }).check();
    await dans(p).getByLabel('Le relais', { exact: true }).check();
    await dans(p).getByRole('button', { name: 'Ajouter', exact: true }).click();
    await dans(p).waitFor({ state: 'detached' });
    await bouton(p, 'Ajouter des scènes').click();
    await dans(p).getByLabel('Vient de').selectOption({ label: 'Une dette à solder' });
    await dans(p).getByLabel('Le comptoir', { exact: true }).check();
    await dans(p).getByRole('button', { name: 'Ajouter', exact: true }).click();
    await dans(p).waitFor({ state: 'detached' });
    await bouton(p, 'Monter la scène « Le comptoir »').click();
    await dit(p, 'Scènes réordonnées');
    assert.deepEqual(lire().scenes.map((s) => [s.cle, s.section]), [['le-quai', 'le-quai'], ['le-comptoir', 'le-comptoir'], ['le-relais', 'le-relais']]);

    await p.getByRole('tab', { name: 'Participants' }).click();
    await bouton(p, 'Attendre').first().click();
    await dit(p, '« Ilse Varn » attendu');
    // Someone is chosen by name among those who have a sheet; whoever has none any more was named before this page was read.
    await bouton(p, 'Ajouter quelqu’un').click();
    await dans(p).getByLabel('Genre').selectOption('jeu/heros');
    await dans(p).getByLabel('Qui').selectOption({ label: 'Noor Castellan' });
    await dans(p).getByRole('button', { name: 'Ajouter', exact: true }).click();
    await dans(p).waitFor({ state: 'detached' });
    await bouton(p, 'Retirer « Noor Castellan » de la séance').click();
    await dit(p, '« Noor Castellan » retiré');
    const { version } = S.lireSeance(m.db, m.mj, m.u, 'le-soir-du-relais') as { version: number };
    S.poserParticipants(m.db, m.mj, m.u, 'le-soir-du-relais', { version_lue: version, participants: [{ genre: 'jeu/heros', source: 'ilse-varn', nom: 'Ilse Varn' }, { genre: 'jeu/heros', source: 'personne-ici' }] });
    await p.reload();
    await p.getByRole('tab', { name: 'Participants' }).click();
    await p.getByLabel('« Ilse Varn » est tenu par').selectOption({ label: 'Confié à lea' });
    await dit(p, '« Ilse Varn » confié');
    assert.deepEqual(lire().participants.map((x) => [x.cle, x.confie]), [['heros.ilse-varn', m.lea], ['heros.personne-ici', null]]);

    // An element born in the scene of the annex scenario is written into that scenario, under its bare key.
    await p.getByRole('tab', { name: 'Éléments' }).click();
    await bouton(p, 'Ajouter un élément à « Le comptoir »').click();
    await dans(p).getByLabel('Genre').selectOption({ label: 'Compteur' });
    assert.equal(await dans(p).getByLabel('Il appartient à').inputValue(), m.dette.cle);
    await dans(p).getByRole('button', { name: 'Continuer' }).click();
    await bouton(p, 'Créer l’élément').click();
    await p.getByText('Erreur : à remplir').first().waitFor();
    await p.getByLabel('Nom', { exact: true }).fill('Échéance');
    await bouton(p, 'Seuils').click();
    await p.getByLabel('À partir de').fill('3');
    await p.getByLabel('Texte', { exact: true }).fill('Il se lève.');
    await bouton(p, 'Créer l’élément').click();
    await p.getByRole('heading', { name: 'Échéance', exact: true }).waitFor();
    const [cree] = lireElements(m.db, m.mj, m.u, { scenario: m.dette.cle }).elements;
    assert.deepEqual([cree!.cle, cree!.section, cree!.donnees.seuils], ['echeance', 'le-comptoir', [{ a: 3, texte: 'Il se lève.' }]]);
    assert.equal(new URL(p.url()).searchParams.get('element'), 'dette.echeance');

    // A draft is not lost without a word; what is kept is written with the version that was read.
    await p.getByLabel('Nom', { exact: true }).fill('Dernier délai');
    await p.getByRole('tab', { name: 'Manques' }).click();
    await p.getByRole('alertdialog').getByRole('button', { name: 'Rester' }).click();
    await bouton(p, 'Enregistrer').click();
    await bouton(p, 'Nouvel élément').waitFor();
    assert.equal(lireElements(m.db, m.mj, m.u, { scenario: m.dette.cle }).elements[0]!.donnees.nom, 'Dernier délai');

    // What is missing leads to its remedy; repaired, it is gone.
    await p.getByRole('tab', { name: 'Manques (1)' }).click();
    await p.getByText('Participant introuvable').waitFor();
    await bouton(p, 'Aller aux participants').click();
    await bouton(p, 'Retirer « personne-ici » de la séance').click();
    await dit(p, '« personne-ici » retiré');
    await p.getByRole('tab', { name: 'Manques', exact: true }).click();
    await p.getByText('Rien ne manque : la séance peut se jouer.').waitFor();
    assert.deepEqual(lire().participants.map((x) => [x.cle, x.confie]), [['heros.ilse-varn', m.lea]]);

    await bouton(p, 'Autres gestes sur la séance').click();
    await p.getByRole('menuitem', { name: 'Supprimer la séance' }).click();
    await p.getByRole('alertdialog').getByRole('button', { name: 'Supprimer la séance' }).click();
    await p.getByRole('heading', { level: 1, name: 'Aucune séance' }).waitFor();
    assert.equal(S.listerSeances(m.db, m.mj, m.u).seances.length, 0);
    assert.deepEqual(erreurs, []);
    await p.context().close();
  });

  test('changée ailleurs, la séance est relue sous le message ; un élément changé ailleurs n’est pas écrasé ; emportée, elle se ferme', async () => {
    const { m, prep } = await soir();
    await prep.poserElements({ scenario: m.balise.cle }, [{ cle: 'alarme', genre: 'son', forme: 1, donnees: { son: 'alarme', favori: true } }]);
    const { p } = await ouvrir(m, '/soir');
    await p.getByRole('heading', { level: 1, name: 'Le soir' }).waitFor();
    await prep.poserSeance('soir', { titre: 'La nuit', version_lue: 4 });
    await bouton(p, 'Retirer la scène « La pause » de la séance').click();
    await p.getByText(/La préparation a changé entre-temps/).waitFor();
    await p.getByRole('heading', { level: 1, name: 'La nuit' }).waitFor();
    assert.equal((await prep.lirePreparation('soir')).preparation.scenes.length, 3);

    await p.getByRole('tab', { name: 'Éléments' }).click();
    await p.locator('.sp-element', { hasText: 'alarme' }).click();
    await p.getByLabel(/^Son/).fill('sirene');
    await prep.poserElements({ scenario: m.balise.cle }, [{ cle: 'alarme', genre: 'son', forme: 1, donnees: { son: 'cloche', favori: true } }]);
    await bouton(p, 'Enregistrer').click();
    await p.getByText('« alarme » a changé depuis que vous l’avez lu.').waitFor();
    assert.equal(await p.getByLabel(/^Son/).inputValue(), 'sirene');
    await bouton(p, /^Relire l’élément/).click();
    await p.waitForFunction(() => [...document.querySelectorAll('input')].some((i) => i.value === 'cloche'));

    // This page did not write these two: it was opened after them, and changes the list all the same.
    const attendus = async () => (await prep.lirePreparation('soir')).preparation.participants.map((x) => [x.cle, x.source, x.nom]);
    await p.getByRole('tab', { name: 'Participants' }).click();
    await bouton(p, 'Renommer « Ilse Varn »').click();
    await dans(p).getByLabel('Nom').fill('Ilse');
    await dans(p).getByRole('button', { name: 'Renommer' }).click();
    await dit(p, 'Nom changé');
    await bouton(p, 'Retirer « Le Colibri » de la séance').click();
    await dit(p, '« Le Colibri » retiré');
    assert.deepEqual(await attendus(), [['heros.ilse-varn', 'ilse-varn', 'Ilse']]);
    await p.reload();
    await bouton(p, 'Attendre').first().click();
    await dit(p, '« Noor Castellan » attendu');
    assert.deepEqual((await attendus()).map(([cle]) => cle), ['heros.ilse-varn', 'heros.noor-castellan']);

    emporter(m, 'soir');
    await p.goto(`${base}/univers/${m.u}/outils/table/seance/soir`);
    await p.getByText(/La séance se joue sur « Tablette »/).waitFor();
    assert.equal(await bouton(p, 'Ajouter un scénario').count(), 0);
    assert.deepEqual(erreurs, []);
    await p.context().close();
  });

  test('une séance inconnue répond « Page introuvable. »', async () => {
    const { p } = await ouvrir(monde(), '/personne');
    await p.getByRole('heading', { name: 'Page introuvable.' }).waitFor();
    await p.context().close();
  });
});
