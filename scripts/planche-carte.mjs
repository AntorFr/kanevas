// The before / after board of the maps (kanevas-carte-normes, AD-normes-1): a tool, not a test, never played by the suite.
// It proves that a clean-up of the galaxy map, the system map or the 3D view moves no pixel.
//
//   node scripts/planche-carte.mjs images --racine <built checkout> --serie avant|apres --sortie <dir>
//   node scripts/planche-carte.mjs comparer --sortie <dir> [--page docs/maquettes/carte-normes.md]
//
// `images` starts the stub of a BUILT checkout, seeds one fixed content with fixed seeds and writes one lossless PNG per view into
// `<dir>/<serie>/`. `comparer` decodes the two PNG of each view and compares them pixel for pixel on the RGBA (never the file bytes), then
// writes the page: one line per view, its two SHA-256 of the RGBA, the count of differing pixels, the « après » picture as a JPEG in the
// folder named like the page, and for a view that differs its « avant » picture and a difference picture. Exit code 0 only when every view
// is identical. « Avant » is an extraction of `git merge-base HEAD origin/main` (see README); the raw PNG stay outside the repository.
// Playwright is the system's (never a dependency, `scripts/playwright.mjs`); the 3D poses are those of `planche-vue3d.mjs`.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createServer } from 'node:net';
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { deflateSync, inflateSync } from 'node:zlib';
import { PLANETES, poserPose } from './planche-vue3d.mjs';

/** A pause of the tool's own clock (never a fixed wait of the page: what is waited for is a picture that stops moving). */
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const GRAND = { width: 1280, height: 800 };
const ETROIT = { width: 390, height: 844 };
const INTERIEUR = 8;
/** AD-normes-1: the 3D view only is compared within a named tolerance (SwiftShader draws its night face differently at each render). */
export const TOLERANCE_3D = { pixels: 100, niveaux: 40 };
/** Below this many differing pixels two shots of the 3D view are the same picture waiting for nothing (a fine texture arriving moves thousands). */
const SOUFFLE_3D = 400;
/** The night face: a pixel is on it when its brightest channel is at most this in BOTH pictures (a lit side or a real change is brighter in one). */
export const NUIT = 40;
const THEMES = ['sombre', 'clair'];
/** The one folder of the repository the board writes and reads back: the page and its pictures. Every other computed path is outside the
 *  repository (`--sortie`, the temporary directory, the built checkout) — the reach of the tests reads this literal (AD-sous-systeme-5). */
const MAQUETTES = 'docs/maquettes';
/** A view left out for instability, named on the page with its cause: `{ id: cause }`. At most two (AD-normes-1). */
export const ECARTEES = {};

/** The four systems of the board (`cle` of the seed, the name the galaxy shows). */
const SYSTEMES = [
  { cle: 'rocheux', nom: 'Sol-planche', q: 12, r: 10, aspect: 'a single star, rocky planets and moons' },
  { cle: 'geante', nom: 'Geante-planche', q: 14, r: 10, aspect: 'a ringed gas giant with moons' },
  { cle: 'debris', nom: 'Debris-planche', q: 12, r: 12, aspect: 'a belt, a gas cloud and a comet with its trajectory' },
  { cle: 'double', nom: 'Double-planche', q: 14, r: 12, aspect: 'a binary star, a transition zone, jump points and elements' },
];

function arguments_(argv) {
  const r = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith('--')) r[argv[i].slice(2)] = argv[++i];
    else r._.push(argv[i]);
  }
  return r;
}

function portLibre() {
  return new Promise((ok, ko) => {
    const s = createServer();
    s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)); });
    s.on('error', ko);
  });
}

function chargerPlaywright(racine) {
  for (const base of [racine + '/', '/usr/lib/node_modules/', process.cwd() + '/']) {
    try { return createRequire(base + 'x.js')('playwright'); } catch { /* next */ }
  }
  throw new Error('Playwright not found (see scripts/playwright.mjs)');
}

