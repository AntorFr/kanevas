import { z } from 'zod';

import {
  DEFAUT_UNE_FOIS, DEFAUTS_ACTION, MOTIF_DES_PROFIL, PROFONDEUR_BASE, REQUIS_SANS_BASE,
  schemaActionProfil, schemaDeclencheur, schemaProfil, schemaRessource,
  type ActionProfil, type AjustementsProfil, type Declencheur, type Profil, type Ressource,
} from './types-profil.js';

/**
 * The profile of an NPC, from what the catalogue stores to what a session freezes (session model § 6.2, § 6.5): its older
 * shapes read again, its inheritance unfolded, its references checked, its weapons read, its defaults applied. Pure: the
 * caller hands in how to read a profile and a weapon.
 *
 * The RESOLVED profile is a shape of its own. Its lists have become objects by key, because a state document is addressed by
 * path and a path never goes through a list; `ordre` keeps the rank. An action with a weapon carries the dice of that weapon,
 * so that a session no longer needs the catalogue once it is open.
 */

/** The key of an action, a resource, a trait or a trigger: it becomes a segment of a path in the state of the session. */
export const MOTIF_CLE_PROFIL = /^[a-z0-9][a-z0-9_-]{0,63}$/;

/** What a session needs of an element of the equipment catalogue: its name, its dice, its range as the catalogue writes it. */
export interface ArmeLue { nom: string; degats: string | null; portee: string | null }

/** How a profile reads around itself. `profil`: the DONNEES of another profile, `null` when there is none. */
export interface LectureProfils { profil(cle: string): Profil | null }
/** The same, with the weapons. `undefined`: there is no equipment catalogue to look into; `null`: it has no such element. */
export interface LectureResolution extends LectureProfils { arme(cle: string): ArmeLue | null | undefined }

/** Why a profile is refused: the field at fault, and a sentence for whoever wrote it. */
export interface FauteProfil { champ: string; raison: string }

/** An older shape of a profile brought to today's; `null` when it is no profile. There is one shape so far. */
export function migrerProfil(donnees: unknown): Profil | null {
  const lu = schemaProfil.safeParse(donnees);
  return lu.success ? lu.data : null;
}

const LISTES = ['ressources', 'actions', 'declencheurs', 'traits'] as const;
type Membre = { cle: string };

/** Merges two lists by key: the heir replaces in place, what it adds comes after; `sans` removes from what is inherited. */
function fondreListe<T extends Membre>(base: readonly T[] | undefined, heritier: readonly T[] | undefined, sans: ReadonlySet<string>): T[] | undefined {
  if (base === undefined && heritier === undefined) return undefined;
  const propres = new Map((heritier ?? []).map((x) => [x.cle, x]));
  const gardes = (base ?? []).filter((x) => propres.has(x.cle) || !sans.has(x.cle));
  const heritees = new Set(gardes.map((x) => x.cle));
  return [...gardes.map((x) => propres.get(x.cle) ?? x), ...(heritier ?? []).filter((x) => !heritees.has(x.cle))];
}

/**
 * The profile an heir makes of its base (§ 6.2): a field it does not write comes from the base, the lists merge by key, the
 * saves by kind, and `sans` removes. `fiche` is never inherited: a profile IS one character, its heir is another one.
 */
export function fondre(base: Profil, heritier: Profil): Profil {
  const { base: _b, sans: _s, fiche: _f, ...herite } = base;
  const { base: _base, sans, ...propre } = heritier;
  const retires = new Set(sans ?? []);
  const fondu: Record<string, unknown> = { ...herite, ...propre };
  if (herite.sauvegardes !== undefined && propre.sauvegardes !== undefined) fondu.sauvegardes = { ...herite.sauvegardes, ...propre.sauvegardes };
  for (const l of LISTES) {
    const liste = fondreListe<Membre>(herite[l], propre[l], retires);
    if (liste !== undefined) fondu[l] = liste;
  }
  return fondu as Profil;
}

/** What unfolding gives: the profile whole, or why its chain does not hold. */
export type Depli = { profil: Profil } | { faute: FauteProfil };

/**
 * Unfolds the inheritance of a profile (§ 6.2, catalogue check): every base exists, none comes back, and the chain counts
 * four profiles at most, the one unfolded included.
 */
