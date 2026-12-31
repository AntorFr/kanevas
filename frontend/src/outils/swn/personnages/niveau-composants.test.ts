// kanevas-personnages-monter-composants: the markup of the level components (docs/charte.md « Components of `kanevas-personnages-monter` »).
// Expected markup and words are written by hand from the task's exit criterion; the gestures and the look are in `niveau-composants-dom.test.ts`.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { createServer } from 'vite';

const require = createRequire(import.meta.url);
const { createElement: h } = require('react') as typeof import('react');
const { renderToStaticMarkup } = require('react-dom/server') as typeof import('react-dom/server');
const vite = await createServer({ configFile: false, ssr: { external: ['react-router-dom', 'react-router'] }, root: import.meta.dirname, server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent',
  // `useConnexionPerdue` has no server snapshot: the server rendering reads a connection that holds.
  plugins: [{ name: 'connexion-tenue', enforce: 'pre', resolveId: (id) => (id === '../api' ? '\0api' : null), load: (id) => (id === '\0api' ? 'export const useConnexionPerdue = () => false;' : null) }],
});
test.after(() => vite.close());
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const charger = async (chemin: string): Promise<any> => vite.ssrLoadModule(chemin);
const { BandeauEtapes } = await charger('./bandeau-etapes.tsx');
const { CarteTalent } = await charger('./carte-talent.tsx');
const { BarreXp } = await charger('./barre-xp.tsx');
const { PastillesNiveau } = await charger('./pastilles-niveau.tsx');
const { LigneValeur } = await charger('../../../ui/ligne-valeur.tsx');
const { CaseValeur } = await charger('../../../ui/case-valeur.tsx');
const { Bouton, Champ } = await charger('../../../ui/composants.tsx');
const { Onglets } = await charger('../../../ui/onglets.tsx');

const rendu = (c: unknown, p: Record<string, unknown> = {}) => renderToStaticMarkup(h(c as never, p as never));
const bouton = (html: string, texte: string) => {
  const b = [...html.matchAll(/<button[^>]*>[\s\S]*?<\/button>/g)].map((m) => m[0]).filter((x) => x.replace(/<[^>]*>/g, '').replace(/&#x27;/g, "'") === texte);
  assert.equal(b.length, 1, `un bouton « ${texte} » : ${html}`);
  return b[0]!;
};

const bandeau = (etapes: { nom: string; fait: boolean; onChoisir?: () => void }[], autres: Record<string, unknown> = {}) =>
  rendu(BandeauEtapes, { titre: 'Passage au niveau 2', etapes, onFini: () => {}, ...autres });

test('BandeauEtapes : la section porte son titre et chaque étape dit « fait » ou « à faire »', () => {
  const html = bandeau([{ nom: 'Talent', fait: true }, { nom: 'PV', fait: false }]);
  assert.match(html, /^<section[^>]*aria-label="Passage au niveau 2"/);
  const etapes = [...html.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/g)].map((m) => m[1]!.replace(/<span[^>]*aria-hidden="true">[^<]*<\/span>/g, '').replace(/<[^>]*>/g, ''));
  assert.deepEqual(etapes, ['Talent, fait', 'PV, à faire']);
});

test('BandeauEtapes : « C’est fini » est inerte et le dit tant qu’une étape reste', () => {
  const html = bandeau([{ nom: 'Talent', fait: true }, { nom: 'PV', fait: false }]);
  const fini = bouton(html, "C'est fini");
  assert.match(fini, /aria-disabled="true"/);
  const id = /aria-describedby="([^"]+)"/.exec(fini)?.[1];
  assert.ok(id, 'le bouton est décrit');
  assert.ok(html.includes(`<span id="${id}" class="pj-cache">Il reste des étapes</span>`), html);
});

test('BandeauEtapes : toutes les étapes faites, « C’est fini » est actif et sans description', () => {
  const html = bandeau([{ nom: 'Talent', fait: true }, { nom: 'PV', fait: true }]);
  assert.doesNotMatch(bouton(html, "C'est fini"), /aria-disabled|aria-describedby/);
  assert.doesNotMatch(html, /Il reste des étapes/);
});

