import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

// Tests d'ensemble de kanevas-personnages-monter, écrits depuis le critère de sortie (B-177, AD-personnages-monter-1 et 3) : sur un
// catalogue inventé, jamais une option offerte puis refusée ; une option refusée le reste à l'enregistrement ; aucune action acceptée ne
// laisse un problème de règles ; les points des cases baissent du coût écrit ; un niveau peut toujours se finir. Le catalogue est celui
// d'essai, enrichi d'entrées inventées (deuxième discipline, formation psychique, psychique sauvage, talent répétable, talent de PV à deux
// niveaux, technique répétable) : le marcheur est un outil « réutilisable sur tout catalogue ».
const { appliquerAction, calculer, marcheurAleatoire } = await import('./personnages/index.js');

const essai = JSON.parse(readFileSync(new URL('./exemples/catalogue-essai-personnages.json', import.meta.url), 'utf8'));

function riche(premiere: string) {
  const { catalogue: _c, version, ...natures } = JSON.parse(JSON.stringify(essai));
  natures.competences.push({ cle: 'prescience', nom: 'Prescience', donnees: { psychique: true } });
  natures.disciplines.push({ cle: 'prescience', nom: 'Prescience', donnees: { effort_seuils: [2] } });
  natures.techniques.push(
    { cle: 'voile', nom: 'Voile', donnees: { discipline: 'resonance', niveau: 1 } },
    { cle: 'lien', nom: 'Lien', donnees: { discipline: 'resonance', niveau: 2 } },
    { cle: 'presage', nom: 'Présage', donnees: { discipline: 'prescience', base: true } },
    { cle: 'echo', nom: 'Écho', donnees: { discipline: 'prescience', niveau: 1, repetable: true } },
    { cle: 'faille', nom: 'Faille', donnees: { discipline: 'prescience', niveau: 2 } },
  );
  natures.talents.push(
    { cle: 'formation', nom: 'Formation', donnees: { type: 'non_combat', psychique: 'requis', competence_bonus: ['resonance', 'prescience'], effets_calc: { formation_psychique: true }, niveau_1: 'a', niveau_2: 'b' } },
    { cle: 'sauvage', nom: 'Don sauvage', donnees: { type: 'non_combat', psychique: 'interdit', effets_calc: { psychique_sauvage: true, effort_sauvage: [1, 2] }, niveau_1: 'a', niveau_2: 'b' } },
    { cle: 'specialiste', nom: 'Spécialiste', donnees: { type: 'non_combat', repetable: true, competence_bonus: ['visee', 'conduite', 'furtivite'], niveau_1: 'a', niveau_2: 'b' } },
    { cle: 'cogneur', nom: 'Cogneur', donnees: { type: 'combat', competence_bonus: ['bagarre', 'corps-a-corps'], niveau_1: 'a', niveau_2: 'b' } },
    { cle: 'increvable', nom: 'Increvable', donnees: { type: 'combat', effets_calc: { pv_par_niveau: 2 }, niveau_1: 'a', niveau_2: 'b' } },
  );
  natures.classes.sort((a: any) => (a.cle === premiere ? -1 : 0));
  return { version, natures };
}

function hasard(graine: number) {
  let a = graine;
  return (n: number) => { a = (a * 48271) % 2147483647; return a % n; };
}

const depart = (classe: string, partielles: string[], discipline?: string) => ({
  classe, partielles,
  creation: { methode: 'import', instantane: { niveau: 1, attributs: { FOR: 10, DEX: 10, CON: 10, INT: 10, SAG: 10, CHA: 10 }, competences: discipline ? { [discipline]: 0 } : {}, talents: [], techniques: [], pv_max: 6, ...(discipline ? { discipline_partielle: discipline } : {}) } },
  niveaux: [] as any[],
});

const caisse = (o: any) => o.points.reste + o.points.reste_expert + (o.points.reste_comp ?? 0);