export function deplier(cle: string, profil: Profil, l: LectureProfils): Depli {
  const chaine: Profil[] = [profil];
  const vus = new Set([cle]);
  for (let p = profil; p.base !== undefined;) {
    const base = p.base;
    if (vus.has(base)) return { faute: { champ: 'base', raison: `héritage en boucle : ${base}` } };
    if (chaine.length >= PROFONDEUR_BASE) return { faute: { champ: 'base', raison: `héritage trop long : ${PROFONDEUR_BASE} profils au plus` } };
    const lu = l.profil(base);
    if (!lu) return { faute: { champ: 'base', raison: `profil inconnu : ${base}` } };
    vus.add(base);
    chaine.push(lu);
    p = lu;
  }
  return { profil: chaine.reduceRight((base, heritier) => fondre(base, heritier)) };
}

const effetsDe = (p: Profil): { liste: 'actions' | 'declencheurs'; cle: string; rang: number; effet: NonNullable<Declencheur['effets']>[number] }[] => [
  ...(p.actions ?? []).flatMap((a) => ('effets' in a ? a.effets ?? [] : []).map((effet, rang) => ({ liste: 'actions' as const, cle: a.cle, rang, effet }))),
  ...(p.declencheurs ?? []).flatMap((d) => (d.effets ?? []).map((effet, rang) => ({ liste: 'declencheurs' as const, cle: d.cle, rang, effet }))),
];

/** The keys of a profile that must be unique and fit in a path, checked where they are written. */
function verifierCles(p: Profil): FauteProfil | null {
  for (const l of LISTES) {
    const vues = new Set<string>();
    for (const [i, { cle }] of ((p[l] ?? []) as Membre[]).entries()) {
      if (!MOTIF_CLE_PROFIL.test(cle)) return { champ: `${l}.${i}.cle`, raison: 'clé invalide' };
      if (vues.has(cle)) return { champ: `${l}.${i}.cle`, raison: `clé en double : ${cle}` };
      vues.add(cle);
    }
  }
  return null;
}

/**
 * The checks of a profile that its schema cannot make (§ 6.2, last paragraph), but for what belongs to another catalogue:
 * its keys, its chain, the four figures a profile without base must state, and everything it names of itself once unfolded.
 */
export function verifierProfil(cle: string, p: Profil, l: LectureProfils): FauteProfil | null {
  const cles = verifierCles(p);
  if (cles) return cles;
  if (p.base === undefined) {
    const manque = REQUIS_SANS_BASE.find((c) => p[c] === undefined);
    if (manque) return { champ: manque, raison: 'requis pour un profil sans base' };
    if (p.sans?.length) return { champ: 'sans', raison: 'rien à retirer pour un profil sans base' };
  }
  const deplie = deplier(cle, p, l);
  if ('faute' in deplie) return deplie.faute;
  if (p.base !== undefined && p.sans) {
    const base = deplier(p.base, l.profil(p.base)!, l);
    const connues = new Set('profil' in base ? LISTES.flatMap((liste) => ((base.profil[liste] ?? []) as Membre[]).map((x) => x.cle)) : []);
    const inconnue = p.sans.find((x) => !connues.has(x));
    if (inconnue !== undefined) return { champ: 'sans', raison: `rien de ce nom dans la base : ${inconnue}` };
  }
  const entier = deplie.profil;
  const actions = new Set((entier.actions ?? []).map((a) => a.cle));
  const ressources = new Set((entier.ressources ?? []).map((r) => r.cle));
  const action = (champ: string, nom: string): FauteProfil | null => actions.has(nom) ? null : { champ, raison: `action inconnue : ${nom}` };
  // The field as whoever wrote THIS profile sees it: the rank in its own list, the key of what it only inherits.
  const ou = (liste: (typeof LISTES)[number], nom: string): string => {
    const i = ((p[liste] ?? []) as Membre[]).findIndex((x) => x.cle === nom);
    return `${liste}.${i < 0 ? nom : i}`;
  };
  for (const r of entier.ressources ?? []) {
    if (r.depart !== undefined && r.depart > r.max) return { champ: `${ou('ressources', r.cle)}.depart`, raison: 'au plus le maximum' };
  }
  for (const a of entier.actions ?? []) {
    for (const [j, c] of (a.couts ?? []).entries()) {
      if (!ressources.has(c.ressource)) return { champ: `${ou('actions', a.cle)}.couts.${j}.ressource`, raison: `ressource inconnue : ${c.ressource}` };
    }
    if (a.t !== 'serie') continue;
    for (const [j, nom] of a.serie.entries()) {
      const faute = action(`${ou('actions', a.cle)}.serie.${j}`, nom);
      if (faute) return faute;
      if (entier.actions!.find((x) => x.cle === nom)!.t === 'serie') return { champ: `${ou('actions', a.cle)}.serie.${j}`, raison: 'une série ne contient pas une série' };
    }
  }
  for (const d of entier.declencheurs ?? []) {
    for (const champ of ['active', 'retire'] as const) {
      for (const [j, nom] of (d[champ] ?? []).entries()) {
        const faute = action(`${ou('declencheurs', d.cle)}.${champ}.${j}`, nom);
        if (faute) return faute;
      }
    }
  }
  for (const { liste, cle: dans, rang, effet } of effetsDe(entier)) {
    const champ = `${ou(liste, dans)}.effets.${rang}`;
    if (effet.t === 'ressource' && !ressources.has(effet.ressource)) return { champ: `${champ}.ressource`, raison: `ressource inconnue : ${effet.ressource}` };
    if (effet.t === 'invocation' && effet.profil !== cle && !l.profil(effet.profil)) return { champ: `${champ}.profil`, raison: `profil inconnu : ${effet.profil}` };
  }
  return null;
}

