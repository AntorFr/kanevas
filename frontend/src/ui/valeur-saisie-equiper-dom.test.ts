// kanevas-personnages-equiper-composants: the equipment variants in a real DOM with the real style sheets, against the exit
// criterion and docs/charte.md « Components of `kanevas-personnages-equiper` ». `CAPTURES=<dir>` also writes one image per state.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { after, before, describe, test } from 'node:test';
import { createServer, type ViteDevServer } from 'vite';
import react from '@vitejs/plugin-react';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;
function chargerPlaywright(): Any {
  for (const r of [process.cwd() + '/', '/usr/lib/node_modules/', '/usr/local/lib/node_modules/']) {
    try {
      return createRequire(r)('playwright');
    } catch {
      /* next */
    }
  }
  throw new Error('Playwright cannot be loaded: the browser tests are never skipped.');
}

// What the entry below mounts, named file by file: this is how a change of one of them chooses this test (AD-sous-systeme-6).
const MONTES = [
  'frontend/src/ui/tokens.css',
  'frontend/src/ui/ui.css',
  'frontend/src/ui/valeur-saisie.tsx',
  'frontend/src/ui/valeur-saisie.css',
  'frontend/src/ui/ligne-valeur.tsx',
  'frontend/src/ui/aide-depliable.tsx',
  'frontend/src/ui/compteur.tsx',
  'frontend/src/ui/choix-segmente.tsx',
  'frontend/src/ui/segments.tsx',
  'frontend/src/ui/composants.tsx',
  'frontend/src/ui/dialogue.tsx',
  'frontend/src/ui/panneau-lateral.tsx',
  'frontend/src/outils/swn/personnages/personnages.css',
  'frontend/src/outils/swn/personnages/barre-xp.tsx',
  'frontend/src/outils/swn/personnages/bloc-famille.tsx',
];

