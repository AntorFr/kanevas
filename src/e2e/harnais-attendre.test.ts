// ecrans: accueil
import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import { after, before, describe, test } from 'node:test';
import { type Any, attendre, attendreAbsent, attendreTexte, attendreVisible, connecte, connecteEdition, launch, playwright, skipBrowser, startServer } from './harnais.test.js';
import type { Server as Kanevas } from './harnais.test.js';

// The harness's own test (AD-harnais-1): `attendre` waits for a delayed response and the
// delayed render that follows it, and names the sign that stays when a request never ends.

const PAGE = `<!doctype html><html><body><main id="m">pret</main>
<button id="lent" onclick="fetch('/lent').then(r => r.text()).then(t => { const c = document.createElement('p'); c.setAttribute('role', 'status'); c.textContent = 'Chargement…'; document.body.append(c); setTimeout(() => { c.remove(); document.getElementById('m').textContent = t; }, 400); })">lent</button>
<button id="infini" onclick="fetch('/infini')">infini</button>
<button id="occupe" onclick="document.getElementById('m').setAttribute('aria-busy','true')">occupe</button>
<button id="xhr" onclick="const x = new XMLHttpRequest(); x.open('GET', '/lent'); x.onload = () => { document.getElementById('m').textContent = 'xhr:' + x.responseText; }; x.send()">xhr</button>
<button id="charge" onclick="const c = document.createElement('p'); c.setAttribute('role', 'status'); c.textContent = 'Chargement de la liste…'; document.body.append(c)">charge</button>
<button id="ailleurs" onclick="fetch('http://127.0.0.1:9/autre-origine').catch(() => {})">ailleurs</button>
</body></html>`;

describe('harnais : attendre', { skip: skipBrowser }, () => {
  let srv: Server;
  let base = '';
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let browser: any;
  const ouverts: Any[] = [];

  before(async () => {
    srv = createServer((req, res) => {
      if (req.url === '/lent') {
        setTimeout(() => res.end('resultat'), 600);
      } else if (req.url === '/infini') {
        ouverts.push(res); // never answered
      } else {
        res.setHeader('content-type', 'text/html');
        res.end(PAGE);
      }
    });
    await new Promise<void>((r) => srv.listen(0, '127.0.0.1', r));
    base = `http://127.0.0.1:${(srv.address() as { port: number }).port}`;
    browser = await launch();
  });
  after(async () => {
    await browser?.close();
    for (const r of ouverts) r.destroy();
    srv.close();
    srv.closeAllConnections();
  });

  async function page(): Promise<Any> {
    const ctx = await browser.newContext({ baseURL: base });
    const p = await ctx.newPage();
    p.setDefaultTimeout(8000);
    await p.goto('/');
    return p;
  }

  test('rend la main après la réponse retardée et le rendu retardé qui la suit', async () => {
    const p = await page();
    await p.click('#lent');
    await attendre(p);
    assert.equal(await p.locator('#m').textContent(), 'resultat');
  });

  test("'networkidle' d'un appel direct exécute attendre", async () => {
    const p = await page();
    await p.click('#lent');
    await p.waitForLoadState('networkidle');
    assert.equal(await p.locator('#m').textContent(), 'resultat');
  });

  test('une requête qui ne se termine jamais fait échouer en nommant le compteur', async () => {
    const p = await page();
    await p.click('#infini');
    await assert.rejects(attendre(p), /1 requête\(s\) fetch\/XHR en vol/);
  });

  test("un élément aria-busy fait échouer en nommant l'élément occupé", async () => {
    const p = await page();
    await p.click('#occupe');
    await assert.rejects(attendre(p), /aria-busy="true"/);
  });

  test("une requête d'une autre origine n'est pas comptée", async () => {
    const p = await page();
    await p.click('#ailleurs');
    await attendre(p);
  });

  test('les aides attendent le résultat visible', async () => {
    const p = await page();
    await p.click('#lent');
    await attendreTexte(p, 'resultat');
    await attendreVisible(p.locator('#m'));
    await p.evaluate(() => document.getElementById('lent')?.remove());
    await attendreAbsent(p.locator('#lent'));
  });

  test('une requête XHR de même origine est attendue', async () => {
    const p = await page();
    await p.click('#xhr');
    await attendre(p);
    assert.equal(await p.locator('#m').textContent(), 'xhr:resultat');
  });

  test('un role=status « Chargement… » visible fait échouer en le nommant', async () => {
    const p = await page();
    await p.click('#charge');
    await assert.rejects(attendre(p), /Chargement de la liste/);
  });

  test("une navigation pendant l'attente ne fait pas échouer attendre", async () => {
    const p = await page();
    await p.click('#lent');
    const attente = attendre(p);
    await p.goto('/?autre=2');
    await attente;
    assert.match(p.url(), /autre=2/);
  });

  test('un navigateur lancé par chromium.launch directement est équipé aussi', async () => {
    const chromium = playwright.chromium;
    const b = await chromium.launch({ args: ['--no-sandbox'] });
    try {
      const ctx = await b.newContext({ baseURL: base });
      const p = await ctx.newPage();
      p.setDefaultTimeout(8000);
      await p.goto('/');
      await p.click('#lent');
      await p.waitForLoadState('networkidle');
      assert.equal(await p.locator('#m').textContent(), 'resultat');
    } finally {
      await b.close();
    }
  });

  test("une page ouverte par la page (popup) est équipée", async () => {
    const p = await page();
    const [pop] = await Promise.all([p.context().waitForEvent('page'), p.evaluate(() => window.open('/', '_blank'))]);
    await pop.waitForLoadState('domcontentloaded');
    await pop.click('#lent');
    await pop.waitForLoadState('networkidle');
    assert.equal(await pop.locator('#m').textContent(), 'resultat');
  });
});

