// The before / after board of the 3D view (kanevas-vue3d-panneau-echelle): a tool, not a test.
// It starts the stub of a BUILT checkout, seeds one system per planet, opens each planet's « Voir en 3D » dialog (WebGL2 on
// SwiftShader, reduced motion), puts the camera in the planet's pose by the same gestures and writes one JPEG of the canvas.
//
//   node scripts/planche-vue3d.mjs images --racine <built checkout> --serie avant|apres --sortie <dir> [--planche lunes]
//   node scripts/planche-vue3d.mjs page [--sortie docs/maquettes] [--planche lunes]
//
// The `lunes` board (kanevas-vue3d-lunes, AD-vue3d-lunes-3) shows a gas giant with five moons and a ringed one with six: each
// moon's start pose (its panel's 3D view, « before » = `main` at 48346283, « after ») and the planet's view pulled back to the farthest.
//
// `images` is played twice, on an extraction of `origin/main` at v0.65.0 (« avant ») and on this branch (« après »): same
// poses, same seeds. `page` writes `e23-vue3d-planche.html` beside its images from the constants of `vue-3d.ts`. Playwright is the
// system's (never a dependency of the repository, `scripts/playwright.mjs`); its images are not tests' and nothing here is played by the suite.
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { createRequire } from 'node:module';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

/** The planets of the board: id, what it shows (named on the page), type, aspect, moons (type, orbit, hour, size) and pose. */
export const PLANETES = [
  { id: 'tellurique-seule', aspect: 'Rocky planet, no moon, the start pose', type: 'tellurique', taille: 0.3, lunes: [], pose: 'depart' },
  { id: 'tellurique-une-lune', aspect: 'Rocky planet, one rocky moon, the start pose', type: 'tellurique', taille: 0.3, lunes: [['rocheux', 1, 3, 0.1]], pose: 'depart' },
  { id: 'glace-une-lune', aspect: 'Ice planet, one ice moon, pulled back', type: 'glace', taille: 0.35, lunes: [['glace', 1, 8, 0.12]], pose: 'loin' },
  { id: 'rocheux-quatre-lunes', aspect: 'Rock planet, four moons of every size, pulled back', type: 'rocheux', taille: 0.4, lunes: [['rocheux', 1, 1, 0.05], ['glace', 2, 5, 0.2], ['rocheux', 3, 9, 0.4], ['tellurique', 4, 11, 0.1]], pose: 'loin' },
  { id: 'gazeuse-sans-anneau', aspect: 'Gas giant without ring, two moons, the start pose', type: 'gazeuse', taille: 0.6, lunes: [['rocheux', 1, 2, 0.15], ['glace', 2, 8, 0.12]], pose: 'depart' },
  { id: 'gazeuse-anneau-ouvert', aspect: 'Gas giant, wide-open ring (tilt 1.1), two moons, the start pose', type: 'gazeuse', taille: 0.6, anneau: { inclinaison: 1.1 }, lunes: [['rocheux', 1, 2, 0.15], ['glace', 2, 8, 0.12]], pose: 'depart' },
  { id: 'gazeuse-anneau-chant', aspect: 'Gas giant, ring almost edge-on (tilt 0.12), four moons, pulled back', type: 'gazeuse', taille: 0.6, anneau: { inclinaison: 0.12 }, lunes: [['rocheux', 1, 2, 0.15], ['glace', 2, 8, 0.12], ['rocheux', 3, 5, 0.3], ['glace', 4, 10, 0.06]], pose: 'loin' },
  { id: 'gazeuse-nuit-sous-anneau', aspect: 'Gas giant seen from below its ring: the night face under the ring and the planet’s shadow', type: 'gazeuse', taille: 0.6, anneau: true, lunes: [['rocheux', 1, 2, 0.15]], pose: 'dessous' },
  { id: 'glace-anneau-ombre', aspect: 'Ice planet with its ring, close up on the planet’s shadow on the ring', type: 'glace', taille: 0.5, anneau: { inclinaison: 0.7 }, lunes: [], pose: 'pres' },
  { id: 'rocheux-anneau-quatre-lunes', aspect: 'Rock planet with a ring and four moons, the start pose', type: 'rocheux', taille: 0.5, anneau: true, lunes: [['rocheux', 1, 0, 0.08], ['glace', 2, 3, 0.1], ['rocheux', 3, 6, 0.2], ['glace', 4, 9, 0.12]], pose: 'depart' },
  { id: 'tellurique-quatre-lunes', aspect: 'Rocky planet, four moons, the start pose', type: 'tellurique', taille: 0.3, lunes: [['rocheux', 1, 1, 0.1], ['glace', 2, 4, 0.1], ['rocheux', 3, 7, 0.1], ['glace', 4, 10, 0.1]], pose: 'depart' },
];