test('BandeauEtapes : « choisir » ne suit qu’une étape restante qui le demande', () => {
  const html = bandeau([{ nom: 'Classe', fait: true, onChoisir: () => {} }, { nom: 'Talent', fait: false, onChoisir: () => {} }, { nom: 'PV', fait: false }]);
  assert.deepEqual([...html.matchAll(/aria-label="(choisir[^"]*)"/g)].map((m) => m[1]), ['choisir : Talent']);
});

test('BandeauEtapes : les boîtes de points sont une seule région « status », celle à 0 est marquée vide ; sans points, aucune', () => {
  const html = bandeau([{ nom: 'PV', fait: false }], { points: [{ genre: 'libres', nombre: 3, usage: 'toute compétence' }, { genre: 'Expert', nombre: 0, usage: 'hors combat' }] });
  assert.equal((html.match(/role="status"/g) ?? []).length, 1);
  assert.deepEqual([...html.matchAll(/class="(bandeau-etapes-boite[^"]*)"><b>(\d+)<\/b>/g)].map((m) => [m[1], m[2]]), [['bandeau-etapes-boite', '3'], ['bandeau-etapes-boite vide', '0']]);
  assert.doesNotMatch(bandeau([{ nom: 'PV', fait: false }]), /role="status"/);
});

test('BandeauEtapes : l’annulation n’existe que donnée ; l’alerte est le premier enfant', () => {
  const sans = bandeau([{ nom: 'PV', fait: false }]);
  assert.equal((sans.match(/<button/g) ?? []).length, 1);
  const avec = bandeau([{ nom: 'PV', fait: false }], { annuler: { libelle: 'Annuler le niveau', onAnnuler: () => {} }, alerte: 'Connexion perdue' });
  assert.doesNotMatch(bouton(avec, 'Annuler le niveau'), /aria-disabled/);
  assert.match(avec, /^<section[^>]*><div class="bandeau-etapes-alerte">Connexion perdue<\/div>/);
  const attente = bandeau([{ nom: 'PV', fait: false }], { annuler: { libelle: 'Annuler le niveau', onAnnuler: () => {}, attente: true } });
  assert.match(bouton(attente, 'Annuler le niveau'), /aria-disabled="true"/);
});

const carte = (p: Record<string, unknown>) => rendu(CarteTalent, { nom: 'Spécialiste', ...p });
const COMPETENCES = [{ id: 'pilot', nom: 'Piloter' }, { id: 'shoot', nom: 'Tirer' }];

test('CarteTalent : un article nommé par son titre', () => {
  const html = carte({ resume: 'Relance les dés' });
  const id = /^<article[^>]*aria-labelledby="([^"]+)"/.exec(html)?.[1];
  assert.ok(id, html);
  assert.ok(html.includes(`<h3 id="${id}">Spécialiste</h3>`), html);
});

test('CarteTalent : « Prendre » est inerte tant que la compétence demandée n’est pas choisie', () => {
  const html = carte({ prendre: { competences: COMPETENCES, onPrendre: () => {} } });
  assert.match(bouton(html, 'Prendre'), /aria-disabled="true"/);
  assert.match(html, /<select/);
});

test('CarteTalent : une liste de compétences vide laisse « Prendre » inerte', () => {
  assert.match(bouton(carte({ prendre: { competences: [], onPrendre: () => {} } }), 'Prendre'), /aria-disabled="true"/);
});

test('CarteTalent : sans compétence demandée, « Prendre » est actif ; inerte pendant une autre écriture', () => {
  assert.doesNotMatch(bouton(carte({ prendre: { onPrendre: () => {} } }), 'Prendre'), /aria-disabled/);
  assert.match(bouton(carte({ prendre: { onPrendre: () => {}, attente: true } }), 'Prendre'), /aria-disabled="true"/);
});

test('CarteTalent refusée : la raison est écrite, rien à prendre', () => {
  const html = carte({ raison: 'Il faut Psychique', prendre: { competences: COMPETENCES, onPrendre: () => {} } });
  assert.match(html, />Il faut Psychique<\/p>/);
  assert.doesNotMatch(html, />Prendre<|<select/);
});

test('CarteTalent prise : « ✓ pris au niveau 2 », ni « Prendre » ni raison', () => {
  const html = carte({ marque: 'pris au niveau 2', raison: 'Déjà pris', prendre: { onPrendre: () => {} } });
  assert.match(html, />✓ pris au niveau 2<\/p>/);
  assert.doesNotMatch(html, /Déjà pris|>Prendre</);
});

test('CarteTalent : « ? » présent quand une aide est annoncée, même vide ; absent sinon', () => {
  assert.doesNotMatch(carte({}), /Aide :/);
  assert.match(carte({ aide: null }), /aria-label="Aide : Spécialiste"/);
});