/** The fixed content, written under the starting data of the stub: the systems, their bodies, formations, elements, routes, a hidden system. */
function semer(Database, fichier, univers, gid) {
  const db = new Database(fichier);
  try {
    const sys = db.prepare("INSERT INTO swn_systemes (galaxie_id, univers_id, cle, nom, q, r, taille, couleur, notes, secret, promu, transition) VALUES (?,?,?,?,?,?,0.75,'#8b9bf0','',?,0,?)");
    const ast = db.prepare('INSERT INTO swn_astres (systeme_id, cle, genre, parent_id, etoile_rang, type, nom, orbite, heure, taille, aspect) VALUES (?,?,?,?,?,?,?,?,?,?,?)');
    const form = db.prepare('INSERT INTO swn_formations (systeme_id, cle, forme, etoile_rang, nom, parametres) VALUES (?,?,?,?,?,?)');
    const elem = db.prepare('INSERT INTO swn_elements (systeme_id, cle, genre, nom, astre_id, orbite, heure, aspect) VALUES (?,?,?,?,?,?,?,?)');
    const route = db.prepare('INSERT INTO swn_routes (galaxie_id, univers_id, depuis_id, vers_id, publique, longueur, type_lien) VALUES (?,?,?,?,?,3,?)');
    const id = {};
    for (const s of SYSTEMES) id[s.cle] = sys.run(gid, univers, `pc-${s.cle}`, s.nom, s.q, s.r, 0, s.cle === 'double' ? 12 : null).lastInsertRowid;
    const voisin = sys.run(gid, univers, 'pc-voisin', 'Voisin-planche', 16, 12, 0, null).lastInsertRowid;
    const lointain = sys.run(gid, univers, 'pc-lointain', 'Lointain-planche', 13, 14, 0, null).lastInsertRowid;
    const cache = sys.run(gid, univers, 'pc-cache', 'Cache-planche', 10, 11, 1, null).lastInsertRowid;
    const A = (s, cle, genre, type, nom, orbite, heure, taille, aspect = {}, rang = 0, parent = null) =>
      ast.run(id[s], cle, genre, parent, rang, type, nom, orbite, heure, taille, JSON.stringify(aspect)).lastInsertRowid;
    // 1. one star, rocky planets and moons
    A('rocheux', 'etoile', 'etoile', 'jaune', 'Soleil', 0, 0, 1, { graine: 1 });
    const p1 = A('rocheux', 'p1', 'planete', 'tellurique', 'Telluria', 1, 3, 0.3, { graine: 11 });
    A('rocheux', 'p1-a', 'lune', 'rocheux', 'Telluria a', null, 2, 0.1, { graine: 12 }, 0, p1);
    A('rocheux', 'p1-b', 'lune', 'glace', 'Telluria b', null, 8, 0.1, { graine: 13 }, 0, p1);
    A('rocheux', 'p2', 'planete', 'rocheux', 'Rocaille', 2, 7, 0.35, { graine: 14 });
    const p3 = A('rocheux', 'p3', 'planete', 'lave', 'Braise', 3, 10, 0.3, { graine: 15 });
    A('rocheux', 'p3-a', 'lune', 'rocheux', 'Braise a', null, 5, 0.1, { graine: 16 }, 0, p3);
    A('rocheux', 'p4', 'planete', 'glace', 'Givre', 4, 1, 0.3, { graine: 17 });
    // 2. a ringed gas giant with moons
    A('geante', 'etoile', 'etoile', 'orange', 'Ambre', 0, 0, 1, { graine: 2 });
    A('geante', 'p1', 'planete', 'tellurique', 'Petite', 1, 5, 0.25, { graine: 21 });
    const g = A('geante', 'g', 'planete', 'gazeuse', 'Titanide', 2.5, 9, 0.7, { graine: 22, anneau: { inclinaison: 0.8 } });
    A('geante', 'g-a', 'lune', 'rocheux', 'Titanide a', null, 1, 0.12, { graine: 23 }, 0, g);
    A('geante', 'g-b', 'lune', 'glace', 'Titanide b', null, 5, 0.12, { graine: 24 }, 0, g);
    A('geante', 'g-c', 'lune', 'rocheux', 'Titanide c', null, 9, 0.15, { graine: 25 }, 0, g);
    A('geante', 'p3', 'planete', 'glace', 'Lointaine', 4.5, 2, 0.35, { graine: 26 });
    // 3. a belt, a gas cloud and a comet with its trajectory
    A('debris', 'etoile', 'etoile', 'jaune', 'Soleil de cendre', 0, 0, 1, { graine: 3 });
    A('debris', 'p1', 'planete', 'tellurique', 'Premiere', 2, 6, 0.3, { graine: 31 });
    A('debris', 'comete', 'comete', 'comete', 'Comete', 8, 3, 0.1, { graine: 32, perihelie: 1 });
    form.run(id.debris, 'ceinture', 'anneau', 0, 'Ceinture', JSON.stringify({ de: 3, a: 3.6, rochers: 0.8 }));
    form.run(id.debris, 'nuage', 'nuage', 0, 'Nuage', JSON.stringify({ orbite: 6, heure: 4 }));
    // 4. a binary star with a transition zone, jump points and elements
    A('double', 'etoile', 'etoile', 'jaune', 'Soleil double', 0, 0, 1, { graine: 4 });
    A('double', 'compagne', 'etoile', 'naine_rouge', 'Compagne', 6.5, 2, 0.5, { graine: 41 }, 1);
    const d1 = A('double', 'd1', 'planete', 'rocheux', 'Premier', 1.5, 4, 0.3, { graine: 42 });
    A('double', 'd2', 'planete', 'gazeuse', 'Second', 3, 8, 0.5, { graine: 43 });
    elem.run(id.double, 'vaisseau', 'vaisseau', 'Vaisseau', null, 2.2, 6, '{}');
    elem.run(id.double, 'station', 'station', 'Station', d1, null, null, '{}');
    elem.run(id.double, 'amas', 'amas', 'Champ d’astéroïdes', null, 4.4, 10, '{}');
    route.run(gid, univers, id.double, voisin, 1, 'Pirate');
    route.run(gid, univers, id.double, lointain, 1, null);
    route.run(gid, univers, id.double, cache, 1, null);
    route.run(gid, univers, id.rocheux, id.geante, 1, 'Commerce');
    route.run(gid, univers, id.geante, id.double, 1, null);
    route.run(gid, univers, id.rocheux, id.debris, 1, null);
    ast.run(voisin, 'etoile', 'etoile', null, 0, 'jaune', 'Étoile voisine', 0, 0, 1, '{}');
    // the planets of the 3D board: one system each, as `planche-vue3d.mjs` seeds them
    const lieux = new Map();
    PLANETES.forEach((p, i) => {
      const o = { q: 30 + i, r: 40 };
      const s = sys.run(gid, univers, `pl-${i}`, `Planche-${i}`, o.q, o.r, 0, null).lastInsertRowid;
      ast.run(s, 'soleil', 'etoile', null, 0, 'jaune', 'Soleil', 0, 0, 0.5, '{}');
      const m = ast.run(s, 'planete', 'planete', null, 0, p.type, 'Planète', 3, 4, p.taille, JSON.stringify({ graine: 3 + i, ...(p.anneau ? { anneau: p.anneau } : {}) })).lastInsertRowid;
      p.lunes.forEach(([type, orbite, heure, taille], k) => ast.run(s, `lune-${k}`, 'lune', m, 0, type, `Lune-${k}`, orbite, heure, taille, '{}'));
      lieux.set(p.id, o);
    });
    return lieux;
  } finally { db.close(); }
}