// `?hote=fenetre|dialogue|panneau` mounts the typed values inside something that Escape closes.
const ENTREE = `
import { createElement as h, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '/src/ui/tokens.css';
import '/src/ui/ui.css';
import '/src/outils/swn/personnages/personnages.css';
import { ValeurSaisie } from '/src/ui/valeur-saisie.tsx';
import { LigneValeur, ListeValeurs } from '/src/ui/ligne-valeur.tsx';
import { TexteAide } from '/src/ui/aide-depliable.tsx';
import { Compteur } from '/src/ui/compteur.tsx';
import { ChoixSegmente } from '/src/ui/choix-segmente.tsx';
import { Segments } from '/src/ui/segments.tsx';
import { Bouton, Fenetre } from '/src/ui/composants.tsx';
import { BoiteDialogue } from '/src/ui/dialogue.tsx';
import { PanneauLateral } from '/src/ui/panneau-lateral.tsx';
import { User } from 'lucide-react';
import { BarreXp } from '/src/outils/swn/personnages/barre-xp.tsx';
import { BlocFamille } from '/src/outils/swn/personnages/bloc-famille.tsx';

window.appels = [];
window.fermetures = 0;
const noter = (x) => window.appels.push(x);

function Saisies() {
  const [credits, setCredits] = useState(1240);
  const [attente, setAttente] = useState(false);
  const [quantite, setQuantite] = useState(3);
  const [etat, setEtat] = useState('range');
  const [genre, setGenre] = useState('armes');
  window.attendre = setAttente;
  return h('div', null,
    h('p', null, 'crédits ', h(ValeurSaisie, { nom: 'Crédits', valeur: credits, minimum: 0, maximum: 10000000, desactive: attente, onChange: (v) => { noter(v); setCredits(v); if (window.ecritureLente) setAttente(true); } })),
    h('p', { id: 'sans-droit' }, h(ValeurSaisie, { nom: 'Solde', valeur: 10000000, minimum: 0, maximum: 10000000 })),
    h(Compteur, { saisie: true, valeur: quantite, minimum: 1, maximum: 999, etiquette: 'Quantité', diminuer: 'Moins', augmenter: 'Plus', onChange: (v) => { noter('q' + v); setQuantite(v); } }),
    h('button', { type: 'button' }, 'ailleurs'),
    h(BlocFamille, { famille: 'objet', titre: 'Équipement' },
      h(ChoixSegmente, { petit: true, etiquette: 'État : Carabine', valeur: etat, onChange: setEtat, options: [{ valeur: 'pret', libelle: 'prêt' }, { valeur: 'range', libelle: 'rangé' }, { valeur: 'bord', libelle: 'à bord' }] }),
      h(Compteur, { saisie: true, valeur: 2, minimum: 1, maximum: 999, etiquette: 'Quantité : Carabine', diminuer: 'Une de moins', augmenter: 'Une de plus', onChange: () => {} }),
      h(Segments, { legende: 'Genre', valeur: genre, onChange: setGenre, options: [{ valeur: 'armes', libelle: 'Armes' }, { valeur: 'armures', libelle: 'Armures' }] }),
      h(Bouton, { petit: true }, 'Acheter · 300'),
      h(ListeValeurs, { etiquette: 'Inventaire' },
        h(LigneValeur, { nom: 'Carabine', aidePres: true, aide: { nom: 'Carabine', texte: 'Une arme.' }, action: h('i', null, 'x'), valeur: 1, sous: h('p', { id: 'dessous' }, 'charges') }))));
}

function Lignes() {
  return h('div', null,
    h(ListeValeurs, { etiquette: 'Sans' },
      h(LigneValeur, { nom: 'Piloter', pourquoi: 'parce que', valeur: 3, action: h('i', null, 'a'), aide: { nom: 'Piloter', texte: '' } })),
    h(ListeValeurs, { etiquette: 'Structure' },
      h(LigneValeur, { nom: 'Visée', aide: { nom: 'Visée', contenu: h('button', { type: 'button', onClick: () => noter('dans-aide') }, 'Poser') } })),
    h(TexteAide, { id: 'seul', texte: 'Un.\\n\\nDeux.' }, h('input', { 'aria-label': 'dans l’aide' })),
    h(BlocFamille, { famille: 'objet', titre: 'Charges' },
      h('div', { id: 'plein' }, h(BarreXp, { valeur: 8, total: 7, variante: 'charge' }), 'Prêt 8 / 7'),
      h('div', { id: 'part' }, h(BarreXp, { valeur: 3, total: 12, variante: 'charge' }))));
}

function Hote({ sorte, children }) {
  const [ouvert, setOuvert] = useState(true);
  const fermer = () => { window.fermetures++; setOuvert(false); };
  if (!ouvert) return h('p', null, 'fermé');
  if (sorte === 'fenetre') return h(Fenetre, { titre: 'Hôte', onFermer: fermer }, children);
  if (sorte === 'dialogue') return h(BoiteDialogue, { titre: 'Hôte', action: 'Faire', formulaire: true, onAction: () => {}, onFermer: fermer }, children);
  return h(PanneauLateral, { nom: 'Hôte', libelle: 'Hôte', icone: User, onFermer: fermer }, children);
}

const q = new URLSearchParams(location.search);
const corps = q.get('page') === 'lignes' ? h(Lignes) : h(Saisies);
createRoot(document.getElementById('racine')).render(
  h('div', { className: 'personnage-page', style: { background: 'var(--pj-papier)', color: 'var(--pj-encre)', padding: 8 } },
    q.get('hote') ? h(Hote, { sorte: q.get('hote') }, corps) : corps));
`;

let vite: ViteDevServer;
let cache = '';
let url = '';
let navigateur: Any;

before(async () => {
  cache = await mkdtemp(join(tmpdir(), 'equiper-composants-'));
  vite = await createServer({
    configFile: false,
    cacheDir: cache,
    root: resolve(import.meta.dirname, '..', '..'),
    plugins: [
      react(),
      {
        name: 'essai-equiper',
        resolveId: (id) => (id === '/essai-equiper.tsx' ? '\0essai-equiper.tsx' : null),
        load: (id) => (id === '\0essai-equiper.tsx' ? ENTREE : null),
        configureServer(s) {
          s.middlewares.use(async (req, res, next) => {
            if (req.url?.split('?')[0] !== '/essai.html') return next();
            res.setHeader('content-type', 'text/html; charset=utf-8');
            res.end(await s.transformIndexHtml('/essai.html', '<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head><body style="margin:0"><div id="racine"></div><script type="module" src="/@id/__x00__essai-equiper.tsx"></script></body></html>'));
          });
        },
      },
    ],
    server: { port: 0, host: '127.0.0.1' },
    logLevel: 'silent',
  });
  await vite.listen();
  url = `${vite.resolvedUrls!.local[0]}essai.html`;
  navigateur = await chargerPlaywright().chromium.launch({ args: ['--no-sandbox'] });
}, { timeout: 120000 });
after(async () => {
  await navigateur?.close();
  await vite?.close();
  if (cache) await rm(cache, { recursive: true, force: true });
});