test('PastillesNiveau : le point acheté est nommé et c’est le dernier plein', () => {
  const html = rendu(PastillesNiveau, { niveau: 1, neuf: true });
  assert.match(html, /aria-label="niveau 1, acheté à ce niveau"/);
  assert.deepEqual([...html.matchAll(/<i( class="([^"]*)")?>/g)].map((m) => m[2] ?? ''), ['plein', 'plein neuf', '', '', '']);
});

test('PastillesNiveau : une compétence non apprise n’a aucun point acheté', () => {
  const html = rendu(PastillesNiveau, { niveau: -1, neuf: true });
  assert.match(html, /aria-label="non appris"/);
  assert.doesNotMatch(html, /neuf|acheté/);
});

test('PastillesNiveau sans `neuf` : le rendu d’avant', () => {
  assert.equal(rendu(PastillesNiveau, { niveau: 1 }), '<span class="pastilles-niveau" role="img" aria-label="niveau 1"><i class="plein"></i><i class="plein"></i><i></i><i></i><i></i></span>');
});

test('BarreXp : remplie en proportion, bornée, muette au lecteur d’écran', () => {
  const barre = (valeur: number, total: number) => rendu(BarreXp, { valeur, total });
  assert.equal(barre(3, 12), '<div class="barre-xp" aria-hidden="true"><i style="width:25%"></i></div>');
  assert.match(barre(0, 12), /width:0%/);
  assert.match(barre(15, 12), /width:100%/);
  assert.match(barre(-3, 12), /width:0%/);
  assert.match(barre(0, 0), /width:100%/);
});

test('LigneValeur : `action` précède la valeur et `nouveau` marque la ligne', () => {
  const html = rendu(LigneValeur, { nom: 'Piloter', valeur: 'val', action: 'act', nouveau: true });
  assert.match(html, /^<li class="ligne-valeur" data-nouveau="">/);
  assert.match(html, /<span class="ligne-valeur-action">act<\/span><span class="ligne-valeur-valeur">val<\/span>/);
});

test('LigneValeur sans `action` ni `nouveau` (ou `false`, `null`) : le rendu d’avant', () => {
  const AVANT = '<li class="ligne-valeur"><div class="ligne-valeur-tete"><span class="ligne-valeur-texte"><span class="ligne-valeur-nom">Piloter</span></span><span class="ligne-valeur-valeur">1</span></div></li>';
  for (const p of [{}, { action: null, nouveau: false }, { action: false }]) assert.equal(rendu(LigneValeur, { nom: 'Piloter', valeur: 1, ...p }), AVANT);
});

test('CaseValeur : `nouveau` marque la case ; sans lui, le rendu d’avant', () => {
  const AVANT = '<div class="case-valeur simple" role="group" aria-label="CA 14"><span class="case-valeur-valeur" aria-hidden="true">14</span><span class="case-valeur-nom" aria-hidden="true">CA</span></div>';
  assert.equal(rendu(CaseValeur, { nom: 'CA', valeur: 14 }), AVANT);
  assert.equal(rendu(CaseValeur, { nom: 'CA', valeur: 14, nouveau: false }), AVANT);
  assert.equal(rendu(CaseValeur, { nom: 'CA', valeur: 14, nouveau: true }), AVANT.replace('aria-label="CA 14"', 'aria-label="CA 14" data-nouveau=""'));
});

test('Champ : `libelleMasque` garde le libellé lié au champ ; sans lui, aucune classe de plus', () => {
  const html = rendu(Champ, { etiquette: 'Dé 1', libelleMasque: true });
  const m = /<label class="lib-champ lib-masque" for="([^"]+)">Dé 1<\/label><input[^>]* id="([^"]+)"/.exec(html);
  assert.ok(m, html);
  assert.equal(m[1], m[2]);
  assert.doesNotMatch(html, /libelleMasque|libellemasque/);
  assert.match(rendu(Champ, { etiquette: 'Dé 1' }), /<label class="lib-champ" for=/);
});

test('Onglets : `marque` suit le libellé de son onglet, les autres sont inchangés', () => {
  const html = rendu(Onglets, { etiquette: 'S', actif: 'a', onChange: () => {}, prefixe: 'p', onglets: [{ id: 'a', libelle: 'Fiche' }, { id: 'b', libelle: 'Talents', marque: h('span', null, 'à faire') }] });
  assert.match(html, />Fiche<\/button>/);
  assert.match(html, />Talents <span>à faire<\/span><\/button>/);
});

test('Bouton : la variante « achat » est posée en classe', () => {
  assert.equal(rendu(Bouton, { variante: 'achat', petit: true }), '<button type="button" class="bouton achat petit"></button>');
});
