// ecrans: cartes
// Browser test of kanevas-carte-rendu-zones-illustrations (B-119, P-27, E-23), written from the exit criterion and the criteria of
// docs/ecrans.md (« Illustration of a formation »), not from the code: the panel of a formation carries the illustration of its family
// (belt, nebula, anomaly), the veil tints, a stronger lens bends more, the lens colour tints the edge. The values are MEASURED on what the
// browser draws: pixels of the frame (mean colour) and the positions of the drawn stars. The effects (the `parametres` handed over, the
// guard of the system) are proved at the door in src/routes/formations-illustration-ensemble-besoin.test.ts.
// Screenshots in /tmp/cap-illustration-formation (never in the workspace).
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import Database from 'better-sqlite3';
import { connecte, launch, startServer, type Any, type Server } from './harnais.test.ts';
import { attendreSysteme, ouvrirContenu, relacherContenu, revenirAuContenu } from './fixtures/aides-systeme.ts';

const SHOTS = '/tmp/cap-illustration-formation';
const U = 44;
const rayon = (o: number) => (o < 1 ? 1.5 * U * o : U * (o + 0.5));
const plan = (r: number, h: number): [number, number] => { const t = (h / 12) * 2 * Math.PI; return [r * Math.sin(t), -r * Math.cos(t)]; };

