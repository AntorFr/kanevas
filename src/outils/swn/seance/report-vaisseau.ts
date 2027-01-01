import type { ChoixReport, LigneReport } from '../../table/seance/contrat.js';
import type { Ecart } from '../../table/seance/ecarts.js';
import { bonusArme } from './combat-vaisseau.js';
import type { AjustementsCoque, ArmeResolue, ArmeSaisie, CombatResolu, Coque, Equipage, FicheCombat } from './types-combat.js';
import { armesEnJeu, chiffres, parEquipiers, type ArmeEnJeu, type EtatVaisseau } from './vaisseau.js';

/**
 * The figures and the weapons of a ship at the report (session model § 4.5): what the GM changed at the table, compared with the
 * COMBAT SHEET, one line per figure and per weapon, and written on that sheet. The wounds are another matter: they go to the
 * durable state of the ship (`lignesReport` of `vaisseau.ts`).
 *
 * What is compared is where each side stands NOW, so a figure changed twice, or changed back, is one line or none. The start is
 * the frozen sheet, until a report moves the markers (`/reperes`). What an encounter adjusts is never proposed: it is its own.
 *
 * A hull typed in is written in place. A hull taken from a design keeps its design: what differs goes to `coque.ajustements`,
 * and a figure given back to what the design says is no longer an adjustment. Pure: the service reads and writes the sheet.
 */

/** A combat sheet as the report reads it: what is written, its figures, and those of its design before any adjustment. */
export interface FicheAReporter { donnees: FicheCombat; combat: CombatResolu; sansAjustements?: CombatResolu }
type LigneChamp = Extract<LigneReport, { sorte: 'champ' }>;
type ChoixChamp = Extract<ChoixReport, { sorte: 'champ' }>;
type Valeur = number | string | null;
type DePnj = Extract<Equipage, { genre: 'pnj' }>;
/** The parts of a sheet being written: `armes` keeps the id each weapon has on the sheet that was read. */
interface Atelier { coque: Coque; equipage: Equipage; armes: { id: string; arme: ArmeSaisie; deLaConception: boolean }[]; ajuste: AjustementsCoque }

interface Champ { chemin: string; libelle: string; seance: Valeur; depart: Valeur; fiche: Valeur; ecrire(a: Atelier): void }