async function images(opt) {
  const racine = resolve(opt.racine ?? '.');
  const serie = opt.serie;
  if (serie !== 'avant' && serie !== 'apres') throw new Error('--serie avant|apres');
  if (!opt.sortie) throw new Error('--sortie <dir> (outside the repository)');
  const sortie = join(resolve(opt.sortie), serie);
  mkdirSync(sortie, { recursive: true });
  const Database = createRequire(join(racine, 'package.json'))('better-sqlite3');
  const playwright = chargerPlaywright(racine);
  const dir = mkdtempSync(join(tmpdir(), 'kanevas-planche-carte-'));
  const port = await portLibre();
  const env = { ...process.env, PORT: String(port), NODE_ENV: 'production', KANEVAS_STUB: '1', DB_PATH: join(dir, 'k.db'), SESSION_SECRET: 'planche-secret-planche-secret', TZ: 'UTC' };
  for (const k of Object.keys(env)) if (k.startsWith('OIDC_')) delete env[k];
  delete env.KANEVAS_SANS_SEMIS; // the starting data carry the universe and the galaxy the board seeds into
  const serveur = spawn('node', ['dist/server.js'], { cwd: racine, env, stdio: 'ignore' });
  const base = `http://127.0.0.1:${port}`;
  // `--vues <regex>`: only the views whose id matches (to look at one while the tool is being set)
  const veut = (id) => !opt.vues || new RegExp(opt.vues).test(id);
  const ecrire = (id, png) => {
    if (id in ECARTEES) return;
    writeFileSync(join(sortie, `${id}.png`), png);
    console.log(`${serie} ${id}`);
  };
  try {
    for (let i = 0; i < 150; i++) {
      try { if ((await fetch(`${base}/healthz`)).ok) break; } catch { /* not yet */ }
      await new Promise((r) => setTimeout(r, 200));
    }
    // The maps are 2D canvases: rasterised on the CPU (`--disable-gpu`) they are the same to the bit at every run; the 3D view needs WebGL2 (SwiftShader).
    const navigateurCartes = await playwright.chromium.launch({ args: ['--no-sandbox', '--disable-gpu', '--num-raster-threads=1'] });
    const navigateur3d = await playwright.chromium.launch({ args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
    const connecter = async (nom, theme, viewport, navigateur = navigateurCartes) => {
      const ctx = await navigateur.newContext({
        baseURL: base, viewport, reducedMotion: 'reduce', colorScheme: theme === 'clair' ? 'light' : 'dark',
        deviceScaleFactor: 1, locale: 'fr-FR', timezoneId: 'UTC',
      });
      // fixed clock: `Date` answers one instant, the timers run
      await ctx.clock.setFixedTime(new Date('2026-01-15T12:00:00Z'));
      await ctx.addInitScript(([t]) => {
        try {
          localStorage.setItem('kanevas-theme', t);
          localStorage.setItem('kanevas.carte', JSON.stringify({ mode: 'consulter', noms: true, orbites: true, heures: true, zones: 'defaut' }));
        } catch { /* ignore */ }
      }, [theme === 'clair' ? 'clair' : 'sombre']);
      // A blur or a shadow under a control (`backdrop-filter`, `box-shadow`) is not rasterised to the same bit at every run (measured: 26 px, one level,
      // along the edge of a control at the map's bottom-left): the tool turns them off in both series, and hides the system map's bottom bar (« Galaxie », « Autre système… »), whose right edge moved by a level
      // from run to run: the product is untouched.
      await ctx.addInitScript(() => {
        document.addEventListener('DOMContentLoaded', () => {
          const st = document.createElement('style');
          st.textContent = '*, *::before, *::after { backdrop-filter: none !important; -webkit-backdrop-filter: none !important; box-shadow: none !important; text-shadow: none !important; transition: none !important; animation: none !important; }  .gx-barre-bas { visibility: hidden !important; }';
          document.head.appendChild(st);
        });
      });
      const page = await ctx.newPage();
      page.setDefaultTimeout(30000);
      await page.goto('/connexion-bouchon');
      await page.getByRole('button', { name: new RegExp(`^Se connecter en tant que ${nom}$`, 'i') }).click();
      await page.waitForLoadState('networkidle');
      return { ctx, page };
    };
    const a = await connecter('Antor', 'sombre', GRAND);
    const us = await (await a.page.request.get('/api/univers')).json();
    const univers = (us.univers ?? us).find((u) => u.nom === "Éneria d'essai").id;
    const cartes = await (await a.page.request.get(`/api/univers/${univers}/cartes`)).json();
    const gid = Number(String(cartes.cartes.find((c) => c.titre === "Galaxie d'essai").adresse).split('/').pop());
    const zone = await a.page.request.post(`/api/univers/${univers}/outils/swn/galaxie/galaxies/${gid}/zones`, {
      data: { nom: 'Secteur de la planche', couleur: 'danger', secret: false, affichage_defaut: true, contour: [[11, 9], [15, 9], [15, 13], [11, 13]] },
    });
    if (zone.status() !== 201) throw new Error(`zone: ${zone.status()}`);
    await a.ctx.close();
    const lieux = semer(Database, join(dir, 'k.db'), univers, gid);
    const galaxie = `/univers/${univers}/outils/swn/galaxie/${gid}`;

    /** Waits until the target gives the same picture `voulues` times running, `pas` ms apart: the map is drawn, the illustrations sharp, no
     *  pending render (the 3D view refines its textures in stages, seconds apart, hence its longer window). */
    const immobile = async (page, cible = page, { voulues = 6, pas = 500, souffle = 0 } = {}) => {
      let dernier = null;
      let egales = 0;
      for (let i = 0; i < 120 && egales < voulues; i++) {
        await pause(pas);
        const png = cible === page ? await page.screenshot({ type: 'png', animations: 'disabled', clip: await cadreDeCarte(page) }) : await cible.screenshot({ type: 'png', animations: 'disabled' });
        // `souffle`: the 3D view's noise (a few dozen pixels) is no movement; a texture arriving (thousands) is.
        if (dernier && (souffle === 0 ? png.equals(dernier) : pixelsDifferents(png, dernier) <= souffle)) egales++; else egales = 0;
        dernier = png;
      }
      if (egales < voulues) throw new Error('the view never settled');
      return dernier;
    };
    /** The frame of the map alone, inset by `INTERIEUR` px: no corner rounded against the viewport edge, no pixel of the page around it. */
    const cadreDeCarte = async (page) => {
      const b = await page.locator('.conteneur-carte').first().boundingBox();
      return { x: Math.ceil(b.x) + INTERIEUR, y: Math.ceil(b.y) + INTERIEUR, width: Math.floor(b.width) - 2 * INTERIEUR, height: Math.floor(b.height) - 2 * INTERIEUR };
    };
    const centreDe = async (page, sel) => { const b = await page.locator(sel).boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
    const pret = async (page) => {
      await page.locator('g.gx-systeme[aria-label="Sol-planche"]').waitFor();
      await page.waitForLoadState('networkidle');
    };
    const zoomer = async (page, p, delta, fois) => {
      await page.mouse.move(p.x, p.y);
      for (let i = 0; i < fois; i++) { await page.mouse.wheel(0, delta); await pause(150); }
    };
    const touche = (page, nom) => page.locator(`g.gx-systeme[aria-label="${nom}"]`).evaluate((el) => el.dispatchEvent(new MouseEvent('click', { bubbles: true })));

    for (const theme of THEMES) {
      // ---- the galaxy (E-21), the GM sees the hidden system
      const vuesGalaxie = [
        ['galaxie-entiere', async () => {}],
        ['galaxie-zone', async (page) => { await zoomer(page, await centreDe(page, 'g.gx-systeme[aria-label="Sol-planche"]'), -300, 2); }],
        ['galaxie-route-halo', async (page) => {
          await zoomer(page, await centreDe(page, 'g.gx-systeme[aria-label="Double-planche"]'), -300, 3);
          await touche(page, 'Double-planche');
          await page.getByRole('link', { name: /Entrer dans le système/ }).waitFor();
        }],
        ['galaxie-masque', async (page) => { await zoomer(page, await centreDe(page, 'g.gx-systeme[aria-label="Cache-planche"]'), -300, 6); await touche(page, 'Cache-planche'); }],
      ];
      for (const [nom, geste] of vuesGalaxie) {
        if (!veut(`${theme}-${nom}-1280x800`)) continue;
        const c = await connecter('Antor', theme, GRAND);
        await c.page.goto(galaxie);
        await pret(c.page);
        await geste(c.page);
        ecrire(`${theme}-${nom}-1280x800`, await immobile(c.page));
        await c.ctx.close();
      }
      // ---- the systems (E-23): opened as « Ouvrir le système » opens them, then one notch closer
      const ouvrirSysteme = async (page, s) => {
        await page.goto(galaxie);
        await pret(page);
        await touche(page, s.nom);
        await page.getByRole('link', { name: /Entrer dans le système/ }).click();
        await page.getByRole('heading', { name: /^Corps \(\d+\)$/ }).waitFor();
        await page.waitForFunction(() => window.__carteSysteme?.()?.pret === true, undefined, { timeout: 30000 });
      };
      for (const s of SYSTEMES) {
        if (!veut(`${theme}-systeme-${s.cle}-`)) continue;
        const c = await connecter('Antor', theme, GRAND);
        await ouvrirSysteme(c.page, s);
        ecrire(`${theme}-systeme-${s.cle}-ouvert-1280x800`, await immobile(c.page));
        await c.page.mouse.move(...Object.values(await centreDe(c.page, 'canvas.cs-toile')));
        await c.page.mouse.wheel(0, -150);
        ecrire(`${theme}-systeme-${s.cle}-zoom-1280x800`, await immobile(c.page));
        await c.ctx.close();
      }
      // ---- the 3D view of a body's panel, in the poses of `planche-vue3d.mjs`
      for (const p of PLANETES) {
        if (!veut(`${theme}-3d-${p.id}-`)) continue;
        // one page per pose: WebGL contexts left by the earlier ones slow the next one; SwiftShader is sometimes slower than any wait, so a pose is tried up to three times
        for (let essai = 1; ; essai++) {
          const c3 = await connecter('Léa', theme, GRAND, navigateur3d);
          try {
            const o = lieux.get(p.id);
            await c3.page.goto(`${galaxie}/interieur/${o.q}/${o.r}/astre/planete`);
            await c3.page.getByRole('region', { name: 'Corps sélectionné' }).waitFor();
            await c3.page.getByRole('button', { name: 'Voir en 3D' }).click();
            await c3.page.getByText('Glisser pour tourner autour', { exact: false }).waitFor({ timeout: 90000 });
            const toile = c3.page.locator('.cs-3d canvas');
            await toile.waitFor();
            await toile.focus();
            await poserPose(c3.page, toile, p.pose);
            const calme = await immobile(c3.page, toile, { voulues: 12, pas: 1000, souffle: SOUFFLE_3D });
            // SwiftShader redraws with a little noise: the picture is the median, channel by channel, of five shots of the settled view
            const lot = [calme];
            for (let k = 0; k < 4; k++) { await pause(300); lot.push(await toile.screenshot({ type: 'png', animations: 'disabled' })); }
            ecrire(`${theme}-3d-${p.id}-1280x800`, medianePng(lot));
            break;
          } catch (e) {
            if (essai === 3) throw e;
            console.log(`retry ${theme}-3d-${p.id}: ${e.message.split('\n')[0]}`);
          } finally { await c3.ctx.close(); }
        }
      }
      // ---- at 390 × 844: the galaxy and one system
      if (veut(`${theme}-galaxie-entiere-390x844`)) {
      const e1 = await connecter('Antor', theme, ETROIT);
      await e1.page.goto(galaxie);
      await pret(e1.page);
      ecrire(`${theme}-galaxie-entiere-390x844`, await immobile(e1.page));
      await e1.ctx.close();
      }
      if (veut(`${theme}-systeme-double-ouvert-390x844`)) {
      const e2 = await connecter('Antor', theme, ETROIT);
      await ouvrirSysteme(e2.page, SYSTEMES[3]);
      ecrire(`${theme}-systeme-double-ouvert-390x844`, await immobile(e2.page));
      await e2.ctx.close();
      }
    }
    await navigateurCartes.close();
    await navigateur3d.close();
  } finally { serveur.kill(); }
}

// ---- comparer

/** The RGBA of a PNG (8 bits, RGB or RGBA, not interlaced: what Chromium writes). */
export function decoderPng(tampon) {
  if (tampon.readUInt32BE(0) !== 0x89504e47) throw new Error('not a PNG');
  let w = 0, h = 0, type = 0;
  const donnees = [];
  for (let o = 8; o < tampon.length;) {
    const n = tampon.readUInt32BE(o), nom = tampon.toString('latin1', o + 4, o + 8), c = tampon.subarray(o + 8, o + 8 + n);
    if (nom === 'IHDR') { w = c.readUInt32BE(0); h = c.readUInt32BE(4); type = c[9]; if (c[8] !== 8 || c[12] !== 0 || (type !== 2 && type !== 6)) throw new Error('unsupported PNG'); }
    else if (nom === 'IDAT') donnees.push(c);
    o += 12 + n;
  }
  const bpp = type === 6 ? 4 : 3, ligne = w * bpp;
  const brut = inflateSync(Buffer.concat(donnees));
  const out = Buffer.alloc(w * h * 4, 255);
  let prec = Buffer.alloc(ligne);
  for (let y = 0; y < h; y++) {
    const f = brut[y * (ligne + 1)];
    const cur = Buffer.from(brut.subarray(y * (ligne + 1) + 1, (y + 1) * (ligne + 1)));
    for (let i = 0; i < ligne; i++) {
      const g = i >= bpp ? cur[i - bpp] : 0, h_ = prec[i], d = i >= bpp ? prec[i - bpp] : 0;
      let v = cur[i];
      if (f === 1) v += g; else if (f === 2) v += h_; else if (f === 3) v += (g + h_) >> 1;
      else if (f === 4) { const p = g + h_ - d, pa = Math.abs(p - g), pb = Math.abs(p - h_), pc = Math.abs(p - d); v += pa <= pb && pa <= pc ? g : pb <= pc ? h_ : d; }
      cur[i] = v & 255;
    }
    for (let x = 0; x < w; x++) for (let k = 0; k < bpp; k++) out[(y * w + x) * 4 + k] = cur[x * bpp + k];
    prec = cur;
  }
  return { w, h, rgba: out };
}

/** The PNG whose every channel is the median of those of `lot` (same size, an odd number of pictures). */
function medianePng(lot) {
  const im = lot.map(decoderPng);
  const { w, h } = im[0];
  const brut = Buffer.alloc(h * (w * 4 + 1));
  const m = Math.floor(im.length / 2);
  for (let y = 0; y < h; y++) {
    brut[y * (w * 4 + 1)] = 0;
    for (let i = 0; i < w * 4; i++) {
      const o = y * w * 4 + i;
      brut[y * (w * 4 + 1) + 1 + i] = im.map((p) => p.rgba[o]).sort((a, b) => a - b)[m];
    }
  }
  const crc = (b) => { let c = ~0; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); } return ~c >>> 0; };
  const bloc = (nom, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const t = Buffer.concat([Buffer.from(nom, 'latin1'), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(t)); return Buffer.concat([l, t, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), bloc('IHDR', ihdr), bloc('IDAT', deflateSync(brut)), bloc('IEND', Buffer.alloc(0))]);
}

function pixelsDifferents(a, b) {
  const A = decoderPng(a), B = decoderPng(b);
  if (A.w !== B.w || A.h !== B.h) return Infinity;
  let n = 0;
  for (let i = 0; i < A.w * A.h; i++) { const o = i * 4; if (A.rgba[o] !== B.rgba[o] || A.rgba[o + 1] !== B.rgba[o + 1] || A.rgba[o + 2] !== B.rgba[o + 2]) n++; }
  return n;
}

const sha = (b) => createHash('sha256').update(b).digest('hex');

/** The JPEG of RGBA pictures, drawn by the browser's canvas (no dependency). */
async function enJpegs(playwright, lot) {
  const navigateur = await playwright.chromium.launch({ args: ['--no-sandbox'] });
  try {
    const page = await navigateur.newPage();
    const r = [];
    for (const { w, h, rgba } of lot) {
      const b64 = await page.evaluate(async ([b64, w, h]) => {
        const bin = atob(b64), u = new Uint8ClampedArray(bin.length);
        for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        c.getContext('2d').putImageData(new ImageData(u, w, h), 0, 0);
        const blob = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.8));
        const buf = new Uint8Array(await blob.arrayBuffer());
        let s = ''; for (let i = 0; i < buf.length; i += 8192) s += String.fromCharCode(...buf.subarray(i, i + 8192));
        return btoa(s);
      }, [rgba.toString('base64'), w, h]);
      r.push(Buffer.from(b64, 'base64'));
    }
    return r;
  } finally { await navigateur.close(); }
}

