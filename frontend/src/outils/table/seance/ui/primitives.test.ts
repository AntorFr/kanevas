// The primitives of the session table (D2): each one on a server render, in every state, and the measures of the design read from
// primitives.css: 44 px for a finger, 14 px for a text, no colour, no transparency. What a browser alone tells (the zone really
// touched, where a bubble lands) is computed by pure functions, or by rules whose figures are added up here.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { createServer } from 'vite';

import { VUES_PARTICIPANT } from '../../../../../../src/outils/table/seance/entree';
import { LECTURES_SON } from '../../../../../../src/outils/table/seance/types-fil';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;
const require = createRequire(import.meta.url);
const { createElement: h } = require('react') as typeof import('react');
const { renderToStaticMarkup: rendre } = require('react-dom/server') as typeof import('react-dom/server');
const vite = await createServer({ configFile: false, root: import.meta.dirname, server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' });
const charger = (f: string): Promise<Any> => vite.ssrLoadModule(f);
// Each path is written in full: a path put together reads as « the whole folder » (scripts-tests/socle-portee-lisible).
const P = Object.assign({}, ...(await Promise.all([
  charger('./bulle.tsx'), charger('./etiquette.tsx'), charger('./mot.tsx'), charger('./repere.tsx'), charger('./de.tsx'), charger('./touche-son.tsx'),
  charger('./segments-table.tsx'), charger('./onglets-table.tsx'), charger('./saisie.tsx'), charger('./chiffres.tsx'), charger('./effort.tsx'), charger('./capacite.tsx'),
  charger('./portrait.tsx'), charger('./camp.tsx'), charger('./choix-visibilite.tsx'), charger('./choix-cible.tsx'), charger('./clavier-nombre.tsx'), charger('./blocs-table.tsx'),
]))) as Any;
const planche = await charger('./planche-primitives.tsx');
test.after(() => vite.close());

const css = readFileSync(new URL('./primitives.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const palette = readFileSync(new URL('./palette.css', import.meta.url), 'utf8');
const tokens = readFileSync(new URL('../../../../ui/tokens.css', import.meta.url), 'utf8');
const html = (c: Any, p: Any = {}, ...e: Any[]): string => rendre(h(c, p, ...e));
const compte = (texte: string, motif: RegExp) => (texte.match(motif) ?? []).length;
const rien = () => {};
/** The declarations of the rule whose selector is exactly `selecteur`. */
const regle = (selecteur: string): string => {
  const i = css.indexOf(`\n${selecteur} {`);
  assert.ok(i >= 0, `règle ${selecteur} absente`);
  return css.slice(css.indexOf('{', i) + 1, css.indexOf('}', i));
};
const px = (selecteur: string, propriete: string): number => {
  const v = regle(selecteur).match(new RegExp(`(?:^|[;\\s])${propriete}:\\s*([^;]+)`))?.[1]?.trim();
  assert.ok(v, `${selecteur} : ${propriete} absent`);
  return v === 'var(--cible)' ? 44 : parseFloat(v);
};

test('feuille : aucune couleur écrite, aucune transparence, aucun texte sous 14 px, chaque jeton lu existe', () => {
  assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b|\brgba?\(|\bhsla?\(|color-mix\(|gradient\(/i);
  for (const m of css.matchAll(/opacity:\s*([\d.]+)/g)) assert.equal(m[1], '1');
  const connus = new Set([...`${palette}${tokens}${css}`.matchAll(/(--[a-z0-9-]+)\s*:/g)].map((m) => m[1]));
  for (const m of css.matchAll(/var\((--[a-z0-9-]+)(,)?/g)) assert.ok(m[2] || connus.has(m[1]!) || /^--(k|etage)-/.test(m[1]!), `${m[1]} inconnu`);
  const tailles = [...css.matchAll(/font(?:-size)?:[^;}]*?(?:var\(--t-(\d+)\)|(\d+)px)/g)].map((m) => Number(m[1] ?? m[2]));
  assert.ok(tailles.length > 25);
  assert.ok(Math.min(...tailles) >= 14);
});

test('doigt : 44 px au moins pour chaque chose qui se touche sans être une ToucheTable, zone comprise', () => {
  // A label is drawn smaller: its zone goes beyond it. The inset counts from inside the edge (1.5 px).
  const zone = (dessin: string, apres: string) => px(dessin, 'height') - 3 + 2 * -px(apres, 'inset');
  assert.ok(zone('.ts-etiquette:where(.ts-effet)', '.ts-etiquette:where(button)::after') >= 44);
  assert.ok(zone('.ts-etiquette:where(.ts-qualite)', '.ts-etiquette:where(.ts-qualite)::after') >= 44);
  // Two rows of small ones: their zones do not overlap.
  assert.ok(px('.ts-etiquettes:where(:has(> .ts-qualite))', 'row-gap') + px('.ts-etiquette:where(.ts-qualite)', 'height') >= 44);
  assert.ok(px('.ts-mot::after', 'height') >= 44 && px('.ts-mot::after', 'min-width') >= 44);
  for (const s of ['.ts-coche', '.ts-segments .choix-segmente [role="radio"]']) assert.ok(px(s, 'min-height') >= 44, s);
  for (const s of ['.ts-champ', '.ts-autre-saisie', '.ts-chiffres .case-boite-chiffre, .ts-chiffres .compteur-saisie', '.ts-des-libres > :where(button)', '.ts-touche-de']) assert.ok(px(s, 'height') >= 44, s);
  assert.match(regle('.ts-onglets .onglets-liste [role="tab"]'), /min-height: var\(--ts-onglets-haut, 56px\)/);
  for (const s of ['.ts-son', '.ts-fait', '.ts-vue', '.ts-nombre', '.ts-bas > :where(.ts-nombre)']) assert.ok(px(s, 'min-height') >= 48, s);
});

test('placerBulle : dessous et centrée ; ramenée dans l’écran, la flèche reste sur l’ancre ; dessus quand il n’y a plus de place', () => {
  const visible = { left: 0, top: 0, width: 1366, height: 1024 };
  const taille = { largeur: 300, hauteur: 120 };
  assert.deepEqual(P.placerBulle({ left: 600, top: 200, width: 100, height: 40 }, taille, visible), { x: 500, y: 250, fleche: 150, dessus: false });
  assert.deepEqual(P.placerBulle({ left: 1290, top: 200, width: 60, height: 40 }, taille, visible), { x: 1058, y: 250, fleche: 262, dessus: false });
  assert.deepEqual(P.placerBulle({ left: 0, top: 200, width: 20, height: 40 }, taille, visible), { x: 8, y: 250, fleche: 26, dessus: false });
  assert.deepEqual(P.placerBulle({ left: 600, top: 950, width: 100, height: 40 }, taille, visible), { x: 500, y: 820, fleche: 150, dessus: true });
  // No room either way: below, the arrow still true.
  assert.equal(P.placerBulle({ left: 600, top: 60, width: 100, height: 40 }, taille, { ...visible, height: 200 }).dessus, false);
});

test('CorpsBulle : un état annoncé, ou un groupe nommé quand elle porte des touches', () => {
  assert.match(html(P.CorpsBulle, { titre: 'Fumée', texte: 'x', duree: '2 rounds' }), /^<div class="ts-bulle ts-fam-ident" role="status">/);
  assert.match(html(P.CorpsBulle, { titre: 'Fumée', famille: 'comp', actions: h('button') }), /^<div class="ts-bulle ts-fam-comp" role="group" aria-label="Fumée">/);
});

test('Étiquette et mot : un bouton fermé quand il y a une bulle, sinon on lit ; la barre au pied n’est que sur le bouton', () => {
  assert.match(html(P.Etiquette, { nom: 'Fumée', valeur: '−4', reste: 2, famille: 'comp', bulle: { texte: 'x' } }), /^<button type="button" class="ts-etiquette ts-effet ts-fam-comp" aria-expanded="false" aria-label="Fumée, −4, encore 2 : voir l’effet">/);
  const lue = html(P.Etiquette, { nom: 'Fumée', taille: 'qualite' });
  assert.match(lue, /^<span class="ts-etiquette ts-qualite ts-fam-comp">/);
  assert.doesNotMatch(regle('.ts-etiquette'), /--pied/);
  assert.match(regle('.ts-etiquette:where(button)'), /inset 0 -3px 0 var\(--pied\)/);
  assert.equal(html(P.MotTouchable, { onToucher: rien }, 'Réparer 8'), '<button type="button" class="ts-mot">Réparer 8</button>');
  assert.match(html(P.MotTouchable, { famille: 'comp', bulle: { texte: 'x' } }, 'mot'), /class="ts-mot ts-teinte ts-fam-comp" aria-expanded="false"/);
  assert.match(html(P.MotTouchable, { vers: true }, 'mot'), /ts-mot ts-vers/);
});

test('Repère, capacité : l’état est dans la touche, et dans ses mots', () => {
  assert.match(html(P.Repere, { nom: 'Le badge', acquis: false, onChange: rien }), /ts-repere[^>]*aria-pressed="false"[^>]*>.*pas encore/);
  assert.match(html(P.Repere, { nom: 'Le badge', acquis: true, mots: ['à copier', 'copié'], onChange: rien }), /aria-pressed="true"[^>]*>.*copié/);
  assert.match(html(P.Capacite, { nom: 'Sang-froid', utilisee: true, onChange: rien }), /ts-depensee[^>]*aria-label="Sang-froid, 1 \/ scène : utilisée, la rendre" aria-pressed="true"/);
  assert.match(html(P.Capacite, { nom: 'Sang-froid', utilisee: false, onChange: rien }), /aria-pressed="false">Utiliser</);
});

test('De : les six dés ont leur dessin, un autre prend le plus proche ; un dé écarté est éteint sans filtre ; chacun a son filtre', () => {
  const dessins = P.DES_DESSINES.map((faces: number) => html(P.De, { faces, valeur: faces }).match(/points="([^"]+)"/)![1]);
  assert.equal(new Set(dessins).size, 6);
  assert.equal(html(P.De, { faces: 3, valeur: 2 }).match(/points="([^"]+)"/)![1], dessins[1]);
  assert.equal(html(P.De, { faces: 100, valeur: 42 }).match(/points="([^"]+)"/)![1], dessins[3]);
  assert.match(html(P.De, { faces: 6, valeur: 5 }), /^<svg class="ts-de"[^>]*aria-hidden="true"><filter id="([^"]+)".*filter="url\(#\1\)"/);
  const ecarte = html(P.De, { faces: 6, valeur: 1, ecarte: true, nom: '1, écarté' });
  assert.match(ecarte, /class="ts-de ts-ecarte"[^>]*role="img" aria-label="1, écarté"/);
  assert.doesNotMatch(ecarte, /<filter|filter=/);
  const deux = rendre(h('div', null, h(P.De, { faces: 6, valeur: 1 }), h(P.De, { faces: 6, valeur: 2 })));
  assert.equal(new Set([...deux.matchAll(/<filter id="([^"]+)"/g)].map((m) => m[1])).size, 2);
});

test('DesLibres, ToucheDe : sept touches nommées ; l’icône seule a son nom et la couleur du jet', () => {
  const html7 = html(P.DesLibres, { onLancer: rien });
  assert.deepEqual([...html7.matchAll(/<button[^>]*aria-label="([^"]+)"/g)].map((m) => m[1]), ['Lancer un d4', 'Lancer un d6', 'Lancer un d8', 'Lancer un d10', 'Lancer un d12', 'Lancer un d20', 'Lancer 2 d6']);
  assert.match(html(P.ToucheDe, { famille: 'psy', nom: 'Lancer' }), /class="ts-touche ts-jet ts-fam-psy ts-touche-de" aria-label="Lancer"/);
});

test('ToucheSon : chaque lecture du contrat a son pictogramme, le carré plein quand il joue', () => {
  const icone = (p: Any) => html(P.ToucheSon, { titre: 'Le quai', ...p }).match(/lucide-([a-z0-9-]+)/)![1];
  assert.equal(new Set(LECTURES_SON.map((lecture) => icone({ lecture, joue: false }))).size, LECTURES_SON.length);
  for (const lecture of LECTURES_SON) assert.equal(icone({ lecture, joue: true }), 'square');
  assert.match(html(P.ToucheSon, { titre: 'Le quai', joue: true }), /aria-pressed="true"/);
});

test('Segments, onglets, coche, champs : le rôle, le nom et l’état de chacun', () => {
  const options = [{ valeur: 'a', libelle: 'En état' }, { valeur: 'b', libelle: 'Coupé' }];
  const s = html(P.SegmentsTable, { nom: 'État', options, valeur: 'b', ton: 'abime', large: true, onChange: rien });
  assert.match(s, /^<div class="ts-segments ts-ton-abime ts-large">.*role="radiogroup" aria-label="État"/);
  assert.match(s, /aria-checked="true"[^>]*>Coupé/);
  const o = html(P.OngletsTable, { nom: 'Vues', onglets: [{ id: 'n', libelle: 'Notes' }, { id: 'c', libelle: 'Combat' }], actif: 'c', onChange: rien });
  assert.match(o, /^<div class="ts-onglets">.*role="tablist" aria-label="Vues"/);
  assert.match(o, /aria-selected="true"[^>]*>Combat/);
  assert.match(html(P.Coche, { nom: 'Mina participe', cochee: true, onChange: rien }), /^<button type="button" role="checkbox" class="ts-coche" aria-checked="true" aria-label="Mina participe">/);
  assert.match(html(P.Coche, { cochee: false, onChange: rien }, 'Mina'), /aria-checked="false"><i aria-hidden="true"><\/i><span>Mina<\/span>/);
  assert.match(html(P.ChampTable, { nom: 'Chercher', exemple: 'un nom', valeur: '', onChange: rien }), /^<label class="ts-champ"><input[^>]*aria-label="Chercher" placeholder="un nom" value=""/);
  assert.match(html(P.ZoneTable, { nom: 'Notes', valeur: 'x', onChange: rien }), /^<textarea class="ts-zone" aria-label="Notes">x<\/textarea>$/);
});

test('Réglage : deux touches rondes, 6 px entre les trois ; à zéro la case n’est grise que pour des PV ; chaque borne éteint sa touche', () => {
  const r = (p: Any) => html(P.Reglage, { nom: 'PV', valeur: 0, maximum: 5, onChange: rien, ...p });
  assert.equal(compte(r({}), /ts-ronde/g), 2);
  assert.match(r({}), /<button[^>]*disabled=""[^>]*aria-label="Retirer un : PV"/);
  assert.match(r({ valeur: 5 }), /<button[^>]*disabled=""[^>]*aria-label="Ajouter un : PV"/);
  assert.doesNotMatch(r({}), /zero/);
  assert.match(r({ gris: true }), /ts-reglage ts-zero.*case-boite-chiffre zero/);
  assert.match(r({ saisie: true, refus: 'Entre 0 et 5.' }), /<input.*role="alert">Entre 0 et 5\./);
  assert.match(regle('.ts-reglage .vx-stepper'), /gap: var\(--ecart-l\)/);
});

test('Jetons : un plein en prend un, un vide en rend un ; en rangées de cinq au-delà de six ; en lecture, une image', () => {
  const j = (p: Any) => html(P.JetonsTable, { famille: 'objet', nom: 'PC', reste: 2, total: 4, onChange: rien, ...p });
  assert.equal(compte(j({}), /data-etat="plein"/g), 2);
  assert.match(j({}), /aria-label="PC 1 : disponible"/);
  assert.doesNotMatch(j({}), /repeat/);
  assert.match(j({ total: 8 }), /repeat\(5, 44px\)/);
  assert.match(j({ lecture: true }), /role="img" aria-label="PC : 2 sur 4"/);
  assert.match(j({ onChange: undefined }), /role="img"/);
});

test('Effort : le reste est ce que les lignes n’ont pas pris, il arrête le plus ; « Rendre » s’éteint sur une ligne vide', () => {
  const lignes = (a: number, b: number) => [{ cle: 'scene', nom: 'Scène', quoi: 'de la scène', engage: a }, { cle: 'jour', nom: 'Journée', quoi: 'de la journée', engage: b }];
  const reste2 = html(P.Effort, { total: 3, lignes: lignes(1, 0), onChange: rien });
  assert.match(reste2, /reste <strong>2<\/strong> sur 3/);
  const eteintes = (t: string) => [...t.matchAll(/<button[^>]*disabled=""[^>]*aria-label="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(eteintes(reste2), ['Effort de la journée : en rendre un', 'Rendre l’Effort de la journée']);
  assert.deepEqual(eteintes(html(P.Effort, { total: 2, lignes: lignes(1, 1), onChange: rien })), ['Effort de la scène : en engager un', 'Effort de la journée : en engager un']);
  // More engaged than there is (the sheet changed): nothing negative is written.
  assert.match(html(P.Effort, { total: 1, lignes: lignes(1, 1), onChange: rien }), /reste <strong>0<\/strong> sur 1/);
});

test('Portrait, camp : les initiales sans les petits mots ; le tour, le montré et l’éteint ; le mot d’un allié et d’un neutre', () => {
  for (const [nom, i] of [['Ilse Varn', 'IV'], ['La Mante', 'M'], ['Gardes du relais', 'GR'], ['L’Ombre', 'O'], ['le', 'L'], ['Élan', 'É'], ['  ', '?']]) assert.equal(P.initiales(nom), i, nom);
  assert.match(html(P.Portrait, { nom: 'Ilse Varn' }), /^<span class="ts-portrait" style="width:72px"><span class="ts-initiales" aria-hidden="true">IV<\/span><\/span>$/);
  assert.match(html(P.Portrait, { nom: 'Ilse Varn', src: 'x.webp', taille: 'l', tour: true, montre: true, eteint: true, cadrage: 20, dit: 'Ilse Varn' }), /<span class="ts-portrait ts-grand ts-tour ts-montre ts-eteint" style="width:128px;--ts-cadrage:20%" role="img" aria-label="Ilse Varn"><img src="x.webp" alt=""\/>/);
  // Stretched: no width of its own, it fills the box it is put in.
  assert.equal(html(P.Portrait, { nom: 'Le Colibri', taille: 'plein' }), '<span class="ts-portrait ts-plein"><span class="ts-initiales" aria-hidden="true">C</span></span>');
  const mots = P.CAMPS.map((camp: string) => html(P.Camp, { camp }, 'x').match(/ts-camp-mot">([^<]+)/)?.[1]);
  assert.deepEqual(mots, [undefined, undefined, 'allié', 'neutre']);
  assert.doesNotMatch(html(P.Camp, { camp: 'allie', mot: false }, 'x'), /ts-camp-mot/);
});

test('ChoixVisibilite : une vue du contrat après l’autre, et retour à la première', () => {
  let vue: string = VUES_PARTICIPANT[0];
  const vues: string[] = [];
  for (let i = 0; i < VUES_PARTICIPANT.length; i++) {
    vues.push(vue);
    P.ChoixVisibilite({ vue, onChange: (v: string) => { vue = v; } }).props.onClick();
  }
  assert.deepEqual([...vues].sort(), [...VUES_PARTICIPANT].sort());
  assert.equal(vue, VUES_PARTICIPANT[0]);
  assert.match(html(P.ChoixVisibilite, { vue: 'cache', de: 'Rhea', onChange: rien }), /aria-label="Rhea, Caché : les joueurs ne le voient pas, changer"/);
});

test('ChoixCible : une touche par cible, « Raté » à la fin seulement s’il se peut ; choisie, elle le dit ; impossible, elle reste et dit pourquoi', () => {
  const cibles = [{ cle: 'a', nom: 'Ilse Varn', camp: 'joueurs', precision: 'CA 15' }, { cle: 'b', nom: 'Rhea Maddox', camp: 'ennemi', precision: 'à terre', impossible: true }];
  const seule = html(P.ChoixCible, { cibles, onChoisir: rien });
  assert.equal(compte(seule, /<button/g), 2);
  assert.doesNotMatch(seule, /aria-pressed/);
  assert.match(seule, /<button[^>]*disabled="".*à terre/);
  const tout = html(P.ChoixCible, { cibles, choisies: ['a'], onChoisir: rien, onRate: rien });
  assert.equal(compte(tout, /aria-pressed="true"/g), 1);
  assert.equal(compte(tout, /ts-cible-marque/g), 1);
  assert.match(tout, /aria-label="Raté : personne n’est touché"[^>]*>.*<b>Raté<\/b><\/button><\/div>$/);
});

test('ClavierNombre : de la première à la dernière touche ; une marque a son mot ; l’état seulement si on le tient', () => {
  const c = (p: Any) => html(P.ClavierNombre, { nom: 'Dégâts', onChoisir: rien, ...p });
  assert.equal(compte(c({}), /<button/g), 20);
  const d6 = c({ a: 6, colonnes: 6, choisi: 3, marques: { 1: { sens: 'alerte', mot: 'choc' }, 6: { sens: 'bon' } }, dit: (n: number) => `face ${n}` });
  assert.match(d6, /ts-danger ts-nombre" aria-label="face 1, choc" aria-pressed="false">1<small>choc<\/small>/);
  assert.match(d6, /ts-nombre ts-bon" aria-label="face 6"/);
  assert.match(d6, /aria-label="face 3" aria-pressed="true"/);
  assert.doesNotMatch(c({}), /aria-pressed|<form/);
  assert.match(c({ a: 6, choisi: null }), /aria-pressed="false"/);
  assert.match(c({ autre: 99, choisi: 31 }), /<form.*placeholder="31".*disabled=""[^>]*>Valider/);
});

test('Jet, bloc, pastille, vignette : jamais de verdict sur un jet ; le bloc est nommé par son titre ; la vignette dit ce que les joueurs voient', () => {
  const jet = html(P.JetTable, { titre: 'Réparer', des: [{ valeur: 4, faces: 6 }, { valeur: 1, faces: 6, garde: false }], bonus: [], total: 5, dit: 'difficulté 8', resultat: undefined });
  assert.doesNotMatch(jet, /réussi|raté/i);
  assert.match(jet, /aria-label="4, gardé"><svg class="ts-de".*aria-label="1, écarté"><svg class="ts-de ts-ecarte"/);
  assert.match(html(P.BlocTable, { famille: 'combat', titre: 'Tactique', outils: h(P.MjSeul) }, 'x'), /^<section class="ts-bloc ts-fam-combat" aria-labelledby="([^"]+)"><h2><span id="\1">Tactique<\/span><span class="ts-pastille ts-sens-mj">/);
  assert.match(html(P.PastilleTable, {}, 'Pas son tour'), /^<span class="ts-pastille">/);
  const v = (p: Any) => html(P.VignetteTable, { titre: 'Le quai', src: 'x', onToucher: rien, ...p });
  assert.match(v({ montree: true, surprise: true }), /ts-montree" aria-pressed="true".*À l’écran/);
  assert.match(v({ surprise: true }), /ts-surprise" aria-pressed="false".*Surprise/);
});

test('planche : quatre parties à un titre, et chaque composant y est', () => {
  const page = html(planche.Primitives);
  for (const partie of [1, 2, 3, 4]) assert.equal(compte(html(planche.Primitives, { partie }), /<h1>/g), 1);
  for (const c of ['ts-son', 'ts-touche-de', 'ts-mot', 'ts-segments', 'ts-nombre', 'ts-autre-nombre', 'ts-cible', 'ts-rate', 'ts-fait', 'ts-coche', 'ts-onglets', 'ts-champ', 'ts-zone', 'ts-vue', 'case-boite', 'ts-reglage', 'ts-effort', 'ts-capacite', 'jetons-points', 'ts-etiquette', 'ts-bulle', 'ts-pastille', 'ts-de', 'ts-des-libres', 'ts-jet-lance', 'ts-portrait', 'ts-camp', 'ts-bloc', 'ts-vignette'])
    assert.match(page, new RegExp(`class="(?:[^"]* )?${c}[ "]`), c);
});