/** Runs in the page: the form is only sent 400 ms after the click, as on a loaded machine. */
function retarderEnvoi(): void {
  addEventListener('submit', (e) => {
    e.preventDefault();
    const formulaire = e.target as HTMLFormElement;
    const bouton = (e as SubmitEvent).submitter as HTMLButtonElement;
    setTimeout(() => {
      const champ = document.createElement('input');
      champ.type = 'hidden';
      champ.name = bouton.name;
      champ.value = bouton.value;
      formulaire.append(champ);
      formulaire.submit();
    }, 400);
  });
}

describe('harnais : connexion', { skip: skipBrowser }, () => {
  let srv: Kanevas;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let browser: any;
  let lent: Any;

  before(async () => {
    srv = await startServer();
    browser = await launch();
    lent = {
      newContext: async (options: Any) => {
        const ctx = await browser.newContext(options);
        await ctx.addInitScript({ content: `(${retarderEnvoi.toString()})()` });
        return ctx;
      },
    };
  });
  after(async () => {
    await browser?.close();
    srv?.stop();
  });

  /** Signs in through the delayed form, then checks that a `goto` which follows stays signed in. */
  async function resteConnecte(seConnecter: typeof connecte): Promise<void> {
    const { ctx, page } = await seConnecter(lent, srv.base, 'antor');
    try {
      assert.notEqual(new URL(page.url()).pathname, '/connexion-bouchon');
      await page.goto('/');
      assert.notEqual(new URL(page.url()).pathname, '/connexion-bouchon');
    } finally {
      await ctx.close();
    }
  }

  test("connecte rend une page connectée quand l'envoi du formulaire est retardé de 400 ms", async () => {
    await resteConnecte(connecte);
  });

  test("connecteEdition rend une page connectée quand l'envoi du formulaire est retardé de 400 ms", async () => {
    await resteConnecte(connecteEdition);
  });

  /** A browser whose form is never sent; its pages give up after 2 s instead of the harness's 30 s. */
  const jamaisEnvoye = (): Any => ({
    newContext: async (options: Any) => {
      const ctx = await browser.newContext(options);
      await ctx.addInitScript({ content: "addEventListener('submit', (e) => e.preventDefault())" });
      const ouvrir = ctx.newPage.bind(ctx);
      ctx.newPage = async () => {
        const page = await ouvrir();
        const borner = page.setDefaultTimeout.bind(page);
        page.setDefaultTimeout = () => borner(2000);
        return page;
      };
      return ctx;
    },
  });

  test("une connexion dont l'envoi ne part jamais fait échouer connecte et connecteEdition, sans rendre de page", async () => {
    for (const seConnecter of [connecte, connecteEdition]) {
      await assert.rejects(seConnecter(jamaisEnvoye(), srv.base, 'antor'), /waitForURL: Timeout 2000ms/, seConnecter.name);
    }
  });
});