/** The `lunes` board: two gas giants, every moon opened as the panel opens it, and the planet pulled back to the farthest. */
export const PLANETES_LUNES = [
  { id: 'gazeuse-cinq-lunes', aspect: 'Gas giant without ring, five rocky moons of orbits 1 to 5', type: 'gazeuse', taille: 0.6, nLunes: 5 },
  { id: 'gazeuse-annelee-six-lunes', aspect: 'Gas giant with a ring, six rocky moons of orbits 1 to 6', type: 'gazeuse', taille: 0.6, anneau: { inclinaison: 0.9 }, nLunes: 6 },
];
/** The images of the `lunes` board: id, what it shows, the body to open (`cle`) and whether it is the planet pulled back. */
export const IMAGES_LUNES = PLANETES_LUNES.flatMap((p) => [
  ...Array.from({ length: p.nLunes }, (_, k) => ({ id: `${p.id}-lune-${k + 1}`, aspect: `${p.aspect}: the start pose of moon ${k + 1}`, planete: p.id, cle: `lune-${k}` })),
  { id: `${p.id}-planete-loin`, aspect: `${p.aspect}: the planet's view pulled back to the farthest`, planete: p.id, cle: 'planete', loin: true },
]);

/** The gestures that bring the camera of the open 3D dialog into the pose of a planet of `PLANETES` (`depart`, `loin`, `pres`, `dessous`). */
export async function poserPose(page, toile, pose) {
  if (pose === 'loin') for (let i = 0; i < 5; i++) await page.keyboard.press('-');
  if (pose === 'pres') for (let i = 0; i < 4; i++) await page.keyboard.press('+');
  if (pose === 'dessous') {
    const b = await toile.boundingBox();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2 - 120, { steps: 10 });
    await page.mouse.up();
  }
}

const CONSTANTES = ['RAYON_LUNE_MIN', 'RAYON_LUNE_MAX', 'LUNE_PREMIERE', 'LUNE_ECART', 'LUNE_CROISSANCE', 'OMBRE_ANNEAU', 'PENOMBRE_ANNEAU', 'LUEUR_ANNEAU'];
/** What `main` at v0.65.0 had in their place (not constants there). */
const AVANT = {
  RAYON_LUNE_MIN: '0.06', RAYON_LUNE_MAX: '0.5', LUNE_PREMIERE: 'ring + 0.35 (1.45 without) + radius + 1.1', LUNE_ECART: '1.1',
  LUNE_CROISSANCE: '1 (constant step)', OMBRE_ANNEAU: '0.92', PENOMBRE_ANNEAU: '1', LUEUR_ANNEAU: '0 (none)',
};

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