const erreurs: string[] = [];
assert.ok(MONTES.every((f) => existsSync(resolve(import.meta.dirname, '..', '..', '..', f))));
async function ouvrir({ requete = '', largeur = 1200, doigt = false } = {}): Promise<Any> {
  const contexte = await navigateur.newContext({ viewport: { width: largeur, height: 900 }, hasTouch: doigt, isMobile: doigt });
  const p = await contexte.newPage();
  p.on('pageerror', (e: Error) => erreurs.push(e.message));
  await p.goto(url + requete, { timeout: 60000 });
  await p.locator('.liste-valeurs').first().waitFor({ timeout: 60000 });
  await p.addStyleTag({ content: '*, *::before, *::after { transition: none !important; animation: none !important; }' });
  return p;
}
const appels = (p: Any): Promise<unknown[]> => p.evaluate('window.appels');
const actif = (p: Any): Promise<string> => p.evaluate("(document.activeElement.getAttribute('aria-label') || document.activeElement.textContent)");
const bouton = (p: Any, v: string) => p.getByRole('button', { name: `Crédits : ${v}, modifier`, exact: true });
const champ = (p: Any) => p.getByRole('textbox', { name: 'Crédits', exact: true });
const capture = async (p: Any, nom: string) => {
  if (process.env.CAPTURES) await p.screenshot({ path: `${process.env.CAPTURES}/${nom}.png`, fullPage: true });
};

describe('ValeurSaisie', () => {
  test('se lit en bouton nommé et s’ouvre en champ numérique, texte sélectionné', async () => {
    const p = await ouvrir();
    await bouton(p, '1 240').click();
    assert.equal(await champ(p).inputValue(), '1 240');
    assert.equal(await champ(p).getAttribute('inputmode'), 'numeric');
    assert.deepEqual(await champ(p).evaluate((e: Any) => [e.selectionStart, e.selectionEnd, e === document.activeElement]), [0, 5, true]);
    await capture(p, 'saisie-ouverte');
    await p.context().close();
  });

  test('Entrée envoie une fois et rend le focus au bouton', async () => {
    const p = await ouvrir();
    await bouton(p, '1 240').click();
    await champ(p).fill('2500');
    await champ(p).press('Enter');
    await bouton(p, '2 500').waitFor();
    assert.deepEqual(await appels(p), [2500]);
    assert.equal(await actif(p), 'Crédits : 2 500, modifier');
    await p.context().close();
  });

  test('la sortie du champ envoie, sans reprendre le focus', async () => {
    const p = await ouvrir();
    await bouton(p, '1 240').click();
    await champ(p).fill('300');
    await p.getByRole('button', { name: 'ailleurs' }).click();
    await bouton(p, '300').waitFor();
    assert.deepEqual(await appels(p), [300]);
    assert.equal(await actif(p), 'ailleurs');
    await p.context().close();
  });

  test('Échap n’envoie rien, garde la valeur et rend le focus', async () => {
    const p = await ouvrir();
    await bouton(p, '1 240').press('Enter');
    await champ(p).fill('999');
    await champ(p).press('Escape');
    await bouton(p, '1 240').waitFor();
    assert.equal(await actif(p), 'Crédits : 1 240, modifier');
    await p.keyboard.press('Tab');
    assert.deepEqual(await appels(p), []);
    await p.context().close();
  });

  test('hors des bornes ou pas un entier : le dit, lié au champ, rien envoyé, à Entrée comme en sortie', async () => {
    const p = await ouvrir();
    await bouton(p, '1 240').click();
    for (const saisie of ['10 000 001', '-1', '12,5', '', 'abc', '1e3']) {
      await champ(p).fill(saisie);
      await champ(p).press('Enter');
      const refus = p.getByRole('alert');
      assert.equal(await refus.textContent(), 'Entre 0 et 10 000 000.', saisie);
      assert.equal(await champ(p).getAttribute('aria-describedby'), await refus.getAttribute('id'));
      assert.equal(await champ(p).getAttribute('aria-invalid'), 'true');
    }
    await capture(p, 'saisie-refus');
    await p.getByRole('button', { name: 'ailleurs' }).click();
    assert.equal(await p.getByRole('alert').count(), 1);
    assert.deepEqual(await appels(p), []);
    await p.context().close();
  });

  test('les bornes passent, « 1 240 » et ses espaces insécables aussi ; la même valeur n’envoie rien', async () => {
    const p = await ouvrir();
    let lu = '1 240';
    for (const [saisie, affiche] of [['0', '0'], ['10 000 000', '10 000 000'], ['1\u202f240', '1 240'], [' 2\u00a0000 ', '2 000'], ['2000', '2 000']] as const) {
      await bouton(p, lu).click();
      await champ(p).fill(saisie);
      await champ(p).press('Enter');
      await bouton(p, affiche).waitFor();
      lu = affiche;
    }
    assert.deepEqual(await appels(p), [0, 10000000, 1240, 2000]);
    await p.context().close();
  });

  test('sans le droit : le chiffre seul, ni bouton ni champ', async () => {
    const p = await ouvrir();
    const sans = p.locator('#sans-droit');
    assert.equal(await sans.textContent(), '10 000 000');
    assert.equal(await sans.locator('button, input, [tabindex]').count(), 0);
    await p.context().close();
  });

  test('pendant une écriture : le focus reste au bouton, qui ne s’ouvre pas', async () => {
    const p = await ouvrir();
    await p.evaluate('window.ecritureLente = true');
    await bouton(p, '1 240').click();
    await champ(p).fill('5');
    await champ(p).press('Enter');
    await bouton(p, '5').waitFor();
    assert.equal(await actif(p), 'Crédits : 5, modifier');
    assert.equal(await bouton(p, '5').getAttribute('aria-disabled'), 'true');
    await p.keyboard.press('Enter');
    assert.equal(await champ(p).count(), 0);
    await p.evaluate('window.attendre(false)');
    // The page re-renders after the call returns: the key waits for the button to be free again.
    await p.locator('.valeur-saisie-bouton:not([aria-disabled])').waitFor();
    await p.keyboard.press('Enter');
    await champ(p).waitFor();
    await p.context().close();
  });

  for (const hote of ['fenetre', 'dialogue', 'panneau']) {
    test(`Échap dans le champ ne ferme pas ce qui le porte (${hote}) ; sur le bouton, il le ferme`, async () => {
      const p = await ouvrir({ requete: `?hote=${hote}` });
      await bouton(p, '1 240').click();
      await champ(p).fill('7');
      await champ(p).press('Escape');
      await bouton(p, '1 240').waitFor();
      assert.equal(await p.evaluate('window.fermetures'), 0);
      await p.keyboard.press('Escape');
      await p.getByText('fermé').waitFor();
      assert.deepEqual(await appels(p), []);
      await p.context().close();
    });
  }
});