async function comparer(opt) {
  if (!opt.sortie) throw new Error('--sortie <dir>');
  const sortie = resolve(opt.sortie);
  const pagePath = resolve(opt.page ?? join(MAQUETTES, 'carte-normes.md'));
  const dossier = join(dirname(pagePath), basename(pagePath, '.md'));
  mkdirSync(dossier, { recursive: true });
  const ids = (s) => existsSync(join(sortie, s)) ? readdirSync(join(sortie, s)).filter((f) => f.endsWith('.png')).map((f) => f.slice(0, -4)) : [];
  const vues = [...new Set([...ids('avant'), ...ids('apres')])].sort();
  if (vues.length === 0) throw new Error('no picture: play `images` for both series first');
  const playwright = chargerPlaywright(process.cwd());
  const lignes = [];
  const differentes = [];
  for (const id of vues) {
    const fa = join(sortie, 'avant', `${id}.png`), fb = join(sortie, 'apres', `${id}.png`);
    if (!existsSync(fa) || !existsSync(fb)) { differentes.push(`${id} (missing in a series)`); lignes.push({ id, absente: true }); continue; }
    const A = decoderPng(readFileSync(fa)), B = decoderPng(readFileSync(fb));
    const en3d = id.includes('-3d-');
    let n = 0, diff = null, exclus = 0, niveau = 0;
    if (A.w !== B.w || A.h !== B.h) n = Math.max(A.w * A.h, B.w * B.h);
    else {
      diff = Buffer.alloc(A.w * A.h * 4);
      for (let i = 0; i < A.w * A.h; i++) {
        const o = i * 4;
        const d = Math.max(Math.abs(A.rgba[o] - B.rgba[o]), Math.abs(A.rgba[o + 1] - B.rgba[o + 1]), Math.abs(A.rgba[o + 2] - B.rgba[o + 2]), Math.abs(A.rgba[o + 3] - B.rgba[o + 3]));
        const nuit = en3d && Math.max(A.rgba[o], A.rgba[o + 1], A.rgba[o + 2], B.rgba[o], B.rgba[o + 1], B.rgba[o + 2]) <= NUIT;
        if (nuit) exclus++;
        if (d === 0 || nuit) { diff[o] = diff[o + 1] = diff[o + 2] = (nuit ? B.rgba[o] : A.rgba[o]) >> 2; diff[o + 3] = 255; } else { n++; niveau = Math.max(niveau, d); diff[o] = 255; diff[o + 3] = 255; }
      }
    }
    const dedans = en3d ? n <= TOLERANCE_3D.pixels && niveau <= TOLERANCE_3D.niveaux : n === 0;
    lignes.push({ id, A, B, n, diff, ha: sha(A.rgba), hb: sha(B.rgba), en3d, exclus, niveau, dedans });
    if (!dedans) differentes.push(`${id}: ${n} px${en3d ? ` (up to ${niveau} levels)` : ''}`);
  }
  for (const l of lignes.filter((x) => !x.absente)) {
    const lot = [l.B, ...(l.n > 0 || !l.dedans ? [l.A, ...(l.diff ? [{ w: l.A.w, h: l.A.h, rgba: l.diff }] : [])] : [])];
    const jpegs = await enJpegs(playwright, lot);
    writeFileSync(join(dossier, `${l.id}-apres.jpg`), jpegs[0]);
    if (l.n > 0 || !l.dedans) { writeFileSync(join(dossier, `${l.id}-avant.jpg`), jpegs[1]); if (jpegs[2]) writeFileSync(join(dossier, `${l.id}-diff.jpg`), jpegs[2]); }
  }
  const dir = basename(dossier);
  const corps = lignes.map((l) => l.absente
    ? `| ${l.id} | — | — | **missing in a series** | |`
    : `| ${l.id} | \`${l.ha.slice(0, 16)}…\` | \`${l.hb.slice(0, 16)}…\` | ${l.en3d ? `${l.dedans ? l.n : `**${l.n}**`} (≤ ${l.niveau} levels) · ${l.exclus} night px excluded` : l.n === 0 ? '0 (identical)' : `**${l.n}**`} | [après](${dir}/${l.id}-apres.jpg)${l.n > 0 ? ` · [avant](${dir}/${l.id}-avant.jpg) · [différence](${dir}/${l.id}-diff.jpg)` : ''} |`);
  const ecartees = Object.entries(ECARTEES).map(([id, cause]) => `- \`${id}\` — left out: ${cause}`);
  const page = `# The maps: the render proven unchanged by a pixel (AD-normes-1)

Each view is drawn from the same content with the same seeds, once by the « avant » checkout (\`git merge-base HEAD origin/main\`) and once by the branch (« après »), by \`scripts/planche-carte.mjs\`; the two PNG are decoded and compared on the RGBA. A map view (galaxy, systems, 390 px) is the frame of the map alone, inset by ${INTERIEUR} px, and is compared pixel for pixel, with no tolerance. The 3D views (\`-3d-\`), and only they, are compared within a named tolerance (AD-normes-1): at most ${TOLERANCE_3D.pixels} differing pixels, each by at most ${TOLERANCE_3D.niveaux} levels (largest channel difference), the night face of the planet excluded. Rule that traces it: a pixel is excluded when its brightest colour channel is at most ${NUIT} (of 255) in both pictures — the night face, and with it the dark sky around the planet, which is the same picture in both series; a lit pixel that changes is never excluded. The \`images\` step gives each 3D view as the median of five shots of the settled view (the renderer's noise), after the fine textures are in. The table gives, per 3D view, the pixels excluded by that rule and the pixels that differ outside it (with their largest difference). SHA-256 are those of the RGBA (shortened here to 16 hexadecimal digits). ${differentes.length === 0 ? `**All ${lignes.length} views pass: the map views are identical, the 3D views are within the tolerance.**` : `**${differentes.length} of ${lignes.length} views fail.**`}

| View | SHA-256 avant | SHA-256 après | Differing pixels | Pictures |
|---|---|---|---|---|
${corps.join('\n')}

## Views left out

${ecartees.length ? ecartees.join('\n') : 'None.'}
`;
  mkdirSync(dirname(pagePath), { recursive: true });
  writeFileSync(pagePath, page);
  if (differentes.length) { console.log(`planche-carte: ${differentes.length} view(s) differ:\n${differentes.join('\n')}`); process.exit(1); }
  console.log(`planche-carte: ${lignes.length} views, the maps identical, the 3D views within the tolerance`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const opt = arguments_(process.argv.slice(2));
  const [verbe] = opt._;
  try {
    if (verbe === 'images') await images(opt);
    else if (verbe === 'comparer') await comparer(opt);
    else throw new Error('usage: planche-carte.mjs images --racine R --serie avant|apres --sortie D | comparer --sortie D [--page F]');
  } catch (e) {
    console.error(`planche-carte: ${e.message}`);
    process.exit(1);
  }
}