describe('E-23 / B-119 : le panneau d’une formation porte l’illustration de sa famille, dessinée depuis ses parametres', { timeout: 900000 }, () => {
  let srv: Server;
  let browser: Any;
  let db: Any;
  let univers = 0;
  let gid = 0;
  let suivant = 0;
  const LONG = 'Nuage-aux-poussières-d’étoiles-très-lointaines-et-sans-fin-ni-limite-connue-icix'; // 80 characters

  /** A fresh system of one star holding the given formations; returns its address. */
  const systeme = (formations: [string, string, string, unknown][], secret = 0) => {
    suivant += 1;
    const q = 20 + suivant;
    const id = db.prepare("INSERT INTO swn_systemes (galaxie_id, univers_id, cle, nom, q, r, taille, couleur, notes, secret, promu) VALUES (?,?,?,?,?,?,0.75,'#8b9bf0','',?,0)")
      .run(gid, univers, `ens-${suivant}`, `Ensemble-${suivant}`, q, 70, secret).lastInsertRowid as number;
    const ast = db.prepare('INSERT INTO swn_astres (systeme_id, cle, genre, parent_id, etoile_rang, type, nom, orbite, heure, taille) VALUES (?,?,?,?,?,?,?,?,?,?)');
    ast.run(id, 'etoile', 'etoile', null, 0, 'jaune', `Soleil-${suivant}`, 0, 0, 1);
    ast.run(id, 'alpha', 'planete', null, 0, 'tellurique', `Alpha-${suivant}`, 1, 3, 0.3);
    const form = db.prepare('INSERT INTO swn_formations (systeme_id, cle, forme, etoile_rang, nom, parametres) VALUES (?,?,?,?,?,?)');
    for (const [cle, forme, nom, par] of formations) form.run(id, cle, forme, 0, nom, JSON.stringify(par));
    return { id, q, r: 70 };
  };
  const reglerParametres = (id: number, cle: string, par: unknown) =>
    db.prepare('UPDATE swn_formations SET parametres = ? WHERE systeme_id = ? AND cle = ?').run(JSON.stringify(par), id, cle);

  const ouvrir = async (s: { q: number; r: number }, largeur = 1280, hauteur = 800, compte = 'Antor') => {
    const c = await connecte(browser, srv.base, compte);
    await c.page.setViewportSize({ width: largeur, height: hauteur });
    await c.page.goto(`/univers/${univers}/outils/swn/galaxie/${gid}/interieur/${s.q}/${s.r}`);
    return c;
  };
  const pret = async (page: Any) => {
    await attendreSysteme(page);
    await page.waitForFunction(() => (window as Any).__carteSysteme?.()?.pret === true, undefined, { timeout: 30000 });
  };
  /** Opens the panel through the row of the « Zones » list, and returns the frame of the illustration. */
  const ouvrirLigne = async (page: Any, nom: string, famille: string) => {
    // the list is the contents panel: a selection takes its place, so it is closed first
    await revenirAuContenu(page);
    await ouvrirContenu(page);
    await page.getByRole('list', { name: 'Zones du système' }).getByRole('button', { name: new RegExp(nom) }).click();
    const cadre = page.getByRole('img', { name: `Illustration de ${nom}, ${famille}` });
    await cadre.waitFor({ timeout: 10000 });
    // carte-allure: the frame shows the engine's photograph; measure it once the sharp picture has faded in
    await cadre.locator('img.cs-net.pret').waitFor({ timeout: 20000 });
    return cadre;
  };
  /** Mean colour of the pixels of the frame as the browser painted them, and the ground colour (the sky) it is drawn on. */
  const teinte = async (page: Any, cadre: Any) => {
    // carte-allure: the frame holds the engine's photograph (an `img`); read its own pixels, free of the sub-pixel resampling of a screenshot
    const sol = (await cadre.evaluate((e: Any) => getComputedStyle(e).backgroundColor)) as string;
    const moy = await cadre.locator('img.cs-net').evaluate(async (img: Any) => {
      await img.decode();
      const cv = document.createElement('canvas');
      cv.width = img.naturalWidth; cv.height = img.naturalHeight;
      const cx = cv.getContext('2d')!;
      cx.drawImage(img, 0, 0);
      const d = cx.getImageData(0, 0, cv.width, cv.height).data;
      const n = d.length / 4;
      let r = 0, g = 0, b = 0, gr = 0, gg = 0, gb = 0, gn = 0;
      for (let i = 0; i < d.length; i += 4) {
        r += d[i]!; g += d[i + 1]!; b += d[i + 2]!;
        // the gas alone: the bright, white stars of the photograph leave out
        if (Math.max(d[i]!, d[i + 1]!, d[i + 2]!) < 110) { gr += d[i]!; gg += d[i + 1]!; gb += d[i + 2]!; gn += 1; }
      }
      return { r: r / n, g: g / n, b: b / n, gaz: { r: gr / gn, g: gg / gn, b: gb / gn } };
    });
    return { ...moy, fond: (sol.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number) };
  };
  /**
   * carte-allure: the lens is part of the engine's photograph. The ring round the dark centre is found on the picture's own pixels: from the
   * lens's centre (the middle of the picture, at 45 % of its height) along 48 rays, the brightest pixel is the ring. Its radius (as a share of
   * the picture's height), the mean colour of the ring, and a checksum of the whole picture.
   */
  const anneau = (cadre: Any): Promise<{ rayon: number; r: number; g: number; b: number; somme: number }> =>
    cadre.locator('img.cs-net').evaluate(async (img: Any) => {
      await img.decode();
      const w = img.naturalWidth, h = img.naturalHeight;
      const cv = document.createElement('canvas');
      cv.width = w; cv.height = h;
      const cx = cv.getContext('2d')!;
      cx.drawImage(img, 0, 0);
      const d = cx.getImageData(0, 0, w, h).data;
      const x0 = w / 2, y0 = 0.45 * h;
      const rayons: number[] = [];
      let r = 0, g = 0, b = 0, somme = 0;
      for (let i = 0; i < d.length; i++) somme = (somme * 31 + d[i]!) >>> 0;
      for (let k = 0; k < 48; k++) {
        const a = (k / 48) * 2 * Math.PI;
        let meilleur = -1, rm = 0, cr = 0, cg = 0, cb = 0;
        for (let t = 2; t < 0.42 * h; t++) {
          const x = Math.round(x0 + t * Math.cos(a)), y = Math.round(y0 + t * Math.sin(a));
          if (x < 0 || y < 0 || x >= w || y >= h) break;
          const o = (y * w + x) * 4;
          const v = d[o]! + d[o + 1]! + d[o + 2]!;
          if (v > meilleur) { meilleur = v; rm = t; cr = d[o]!; cg = d[o + 1]!; cb = d[o + 2]!; }
        }
        rayons.push(rm / h); r += cr; g += cg; b += cb;
      }
      rayons.sort((p: number, q: number) => p - q);
      return { rayon: rayons[24]!, r: r / 48, g: g / 48, b: b / 48, somme };
    });
  const ecart = (t: Any) => ({ r: t.r - t.fond[0], g: t.g - t.fond[1], b: t.b - t.fond[2] });
  const clair = (t: Any) => { const e = ecart(t); return e.r + e.g + e.b; };

  before(async () => {
    mkdirSync(SHOTS, { recursive: true });
    const dbPath = join(mkdtempSync(join(tmpdir(), 'kanevas-ill-ens-')), 'k.db');
    srv = await startServer({ KANEVAS_SANS_SEMIS: '', DB_PATH: dbPath });
    browser = await launch();
    const a = await connecte(browser, srv.base, 'Antor');
    const us = (await (await a.page.request.get('/api/univers')).json()) as Any;
    univers = (us.univers ?? us).find((u: Any) => u.nom === "Éneria d'essai").id;
    const cartes = (await (await a.page.request.get(`/api/univers/${univers}/cartes`)).json()) as Any;
    gid = Number(String(cartes.cartes.find((c: Any) => c.titre === "Galaxie d'essai").adresse).split('/').pop());
    await a.ctx.close();
    db = new Database(dbPath);
  }, { timeout: 180000 });
  after(async () => { db?.close(); await browser?.close(); srv?.stop(); });

  describe('nominal : un clic sur la ceinture, le nuage, le nuage à lentille', () => {
    const s = { q: 0, r: 0, id: 0 };
    before(() => {
      Object.assign(s, systeme([
        ['ceinture', 'anneau', 'Ceinture-neutre', { de: 2.6, a: 3.4 }],
        ['nebuleuse', 'nuage', 'Nebuleuse-neutre', { orbite: 5, heure: 4, voile: { couleur: '#5a6cff', force: 0.4 } }],
        ['anomalie', 'nuage', 'Anomalie-neutre', { orbite: 6, heure: 9, lentille: { force: 0.7, couleur: '#ffd27a' } }],
      ]));
    });
    for (const [cle, point, nom, famille] of [
      ['ceinture', plan(rayon(3.0), 6), 'Ceinture-neutre', 'ceinture'],
      ['nebuleuse', plan(rayon(5), 4), 'Nebuleuse-neutre', 'nébuleuse'],
      ['anomalie', plan(rayon(6), 9), 'Anomalie-neutre', 'anomalie'],
    ] as [string, [number, number], string, string][]) {
      it(`E-23 : un clic sur ${cle} du canevas ouvre son panneau, cadre « Illustration de ${nom}, ${famille} »`, async () => {
        const { page, ctx } = await ouvrir(s);
        await pret(page);
        await relacherContenu(page); // the click aims at the map
        const boite = await page.locator('canvas[data-ceinture]').boundingBox();
        const croquis = await page.evaluate(() => (window as Any).__carteSysteme());
        const etoile = croquis.corps.find((c: Any) => c.genre === 'etoile');
        const alpha = croquis.corps.find((c: Any) => c.cle === 'alpha');
        const echelle = Math.hypot(alpha.x - etoile.x, alpha.y - etoile.y) / rayon(1);
        await page.mouse.click(boite.x + etoile.x + point[0] * echelle, boite.y + etoile.y + point[1] * echelle);
        const cadre = page.getByRole('img', { name: `Illustration de ${nom}, ${famille}` });
        await cadre.waitFor({ timeout: 10000 });
        await page.getByRole('region', { name: 'Zone sélectionnée' }).getByRole('heading', { name: nom }).waitFor();
        assert.equal(await page.getByRole('img', { name: /^Illustration de / }).count(), 1, 'un seul cadre');
        await page.screenshot({ path: `${SHOTS}/nominal-${cle}.png` });
        await ctx.close();
      });
    }
    it('E-23 : la ligne « Zones » ouvre le même panneau, au clavier (Tab, Entrée), et le focus reste sur la ligne ; « Fermer » le ferme et rend le focus à la ligne', async () => {
      const { page, ctx } = await ouvrir(s);
      await pret(page);
      const ligne = page.getByRole('list', { name: 'Zones du système' }).getByRole('button', { name: /Nebuleuse-neutre/ });
      await ligne.focus();
      await page.keyboard.press('Enter');
      await page.getByRole('img', { name: 'Illustration de Nebuleuse-neutre, nébuleuse' }).waitFor();
      // the panel of the zone takes the place of the list (AD-cartes-rendu-4): the focus must not fall out of it
      assert.equal(await page.evaluate(() => document.activeElement !== null && document.activeElement !== document.body), true, 'le focus n’est pas perdu à l’ouverture');
      await page.getByRole('button', { name: 'Fermer' }).click();
      await page.getByRole('region', { name: 'Zone sélectionnée' }).waitFor({ state: 'detached' });
      assert.equal(await ligne.evaluate((e: Any) => e === document.activeElement), true, 'le focus revient à la ligne');
      assert.equal(await page.getByRole('img', { name: /^Illustration de / }).count(), 0);
      await ctx.close();
    });
    it('E-23 exclusion : un clic sur l’illustration n’ouvre rien (ni fenêtre, ni agrandissement) et le cadre n’est pas dans l’ordre de tabulation', async () => {
      const { page, ctx } = await ouvrir(s);
      await pret(page);
      const cadre = await ouvrirLigne(page, 'Ceinture-neutre', 'ceinture');
      await cadre.click();
      await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
      assert.equal(await page.getByRole('dialog').count(), 0, 'aucune fenêtre');
      assert.equal(await cadre.count(), 1, 'le panneau reste ouvert');
      assert.equal(await cadre.evaluate((e: Any) => e.tabIndex), -1, 'le cadre ne prend pas le focus');
      assert.equal(await cadre.getByRole('button').count(), 0);
      await ctx.close();
    });
    it('E-23 : Léa, Joueuse, voit le même cadre pour la ceinture, la nébuleuse et l’anomalie', async () => {
      const { page, ctx } = await ouvrir(s, 1280, 800, 'Léa');
      await pret(page);
      await ouvrirLigne(page, 'Ceinture-neutre', 'ceinture');
      await ouvrirLigne(page, 'Nebuleuse-neutre', 'nébuleuse');
      const cadre = await ouvrirLigne(page, 'Anomalie-neutre', 'anomalie');
      assert.equal(await page.getByRole('img', { name: /^Illustration de / }).count(), 1);
      await page.screenshot({ path: `${SHOTS}/lea-anomalie.png` });
      assert.equal(await cadre.count(), 1);
      await ctx.close();
    });
  });

  describe('bords de la famille', () => {
    it('E-23 : un nuage sans voile ni lentille est une nébuleuse, teintée par la brume neutre #8899aa (bleu > vert > rouge au-dessus du ciel)', async () => {
      const s = systeme([['brume', 'nuage', 'Brume-nue', { orbite: 5, heure: 4 }]]);
      const { page, ctx } = await ouvrir(s);
      await pret(page);
      const cadre = await ouvrirLigne(page, 'Brume-nue', 'nébuleuse');
      const e = ecart(await teinte(page, cadre));
      assert.ok(e.r > 0.5, `le voile éclaire le cadre (rouge ${e.r})`);
      assert.ok(e.b > e.g && e.g > e.r, `teinte #8899aa : b > g > r (${JSON.stringify(e)})`);
      await ctx.close();
    });
    it('E-23 : un anneau qui porte une lentille (format invalide) se lit comme une ceinture', async () => {
      const s = systeme([['anneau-lentille', 'anneau', 'Anneau-lentille', { de: 2.6, a: 3.4, lentille: { force: 1, couleur: '#ffffff' } }]]);
      const { page, ctx } = await ouvrir(s);
      await pret(page);
      await ouvrirLigne(page, 'Anneau-lentille', 'ceinture');
      assert.equal(await page.getByRole('img', { name: /anomalie|nébuleuse/ }).count(), 0);
      await ctx.close();
    });
    it('E-23 : un nuage qui porte voile ET lentille est une anomalie', async () => {
      const s = systeme([['double', 'nuage', 'Double-reglage', { orbite: 5, heure: 4, voile: { couleur: '#5a6cff', force: 0.4 }, lentille: { force: 1, couleur: '#ffd27a' } }]]);
      const { page, ctx } = await ouvrir(s);
      await pret(page);
      await ouvrirLigne(page, 'Double-reglage', 'anomalie');
      await ctx.close();
    });
  });

  describe('réglages d’illustration : valeurs mesurées sur le dessin', () => {
    it('B-119 voile : une force plus grande teinte davantage la brume (0,2 < 0,5 < 0,9), et sans force le défaut 0,5 est dessiné', async () => {
      const s = systeme([['neb', 'nuage', 'Neb-force', { orbite: 5, heure: 4, voile: { couleur: '#5a6cff', force: 0.2 } }]]);
      const { page, ctx } = await ouvrir(s);
      const mesure = async (par: unknown) => {
        reglerParametres(s.id, 'neb', par);
        await page.goto(`/univers/${univers}/outils/swn/galaxie/${gid}/interieur/${s.q}/${s.r}`);
        await pret(page);
        const cadre = await ouvrirLigne(page, 'Neb-force', 'nébuleuse');
        const t = await teinte(page, cadre);
        await cadre.screenshot({ path: `${SHOTS}/voile-${JSON.stringify(par).length}-${Date.now()}.png` });
        return t;
      };
      const faible = clair(await mesure({ orbite: 5, heure: 4, voile: { couleur: '#5a6cff', force: 0.2 } }));
      const moyenne = clair(await mesure({ orbite: 5, heure: 4, voile: { couleur: '#5a6cff', force: 0.5 } }));
      const forte = clair(await mesure({ orbite: 5, heure: 4, voile: { couleur: '#5a6cff', force: 0.9 } }));
      const defaut = clair(await mesure({ orbite: 5, heure: 4, voile: { couleur: '#5a6cff' } }));
      assert.ok(faible > 0, 'même faible, le voile teinte');
      // carte-allure: the gas of the engine's photograph brightens with the veil, less sharply than the former flat tint
      assert.ok(moyenne > faible * 1.05, `0,5 teinte plus que 0,2 (${moyenne} contre ${faible})`);
      assert.ok(forte > moyenne * 1.05, `0,9 teinte plus que 0,5 (${forte} contre ${moyenne})`);
      assert.ok(Math.abs(defaut - moyenne) < 0.01, `force absente = défaut 0,5 (${defaut} contre ${moyenne})`);
      await ctx.close();
    });
    it('B-119 voile : une autre couleur change la teinte (bleu #5a6cff : b > r ; rouge #ff6c5a : r > b), à force égale', async () => {
      const s = systeme([['neb', 'nuage', 'Neb-teinte', { orbite: 5, heure: 4, voile: { couleur: '#5a6cff', force: 0.6 } }]]);
      const { page, ctx } = await ouvrir(s);
      const mesure = async (couleur: string) => {
        reglerParametres(s.id, 'neb', { orbite: 5, heure: 4, voile: { couleur, force: 0.6 } });
        await page.goto(`/univers/${univers}/outils/swn/galaxie/${gid}/interieur/${s.q}/${s.r}`);
        await pret(page);
        const t = await teinte(page, await ouvrirLigne(page, 'Neb-teinte', 'nébuleuse'));
        return t.gaz; // carte-allure: the hue is read on the gas itself (raw pixels: the photograph is opaque, no ground to subtract); its white stars would level the channels
      };
      const bleu = await mesure('#5a6cff');
      const rouge = await mesure('#ff6c5a');
      assert.ok(bleu.b > bleu.r * 1.5, `voile bleu : b > r (${JSON.stringify(bleu)})`);
      // carte-allure: the engine's gas keeps a cool floor of its own, so a red veil is judged against the blue one: its red-to-blue ratio is much higher
      assert.ok(rouge.r > rouge.b, `voile rouge : r > b (${JSON.stringify(rouge)})`);
      assert.ok(rouge.r / rouge.b > (bleu.r / bleu.b) * 2, `voile rouge bien plus rouge que le bleu (${JSON.stringify([rouge, bleu])})`);
      await ctx.close();
    });
    it('B-119 lentille : une force plus grande élargit l’anneau autour du centre sombre (0,3 → 0,9 → 1,6 : le rayon croît), et sans force le défaut 1 est dessiné', async () => {
      const s = systeme([['ano', 'nuage', 'Ano-force', { orbite: 5, heure: 4, lentille: { force: 0.3, couleur: '#ffd27a' } }]]);
      const { page, ctx } = await ouvrir(s);
      const mesure = async (force: number | undefined) => {
        reglerParametres(s.id, 'ano', { orbite: 5, heure: 4, lentille: force === undefined ? { couleur: '#ffd27a' } : { force, couleur: '#ffd27a' } });
        await page.goto(`/univers/${univers}/outils/swn/galaxie/${gid}/interieur/${s.q}/${s.r}`);
        await pret(page);
        const cadre = await ouvrirLigne(page, 'Ano-force', 'anomalie');
        await cadre.screenshot({ path: `${SHOTS}/lentille-${force ?? 'defaut'}.png` });
        return anneau(cadre);
      };
      const f03 = await mesure(0.3);
      const f09 = await mesure(0.9);
      const f16 = await mesure(1.6);
      const defaut = await mesure(undefined);
      const f1 = await mesure(1);
      assert.ok(f03.rayon > 0.01, `un anneau est dessiné (${f03.rayon})`);
      assert.ok(f09.rayon > f03.rayon * 1.5, `0,9 élargit l’anneau de 0,3 (${f09.rayon} contre ${f03.rayon})`);
      assert.ok(f16.rayon > f09.rayon * 1.3, `1,6 l’élargit encore (${f16.rayon} contre ${f09.rayon})`);
      assert.ok(Math.abs(defaut.rayon - f1.rayon) < 1e-6 && defaut.somme === f1.somme, 'force absente = défaut 1');
      await ctx.close();
    });
    it('B-119 lentille : sa couleur change la teinte du bord (le canal de la couleur du bord monte : rouge, vert, bleu), l’anneau ne bouge pas', async () => {
      const s = systeme([['ano', 'nuage', 'Ano-couleur', { orbite: 5, heure: 4, lentille: { force: 1, couleur: '#ff0000' } }]]);
      const { page, ctx } = await ouvrir(s);
      const mesure = async (couleur: string) => {
        reglerParametres(s.id, 'ano', { orbite: 5, heure: 4, lentille: { force: 1, couleur } });
        await page.goto(`/univers/${univers}/outils/swn/galaxie/${gid}/interieur/${s.q}/${s.r}`);
        await pret(page);
        return anneau(await ouvrirLigne(page, 'Ano-couleur', 'anomalie'));
      };
      const rouge = await mesure('#ff0000');
      const vert = await mesure('#00ff00');
      const bleu = await mesure('#0000ff');
      // Only the edge changes: the ring is where it was, and the channel of the lens colour is what rises on it.
      const tous = JSON.stringify([rouge, vert, bleu]);
      assert.ok(rouge.r > vert.r + 10 && rouge.r > bleu.r + 10, `bord rouge : le rouge monte (${tous})`);
      assert.ok(vert.g > rouge.g + 10 && vert.g > bleu.g + 10, `bord vert : le vert monte (${tous})`);
      assert.ok(bleu.b > rouge.b + 10 && bleu.b > vert.b + 10, `bord bleu : le bleu monte (${tous})`);
      assert.ok(Math.abs(rouge.rayon - vert.rayon) < 0.01 && Math.abs(rouge.rayon - bleu.rayon) < 0.01, 'la couleur ne déplace pas l’anneau');
      await ctx.close();
    });
    it('B-119 : une même formation donne le même dessin à chaque ouverture (même graine)', async () => {
      const s = systeme([['ano', 'nuage', 'Ano-graine', { orbite: 5, heure: 4, lentille: { force: 1, couleur: '#7fd6ff' } }]]);
      const { page, ctx } = await ouvrir(s);
      await pret(page);
      const a = await anneau(await ouvrirLigne(page, 'Ano-graine', 'anomalie'));
      await page.reload();
      await pret(page);
      const b = await anneau(await ouvrirLigne(page, 'Ano-graine', 'anomalie'));
      assert.ok(a.somme === b.somme, 'la même photographie, pixel pour pixel');
      await ctx.close();
    });
  });

  describe('états de la matrice', () => {
    it('E-23 nom de 80 caractères, 390 px : le titre passe à la ligne en entier, le cadre garde son 4/3, la page ne déborde pas', async () => {
      assert.equal([...LONG].length, 80);
      const s = systeme([['long', 'nuage', LONG, { orbite: 5, heure: 4, voile: { couleur: '#5a6cff', force: 0.4 } }]]);
      const { page, ctx } = await ouvrir(s, 390, 844);
      await pret(page);
      const cadre = await ouvrirLigne(page, LONG, 'nébuleuse');
      const panneau = page.getByRole('region', { name: 'Zone sélectionnée' });
      assert.equal(await panneau.getByRole('heading', { name: LONG }).count(), 1, 'le nom entier dans le titre');
      const b = (await cadre.boundingBox())!;
      assert.ok(Math.abs(b.width / b.height - 4 / 3) < 0.03, `4/3 (${b.width} × ${b.height})`);
      const p = (await panneau.boundingBox())!;
      assert.ok(b.width <= p.width + 1, 'le cadre tient dans la largeur du panneau');
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, 'aucun défilement horizontal');
      // carte-allure: window-only captures — over the map (canvas sky, blurred controls, a map as high as the window) a full-page capture, which grows the window, never settles; the captures assert nothing
      await page.screenshot({ path: `${SHOTS}/nom-long-390.png`, fullPage: false });
      await ctx.close();
    });
    it('E-23 formation sans texte ni fiche liée : le panneau montre l’illustration et les faits, sans bloc vide', async () => {
      const s = systeme([['nue', 'anneau', 'Ceinture-nue', { de: 2.6, a: 3.4 }]]);
      const { page, ctx } = await ouvrir(s);
      await pret(page);
      await ouvrirLigne(page, 'Ceinture-nue', 'ceinture');
      const panneau = page.getByRole('region', { name: 'Zone sélectionnée' });
      assert.equal(await panneau.getByRole('heading', { name: 'Ceinture-nue' }).count(), 1);
      const vides = await panneau.evaluate((p: Any) => [...p.querySelectorAll('p, div, section, li')].filter((e: Any) => e.children.length === 0 && e.textContent.trim() === '' && !e.classList.contains('cs-illustration')).length);
      assert.equal(vides, 0, 'aucun bloc de texte vide');
      await ctx.close();
    });
    it('E-23 Léa, système secret : « Page introuvable. », sans trace de ses formations', async () => {
      const s = systeme([['cachee', 'nuage', 'Brume-cachee', { orbite: 5, heure: 4 }]], 1);
      const { page, ctx } = await ouvrir(s, 1280, 800, 'Léa');
      await page.getByRole('heading', { name: 'Page introuvable.' }).waitFor();
      assert.equal(await page.getByText('Brume-cachee').count(), 0);
      assert.equal(await page.getByRole('img', { name: /^Illustration de / }).count(), 0);
      await ctx.close();
    });
  });
});