describe('Compteur saisie', () => {
  const q = (p: Any) => p.getByRole('textbox', { name: 'Quantité', exact: true });

  test('Échap rend sa valeur, efface le refus à venir et n’envoie rien, ni à la sortie', async () => {
    const p = await ouvrir();
    await q(p).fill('1000');
    await q(p).press('Escape');
    assert.equal(await q(p).inputValue(), '3');
    await q(p).press('Tab');
    assert.equal(await p.getByRole('alert').count(), 0);
    await q(p).fill('12');
    await q(p).press('Escape');
    await q(p).press('Tab');
    assert.deepEqual(await appels(p), []);
    await q(p).fill('12');
    await q(p).press('Enter');
    assert.deepEqual(await appels(p), ['q12']);
    await p.context().close();
  });

  for (const hote of ['fenetre', 'dialogue', 'panneau']) {
    test(`Échap abandonne le texte tapé sans fermer le porteur (${hote}) ; sans texte tapé, il le ferme`, async () => {
      const p = await ouvrir({ requete: `?hote=${hote}` });
      await q(p).fill('12');
      await q(p).press('Escape');
      assert.equal(await q(p).inputValue(), '3');
      assert.equal(await p.evaluate('window.fermetures'), 0);
      await q(p).press('Escape');
      await p.getByText('fermé').waitFor();
      await p.context().close();
    });
  }
});

