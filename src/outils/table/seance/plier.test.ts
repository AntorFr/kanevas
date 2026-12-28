// The fold and its properties (session model § 3.4), on games drawn at random from a seed: the same seed plays the same game.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { recevoir, type Seance } from './appliquer.js';
import { compter, entreeCompte, pourquoi, type LigneLue } from './compter.js';
import { appliquerEcart, type Ecart } from './ecarts.js';
import { partsRecues, refsMortes } from './joueur.js';
import { HEROS_ESSAI, Partie, SEANCE_VIDE, hasardSeme, reglesEssai } from './monde-noyau.js';
import { plier, replier } from './plier.js';

const GRAINES = Array.from({ length: 25 }, (_, i) => i + 1);
const etats = (s: Seance): Record<string, unknown> => Object.fromEntries(Object.entries(s.etats).map(([k, d]) => [k, d.etat]));
const lues = (p: Partie): LigneLue[] => p.seance.journal.filter((l): l is LigneLue => !('illisible' in l));

/** One command at random. `toujours`: only those that can be undone at any time. */
function geste(p: Partie, tirer: () => number, toujours = false): object {
  const un = <T,>(l: readonly T[]): T => l[Math.floor(tirer() * l.length)]!;
  const heros = un(['j.antor', 'j.lise']);
  const coups = Object.keys((p.etat<{ coups: object } | undefined>('episode:quai'))?.coups ?? {});
  const choix: (() => object)[] = [
    () => ({ sorte: 'essai/heros:vie', pour: heros, donnees: { delta: Math.floor(tirer() * 13) - 7 } }),
    () => ({ sorte: 'essai/heros:niveau', pour: heros, donnees: { vie_max: 4 + Math.floor(tirer() * 10) } }),
    () => ({ sorte: 'essai/heros:boire', pour: heros, donnees: { objet: 'gourde' } }),
    () => ({ sorte: 'essai/duel:frapper', espace: 'episode:quai' }),
    () => ({ sorte: 'essai/duel:regler', espace: 'episode:quai', donnees: { coup: un(coups) ?? 'c-rien', sur: heros } }),
    () => p.socle('corriger', { espace: `entite:${heros}`, chemin: '/vie', delta: Math.floor(tirer() * 5) - 2 }),
  ];
  if (!toujours) {
    const id = un(lues(p)).entree.id;
    choix.push(
      () => ({ sorte: 'essai/duel:suivant', espace: 'episode:quai' }),
      () => p.socle('annuler', { cible: id }), () => p.socle('annuler', { cible: id }),
      () => p.socle('retablir', { cible: un(lues(p).filter((l) => l.entree.sorte.endsWith(':annuler')))?.entree.id ?? id }),
      () => p.socle('remettre', { espaces: ['episode:quai', `entite:${heros}`], repere: 'debut' }),
      () => p.socle('geste', { commandes: [
        { sorte: 'essai/heros:vie', forme: 1, donnees: { delta: -1 }, pour: 'j.antor' }, { sorte: 'essai/heros:vie', forme: 1, donnees: { delta: -1 }, pour: 'j.lise' },
      ] }),
      () => { const r = lues(p).filter((l) => l.entree.sorte.endsWith(':regler')); const l = un(r); return l
        ? { sorte: 'essai/duel:regler', espace: 'episode:quai', remplace: l.entree.id, donnees: { ...l.entree.donnees, sur: heros } }
        : { sorte: 'essai/duel:frapper', espace: 'episode:quai' }; },
    );
  }
  return un(choix)();
}
/** One command at random among those that settle blows and change what counts: undos, redos, changes and resets, mostly recent. */
function reprise(p: Partie, tirer: () => number): object {
  const un = <T,>(l: readonly T[]): T | undefined => l[Math.floor(tirer() * l.length)];
  const recentes = (fin: string): string[] => lues(p).filter((l) => l.entree.sorte.endsWith(fin)).slice(-6).map((l) => l.entree.id);
  const sur = un(['j.antor', 'j.lise']);
  const coup = un(Object.keys(p.etat<{ coups: object }>('episode:quai').coups).slice(-3)) ?? 'c-rien';
  const regler = { sorte: 'essai/duel:regler', espace: 'episode:quai', donnees: { coup, sur } };
  const des = tirer();
  if (des < 0.2) return { sorte: 'essai/duel:frapper', espace: 'episode:quai' };
  if (des < 0.4) return { ...regler, ...(tirer() < 0.5 ? { cause: un(recentes(':frapper')) } : {}) };
  if (des < 0.55) {
    const id = un(recentes(':regler'));
    return id === undefined ? regler : { ...regler, remplace: id, donnees: { ...p.ligne(id).entree.donnees, sur } };
  }
  if (des < 0.75) return p.socle('annuler', { cible: un([...recentes(':regler'), ...recentes(':frapper'), ...recentes(':remettre')]) ?? 'srv.1' });
  if (des < 0.95) return p.socle('retablir', { cible: un(recentes(':annuler')) ?? 'srv.1' });
  return p.socle('remettre', { espaces: tirer() < 0.5 ? ['episode:quai'] : ['episode:quai', `entite:${sur}`], repere: 'debut' });
}
/** The state folded from nothing, by the plainest code there is. */
function toutReplier(s: Seance): Record<string, unknown> {
  return Object.fromEntries(Object.keys(s.etats).map((espace) => [espace, replier(s.journal, espace, { pli: null, pli_rang: 0 })]));
}