const seg = (cle: string): string => cle.replace(/~/g, '~0').replace(/\//g, '~1');
const cheminRepere = (chemin: string): string => `/reperes/${seg(chemin)}`;
const signe = (n: number): string => (n < 0 ? `−${-n}` : `+${n}`);
const pnjDe = (e: Equipage): DePnj | null => (e.genre === 'pnj' ? e : null);
/** What a side says when it does not have the weapon. */
const ABSENTE = 'absente';

/** A weapon in words: all that makes it, so two weapons that read the same are the same. */
const decrire = ({ nom, degats, perforant, traits }: Pick<ArmeResolue, 'nom' | 'degats' | 'perforant' | 'traits'>): string =>
  [nom, degats, ...(perforant > 0 ? [`perforant ${perforant}`] : []), ...traits.map((t) => t.replace(/_/g, ' '))].join(', ');
const saisir = (cle: string, { nom, degats, perforant, traits }: Pick<ArmeResolue, 'nom' | 'degats' | 'perforant' | 'traits'>): ArmeSaisie =>
  ({ cle, nom, degats, ...(perforant > 0 ? { perforant } : {}), ...(traits.length > 0 ? { traits: [...traits] } : {}) });

/** The figures of the hull and of its crew. A figure one of the two sides does not have is not compared. */
function champsChiffres(e: EtatVaisseau, f: FicheAReporter): Champ[] {
  const { combat: c, reglages: r } = e;
  const enJeu = chiffres(e);
  const coque = (cle: 'ca' | 'armure' | 'vitesse' | 'pv', chemin: string, libelle: string, seance: number | null): Champ => ({
    chemin, libelle, seance, depart: c[cle], fiche: f.combat[cle],
    ecrire(a) {
      if (a.coque.source === 'saisie') a.coque = { ...a.coque, [cle]: seance! };
      else if ((f.sansAjustements ?? f.combat)[cle] === seance) delete a.ajuste[cle];
      else a.ajuste[cle] = seance!;
    },
  });
  // A crew of characters has no figure of its own, on either side.
  const [ici, la] = [parEquipiers(e) ? null : pnjDe(c.equipage), pnjDe(f.combat.equipage)];
  const equipage = (cle: 'pc' | 'competence' | 'initiative', libelle: string): Champ[] => (ici === null || la === null ? [] : [{
    chemin: `/chiffres/${cle}`, libelle, seance: r[cle] ?? ici[cle] ?? 0, depart: ici[cle] ?? 0, fiche: la[cle] ?? 0,
    ecrire(a) { a.equipage = { ...a.equipage as DePnj, [cle]: r[cle] ?? ici[cle] ?? 0 }; },
  }]);
  const bonus = ici === null || la === null ? [] : [...new Set(f.combat.armes.map((a) => a.cle))].filter((cle) => c.armes.some((a) => a.cle === cle)).map((cle): Champ => {
    const depart = bonusArme(ici, cle)!;
    const seance = Object.hasOwn(r.bonus, cle) ? r.bonus[cle]! : depart;
    return {
      chemin: `/bonus/${seg(cle)}`, libelle: `${f.combat.armes.find((a) => a.cle === cle)!.nom.slice(0, 160)} : bonus pour toucher`, seance, depart, fiche: bonusArme(la, cle),
      ecrire(a) { const p = a.equipage as DePnj; a.equipage = { ...p, bonus: { ...p.bonus, [cle]: seance } }; },
    };
  });
  return [
    coque('ca', '/chiffres/ca', 'CA', enJeu.ca), coque('armure', '/chiffres/armure', 'Armure', enJeu.armure),
    ...(enJeu.vitesse === null || f.combat.vitesse === null ? [] : [coque('vitesse', '/chiffres/vitesse', 'Vitesse', enJeu.vitesse)]),
    coque('pv', '/chiffres/pv_max', 'PV au plus', enJeu.pv_max),
    ...equipage('pc', 'PC par tour'), ...equipage('competence', 'Compétence de l’équipage'), ...equipage('initiative', 'Initiative'), ...bonus,
  ];
}

/** The weapons, each by the id it has in the session: one laid at the table keeps it as its key on the sheet, so both sides name it alike. */
function champsArmes(e: EtatVaisseau, f: FicheAReporter): Champ[] {
  return armesEnJeu(e).map((arme): Champ => {
    const depart = e.combat.armes.find((a) => a.id === arme.id);
    const surFiche = f.combat.armes.find((a) => a.id === arme.id);
    const propre = bonusPropre(e, arme);
    const neuve = arme.gardee && surFiche === undefined;
    return {
      chemin: `/armes/${seg(arme.id)}`,
      libelle: `Arme : ${(depart ?? arme).nom.slice(0, 120)}${neuve && propre !== null && f.combat.equipage.genre === 'pnj' ? ` (${signe(propre)} pour toucher)` : ''}`,
      seance: arme.gardee ? decrire(arme) : null, depart: depart ? decrire(depart) : null, fiche: surFiche ? decrire(surFiche) : null,
      ecrire(a) {
        const i = a.armes.findIndex((x) => x.id === arme.id);
        if (!arme.gardee) { if (i >= 0) a.armes.splice(i, 1); return; }
        if (i >= 0) { a.armes[i] = { ...a.armes[i]!, arme: saisir(a.armes[i]!.arme.cle, arme) }; return; }
        // One the design still has, set aside by an earlier report, comes back as the design's.
        const nee = f.sansAjustements?.armes.find((x) => x.id === arme.id);
        a.armes.push({ id: arme.id, arme: saisir(nee?.cle ?? arme.id, arme), deLaConception: nee !== undefined });
        if (propre !== null && a.equipage.genre === 'pnj') a.equipage = { ...a.equipage, bonus: { ...a.equipage.bonus, [nee?.cle ?? arme.id]: propre } };
      },
    };
  });
}
/** The bonus the GM gave a weapon laid at the table; `null`: it hits as whoever fires. */
const bonusPropre = (e: EtatVaisseau, a: ArmeEnJeu): number | null => (a.posee ? e.armes_posees[a.id]?.bonus ?? null : null);

const champsDe = (e: EtatVaisseau, f: FicheAReporter): Champ[] => (e.source === null ? [] : [...champsChiffres(e, f), ...champsArmes(e, f)]);

const repereDe = (e: EtatVaisseau, c: Champ): { seance: Valeur; fiche: Valeur } =>
  (Object.hasOwn(e.reperes, c.chemin) ? e.reperes[c.chemin] as { seance: Valeur; fiche: Valeur } : { seance: c.depart, fiche: c.depart });

/** `null`: nothing to say, either both agree or the table changed nothing. A sheet corrected on the site is never proposed back. */
function comparer(e: EtatVaisseau, c: Champ): LigneChamp | null {
  const repere = repereDe(e, c);
  if (c.seance === c.fiche || c.seance === repere.seance) return null;
  const dit = (v: Valeur): Valeur => (c.chemin.startsWith('/armes/') && v === null ? ABSENTE : v);
  return {
    sorte: 'champ', chemin: c.chemin, libelle: c.libelle, repere: { seance: dit(repere.seance), fiche: dit(repere.fiche) }, seance: dit(c.seance), fiche: dit(c.fiche),
    proposition: c.fiche === repere.fiche ? 'ecrire' : 'conflit', attend: true,
  };
}

/** The lines of the report for the figures and the weapons of a ship; none for an improvised one, which has no sheet. */
export const lignesFiche = (e: EtatVaisseau, f: FicheAReporter): LigneChamp[] => champsDe(e, f).flatMap((c) => comparer(e, c) ?? []);

/** Whether a path is one of this file: the others are the durable state's. */
export const estDeLaFiche = (chemin: string): boolean => /^\/(chiffres|armes|bonus)\//.test(chemin);

function ouvrir({ donnees, combat, sansAjustements }: FicheAReporter): Atelier {
  const { coque, equipage } = donnees;
  const ajuste: AjustementsCoque = coque.source === 'conception' ? { ...coque.ajustements } : {};
  const nees = new Set((sansAjustements ?? combat).armes.map((a) => a.id));
  return {
    coque, equipage, ajuste,
    // The weapons of a resolved sheet follow the order of those typed in, one for one.
    armes: combat.armes.map((a, i) => ({ id: a.id, arme: coque.source === 'saisie' ? coque.armes[i]! : saisir(a.cle, a), deLaConception: coque.source === 'conception' && nees.has(a.id) })),
  };
}

/** The sheet once every choice is taken. */
function fermer(f: FicheAReporter, a: Atelier): FicheCombat {
  let { coque, equipage } = a;
  const partie = a.armes.length < f.combat.armes.length || f.combat.armes.some((x) => !a.armes.some((y) => y.id === x.id));
  if (coque.source === 'saisie') {
    // Two like weapons share a key and are told apart by their rank. When one goes, those that stay take their id as their key:
    // the state kept of `laser-2` must not become that of `laser`.
    const bonus = pnjDe(equipage)?.bonus;
    const armes = a.armes.map(({ id, arme }) => (partie && arme.cle !== id ? { ...arme, cle: id } : arme));
    if (partie && bonus) equipage = { ...equipage as DePnj, bonus: { ...bonus, ...Object.fromEntries(a.armes.flatMap(({ id, arme }) => (Object.hasOwn(bonus, arme.cle) ? [[id, bonus[arme.cle]!]] : []))) } };
    coque = { ...coque, armes };
  } else {
    const nees = (f.sansAjustements ?? f.combat).armes;
    // An adjustment of a weapon the design no longer has is kept as it is: the design may get it back.
    const armes: NonNullable<AjustementsCoque['armes']> = Object.fromEntries(Object.entries(a.ajuste.armes ?? {}).filter(([id]) => !nees.some((n) => n.id === id)));
    for (const nee of nees) {
      const x = a.armes.find((y) => y.id === nee.id);
      const { cle: _cle, ...voulue } = x?.arme ?? saisir('', nee);
      if (x === undefined) armes[nee.id] = null;
      else if (JSON.stringify(voulue) !== JSON.stringify((({ cle: _c, ...n }) => n)(saisir('', nee)))) armes[nee.id] = voulue;
    }
    const enPlus = a.armes.filter((x) => !x.deLaConception).map((x) => x.arme);
    const { armes: _armes, armes_en_plus: _plus, ...reste } = a.ajuste;
    const ajustements: AjustementsCoque = { ...reste, ...(Object.keys(armes).length > 0 ? { armes } : {}), ...(enPlus.length > 0 ? { armes_en_plus: enPlus } : {}) };
    coque = { source: 'conception', conception: coque.conception, ...(Object.keys(ajustements).length > 0 ? { ajustements } : {}) };
  }
  // A bonus names a weapon of the ship: that of a weapon that went goes with it.
  const p = pnjDe(equipage);
  if (partie && p?.bonus) {
    const { bonus, ...reste } = p;
    const cles = new Set(coque.source === 'saisie' ? coque.armes.map((x) => x.cle) : a.armes.map((x) => x.arme.cle));
    const gardes = Object.entries(bonus!).filter(([cle]) => cles.has(cle));
    equipage = gardes.length > 0 ? { ...reste, bonus: Object.fromEntries(gardes) } : reste;
  }
  return { ...f.donnees, coque, equipage };
}

/**
 * The GM's choices applied: the sheet to write (`null` when every choice keeps it), and the deltas that move the markers of each
 * line chosen. `invalide` names the path of a choice that answers no line.
 */
export function appliquerFiche(e: EtatVaisseau, espace: string, f: FicheAReporter, choix: readonly ChoixChamp[]): { donnees: FicheCombat | null; ecarts: Ecart[] } | { invalide: string } {
  const champs = champsDe(e, f);
  const atelier = ouvrir(f);
  const ecarts: Ecart[] = [];
  const vus = new Set<string>();
  let ecrit = false;
  for (const { chemin, choix: pris } of choix) {
    const c = champs.find((x) => x.chemin === chemin);
    // A difference means nothing here: a figure is what the GM said, not so much more or less.
    if (!c || vus.has(chemin) || pris === 'difference' || comparer(e, c) === null) return { invalide: chemin };
    vus.add(chemin);
    if (pris === 'seance') { c.ecrire(atelier); ecrit = true; }
    ecarts.push({ espace, chemin: cheminRepere(chemin), g: 'valeur', apres: { seance: c.seance, fiche: pris === 'seance' ? c.seance : c.fiche } });
  }
  return { donnees: ecrit ? fermer(f, atelier) : null, ecarts };
}

/**
 * The combat sheet of an improvised ship, as it stands: its figures and its weapons of the moment, those set aside left out. Its
 * wounds are not on it. Each weapon has its id as its key, so the session and the sheet name it alike.
 */
export function ficheDeVaisseau(e: EtatVaisseau): FicheCombat {
  const { combat: c, reglages: r } = e;
  const n = chiffres(e);
  const armes = armesEnJeu(e).filter((a) => a.gardee);
  const crew = pnjDe(c.equipage);
  const bonus = crew === null ? {} : Object.fromEntries(armes.flatMap((a): [string, number][] => {
    const dit = bonusPropre(e, a) ?? (Object.hasOwn(r.bonus, a.cle) ? r.bonus[a.cle] : crew.bonus && Object.hasOwn(crew.bonus, a.cle) ? crew.bonus[a.cle] : undefined);
    return dit === undefined ? [] : [[a.id, dit]];
  }));
  const { bonus: _bonus, ...reste } = crew ?? { genre: 'pnj' as const, pc: 0, competence: 0 };
  return {
    v: 1,
    ...(c.fiche === undefined ? {} : { fiche: c.fiche }), ...(c.portrait === undefined ? {} : { portrait: c.portrait }),
    coque: {
      source: 'saisie', classe: c.classe, pv: n.pv_max, ca: n.ca, armure: n.armure, vitesse: n.vitesse ?? 0, armes: armes.map((a) => saisir(a.id, a)),
      ...(c.systemes.length > 0 ? { systemes: c.systemes.map((s) => s.nom) } : {}),
    },
    equipage: crew === null ? { genre: 'joueurs' } : {
      ...reste, pc: r.pc ?? crew.pc, competence: r.competence ?? crew.competence,
      ...(r.initiative ?? crew.initiative) === undefined ? {} : { initiative: r.initiative ?? crew.initiative },
      ...(Object.keys(bonus).length > 0 ? { bonus } : {}),
    },
  };
}