describe('LigneValeur, TexteAide, BarreXp', () => {
  test('sans les props neuves, la ligne est rendue à l’identique', async () => {
    const p = await ouvrir({ requete: '?page=lignes' });
    const html: string = await p.getByRole('list', { name: 'Sans' }).innerHTML();
    assert.equal(
      html.replace(/aria-controls="[^"]*"/, 'aria-controls="ID"'),
      '<li class="ligne-valeur"><div class="ligne-valeur-tete"><span class="ligne-valeur-texte"><span class="ligne-valeur-nom">Piloter</span><span class="ligne-valeur-pourquoi">parce que</span></span><span class="ligne-valeur-action"><i>a</i></span><span class="ligne-valeur-valeur">3</span><button type="button" class="aide-bouton" aria-expanded="false" aria-controls="ID" aria-label="Aide : Piloter">?</button></div></li>',
    );
    await p.getByRole('button', { name: 'Aide : Piloter' }).click();
    assert.equal(await p.getByRole('list', { name: 'Sans' }).getByRole('region').textContent(), 'Aucune description.');
    await p.context().close();
  });

  test('« ? » à côté du nom et dessous sous la ligne, au large comme à 390', async () => {
    for (const largeur of [1200, 390]) {
      const p = await ouvrir({ largeur });
      const ligne = p.getByRole('list', { name: 'Inventaire' });
      const nom = (await ligne.locator('.ligne-valeur-nom').boundingBox())!;
      const aide = (await ligne.locator('.aide-bouton').boundingBox())!;
      const tete = (await ligne.locator('.ligne-valeur-tete').boundingBox())!;
      const dessous = (await ligne.locator('#dessous').boundingBox())!;
      assert.equal(await ligne.locator('.ligne-valeur-nom + .aide-bouton').count(), 1);
      assert.ok(aide.x - (nom.x + nom.width) >= 0 && aide.x - (nom.x + nom.width) < 24, `${largeur} : écart ${aide.x - nom.x - nom.width}`);
      assert.ok(Math.abs(aide.y + aide.height / 2 - (nom.y + nom.height / 2)) < 12, `${largeur} : « ? » sur la ligne du nom`);
      assert.ok(dessous.y >= tete.y + tete.height, `${largeur} : dessous`);
      await capture(p, `ligne-${largeur}`);
      await p.context().close();
    }
  });

  test('l’aide rend un contenu avec des contrôles, sans « Aucune description. »', async () => {
    const p = await ouvrir({ requete: '?page=lignes' });
    await p.getByRole('button', { name: 'Aide : Visée' }).click();
    const liste = p.getByRole('list', { name: 'Structure' });
    assert.equal(await liste.getByRole('region').textContent(), 'Poser');
    await liste.getByRole('button', { name: 'Poser' }).click();
    assert.deepEqual(await appels(p), ['dans-aide']);
    assert.equal(await p.locator('#seul p').count(), 2);
    await p.locator('#seul').getByRole('textbox', { name: 'dans l’aide' }).fill('ok');
    await p.context().close();
  });

  test('la charge : 110 × 10 px, remplie à 100 % au plus', async () => {
    const p = await ouvrir({ requete: '?page=lignes' });
    const mesure = async (id: string) => p.locator(`#${id} .barre-xp`).evaluate((e: Any) => {
      const b = e.getBoundingClientRect();
      return { l: b.width, h: b.height, remplie: e.firstElementChild.getBoundingClientRect().width / e.clientWidth };
    });
    assert.deepEqual(await mesure('plein'), { l: 110, h: 10, remplie: 1 });
    assert.deepEqual(await mesure('part'), { l: 110, h: 10, remplie: 0.25 });
    await capture(p, 'charges');
    await p.context().close();
  });
});

describe('famille « objet »', () => {
  test('segments accolés à 30 px, actif à l’encre de la famille ; légende des genres masquée', async () => {
    const p = await ouvrir();
    // A string, not a function: the transpiler's helpers do not exist in the page.
    const style = (l: Any) => l.evaluate(new Function('e', `
      const essai = document.createElement('i');
      e.parentElement.append(essai);
      essai.style.color = 'var(--ct)';
      const encre = getComputedStyle(essai).color;
      essai.style.color = 'var(--pj-objet)';
      const objet = getComputedStyle(essai).color;
      essai.remove();
      return { fond: getComputedStyle(e).backgroundColor, h: e.getBoundingClientRect().height, encre, objet };`) as Any);
    const etat = await style(p.getByRole('radio', { name: 'rangé' }));
    assert.equal(etat.fond, etat.encre);
    assert.equal(etat.h, 30);
    const genre = await style(p.getByRole('radio', { name: 'Armes' }));
    assert.equal(genre.fond, genre.objet);
    const legende = (await p.locator('.pj-objet legend').boundingBox())!;
    assert.ok(legende.width <= 1 && legende.height <= 1);
    assert.equal(await p.getByRole('radiogroup', { name: 'Genre' }).count(), 1);
    await capture(p, 'objet');
    await p.context().close();
  });

  test('au doigt, chaque commande fait au moins 44 px', async () => {
    const p = await ouvrir({ largeur: 390, doigt: true });
    const petites = () => p.evaluate(() => [...document.querySelectorAll<HTMLElement>('.valeur-saisie button, .valeur-saisie input, .pj-objet button, .pj-objet input')]
      .map((e) => ({ nom: e.getAttribute('aria-label') ?? e.textContent, l: e.getBoundingClientRect().width, h: e.getBoundingClientRect().height }))
      .filter((m) => m.l < 44 || m.h < 44));
    assert.deepEqual(await petites(), []);
    await capture(p, 'objet-doigt');
    await bouton(p, '1 240').click();
    assert.deepEqual(await petites(), []);
    await p.context().close();
    assert.deepEqual(erreurs, []);
  });
});