async function images(opt) {
  const racine = resolve(opt.racine ?? '.');
  const serie = opt.serie;
  if (serie !== 'avant' && serie !== 'apres') throw new Error('--serie avant|apres');
  const lunesPlanche = opt.planche === 'lunes';
  const sortie = resolve(opt.sortie ?? (lunesPlanche ? 'docs/maquettes/e23-vue3d-lunes-planche' : 'docs/maquettes/e23-vue3d-planche'));
  mkdirSync(sortie, { recursive: true });
  const require = createRequire(join(racine, 'package.json'));
  const Database = require('better-sqlite3');
  const playwright = (() => {
    for (const base of [racine + '/', '/usr/lib/node_modules/', process.cwd() + '/']) {
      try { return createRequire(base + 'x.js')('playwright'); } catch { /* next */ }
    }
    throw new Error('Playwright not found (see scripts/playwright.mjs)');
  })();
  const dir = mkdtempSync(join(tmpdir(), 'kanevas-planche-'));
  const port = await portLibre();
  const env = { ...process.env, PORT: String(port), NODE_ENV: 'production', KANEVAS_STUB: '1', DB_PATH: join(dir, 'k.db'), SESSION_SECRET: 'planche-secret-planche-secret' };
  for (const k of Object.keys(env)) if (k.startsWith('OIDC_')) delete env[k];
  delete env.KANEVAS_SANS_SEMIS; // the starting data carry the universe and galaxy the board seeds into
  const serveur = spawn('node', ['dist/server.js'], { cwd: racine, env, stdio: 'ignore' });
  const base = `http://127.0.0.1:${port}`;
  try {
    for (let i = 0; i < 150; i++) {
      try { if ((await fetch(`${base}/healthz`)).ok) break; } catch { /* not yet */ }
      await new Promise((r) => setTimeout(r, 200));
    }
    const navigateur = await playwright.chromium.launch({ args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
    const connecter = async (nom) => {
      const ctx = await navigateur.newContext({ baseURL: base, viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
      await ctx.addInitScript(() => { try { localStorage.setItem('kanevas.carte', JSON.stringify({ mode: 'edition', noms: true, orbites: true, heures: true, zones: 'defaut' })); } catch { /* ignore */ } });
      const page = await ctx.newPage();
      page.setDefaultTimeout(30000);
      await page.goto('/connexion-bouchon');
      await page.getByRole('button', { name: new RegExp(`^Se connecter en tant que ${nom}$`, 'i') }).click();
      await page.waitForLoadState('networkidle');
      return { ctx, page };
    };
    const a = await connecter('Antor');
    const us = await (await a.page.request.get('/api/univers')).json();
    const univers = (us.univers ?? us).find((u) => u.nom === "Éneria d'essai").id;
    const cartes = await (await a.page.request.get(`/api/univers/${univers}/cartes`)).json();
    const gid = Number(String(cartes.cartes.find((c) => c.titre === "Galaxie d'essai").adresse).split('/').pop());
    await a.ctx.close();
    const db = new Database(join(dir, 'k.db'));
    const lieux = new Map();
    try {
      const sys = db.prepare("INSERT INTO swn_systemes (galaxie_id, univers_id, cle, nom, q, r, taille, couleur, notes, secret, promu) VALUES (?,?,?,?,?,?,0.75,'#8b9bf0','',0,0)");
      const ast = db.prepare('INSERT INTO swn_astres (systeme_id, cle, genre, parent_id, etoile_rang, type, nom, orbite, heure, taille, aspect) VALUES (?,?,?,?,?,?,?,?,?,?,?)');
      (lunesPlanche ? PLANETES_LUNES : PLANETES).forEach((p, i) => {
        const o = { q: 20 + i, r: 40 };
        const s = sys.run(gid, univers, `pl-${i}`, `Planche-${i}`, o.q, o.r).lastInsertRowid;
        ast.run(s, 'soleil', 'etoile', null, 0, 'jaune', 'Soleil', 0, 0, 0.5, '{}');
        const aspect = JSON.stringify({ graine: 3 + i, ...(p.anneau ? { anneau: p.anneau } : {}) });
        const lunes = p.lunes ?? Array.from({ length: p.nLunes ?? 0 }, (_, k) => ['rocheux', k + 1, 8, 0.15]);
        const m = ast.run(s, 'planete', 'planete', null, 0, p.type, 'Planète', 3, 4, p.taille, aspect).lastInsertRowid;
        lunes.forEach(([type, orbite, heure, taille], k) => ast.run(s, `lune-${k}`, 'lune', m, 0, type, `Lune-${k}`, orbite, heure, taille, '{}'));
        lieux.set(p.id, `/univers/${univers}/outils/swn/galaxie/${gid}/interieur/${o.q}/${o.r}/astre/`);
      });
    } finally { db.close(); }

    const posee = (page, sel = '.cs-3d canvas') => page.waitForFunction((sel) => {
      const c = document.querySelector(sel);
      if (!c) return false;
      const o = document.createElement('canvas');
      o.width = 160; o.height = 120;
      const x = o.getContext('2d');
      x.drawImage(c, 0, 0, 160, 120);
      const d = x.getImageData(0, 0, 160, 120).data;
      let s = 0;
      for (let i = 0; i < d.length; i += 4) s = (s * 31 + d[i] + d[i + 1] * 7 + d[i + 2] * 13) >>> 0;
      window.__planche = { s, n: window.__planche?.s === s ? window.__planche.n + 1 : 0 };
      return window.__planche.n >= 2;
    }, sel, { polling: 500, timeout: 60000 });

    const c = await connecter('Léa');
    if (lunesPlanche) {
      for (const im of IMAGES_LUNES) {
        await c.page.goto(`${lieux.get(im.planete)}${im.cle}`);
        await c.page.getByRole('region', { name: 'Corps sélectionné' }).waitFor();
        let toile;
        if (im.loin) {
          await c.page.getByRole('button', { name: 'Voir en 3D' }).click();
          await c.page.getByText('Glisser pour tourner autour', { exact: false }).waitFor({ timeout: 60000 });
          toile = c.page.locator('.cs-3d canvas');
          await posee(c.page);
          await toile.focus();
          for (let i = 0; i < 40; i++) await c.page.keyboard.press('-');
          await posee(c.page);
        } else {
          // `main` before the feature has no 3D view for a moon past the fourth: the panel itself is then what the board shows.
          toile = c.page.getByRole('region', { name: 'Corps sélectionné' }).locator('canvas[aria-label^="Vue 3D de"]');
          try {
            await toile.waitFor({ timeout: 20000 });
            await c.page.waitForFunction(() => { const e = document.querySelector('canvas[aria-label^="Vue 3D de"]'); return !!e && getComputedStyle(e).opacity === '1'; }, undefined, { timeout: 20000 });
            await posee(c.page, 'canvas[aria-label^="Vue 3D de"]');
          } catch {
            toile = c.page.getByRole('region', { name: 'Corps sélectionné' });
          }
        }
        writeFileSync(join(sortie, `${im.id}-${serie}.jpg`), await toile.screenshot({ type: 'jpeg', quality: 82 }));
        console.log(`${serie} ${im.id}`);
      }
      await c.ctx.close();
      await navigateur.close();
      return;
    }
    for (const p of PLANETES) {
      await c.page.goto(`${lieux.get(p.id)}planete`);
      await c.page.getByRole('region', { name: 'Corps sélectionné' }).waitFor();
      await c.page.getByRole('button', { name: 'Voir en 3D' }).click();
      await c.page.getByText('Glisser pour tourner autour', { exact: false }).waitFor({ timeout: 60000 });
      const toile = c.page.locator('.cs-3d canvas');
      await posee(c.page);
      await toile.focus();
      await poserPose(c.page, toile, p.pose);
      await posee(c.page);
      writeFileSync(join(sortie, `${p.id}-${serie}.jpg`), await toile.screenshot({ type: 'jpeg', quality: 82 }));
      console.log(`${serie} ${p.id}`);
    }
    await c.ctx.close();
    await navigateur.close();
  } finally { serveur.kill(); }
}

/** The value of an exported constant of `vue-3d.ts`. */
function valeurs(source) {
  const r = {};
  for (const n of CONSTANTES) {
    const m = new RegExp(`export const ${n} = ([0-9.]+);`).exec(source);
    if (!m) throw new Error(`constant ${n} not found in vue-3d.ts`);
    r[n] = m[1];
  }
  return r;
}

/** The page of the `lunes` board: each image before (`main` at 48346283) and after, named by what it shows. */
function pageLunes(opt) {
  const sortie = resolve(opt.sortie ?? 'docs/maquettes');
  const echappe = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const cartes = IMAGES_LUNES.map((im) => `<figure class="planete" id="${im.id}"><figcaption><strong>${im.id}</strong> — ${echappe(im.aspect)}</figcaption>
<div class="paire"><div><img src="e23-vue3d-lunes-planche/${im.id}-avant.jpg" alt="Before: ${echappe(im.aspect)}" width="400" height="300"><span>before (main, 48346283)</span></div><div><img src="e23-vue3d-lunes-planche/${im.id}-apres.jpg" alt="After: ${echappe(im.aspect)}" width="400" height="300"><span>after</span></div></div></figure>`).join('\n');
  const aspects = PLANETES_LUNES.map((p) => `<li><strong>${p.id}</strong>: ${echappe(p.aspect)}</li>`).join('\n');
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>E-23 — every moon zoomed in its planet's whole scene (before / after)</title>
<style>body{font:15px/1.5 system-ui,sans-serif;background:#12141a;color:#e8e6df;margin:2rem auto;max-width:900px;padding:0 1rem}.paire{display:flex;gap:1rem;flex-wrap:wrap}.paire div{display:flex;flex-direction:column}img{max-width:100%;height:auto;background:#000}figure{margin:1.5rem 0}</style></head>
<body><h1>Every moon opens zoomed, as a body alone, its planet the smaller the farther its orbit</h1>
<p>Each moon of two planets, in the pose its panel opens in, drawn by <code>main</code> at 48346283 (« before », where a moon past the fourth has no 3D view and the panel shows its photograph) and by this branch (« after »), then each planet pulled back to the farthest, by <code>scripts/planche-vue3d.mjs images --planche lunes</code> (WebGL2 on SwiftShader, reduced motion).</p>
<ul>
${aspects}
</ul>
${cartes}
</body></html>
`;
  writeFileSync(join(sortie, 'e23-vue3d-lunes-planche.html'), html);
}

function page(opt) {
  if (opt.planche === 'lunes') return pageLunes(opt);
  const sortie = resolve(opt.sortie ?? 'docs/maquettes');
  const v = valeurs(readFileSync(resolve(opt.source ?? 'frontend/src/outils/swn/galaxie/vue-3d.ts'), 'utf8'));
  const echappe = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const lignes = CONSTANTES.map((n) => `<tr><th scope="row"><code>${n}</code></th><td>${AVANT[n]}</td><td><code>${v[n]}</code></td></tr>`).join('\n');
  const cartes = PLANETES.map((p) => `<figure class="planete" id="${p.id}"><figcaption><strong>${p.id}</strong> — ${echappe(p.aspect)}</figcaption>
<div class="paire"><div><img src="e23-vue3d-planche/${p.id}-avant.jpg" alt="Before: ${echappe(p.aspect)}" width="400" height="300"><span>before (v0.65.0)</span></div><div><img src="e23-vue3d-planche/${p.id}-apres.jpg" alt="After: ${echappe(p.aspect)}" width="400" height="300"><span>after</span></div></div></figure>`).join('\n');
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>E-23 — the 3D view: moons to scale, a softer ring shadow (before / after)</title>
<style>body{font:15px/1.5 system-ui,sans-serif;background:#12141a;color:#e8e6df;margin:2rem auto;max-width:900px;padding:0 1rem}table{border-collapse:collapse}th,td{border:1px solid #444;padding:.25rem .6rem;text-align:left}.paire{display:flex;gap:1rem;flex-wrap:wrap}.paire div{display:flex;flex-direction:column}img{max-width:100%;height:auto;background:#000}figure{margin:1.5rem 0}</style></head>
<body><h1>The 3D view of a planet: moons to scale, a softer ring shadow</h1>
<p>Each planet is drawn by <code>main</code> at v0.65.0 (« before ») and by this branch (« after ») in the same pose, by <code>scripts/planche-vue3d.mjs</code> (WebGL2 on SwiftShader, reduced motion). The values below are set on this board.</p>
<table><thead><tr><th>Constant</th><th>Before</th><th>After</th></tr></thead><tbody>
${lignes}
</tbody></table>
${cartes}
</body></html>
`;
  writeFileSync(join(sortie, 'e23-vue3d-planche.html'), html);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const opt = arguments_(process.argv.slice(2));
  const [verbe] = opt._;
  try {
    if (verbe === 'images') await images(opt);
    else if (verbe === 'page') page(opt);
    else throw new Error('usage: planche-vue3d.mjs images --racine R --serie avant|apres [--sortie D] [--planche lunes] | page [--sortie D] [--planche lunes]');
  } catch (e) {
    console.error(`planche-vue3d: ${e.message}`);
    process.exit(1);
  }
}
