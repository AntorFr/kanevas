// ecrans: outil, historique
// Review of kanevas-personnages-equiper-ecran (E-45 « Équipement »), written from the fiche's exit criterion and
// docs/systemes/outils/personnages-equiper.md. The effects (debit, refusals, journal, guards) are proved at the module and at
// the route; here, what the person sees. Every character is placed by the test, the seed's two stay for the other files.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { openDb } from '../db/db.js';
import { launch, skipBrowser, startServer, type Any, type Server } from './harnais.test.ts';

const CAPTURES = process.env.CAPTURES_EQUIPER;

describe('E-45, l’onglet Équipement', { skip: skipBrowser, timeout: 600000 }, () => {
  let srv: Server;
  let browser: Any;
  let univers = 0;
  let marta = 0;
  let orlan = 0;
  let n = 0;
  const fichier = join(mkdtempSync(join(tmpdir(), 'kanevas-equiper-')), 'k.db');
  const page45 = (id: number) => `/univers/${univers}/outils/swn/personnages/${id}`;
  const API = (id: number) => `/api/univers/${univers}/outils/swn/personnages/${id}`;

  const base = <T>(f: (db: Any) => T): T => {
    const db = openDb(fichier);
    try { return f(db); } finally { db.close(); }
  };
  /** A copy of Marta's, linked to Léa: her history, changed by `change`, with these credits. */
  const poser = (change: (h: Any) => void = () => {}, credits = 10, nom = `Essai ${++n}`) => base((db) => {
    const l = db.prepare('SELECT histoire FROM swn_personnages WHERE id = ?').get(marta) as Any;
    const h = JSON.parse(l.histoire);
    h.identite = { nom };
    change(h);
    const lea = (db.prepare("SELECT id FROM comptes WHERE username = 'lea'").get() as Any).id;
    return Number(db.prepare(`INSERT INTO swn_personnages
      (univers_id, cle, compte_id, histoire, etat_jeu, xp, credits, version_reglages, version_catalogue, resultat)
      SELECT univers_id, ?, ?, ?, '{}', xp, ?, version_reglages, version_catalogue, resultat FROM swn_personnages WHERE id = ?`)
      .run(`equiper-${++n}`, lea, JSON.stringify(h), credits, marta).lastInsertRowid);
  });

  const ouvre = async (qui: string, id: number, options: Any = {}, onglet = true) => {
    const ctx = await browser.newContext({ baseURL: srv.base, viewport: { width: 1280, height: 900 }, ...options });
    const page = await ctx.newPage();
    page.setDefaultTimeout(15000);
    const ecritures: string[] = [];
    page.on('request', (r: Any) => { if (r.method() !== 'GET' && r.url().includes('/outils/swn/personnages/')) ecritures.push(`${r.method()} ${r.postData()}`); });
    await page.goto('/connexion-bouchon');
    await page.getByRole('button', { name: new RegExp(`^Se connecter en tant que ${qui}$`, 'i') }).click();
    await page.waitForURL((u: Any) => !u.pathname.startsWith('/connexion'));
    await page.goto(page45(id));
    await page.getByRole('heading', { level: 1 }).waitFor();
    if (onglet) await page.getByRole('tab', { name: 'Équipement' }).click();
    return { page, ctx, ecritures };
  };

  const bouton = (page: Any, nom: string | RegExp) => page.getByRole('button', { name: nom, exact: typeof nom === 'string' });
  const inventaire = (page: Any) => page.getByRole('list', { name: 'Équipement', exact: true });
  const catalogue = (page: Any) => page.getByRole('list', { name: 'Catalogue', exact: true });
  const ligne = (page: Any, nom: string) => inventaire(page).getByRole('listitem').filter({ has: page.getByRole('radiogroup', { name: `État : ${nom}`, exact: true }) });
  const offre = (page: Any, nom: string) => catalogue(page).getByRole('listitem').filter({ has: page.getByRole('button', { name: `Aide : ${nom}`, exact: true }) });
  const credits = (page: Any, n: string) => bouton(page, `Crédits : ${n}, modifier`);
  const onglet = (page: Any, nom: string) => page.getByRole('tab', { name: nom }).click();
  const arme = (page: Any, nom: string) => page.getByRole('listitem').filter({ has: page.locator('button.nom-jet').getByText(nom, { exact: true }) });
  /** The answer of the next write of this kind, armed before the gesture. */
  const ecrit = (page: Any, fin: 'actions' | 'jeu') => page.waitForResponse((r: Any) => r.request().method() !== 'GET' && new URL(r.url()).pathname.endsWith(`/${fin}`));
  const geste = async (page: Any, fin: 'actions' | 'jeu', faire: () => Promise<unknown>) => {
    const reponse = ecrit(page, fin);
    await faire();
    assert.equal((await reponse).status(), 200);
  };
  const capture = async (page: Any, nom: string) => {
    if (!CAPTURES) return;
    mkdirSync(CAPTURES, { recursive: true });
    await page.screenshot({ path: join(CAPTURES, `${nom}.png`), fullPage: true });
  };
  before(async () => {
    srv = await startServer({ KANEVAS_SANS_SEMIS: '', DB_PATH: fichier });
    browser = await launch();
    base((db) => {
      univers = (db.prepare('SELECT id FROM univers WHERE nom = ?').get("Éneria d'essai") as Any).id;
      marta = (db.prepare("SELECT id FROM swn_personnages WHERE cle = 'marta-venn'").get() as Any).id;
      orlan = (db.prepare("SELECT id FROM swn_personnages WHERE cle = 'orlan-pike'").get() as Any).id;
    });
  }, { timeout: 120000 });
  after(async () => { await browser?.close(); srv?.stop(); });

  it('Léa achète la carabine, la voit rangée, la prépare et la lance ; à 50 crédits « Acheter » est inerte, « Ajouter gratuit » marche', async () => {
    const id = poser();
    const mira = await ouvre('Mira', id, {}, false);
    const version = (await (await mira.page.request.get(API(id))).json()).version;
    assert.equal((await mira.page.request.post(`${API(id)}/actions`, { data: { action: { geste: 'changer_credits', credits: 350 }, version } })).status(), 200);
    await mira.ctx.close();

    const { page, ctx } = await ouvre('Léa', id);
    await credits(page, '350').waitFor();
    await page.getByRole('searchbox', { name: 'Chercher dans le catalogue' }).fill('CARA');
    await offre(page, "Carabine d'essai").waitFor();
    assert.equal(await catalogue(page).getByRole('listitem').count(), 1);
    await offre(page, "Carabine d'essai").getByText('arme · 300 cr').waitFor();
    await geste(page, 'actions', () => bouton(page, "Acheter · 300, Carabine d'essai").click());

    await credits(page, '50').waitFor();
    await page.getByText('crédits 50', { exact: true }).waitFor();
    await page.getByText("Ajouté : Carabine d'essai, rangé.").waitFor();
    const carabine = ligne(page, "Carabine d'essai");
    await carabine.getByText('rangé : plus de place prête (6 / 7)').waitFor();
    assert.ok((await inventaire(page).getByRole('listitem').last().innerText()).includes("Carabine d'essai"), 'the new line is the last');
    assert.equal(await bouton(page, "Acheter · 300, Carabine d'essai").isDisabled(), true);
    await offre(page, "Carabine d'essai").getByText('il vous manque 250 crédits', { exact: true }).waitFor();

    await onglet(page, 'Fiche');
    await arme(page, "Carabine d'essai").getByText(/rangé/).waitFor();
    await onglet(page, 'Équipement');
    await geste(page, 'jeu', () => carabine.getByRole('radio', { name: 'prêt', exact: true }).click());
    await page.getByText('Prêt 8 / 7').waitFor();
    await page.getByText('légèrement encombré : 7 m par round au lieu de 10').waitFor();
    assert.equal(await page.getByText('rangé : plus de place prête').count(), 0);
    await onglet(page, 'Fiche');
    await arme(page, "Carabine d'essai").waitFor();
    assert.equal(await arme(page, "Carabine d'essai").getByText(/rangé/).count(), 0);
    await page.locator('button.nom-jet').getByText("Carabine d'essai", { exact: true }).click();
    await page.getByRole('button', { name: /Derniers jets \(1\)/ }).waitFor();

    // Left aboard, it leaves the weapons.
    await onglet(page, 'Équipement');
    await geste(page, 'jeu', () => carabine.getByRole('radio', { name: 'à bord', exact: true }).click());
    await onglet(page, 'Fiche');
    await arme(page, "Pistolet d'essai").waitFor();
    assert.equal(await arme(page, "Carabine d'essai").count(), 0);

    await onglet(page, 'Équipement');
    await page.getByRole('searchbox', { name: 'Chercher dans le catalogue' }).fill('cara');
    await geste(page, 'actions', () => bouton(page, "Ajouter gratuit, Carabine d'essai").click());
    await ligne(page, "Carabine d'essai").nth(1).waitFor();
    await credits(page, '50').waitFor();

    await page.getByRole('searchbox', { name: 'Chercher dans le catalogue' }).fill('zzz');
    await page.getByText('Aucun objet ne correspond.').waitFor();
    await page.getByRole('searchbox', { name: 'Chercher dans le catalogue' }).fill('');
    await page.getByRole('radio', { name: 'Armures', exact: true }).check({ force: true });
    await offre(page, "Targe d'essai").waitFor();
    assert.equal(await offre(page, "Carabine d'essai").count(), 0);
    assert.equal(await catalogue(page).getByText("Visée d'essai").count(), 0, 'a mod is not offered');
    await ctx.close();
  });

  it('quantité saisie, nom changé puis vidé, mod coché puis décoché, targe retirée : chacun visible et dit au « Journal » ; Mira lit l’achat en E-24', async () => {
    const id = poser(undefined, 300, 'Essai journal');
    base((db) => db.prepare("UPDATE swn_catalogue_equipement SET description = 'Une arme de poing inventée.' WHERE univers_id = ? AND cle = 'pistolet-d-essai'").run(univers));
    const { page, ctx, ecritures } = await ouvre('Léa', id);
    const quantite = page.getByRole('textbox', { name: "Quantité : Grenade d'essai" });
    await quantite.fill('0');
    await quantite.press('Enter');
    await page.getByText('Entre 1 et 999.').waitFor();
    assert.equal(await quantite.inputValue(), '3');
    await quantite.fill('8');
    await quantite.press('Escape');
    assert.equal(await quantite.inputValue(), '3');
    assert.deepEqual(ecritures, []);
    await quantite.fill('6');
    await geste(page, 'actions', () => quantite.press('Enter'));
    assert.equal(await quantite.inputValue(), '6');
    assert.equal(await bouton(page, "Diminuer la quantité : Pistolet d'essai").isDisabled(), true);

    await bouton(inventaire(page), "Aide : Pistolet d'essai").click();
    const nom = page.getByRole('textbox', { name: 'Nom sur la fiche' });
    assert.equal(await nom.getAttribute('placeholder'), "Pistolet d'essai");
    assert.equal(await nom.getAttribute('maxlength'), '80');
    await ligne(page, "Pistolet d'essai").getByText('Une arme de poing inventée.').waitFor();
    assert.equal(await page.getByRole('checkbox', { name: /Doublure d'essai/ }).count(), 0);
    await nom.fill('Brouillon');
    await nom.press('Escape');
    assert.equal(await nom.inputValue(), '');
    await nom.fill('Vieux compagnon');
    await geste(page, 'actions', () => nom.press('Enter'));
    await ligne(page, 'Vieux compagnon').waitFor();
    await onglet(page, 'Fiche');
    await arme(page, 'Vieux compagnon').waitFor();
    await onglet(page, 'Équipement');
    await bouton(inventaire(page), 'Aide : Vieux compagnon').click();
    const visee = page.getByRole('checkbox', { name: /Visée d'essai/ });
    await geste(page, 'actions', () => visee.click());
    await ligne(page, 'Vieux compagnon').getByText('1 mod', { exact: true }).waitFor();
    assert.equal(await visee.isChecked(), true);
    await credits(page, '300').waitFor();
    await geste(page, 'actions', () => visee.click());
    await ligne(page, 'Vieux compagnon').getByText('1 mod', { exact: true }).waitFor({ state: 'detached' });
    await nom.fill('');
    await geste(page, 'actions', () => nom.press('Enter'));
    await ligne(page, "Pistolet d'essai").waitFor();

    await bouton(page, "Retirer Targe d'essai").click();
    const boite = page.getByRole('alertdialog');
    await boite.getByText("Retirer Targe d'essai de la fiche ? Les crédits ne sont pas rendus.").waitFor();
    const avant = ecritures.length;
    await boite.getByRole('button', { name: 'Garder' }).click();
    await boite.waitFor({ state: 'detached' });
    assert.equal(ecritures.length, avant);
    await ligne(page, "Targe d'essai").waitFor();
    await bouton(page, "Retirer Targe d'essai").click();
    await geste(page, 'actions', () => boite.getByRole('button', { name: 'Retirer', exact: true }).click());
    await ligne(page, "Targe d'essai").waitFor({ state: 'detached' });

    await page.getByRole('searchbox', { name: 'Chercher dans le catalogue' }).fill('lame');
    await geste(page, 'actions', () => bouton(page, "Acheter · 50, Lame d'essai").click());

    await onglet(page, 'Journal');
    for (const mots of [
      "Quantité : Grenade d'essai 3 → 6", "Objet renommé : Pistolet d'essai → Vieux compagnon", "Mod installé : Visée d'essai sur Vieux compagnon",
      "Mod retiré : Visée d'essai", "Objet retiré : Targe d'essai", "Objet acheté : Lame d'essai (−50 cr)",
    ]) await page.getByText(mots).first().waitFor();
    await ctx.close();

    const mira = await ouvre('Mira', id, {}, false);
    await mira.page.goto(`/univers/${univers}/historique`);
    await mira.page.getByText('Objet ajouté').first().click();
    await mira.page.getByText("Objet acheté : Lame d'essai (−50 cr)").waitFor();
    await mira.ctx.close();
  });

  it('les crédits d’Orlan : Mira tape, Échap n’écrit rien, une saisie hors bornes dit ses bornes, quitter le champ enregistre', async () => {
    const { page, ctx, ecritures } = await ouvre('Mira', orlan);
    const champ = page.getByRole('textbox', { name: 'Crédits' });
    await credits(page, '10').click();
    await champ.fill('999');
    await champ.press('Escape');
    await credits(page, '10').waitFor();
    for (const faux of ['10000001', 'abc']) {
      await credits(page, '10').click();
      await champ.fill(faux);
      await champ.press('Enter');
      await page.getByText('Entre 0 et 10 000 000.').waitFor();
      await champ.press('Escape');
    }
    assert.deepEqual(ecritures, []);
    await credits(page, '10').click();
    await champ.fill('350');
    await geste(page, 'actions', () => page.getByRole('heading', { level: 1 }).click());
    await credits(page, '350').waitFor();
    await page.getByText('crédits 350', { exact: true }).waitFor();
    await onglet(page, 'Journal');
    await page.getByText('Crédits : 10 → 350').waitFor();
    await ctx.close();
  });

  it('objet disparu et mod disparu tenus par la ligne : dits, sans autre contrôle que le retrait ; le mod décoché quitte la liste', async () => {
    const id = poser((h) => {
      h.equipement = [{ ligne: 1, id: 'pistolet-d-essai', mods: ['mod-envole'] }, { ligne: 2, id: 'objet-envole' }];
      h.ligne_suivante = 3;
    });
    const { page, ctx } = await ouvre('Léa', id);
    const parti = inventaire(page).getByRole('listitem').filter({ hasText: "Cet objet n'est plus au catalogue." });
    await parti.getByText('objet-envole').waitFor();
    assert.equal(await parti.getByRole('radio').count(), 0);
    assert.equal(await parti.getByRole('textbox').count(), 0);
    await bouton(inventaire(page), "Aide : Pistolet d'essai").click();
    await page.getByText("Ce mod n'est plus au catalogue.").waitFor();
    const mod = page.getByRole('checkbox', { name: /mod-envole/ });
    assert.equal(await mod.isChecked(), true);
    await geste(page, 'actions', () => mod.click());
    await mod.waitFor({ state: 'detached' });
    await bouton(page, 'Retirer objet-envole').click();
    await geste(page, 'actions', () => page.getByRole('alertdialog').getByRole('button', { name: 'Retirer', exact: true }).click());
    await parti.waitFor({ state: 'detached' });
    await ctx.close();
  });

  it('mod et objet masqués : Léa garde la ligne et le mod coché sans prix, ne les voit pas au catalogue ; décoché, le mod quitte la liste', async () => {
    const id = poser((h) => {
      h.equipement = [{ ligne: 1, id: 'pistolet-d-essai', mods: ['visee-d-essai'] }];
      h.ligne_suivante = 2;
    });
    const masquer = (v: number) => base((db) => db.prepare("UPDATE swn_catalogue_equipement SET masque = ? WHERE univers_id = ? AND cle IN ('visee-d-essai', 'pistolet-d-essai')").run(v, univers));
    masquer(1);
    try {
      const { page, ctx } = await ouvre('Léa', id);
      await catalogue(page).getByRole('listitem').first().waitFor();
      assert.equal(await offre(page, "Pistolet d'essai").count(), 0);
      await bouton(inventaire(page), "Aide : Pistolet d'essai").click();
      const mod = page.getByRole('checkbox', { name: /Visée d'essai/ });
      assert.equal(await mod.isChecked(), true);
      await page.getByText('+1 au toucher', { exact: true }).waitFor();
      assert.equal(await page.getByText('400 cr').count(), 0);
      await geste(page, 'actions', () => mod.click());
      await mod.waitFor({ state: 'detached' });
      await ligne(page, "Pistolet d'essai").waitFor();
      await ctx.close();
      const mira = await ouvre('Mira', id);
      await offre(mira.page, "Pistolet d'essai").waitFor();
      await mira.ctx.close();
    } finally {
      masquer(0);
    }
  });

  it('sac trop lourd, puis inventaire vide, puis 200 lignes au nom de 80 caractères', async () => {
    const lourd = poser((h) => { h.equipement = [{ ligne: 1, id: 'cuirasse-d-essai', qte: 20 }]; h.ligne_suivante = 2; });
    const { page, ctx } = await ouvre('Léa', lourd, { viewport: { width: 834, height: 900 } });
    await page.getByText('trop chargé : retirez un objet ou laissez-le à bord').waitFor();
    await geste(page, 'actions', () => bouton(page, 'Ajouter gratuit, Besace').click());
    await ligne(page, 'Besace').waitFor();

    const vide = poser((h) => { h.equipement = []; h.ligne_suivante = 1; });
    await page.goto(page45(vide));
    await onglet(page, 'Équipement');
    await page.getByText('Aucun objet.').waitFor();
    await page.getByText('Ajoutez-en depuis le catalogue.').waitFor();

    const long = 'Besace '.repeat(12).slice(0, 80);
    const plein = poser((h) => {
      h.equipement = Array.from({ length: 200 }, (_, i) => ({ ligne: i + 1, id: 'besace', ...(i === 0 ? { nom: long } : {}) }));
      h.ligne_suivante = 201;
    });
    await page.goto(page45(plein));
    await onglet(page, 'Équipement');
    await page.getByText("Au plus 200 lignes d'équipement.").waitFor();
    assert.equal(await page.getByText("Au plus 200 lignes d'équipement.").count(), 1);
    await catalogue(page).getByRole('listitem').first().waitFor();
    for (const b of await catalogue(page).getByRole('button', { name: /^(Acheter|Ajouter gratuit)/ }).all()) assert.equal(await b.isDisabled(), true);
    assert.equal(await inventaire(page).getByRole('listitem').count(), 200);
    await bouton(page, `Retirer ${long.trim()}`).waitFor();
    assert.ok(await page.evaluate(() => { const d = (globalThis as Any).document.documentElement; return d.scrollWidth <= d.clientWidth; }), 'sideways scroll');
    await ctx.close();
  });

  it('les deux blocs l’un sous l’autre : la ligne ajoutée est amenée à l’écran', async () => {
    const id = poser((h) => {
      h.equipement = Array.from({ length: 30 }, (_, i) => ({ ligne: i + 1, id: 'besace' }));
      h.ligne_suivante = 31;
    });
    const { page, ctx } = await ouvre('Léa', id, { viewport: { width: 834, height: 400 } });
    await geste(page, 'actions', () => bouton(page, "Ajouter gratuit, Targe d'essai").click());
    const neuve = ligne(page, "Targe d'essai");
    await neuve.waitFor();
    await page.waitForFunction(() => {
      const r = (globalThis as Any).document.querySelector('[data-ligne="31"]').getBoundingClientRect();
      return r.top >= 0 && r.bottom <= (globalThis as Any).innerHeight;
    });
    await ctx.close();
  });

  it('histoire rompue : le problème et l’attente des objets ; « Acheter » inerte, « prêt » et les crédits écrivent', async () => {
    const id = poser((h) => {
      h.niveaux = [
        { niveau: 2, talent: { id: 'sportif' }, achats: [{ type: 'competence', id: 'conduite' }], des: [3, 4] },
        { niveau: 3, achats: [{ type: 'competence', id: 'bagarre' }], des: [2, 5, 6] },
      ];
    }, 1000);
    base((db) => db.prepare('UPDATE swn_personnages SET xp = 7 WHERE id = ?').run(id));
    const lire = () => base((db) => (db.prepare("SELECT donnees FROM swn_catalogue_competences WHERE univers_id = ? AND cle = 'bagarre'").get(univers) as Any).donnees as string);
    const poserDonnees = (d: string) => base((db) => db.prepare("UPDATE swn_catalogue_competences SET donnees = ? WHERE univers_id = ? AND cle = 'bagarre'").run(d, univers));
    const avant = lire();
    poserDonnees(JSON.stringify({ ...JSON.parse(avant), psychique: true }));
    try {
      const { page, ctx } = await ouvre('Léa', id);
      await page.getByText("Le niveau 3 achète Bagarre-0, qui n'est plus possible. Les objets attendent que ce niveau soit repris.").waitFor();
      await catalogue(page).getByRole('listitem').first().waitFor();
      for (const b of await catalogue(page).getByRole('button', { name: /^(Acheter|Ajouter gratuit)/ }).all()) assert.equal(await b.isDisabled(), true);
      assert.equal(await bouton(page, "Retirer Targe d'essai").isDisabled(), true);
      assert.equal(await page.getByRole('textbox', { name: "Quantité : Grenade d'essai" }).isDisabled(), true);
      await geste(page, 'jeu', () => ligne(page, "Targe d'essai").getByRole('radio', { name: 'à bord', exact: true }).click());
      await credits(page, '1 000').click();
      await page.getByRole('textbox', { name: 'Crédits' }).fill('1 240');
      await geste(page, 'actions', () => page.getByRole('textbox', { name: 'Crédits' }).press('Enter'));
      await credits(page, '1 240').waitFor();
      await ctx.close();
    } finally {
      poserDonnees(avant);
    }
  });

  it('catalogue qui attend, en échec, hors connexion, puis vide (vues inventées) : les mots, l’inventaire reste, « Réessayer » relit', async () => {
    const id = poser();
    const { page, ctx } = await ouvre('Léa', id, {}, false);
    let etat: 'attend' | 'echec' | 'coupe' | 'vide' = 'attend';
    let lacher: () => void = () => {};
    const porte = new Promise<void>((r) => { lacher = r; });
    await page.route('**/personnages/catalogue*', async (route: Any) => {
      if (etat === 'attend') await porte;
      if (etat === 'coupe') return route.abort();
      if (etat === 'vide') return route.fulfill({ json: { version: 'v', natures: { equipement: [] } } });
      return route.fulfill({ status: 500, body: '{}' });
    });
    await onglet(page, 'Équipement');
    await page.getByText('Chargement du catalogue…').waitFor();
    await ligne(page, "Pistolet d'essai").waitFor();
    etat = 'echec';
    lacher();
    await page.getByText('Impossible de charger le catalogue.').waitFor();
    await bouton(inventaire(page), "Aide : Pistolet d'essai").click();
    await page.getByRole('textbox', { name: 'Nom sur la fiche' }).waitFor();
    assert.equal(await page.getByRole('checkbox').count(), 0, 'no mod to install without the catalogue');
    etat = 'coupe';
    await bouton(page, 'Réessayer').click();
    await page.getByText('Connexion perdue.', { exact: true }).first().waitFor();
    etat = 'vide';
    await bouton(page, 'Réessayer').click();
    await page.getByText("Le catalogue du système est vide. Un MJ l'importe depuis « Outils ».").waitFor();
    await ctx.close();
  });

  it('écritures ratées : serveur en échec, « prêt » sans réseau, conflit, connexion perdue puis revenue, lien défait ; rien n’est écrit', async () => {
    const id = poser(undefined, 300);
    const { page, ctx, ecritures } = await ouvre('Léa', id);
    const achat = bouton(page, "Acheter · 50, Lame d'essai");
    const lignes = () => inventaire(page).getByRole('listitem').count();
    await achat.waitFor();
    const depart = await lignes();

    await page.route('**/actions', (route: Any) => route.fulfill({ status: 500, body: '{}' }));
    await achat.click();
    await page.getByText("Impossible d'enregistrer ce choix.").waitFor();
    await bouton(page, 'Réessayer').waitFor();
    await credits(page, '300').waitFor();
    assert.equal(await lignes(), depart);
    await page.unroute('**/actions');

    await page.route('**/jeu', (route: Any) => route.abort());
    const targe = ligne(page, "Targe d'essai");
    await targe.getByRole('radio', { name: 'à bord', exact: true }).click();
    await page.getByText("Connexion perdue — rien n'a été enregistré.").waitFor();
    await targe.getByRole('radio', { name: 'prêt', exact: true, checked: true }).waitFor();
    await page.unroute('**/jeu');
    await page.reload();
    await onglet(page, 'Équipement');

    base((db) => db.prepare('UPDATE swn_personnages SET version = version + 1 WHERE id = ?').run(id));
    await achat.click();
    await page.getByText('Cette fiche a changé').waitFor();
    await bouton(page, 'Recharger').click();
    await page.getByText('Cette fiche a changé').waitFor({ state: 'detached' });
    await credits(page, '300').waitFor();

    const avant = ecritures.length;
    await ctx.setOffline(true);
    await page.getByRole('button', { name: /^Crédits : 300/ }).and(page.locator('[aria-disabled="true"]')).waitFor();
    assert.equal(await achat.isDisabled(), true);
    assert.equal(await bouton(page, "Ajouter gratuit, Lame d'essai").isDisabled(), true);
    assert.equal(await bouton(page, "Retirer Targe d'essai").isDisabled(), true);
    assert.equal(await page.getByRole('textbox', { name: "Quantité : Grenade d'essai" }).isDisabled(), true);
    await bouton(inventaire(page), "Aide : Targe d'essai").click();
    assert.equal(await page.getByRole('textbox', { name: 'Nom sur la fiche' }).getAttribute('readonly'), '');
    assert.equal(ecritures.length, avant);
    await ctx.setOffline(false);
    await page.getByRole('button', { name: /^Crédits : 300/ }).and(page.locator(':not([aria-disabled])')).waitFor();

    // The write itself gets no answer: the two messages of the objects.
    await page.route('**/actions', (route: Any) => route.abort());
    await achat.click();
    await page.getByText("Connexion perdue — rien n'a été enregistré.").waitFor();
    await page.getByText('Hors connexion : les objets et les crédits attendent la connexion.').waitFor();
    assert.equal(await achat.isDisabled(), true);
    await page.unroute('**/actions');
    await bouton(page, 'Vérifier la connexion').click();
    await page.getByText('Hors connexion : les objets et les crédits attendent la connexion.').waitFor({ state: 'detached' });
    assert.equal(await achat.isDisabled(), false);
    assert.equal(await lignes(), depart);

    base((db) => db.prepare('UPDATE swn_personnages SET compte_id = NULL WHERE id = ?').run(id));
    await achat.click();
    await page.getByText('Vous ne pouvez pas modifier ce personnage.').waitFor();
    await catalogue(page).waitFor({ state: 'detached' });
    assert.equal(await page.getByRole('button', { name: /^(Retirer|Crédits|Ajouter gratuit|Acheter)/ }).count(), 0);
    assert.equal(base((db) => JSON.parse((db.prepare('SELECT histoire FROM swn_personnages WHERE id = ?').get(id) as Any).histoire).equipement.length), depart);
    await ctx.close();
  });

  it('un personnage supprimé, lu en E-24, n’a aucun contrôle d’équipement', async () => {
    const id = poser(undefined, 10, 'Essai supprimé');
    const { page, ctx } = await ouvre('Mira', id, {}, false);
    assert.equal((await page.request.fetch(`${srv.base}${API(id)}`, { method: 'DELETE' })).status() < 300, true);
    await page.goto(`/univers/${univers}/historique`);
    await page.getByText('Personnage supprimé').first().click();
    const fiche = page.locator('.personnage-supprime-fiche');
    await fiche.waitFor();
    await fiche.getByText("Pistolet d'essai").first().waitFor();
    assert.equal(await fiche.getByRole('button', { name: /^(Retirer|Crédits|Ajouter gratuit|Acheter)/ }).count(), 0);
    assert.equal(await fiche.getByRole('radiogroup').count(), 0);
    assert.equal(await fiche.getByRole('textbox').count(), 0);
    await ctx.close();
  });

  it('834 et 1280 px, clair et sombre : rien ne défile de côté ; sous pointeur grossier, 44 px et aucune commande recouverte', async () => {
    const id = poser((h) => { h.equipement[0].mods = ['visee-d-essai']; }, 300);
    for (const largeur of [834, 1280]) {
      for (const colorScheme of ['light', 'dark'] as const) {
        const { page, ctx } = await ouvre('Léa', id, { hasTouch: true, isMobile: true, viewport: { width: largeur, height: 1000 }, colorScheme });
        await catalogue(page).getByRole('listitem').first().waitFor();
        await bouton(inventaire(page), "Aide : Pistolet d'essai").click();
        await page.getByRole('textbox', { name: 'Nom sur la fiche' }).waitFor();
        const commandes = page.locator('.pj-equipement button:visible, .pj-equipement input[type="search"], .pj-equipement input[type="text"], .pj-equipement label.case, .pj-equipement .segments [role="radio"], .personnage-entete .valeur-saisie-bouton');
        const total = await commandes.count();
        assert.ok(total > 30, `${total} commands`);
        const petites: string[] = [];
        const couvertes: string[] = [];
        for (let i = 0; i < total; i++) {
          const c = commandes.nth(i);
          // Brought to the middle of the window: neither the folded « Derniers jets » nor the assistant's button may cover it.
          const vu = await c.evaluate((e: Any) => {
            const w = globalThis as Any;
            e.scrollIntoView({ block: 'center' });
            const r = e.getBoundingClientRect();
            const la = w.document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
            return { h: r.height, libre: la === null || la === e || e.contains(la) || !!e.closest('label')?.contains(la), html: e.outerHTML.slice(0, 100) };
          });
          if (vu.h < 43.5) petites.push(`${vu.html} : ${vu.h}`);
          if (!vu.libre) couvertes.push(vu.html);
        }
        assert.deepEqual(petites, [], `${largeur} px ${colorScheme}`);
        assert.deepEqual(couvertes, [], `covered, ${largeur} px ${colorScheme}`);
        assert.ok(await page.evaluate(() => { const d = (globalThis as Any).document.documentElement; return d.scrollWidth <= d.clientWidth; }), `sideways scroll ${largeur}`);
        // The captures come last: a full-page one drops the touch emulation of Chromium.
        await page.evaluate(() => (globalThis as Any).scrollTo(0, 0));
        await capture(page, `detail-${largeur}-${colorScheme}`);
        await bouton(inventaire(page), "Aide : Pistolet d'essai").click();
        await capture(page, `equip-${largeur}-${colorScheme}`);
        await ctx.close();
      }
    }
  });
});