test('un écart qui n\'a plus de sens est sans effet et se nomme ; les autres continuent', () => {
  const ecarts: Ecart[] = [
    { espace: 'x', chemin: '/coups/a/sur', g: 'valeur', apres: 'lise' }, { espace: 'x', chemin: '/vie', g: 'nombre', delta: -2 },
  ];
  const r = plier({ vie: 5, coups: {} }, ecarts);
  assert.deepEqual(r.doc, { vie: 3, coups: {} });
  assert.deepEqual(r.vains.map((v) => v.ecart), [ecarts[0]]);
});

test('à chaque pas, l\'état est le pli des écarts qui comptent, d\'où qu\'on parte', () => {
  let joues = 0;
  let refuses = 0;
  for (const graine of GRAINES) {
    const p = Partie.enDuel(undefined, graine);
    const { reel } = hasardSeme(graine * 97);
    for (let i = 0; i < 40; i++) {
      const avant = p.seance;
      const copie = JSON.stringify(avant);
      const r = p.essayer(geste(p, reel));
      assert.equal(JSON.stringify(avant), copie, 'la séance de départ n\'est jamais touchée');
      if ('refus' in r) { refuses += 1; assert.equal(p.seance, avant); continue; }
      joues += 1;
      assert.deepEqual(etats(p.seance), toutReplier(p.seance), `graine ${graine}, pas ${i}`);
      for (const [espace, doc] of Object.entries(p.seance.etats)) assert.deepEqual(doc.etat, replier(p.seance.journal, espace, doc));
    }
  }
  assert.ok(joues > 400 && refuses > 50, `${joues} jouées, ${refuses} refusées : le tirage doit faire les deux`);
});

test('à chaque pas, ce que lit un joueur montre exactement ce qui compte, et un coup n\'a jamais deux règlements vivants', () => {
  const lecteurs = [[], [{ cle: 'j.lise', pid: 'x' }], [{ cle: 'j.lise', pid: 'x' }, { cle: 'j.antor', pid: 'y' }]];
  let reprises = 0;
  const refuses = new Set<string>();
  for (let graine = 1; graine <= 100; graine++) {
    const p = Partie.enDuel(undefined, graine);
    const { reel } = hasardSeme(graine * 53);
    for (let i = 0; i < 60; i++) {
      const joue = p.essayer(reprise(p, reel));
      if ('refus' in joue) { refuses.add(joue.refus.code); continue; }
      const c = compter(p.seance.journal);
      const lignes = lues(p);
      const parRef = new Map(lignes.flatMap((l) => (l.public ? [[l.public.ref, l.public] as const] : [])));
      const comptent = lignes.filter((l) => l.public && 'table' in l.public && pourquoi(c, l) === null).map((l) => l.public!.ref);
      for (const tenus of lecteurs) {
        const recues = lignes.flatMap((l) => partsRecues(l.public, tenus, (r) => parRef.get(r)));
        const mortes = refsMortes(recues);
        assert.deepEqual([...new Set(recues.filter((r) => 'part' in r && !mortes.has(r.ref)).map((r) => r.ref))], comptent, `graine ${graine}, pas ${i}`);
      }
      reprises += p.ligne(lignes.at(-1)!.entree.id).public?.annule === undefined ? 0 : 1;
      const regles = lignes.filter((l) => l.entree.sorte.endsWith(':regler') && entreeCompte(c, l)).map((l) => l.entree.donnees.coup);
      assert.equal(new Set(regles).size, regles.length, `graine ${graine}, pas ${i} : deux règlements vivants`);
    }
  }
  assert.ok(reprises > 400 && refuses.has('ecrit_depuis'), `${reprises} reprises, refus : ${[...refuses].join(', ')}`);
});

test('plier d\'une traite rend ce que rend chaque écart plié sur une copie, sans toucher ni la base ni les écarts', () => {
  for (const graine of GRAINES) {
    const p = Partie.enDuel(undefined, graine);
    const { reel } = hasardSeme(graine * 71);
    for (let i = 0; i < 40; i++) p.essayer(geste(p, reel));
    for (const [espace, doc] of Object.entries(p.seance.etats)) {
      const ecarts = lues(p).flatMap((l) => l.entree.ecarts.filter((e) => e.espace === espace));
      const copie = JSON.stringify([doc.pli, ecarts]);
      let attendu: unknown = doc.pli;
      for (const e of ecarts) { const r = appliquerEcart(attendu, e); if ('doc' in r) attendu = r.doc; }
      assert.equal(JSON.stringify(plier(doc.pli, ecarts).doc), JSON.stringify(attendu), `graine ${graine}, ${espace}`);
      assert.equal(JSON.stringify([doc.pli, ecarts]), copie);
    }
  }
});