/** The keys of the equipment catalogue a profile names ITSELF, with the field that names each: weapons, then loot. */
export function equipementCite(p: Profil): { champ: string; cle: string }[] {
  return [
    ...(p.actions ?? []).flatMap((a, i) => (a.t === 'arme' ? [{ champ: `actions.${i}.arme`, cle: a.arme }] : [])),
    ...(p.butin ?? []).flatMap((b, i) => (b.objet === undefined ? [] : [{ champ: `butin.${i}.objet`, cle: b.objet }])),
  ];
}

/**
 * A weapon read in the `donnees` of an element of the equipment catalogue: a weapon with several modes is read by its first
 * one. Dice no profile could write are not kept: a session never meets a formula it cannot roll.
 */
export function armeDuCatalogue(nom: string, donnees: Record<string, unknown>): ArmeLue {
  const mode = Array.isArray(donnees.modes) ? donnees.modes[0] as Record<string, unknown> | undefined : undefined;
  const lu = { ...donnees, ...(mode ?? {}) };
  const degats = typeof lu.degats === 'string' ? lu.degats.replace(/\s+/g, '').toLowerCase().replace(/^d/, '1d') : '';
  return {
    nom,
    degats: MOTIF_DES_PROFIL.test(degats) ? degats : null,
    portee: typeof lu.portee === 'string' && lu.portee !== '' ? lu.portee : typeof lu.portee === 'number' ? String(lu.portee) : null,
  };
}

type SansCle<T> = T extends unknown ? Omit<T, 'cle'> : never;
type Rangee<T> = SansCle<T> & { ordre: number };
/** An action in a session: its defaults written, its rank, and for a weapon the dice the catalogue gave (`null`: none found). */
export type ActionResolue = Rangee<ActionProfil> & { degats?: ActionProfil extends infer A ? A extends { degats?: infer D } ? D | null : never : never };
/** A resource in a session: `absorbe` and `depart` written. */
export type RessourceResolue = Rangee<Ressource>;
/** A trigger in a session: `une_fois` written. */
export type DeclencheurResolu = Rangee<Declencheur>;

const cles = <T extends z.ZodType>(valeur: T) => z.record(z.string().regex(MOTIF_CLE_PROFIL), valeur);
/** An entry of a resolved list: judged by the schema of the list it comes from, once its key is put back and its rank taken off. */
const rangee = <T>(schema: z.ZodType, detacher: (v: Record<string, unknown>) => Record<string, unknown> = (v) => v) =>
  z.custom<T>((v) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) return false;
    const { ordre, ...reste } = v as Record<string, unknown>;
    return !('cle' in reste) && Number.isInteger(ordre) && schema.safeParse({ cle: 'x', ...detacher(reste) }).success;
  }, { message: 'not an entry of a resolved profile' });