function offres(o: any) {
  const oui: { a: any; cout?: number }[] = [], non: any[] = [];
  const trier = (ok: boolean, a: any, cout?: number) => (ok ? oui.push({ a, cout }) : non.push(a));
  for (const c of o.competences) if (c.vers !== undefined) trier(c.ok, { geste: 'acheter', type: 'competence', id: c.id }, c.a_payer);
  for (const c of o.attributs) trier(c.ok, { geste: 'acheter', type: 'attribut', id: c.id }, c.cout);
  for (const c of o.techniques) trier(c.ok, { geste: 'acheter', type: 'technique', id: c.id }, c.a_payer);
  for (const t of o.talents?.permis ?? []) {
    const base = { geste: 'choisir_talent', id: t.id, niveau: t.niveau };
    if (t.competence) oui.push({ a: { ...base, competence: t.competence, competence_bonus: t.competence } });
    else if (t.bonus.length) for (const b of t.bonus) oui.push({ a: { ...base, competence_bonus: b } });
    else oui.push({ a: base });
  }
  for (const c of o.gratuites?.choix ?? []) if (!c.choisie) trier(c.ok, { geste: 'prendre_technique_gratuite', id: c.id });
  for (const c of o.gratuites?.retraits ?? []) trier(c.ok, { geste: 'retirer_technique_gratuite', id: c.id });
  for (const c of o.annulations) trier(c.ok, { geste: 'annuler_achat', type: c.type, id: c.id });
  return { oui, non };
}

const PROFILS: [string, string[], string | undefined][] = [
  ['lame', [], undefined], ['ingenieux', [], undefined], ['medium', [], 'resonance'], ['medium', [], 'prescience'],
  ['baroudeur', ['baroudeur-lame', 'baroudeur-ingenieux'], undefined],
];

test('B-177 : à chaque état, toute option offerte est acceptée sans problème de règles, toute option refusée le reste, les points baissent du coût écrit et le niveau peut se finir', () => {
  const vus = new Set<string>();
  for (const [classe, partielles, discipline] of PROFILS) {
    const catalogue = riche(classe);
    for (let graine = 1; graine <= 6; graine++) {
      const tirer = hasard(graine * 7919);
      const ctx = { catalogue, xp: 0, libre: true };
      let h: any = depart(classe, partielles, discipline);
      for (let pas = 0; pas < 60; pas++) {
        const ici = `${classe}/${discipline ?? '-'} graine ${graine} pas ${pas}`;
        const r = calculer({ ...h, libre: true }, catalogue);
        const o: any = r.options;
        const candidats: { a: any; cout?: number }[] = [];
        const L = r.fiche.niveau;
        if (L < 10) candidats.push({ a: { geste: 'passer_niveau' } });
        if (o) {
          const des = Array.from({ length: L }, () => 1 + tirer(6));
          candidats.push({ a: { geste: 'poser_des_pv', niveau: L, des } });
          const { oui, non } = offres(o);
          for (const a of non) assert.ok('refus' in appliquerAction(h, a, ctx), `${ici} : refusée à l'écran mais acceptée ${JSON.stringify(a)}`);
          candidats.push(...oui);
          for (const e of r.fiche.etapes) {
            if (e.fait) continue;
            const geste = e.nom === 'Points de vie' ? 'poser_des_pv' : e.nom === 'Un talent' ? 'choisir_talent' : /technique/.test(e.nom) ? 'prendre_technique_gratuite' : 'acheter';
            assert.ok(candidats.some((c) => c.a.geste === geste), `${ici} : étape « ${e.nom} » à faire sans aucun geste offert`);
          }
        }
        const suivants: any[] = [];
        for (const c of candidats) {
          const res: any = appliquerAction(h, c.a, ctx);
          assert.ok(!('refus' in res), `${ici} : offerte puis refusée ${JSON.stringify(c.a)} : ${res.refus?.raison} — ${JSON.stringify(h.niveaux)}`);
          const apres = calculer({ ...res.histoire, libre: true }, catalogue);
          assert.deepEqual(apres.problemes, [], `${ici} : problème après ${JSON.stringify(c.a)} — ${JSON.stringify(h.niveaux)}`);
          if (c.cout !== undefined && c.a.geste === 'acheter') {
            assert.equal(caisse(o) - caisse(apres.options), c.cout, `${ici} : coût écrit ${c.cout} de ${JSON.stringify(c.a)} — ${JSON.stringify(h.niveaux)}`);
          }
          vus.add(c.a.geste);
          suivants.push({ a: c.a, h: res.histoire });
        }
        // one gesture kind first, so that a long list of skills does not crowd the others out
        const gestes = [...new Set(suivants.map((s) => s.a.geste))];
        if (!gestes.length) break;
        const g = gestes[tirer(gestes.length)];
        const liste = suivants.filter((s) => s.a.geste === g);
        h = liste[tirer(liste.length)].h;
        if (tirer(15) === 0 && h.niveaux.length) h = (appliquerAction(h, { geste: 'annuler_niveau' }, ctx) as any).histoire;
      }
    }
  }
  for (const g of ['passer_niveau', 'acheter', 'choisir_talent', 'prendre_technique_gratuite', 'retirer_technique_gratuite', 'annuler_achat', 'poser_des_pv']) assert.ok(vus.has(g), `jamais offert : ${g}`);
});

