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
    await page.getByRole('heading', { name: /^Corps \(\d+\)$/ }).waitFor();
    await page.waitForFunction(() => (window as Any).__carteSysteme?.()?.pret === true, undefined, { timeout: 30000 });
  };
  /** Opens the panel through the row of the « Zones » list, and returns the frame of the illustration. */
  const ouvrirLigne = async (page: Any, nom: string, famille: string) => {
    await page.getByRole('list', { name: 'Zones du système' }).getByRole('button', { name: new RegExp(nom) }).click();
    const cadre = page.getByRole('img', { name: `Illustration de ${nom}, ${famille}` });
    await cadre.waitFor({ timeout: 10000 });
    return cadre;
  };
  /** Mean colour of the pixels of the frame as the browser painted them, and the ground colour (the sky) it is drawn on. */
  const teinte = async (page: Any, cadre: Any) => {
    const png = (await cadre.screenshot()) as Buffer;
    const sol = (await cadre.evaluate((e: Any) => getComputedStyle(e).backgroundColor)) as string;
    return page.evaluate(async ([b64, sol]: [string, string]) => {
      const img = new Image();
      img.src = `data:image/png;base64,${b64}`;
      await img.decode();
      const cv = document.createElement('canvas');
      cv.width = img.width; cv.height = img.height;
      const cx = cv.getContext('2d')!;
      cx.drawImage(img, 0, 0);
      const d = cx.getImageData(0, 0, cv.width, cv.height).data;
      const n = d.length / 4;
      let r = 0, g = 0, b = 0;
      for (let i = 0; i < d.length; i += 4) { r += d[i]!; g += d[i + 1]!; b += d[i + 2]!; }
      return { r: r / n, g: g / n, b: b / n, fond: (sol.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number) };
    }, [png.toString('base64'), sol] as [string, string]);
  };
  /** The small drawn stars of the frame (the circles of the svg under 3 units of radius): their drawn positions. */
  const etoiles = (cadre: Any): Promise<{ x: number; y: number }[]> =>
    cadre.evaluate((e: Any) => [...e.querySelectorAll('circle')].filter((c: Any) => Number(c.getAttribute('r')) < 3 && c.getAttribute('fill') === '#ffffff')
      .map((c: Any) => ({ x: Number(c.getAttribute('cx')), y: Number(c.getAttribute('cy')) })));
  const deplacement = (a: { x: number; y: number }[], b: { x: number; y: number }[]) => {
    assert.equal(a.length, b.length, 'même nombre d’étoiles dessinées');
    return a.reduce((s, p, i) => s + Math.hypot(p.x - b[i]!.x, p.y - b[i]!.y), 0) / a.length;
  };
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
      assert.equal(await ligne.evaluate((e: Any) => e === document.activeElement), true, 'le focus reste sur la ligne à l’ouverture');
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
      assert.ok(moyenne > faible * 1.2, `0,5 teinte plus que 0,2 (${moyenne} contre ${faible})`);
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
        return ecart(await teinte(page, await ouvrirLigne(page, 'Neb-teinte', 'nébuleuse')));
      };
      const bleu = await mesure('#5a6cff');
      const rouge = await mesure('#ff6c5a');
      assert.ok(bleu.b > bleu.r * 1.5, `voile bleu : b > r (${JSON.stringify(bleu)})`);
      assert.ok(rouge.r > rouge.b * 1.5, `voile rouge : r > b (${JSON.stringify(rouge)})`);
      await ctx.close();
    });
    it('B-119 lentille : une force plus grande déplace davantage les étoiles de fond (0,3 → 0,9 → 1,6 : le déplacement croît), et sans force le défaut 1 est dessiné', async () => {
      const s = systeme([['ano', 'nuage', 'Ano-force', { orbite: 5, heure: 4, lentille: { force: 0.3, couleur: '#ffd27a' } }]]);
      const { page, ctx } = await ouvrir(s);
      const mesure = async (force: number | undefined) => {
        reglerParametres(s.id, 'ano', { orbite: 5, heure: 4, lentille: force === undefined ? { couleur: '#ffd27a' } : { force, couleur: '#ffd27a' } });
        await page.goto(`/univers/${univers}/outils/swn/galaxie/${gid}/interieur/${s.q}/${s.r}`);
        await pret(page);
        const cadre = await ouvrirLigne(page, 'Ano-force', 'anomalie');
        await cadre.screenshot({ path: `${SHOTS}/lentille-${force ?? 'defaut'}.png` });
        return etoiles(cadre);
      };
      const f03 = await mesure(0.3);
      const f09 = await mesure(0.9);
      const f16 = await mesure(1.6);
      const defaut = await mesure(undefined);
      const f1 = await mesure(1);
      assert.ok(f03.length >= 10, `des étoiles de fond sont dessinées (${f03.length})`);
      const d1 = deplacement(f03, f09);
      const d2 = deplacement(f03, f16);
      assert.ok(d1 > 0.05, `0,3 → 0,9 déplace les étoiles (${d1})`);
      assert.ok(d2 > d1 * 1.2, `0,3 → 1,6 déplace davantage que 0,3 → 0,9 (${d2} contre ${d1})`);
      assert.ok(deplacement(defaut, f1) < 1e-6, 'force absente = défaut 1');
      await ctx.close();
    });
    it('B-119 lentille : sa couleur change la teinte du bord (le canal de la couleur du bord monte : rouge, vert, bleu), les étoiles ne bougent pas', async () => {
      const s = systeme([['ano', 'nuage', 'Ano-couleur', { orbite: 5, heure: 4, lentille: { force: 1, couleur: '#ff0000' } }]]);
      const { page, ctx } = await ouvrir(s);
      const mesure = async (couleur: string) => {
        reglerParametres(s.id, 'ano', { orbite: 5, heure: 4, lentille: { force: 1, couleur } });
        await page.goto(`/univers/${univers}/outils/swn/galaxie/${gid}/interieur/${s.q}/${s.r}`);
        await pret(page);
        const cadre = await ouvrirLigne(page, 'Ano-couleur', 'anomalie');
        return { e: ecart(await teinte(page, cadre)), etoiles: await etoiles(cadre) };
      };
      const rouge = await mesure('#ff0000');
      const vert = await mesure('#00ff00');
      const bleu = await mesure('#0000ff');
      // The stars and the rest are the same in the three drawings: only the edge changes, so the channel of the lens colour is what rises.
      assert.ok(rouge.e.r > vert.e.r + 1 && rouge.e.r > bleu.e.r + 1, `bord rouge : le rouge monte (${JSON.stringify([rouge.e, vert.e, bleu.e])})`);
      assert.ok(vert.e.g > rouge.e.g + 1 && vert.e.g > bleu.e.g + 1, `bord vert : le vert monte (${JSON.stringify([rouge.e, vert.e, bleu.e])})`);
      assert.ok(bleu.e.b > rouge.e.b + 1 && bleu.e.b > vert.e.b + 1, `bord bleu : le bleu monte (${JSON.stringify([rouge.e, vert.e, bleu.e])})`);
      assert.ok(deplacement(rouge.etoiles, vert.etoiles) < 1e-6, 'la couleur ne déplace pas les étoiles');
      await ctx.close();
    });
    it('B-119 : une même formation donne le même dessin à chaque ouverture (même graine)', async () => {
      const s = systeme([['ano', 'nuage', 'Ano-graine', { orbite: 5, heure: 4, lentille: { force: 1, couleur: '#7fd6ff' } }]]);
      const { page, ctx } = await ouvrir(s);
      await pret(page);
      const a = await etoiles(await ouvrirLigne(page, 'Ano-graine', 'anomalie'));
      await page.reload();
      await pret(page);
      const b = await etoiles(await ouvrirLigne(page, 'Ano-graine', 'anomalie'));
      assert.ok(deplacement(a, b) < 1e-6);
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
      await page.screenshot({ path: `${SHOTS}/nom-long-390.png`, fullPage: true });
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