const sansDegatsDArme = (v: Record<string, unknown>): Record<string, unknown> => {
  if (v.t !== 'arme') return v;
  const { degats, ...reste } = v;
  return degats === null || (typeof degats === 'string' && MOTIF_DES_PROFIL.test(degats)) ? reste : v;
};

/**
 * A profile as a session freezes it (§ 6.5): every figure written, `null` for what the profile does not say. `manques` names
 * what the catalogues no longer had when it was resolved (`equipement:<key>`, `profil:<key>`): the NPC plays all the same.
 */
export const schemaProfilResolu = z.strictObject({
  espece: schemaProfil.shape.espece,
  dv: z.int().min(1), pv_fixe: z.int().min(1).nullable(),
  ca: z.int(), attaque: z.int(), bonus_degats: z.int(),
  deplacement_m: z.int().nullable(), moral: z.int().nullable(), competence: z.int().nullable(),
  sauvegardes: z.strictObject({ physique: z.int(), evasion: z.int(), mentale: z.int() }),
  escouade: z.strictObject({ defaut: z.int().min(1), max: z.int().min(1).nullable() }).nullable(),
  ressources: cles(rangee<RessourceResolue>(schemaRessource)),
  actions: cles(rangee<ActionResolue>(schemaActionProfil, sansDegatsDArme)),
  declencheurs: cles(rangee<DeclencheurResolu>(schemaDeclencheur)),
  traits: cles(z.strictObject({ nom: z.string(), texte: z.string(), ordre: z.int() })),
  tactique: z.string().nullable(), note: z.string().nullable(), portrait: z.string().nullable(), fiche: z.string().nullable(),
  butin: schemaProfil.shape.butin.unwrap(),
  manques: z.array(z.string()),
});
/** A profile as a session freezes it (§ 6.5). */
export type ProfilResolu = z.infer<typeof schemaProfilResolu>;

/** What an action states when its profile does not (§ 6.2): only the defaults its genre may carry. */
function defautsAction(a: ActionProfil): Record<string, unknown> {
  const { moment, actif, avec_bonus, fois, par } = DEFAUTS_ACTION;
  if (a.t === 'arme' || a.t === 'naturelle') return { moment, actif, avec_bonus, fois, par };
  return a.t === 'zone' ? { moment, actif, avec_bonus } : { moment, actif };
}
const parCle = <T extends Membre, R>(liste: readonly T[] | undefined, f: (x: SansCle<T>, ordre: number) => R): Record<string, R> =>
  Object.fromEntries((liste ?? []).map(({ cle, ...reste }, i) => [cle, f(reste as SansCle<T>, i)]));

/**
 * The profile a session freezes (§ 6.5), or why there is none. `ajustements` are those of a line of an encounter: they
 * hold for this session only, and they win over the profile.
 */