test('AD-personnages-monter-3 : marcheurAleatoire, sur 50 graines et chaque classe en tête du catalogue, ne rend ni option offerte puis refusée ni faute', () => {
  for (const classe of ['lame', 'ingenieux', 'medium']) {
    const catalogue = riche(classe);
    const vus = new Set<string>();
    for (let graine = 1; graine <= 50; graine++) {
      const m = marcheurAleatoire(catalogue, graine);
      assert.deepEqual(m.refus, [], `${classe} graine ${graine}`);
      assert.deepEqual(m.erreurs, [], `${classe} graine ${graine}`);
      for (const e of m.etapes) vus.add(e.action.geste);
    }
    for (const g of ['passer_niveau', 'acheter', 'choisir_talent', 'poser_des_pv']) assert.ok(vus.has(g), `${classe} : jamais joué ${g}`);
  }
});

test('AD-personnages-monter-3 AD-personnages-17 : sur une autre progression (talents, coûts, niveaux requis), ni option offerte puis refusée ni faute', () => {
  const catalogue = riche('lame') as any;
  const d = catalogue.natures.progression[0].donnees;
  d.niveaux_talents = [3, 5, 7];
  d.cout_competence = [
    { vers_niveau: 0, cout: 2, niveau_perso_min: 1 }, { vers_niveau: 1, cout: 2, niveau_perso_min: 2 },
    { vers_niveau: 2, cout: 6, niveau_perso_min: 6 }, { vers_niveau: 3, cout: 8, niveau_perso_min: 9 },
  ];
  d.cout_attribut_table = [{ amelioration: 1, cout: 2, niveau_perso_min: 3 }, { amelioration: 2, cout: 9, niveau_perso_min: 5 }];
  const vus = new Set<string>();
  for (let graine = 1; graine <= 50; graine++) {
    const m = marcheurAleatoire(catalogue, graine);
    assert.deepEqual(m.refus, [], `graine ${graine}`);
    assert.deepEqual(m.erreurs, [], `graine ${graine}`);
    for (const e of m.etapes) vus.add(e.action.geste);
  }
  for (const g of ['passer_niveau', 'acheter', 'choisir_talent']) assert.ok(vus.has(g), `jamais joué ${g}`);
});

// Targeted failure: an action judged differently at high levels, where a long history is replayed (offer and refusal would diverge, B-177).
// The walker stops before that by default; here there are enough steps to go far.
test('B-177: on long histories (at least level 12), no option offered then refused and no fault', () => {
  let plusHaut = 0;
  for (const classe of ['lame', 'medium']) {
    const catalogue = riche(classe);
    for (let graine = 1; graine <= 4; graine++) {
      const m = marcheurAleatoire(catalogue, graine, { pas: 600 });
      assert.deepEqual(m.refus, [], `${classe} graine ${graine}`);
      assert.deepEqual(m.erreurs, [], `${classe} graine ${graine}`);
      let niveau = 1;
      for (const e of m.etapes) {
        if (e.action.geste === 'passer_niveau') niveau++;
        if (e.action.geste === 'annuler_niveau') niveau--;
        plusHaut = Math.max(plusHaut, niveau);
      }
    }
  }
  assert.ok(plusHaut >= 12, `plus haut niveau atteint : ${plusHaut}`);
});