test('annuler puis rétablir rend le même état, pour toute entrée qui s\'annule', () => {
  let n = 0;
  for (const graine of GRAINES) {
    const p = Partie.enDuel(undefined, graine);
    const { reel } = hasardSeme(graine * 31);
    for (let i = 0; i < 15; i++) p.essayer(geste(p, reel));
    for (const l of lues(p)) {
      const avant = etats(p.seance);
      const r = p.essayer(p.socle('annuler', { cible: l.entree.id }));
      if ('refus' in r) continue;
      p.retablir(r.lignes[0]!.entree.id);
      assert.deepEqual(etats(p.seance), avant, `graine ${graine}, ${l.entree.sorte}`);
      n += 1;
    }
  }
  assert.ok(n > 150, String(n));
});

test('annuler toutes les entrées, dans un ordre tiré au hasard, rend la base', () => {
  for (const graine of GRAINES) {
    const p = Partie.enDuel(undefined, graine);
    const base = etats(p.seance);
    const debut = p.seance.journal.length;
    const { reel } = hasardSeme(graine * 13);
    for (let i = 0; i < 25; i++) p.essayer(geste(p, reel, true));
    const reste = lues(p).slice(debut);
    assert.ok(reste.length > 10);
    while (reste.length > 0) {
      const [l] = reste.splice(Math.floor(reel() * reste.length), 1);
      if (entreeCompte(compter(p.seance.journal), l!)) p.annuler(l!.entree.id);
    }
    assert.deepEqual(etats(p.seance), base, `graine ${graine}`);
  }
});

test('l\'ordre d\'arrivée de deux entrées d\'espaces différents ne change rien', () => {
  for (const graine of GRAINES) {
    const { reel } = hasardSeme(graine);
    const a = { sorte: 'essai/heros:vie', pour: 'j.antor', donnees: { delta: Math.floor(reel() * 9) - 5 } };
    const b = { sorte: 'essai/heros:vie', pour: 'j.lise', donnees: { delta: Math.floor(reel() * 9) - 5 } };
    const [p, q] = [Partie.enDuel(), Partie.enDuel()];
    for (const c of [a, b]) p.jouer(c);
    for (const c of [b, a]) q.jouer(c);
    assert.deepEqual(etats(p.seance), etats(q.seance));
  }
});

test('après une remise, annuler une entrée d\'avant ne change pas l\'espace remis', () => {
  const p = Partie.enDuel();
  const vie = p.etat('entite:j.lise');
  const { coup } = p.frapper();
  const regle = p.jouer({ sorte: 'essai/duel:regler', espace: 'episode:quai', donnees: { coup, sur: 'j.lise' } });
  p.jouer(p.socle('remettre', { espaces: ['episode:quai'], repere: 'debut' }));
  const remis = p.etat('episode:quai');
  assert.notDeepEqual(p.etat('entite:j.lise'), vie, 'la vie n\'était pas dans la remise');
  p.annuler(regle);
  assert.deepEqual(p.etat('episode:quai'), remis);
  assert.deepEqual(p.etat('entite:j.lise'), vie, 'mais ce qu\'elle avait fait ailleurs s\'annule');
});

test('le journal d\'une partie, rangé entrée par entrée chez un autre, y rend les mêmes états', () => {
  const regles = reglesEssai();
  for (const graine of GRAINES) {
    const p = Partie.enDuel(regles, graine);
    const { reel } = hasardSeme(graine * 7);
    for (let i = 0; i < 30; i++) p.essayer(geste(p, reel));
    let s = SEANCE_VIDE;
    for (const [i, l] of lues(p).entries()) {
      const r = recevoir(s, regles, { bail: 'srv', n: i + 1, texte: JSON.stringify(l.entree), public: l.public && JSON.stringify(l.public), recuLe: '2030-01-09T23:00:00Z' });
      assert.equal(r.refus, null);
      s = r.seance;
    }
    assert.deepEqual(etats(s), etats(p.seance), `graine ${graine}`);
    const plis = (x: Seance): unknown => Object.entries(x.etats).map(([k, d]) => [k, d.module, d.forme, d.pli, d.pli_rang, d.depart, d.alerte]);
    assert.deepEqual(plis(s), plis(p.seance));
  }
});

test('même état, même commande, mêmes dés : même résultat, à l\'octet près', () => {
  const jouer = (): string => {
    const p = Partie.enDuel(undefined, 5);
    const { reel } = hasardSeme(55);
    for (let i = 0; i < 40; i++) p.essayer(geste(p, reel));
    return JSON.stringify(p.seance);
  };
  assert.equal(jouer(), jouer());
});

test('la borne se relit quand on replie : annuler un gain de niveau n\'écrase pas un soin déjà borné', () => {
  const p = Partie.ouverte();
  const pour = 'j.lise';
  const niveau = p.jouer({ sorte: 'essai/heros:niveau', pour, donnees: { vie_max: 9 } });
  p.jouer({ sorte: 'essai/heros:vie', pour, donnees: { delta: 20 } });
  assert.equal(p.etat('entite:j.lise').vie, 9);
  p.annuler(niveau);
  assert.equal(p.etat('entite:j.lise').vie, HEROS_ESSAI[1]!.amorce.vie);
});