export function resoudreProfil(cle: string, p: Profil, l: LectureResolution, ajustements: AjustementsProfil = {}): { resolu: ProfilResolu } | { faute: FauteProfil } {
  const deplie = deplier(cle, p, l);
  if ('faute' in deplie) return deplie;
  const e: Profil = { ...deplie.profil, ...ajustements };
  // One more hit die moves fixed hit points as it moves the others (the rule of `regler`, `pnj.ts`).
  const { dv, pv_fixe } = deplie.profil;
  if (ajustements.dv !== undefined && ajustements.pv_fixe === undefined && dv !== undefined && pv_fixe !== undefined) {
    e.pv_fixe = Math.max(1, pv_fixe + pvParDV(ajustements.dv) - pvParDV(dv));
  }
  const manque = REQUIS_SANS_BASE.find((c) => e[c] === undefined);
  if (manque) return { faute: { champ: manque, raison: 'requis' } };
  const manques = new Set<string>();
  const sauvegarde = e.sauvegarde!;
  for (const { cle: c } of equipementCite(e)) if (!l.arme(c)) manques.add(`equipement:${c}`);
  for (const { effet } of effetsDe(e)) if (effet.t === 'invocation' && effet.profil !== cle && !l.profil(effet.profil)) manques.add(`profil:${effet.profil}`);
  return { resolu: {
    espece: e.espece, dv: e.dv!, pv_fixe: e.pv_fixe ?? null, ca: e.ca!, attaque: e.attaque!, bonus_degats: e.bonus_degats ?? 0,
    deplacement_m: e.deplacement_m ?? null, moral: e.moral ?? null, competence: e.competence ?? null,
    sauvegardes: { physique: sauvegarde, evasion: sauvegarde, mentale: sauvegarde, ...e.sauvegardes },
    escouade: e.escouade ? { defaut: e.escouade.defaut, max: e.escouade.max ?? null } : null,
    ressources: parCle(e.ressources, (r, ordre) => ({ ...r, depart: r.depart ?? r.max, absorbe: r.absorbe ?? false, ordre })),
    actions: parCle<ActionProfil, ActionResolue>(e.actions, (a, ordre) => ({
      ...defautsAction(a as ActionProfil), ...a, ...(a.t === 'arme' ? { degats: l.arme(a.arme)?.degats ?? null } : {}), ordre,
    }) as ActionResolue),
    declencheurs: parCle(e.declencheurs, (d, ordre) => ({ ...d, une_fois: d.une_fois ?? DEFAUT_UNE_FOIS, ordre })),
    traits: parCle(e.traits, (t, ordre) => ({ ...t, ordre })),
    tactique: e.tactique ?? null, note: e.note ?? null, portrait: e.portrait ?? null, fiche: e.fiche ?? null,
    butin: e.butin ?? [], manques: [...manques].sort(),
  } };
}

const enListe = <R extends { ordre: number }>(o: Readonly<Record<string, R>>): ({ cle: string } & Omit<R, 'ordre'>)[] =>
  Object.entries(o).sort(([, a], [, b]) => a.ordre - b.ordre).map(([cle, { ordre: _o, ...reste }]) => ({ cle, ...reste }));

/**
 * The profile of the catalogue a resolved one would come from: what an improvised NPC becomes when the GM keeps it (§ 4.6
 * `creer_fiche`). It names no base and writes everything; the dice read from a weapon stay with the weapon.
 */
export function profilDeResolu(r: ProfilResolu): Profil {
  const { physique, evasion, mentale } = r.sauvegardes;
  const uneSeule = physique === evasion && evasion === mentale;
  const plein = <T>(cle: string, v: T | null, garde: (v: T) => boolean = () => true) => (v !== null && garde(v) ? { [cle]: v } : {});
  const liste = <T>(cle: string, v: T[]) => (v.length > 0 ? { [cle]: v } : {});
  return schemaProfil.parse({
    v: 1, espece: r.espece, dv: r.dv, ca: r.ca, attaque: r.attaque, bonus_degats: r.bonus_degats, moral: r.moral, sauvegarde: physique,
    ...(uneSeule ? {} : { sauvegardes: { evasion, mentale } }),
    ...plein('pv_fixe', r.pv_fixe), ...plein('deplacement_m', r.deplacement_m), ...plein('competence', r.competence),
    ...(r.escouade ? { escouade: { defaut: r.escouade.defaut, ...plein('max', r.escouade.max) } } : {}),
    ...liste('ressources', enListe(r.ressources)),
    ...liste('actions', enListe(r.actions).map((a) => {
      if (a.t !== 'arme') return a;
      const { degats: _d, ...reste } = a;
      return reste;
    })),
    ...liste('declencheurs', enListe(r.declencheurs)), ...liste('traits', enListe(r.traits)), ...liste('butin', r.butin),
    ...plein('tactique', r.tactique), ...plein('note', r.note), ...plein('portrait', r.portrait), ...plein('fiche', r.fiche),
  });
}

/** The hit points of a number of hit dice: 4.5 each, rounded. */
export const pvParDV = (dv: number): number => Math.round(4.5 * dv);
/** The hit points of one member (§ 6.2 `pv_fixe`): what the profile fixes, else those of its hit dice. */
export const pvDeProfil = (r: Pick<ProfilResolu, 'dv' | 'pv_fixe'>): number => r.pv_fixe ?? pvParDV(r.dv);
