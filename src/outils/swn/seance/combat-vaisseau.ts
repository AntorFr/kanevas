import { traitsLus, type ProfilCombat } from '../regles/profil-combat.js';
import {
  bonusParDefaut, classeDeRang, schemaCombatResolu, schemaFicheCombat,
  type AjustementsCombat, type ArmeResolue, type ArmeSaisie, type CombatResolu, type Equipage, type FicheCombat,
} from './types-combat.js';

/**
 * The combat sheet of a ship, resolved (session model § 6.6). Pure: the service reads the catalogue and the design, and hands
 * them here; the page can do the same for a ship improvised without a connection.
 */

/** The id of the engines among the systems of a ship (§ 5.4): reserved, no weapon nor system takes it. */
export const SYSTEME_MOTEURS = 'moteurs';

/**
 * What a sheet lacks to be played in full, in the words of `manques` (§ 7.8): `quoi`, and the key it is about.
 *
 * - `conception_introuvable`: no design behind that key for this reader; `conception_inutilisable`: its figures make no
 *   playable ship (no hull point, unknown class). There is then no resolved sheet.
 * - `arme_retiree`, `arme_sans_degats`, `rang_moteur_inconnu`: see `AlerteProfil`; the sheet is playable without them.
 * - `bonus_sans_arme`: the crew has a bonus for a weapon the ship does not carry (the design has changed); it is ignored.
 * - `ajustement_sans_arme`: the sheet adjusts a weapon its design no longer has; that adjustment is ignored.
 */
export const MANQUES_COMBAT = [
  'conception_introuvable', 'conception_inutilisable', 'arme_retiree', 'arme_sans_degats', 'rang_moteur_inconnu', 'bonus_sans_arme', 'ajustement_sans_arme',
] as const;
/** One thing a sheet lacks. */
export interface ManqueCombat { quoi: (typeof MANQUES_COMBAT)[number]; cle: string }

/** The design a hull names, once read: the current key of the lore sheet that carries it, and what it is worth. */
export interface ConceptionLue { cle: string; profil: ProfilCombat }

/** Reads a stored sheet, whatever its shape (§ 6.1 « migrer »); `null` when no known shape reads it. One shape exists today. */
export function migrerFicheCombat(donnees: unknown): FicheCombat | null {
  const lue = schemaFicheCombat.safeParse(donnees);
  return lue.success ? lue.data : null;
}

/** A key that names a weapon goes into the paths of the deltas: lower case, digits, `-` and `_`. */
const CLE_ARME = /^[a-z0-9][a-z0-9_-]{0,63}$/;
const estIdentifiant = (cle: string): boolean => /^[0-9]*$/.test(cle);

/**
 * What the strict schema cannot say of a sheet, or `null`: the first fault, with its field.
 *
 * - at the level of the game system the hull is typed in: a design belongs to one universe;
 * - a link to the lore is a key, never the number of a sheet;
 * - a weapon typed in has a key that can name it, and a bonus names a weapon of the ship (checked when the hull is typed in:
 *   the weapons of a design may change, so the resolution signals it instead).
 */
export function verifierFicheCombat(f: FicheCombat, niveau?: 'systeme' | 'univers'): { champ: string; raison: string } | null {
  if (f.coque.source === 'conception') {
    if (niveau === 'systeme') return { champ: 'coque.source', raison: 'une conception appartient à un univers : au niveau du système, la coque est saisie' };
    if (estIdentifiant(f.coque.conception)) return { champ: 'coque.conception', raison: 'clé de fiche attendue, pas un numéro' };
    const plus = f.coque.ajustements?.armes_en_plus ?? [];
    const i = plus.findIndex((a, n) => !CLE_ARME.test(a.cle) || plus.findIndex((b) => b.cle === a.cle) !== n);
    if (i >= 0) return { champ: `coque.ajustements.armes_en_plus.${i}.cle`, raison: 'minuscules, chiffres, tirets, 64 au plus, une fois chacune' };
  } else {
    const armes = f.coque.armes;
    const i = armes.findIndex((a) => !CLE_ARME.test(a.cle));
    if (i >= 0) return { champ: `coque.armes.${i}.cle`, raison: 'minuscules, chiffres, tirets, 64 au plus' };
    const perdu = f.equipage.genre === 'pnj' ? Object.keys(f.equipage.bonus ?? {}).find((cle) => !armes.some((a) => a.cle === cle)) : undefined;
    if (perdu !== undefined) return { champ: `equipage.bonus.${perdu}`, raison: 'aucune arme de cette clé sur ce vaisseau' };
  }
  if (f.fiche !== undefined && estIdentifiant(f.fiche)) return { champ: 'fiche', raison: 'clé de fiche attendue, pas un numéro' };
  const lien = (f.appartient ?? []).findIndex(estIdentifiant);
  return lien >= 0 ? { champ: `appartient.${lien}`, raison: 'clé de fiche attendue, pas un numéro' } : null;
}

/** Lower case, accents folded, a hyphen for any other run: the key of a system typed in by its name. */
const cleDuNom = (nom: string): string =>
  nom.normalize('NFD').replace(/\p{M}+/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 56) || 'systeme';

/**
 * Gives each weapon and system an id of its own within the ship: its key, then `<key>-2`, `<key>-3`… An id that is the plain
 * key of another one is skipped, so that adding a second laser never renames the weapon keyed `laser-2`. `deja`: ids already given.
 */
function identifiants(cles: readonly string[], deja: readonly string[] = []): string[] {
  const reserves = new Set<string>([SYSTEME_MOTEURS, ...cles]);
  const pris = new Set<string>([SYSTEME_MOTEURS, ...deja]);
  return cles.map((cle) => {
    let id = cle;
    for (let n = 2; pris.has(id) || (id !== cle && reserves.has(id)); n++) id = `${cle}-${n}`;
    pris.add(id);
    return id;
  });
}

/**
 * Resolves a combat sheet (§ 6.6): every figure in full, wherever the hull comes from. `conception` is what the service read
 * for a hull taken from a design, `null` when it found none; it is ignored for a hull typed in. The crew is passed on as it
 * is: an NPC crew keeps its few numbers (`bonusArme` gives the default), a players' crew has none.
 *
 * `sans_ajustements`: the same as the design alone would give it, present only when the sheet adjusts its design.
 */
export function resoudreFicheCombat(f: FicheCombat, conception: ConceptionLue | null = null): { combat: CombatResolu | null; manques: ManqueCombat[]; sans_ajustements?: CombatResolu } {
  let manques: ManqueCombat[] = [];
  const { coque } = f;
  let chiffres: Pick<CombatResolu, 'origine' | 'conception' | 'classe' | 'pv' | 'ca' | 'armure' | 'vitesse' | 'rang_moteur'>;
  let armes: Omit<ArmeResolue, 'id'>[];
  let systemes: { cle: string; nom: string }[];
  if (coque.source === 'saisie') {
    const { classe, pv, ca, armure, vitesse } = coque;
    chiffres = { origine: 'saisie', conception: null, classe, pv, ca, armure, vitesse, rang_moteur: null };
    armes = coque.armes.map((a) => ({ ...a, perforant: a.perforant ?? 0, traits: traitsLus(a.traits ?? []) }));
    systemes = (coque.systemes ?? []).map((nom) => ({ cle: cleDuNom(nom), nom }));
    for (const a of armes) if (a.degats.trim() === '') manques.push({ quoi: 'arme_sans_degats', cle: a.cle });
  } else {
    if (!conception) return { combat: null, manques: [{ quoi: 'conception_introuvable', cle: coque.conception }] };
    const p = conception.profil;
    const classe = classeDeRang(p.classe);
    if (classe === null || p.pv < 1) return { combat: null, manques: [{ quoi: 'conception_inutilisable', cle: conception.cle }] };
    chiffres = { origine: 'conception', conception: conception.cle, classe, pv: p.pv, ca: p.ca, armure: p.armure, vitesse: p.vitesse, rang_moteur: p.rangMoteur };
    armes = p.armes;
    systemes = p.systemes;
    manques.push(...p.alertes.map((a) => ({ quoi: a.code, cle: a.cle })));
  }
  const ids = identifiants([...armes, ...systemes].map((s) => s.cle));
  let portees: ArmeResolue[] = armes.map((a, i) => ({ id: ids[i]!, ...a }));
  const nu = { chiffres, portees };
  const ajuste = coque.source === 'conception' ? coque.ajustements : undefined;
  if (ajuste !== undefined) {
    const { armes: parId = {}, armes_en_plus: enPlus = [], vitesse, ...directs } = ajuste;
    // What does not move stays so: a speed is for a hull that has engines.
    chiffres = { ...chiffres, ...directs, ...(vitesse === undefined || chiffres.vitesse === null ? {} : { vitesse }) };
    for (const id of Object.keys(parId)) if (!portees.some((a) => a.id === id)) manques.push({ quoi: 'ajustement_sans_arme', cle: id });
    const lue = (a: Omit<ArmeSaisie, 'cle'>) => ({ nom: a.nom, degats: a.degats, perforant: a.perforant ?? 0, traits: traitsLus(a.traits ?? []) });
    const idsEnPlus = identifiants(enPlus.map((a) => a.cle), ids);
    portees = [
      ...portees.flatMap((a) => (Object.hasOwn(parId, a.id) ? (parId[a.id] === null ? [] : [{ ...a, ...lue(parId[a.id]!) }]) : [a])),
      ...enPlus.map((a, i) => ({ id: idsEnPlus[i]!, cle: a.cle, ...lue(a) })),
    ];
    // A weapon taken off, or given its damage here, lacks nothing any more.
    manques = manques.filter((m) => m.quoi !== 'arme_sans_degats' || portees.some((a) => a.cle === m.cle && a.degats.trim() === ''));
  }
  if (f.equipage.genre === 'pnj') {
    for (const cle of Object.keys(f.equipage.bonus ?? {})) if (!portees.some((a) => a.cle === cle)) manques.push({ quoi: 'bonus_sans_arme', cle });
  }
  const resolu = (c: typeof chiffres, p: ArmeResolue[]) => schemaCombatResolu.safeParse({
    v: 1, ...c,
    armes: p,
    systemes: systemes.map((s, i) => ({ id: ids[armes.length + i]!, nom: s.nom })),
    equipage: f.equipage,
    ...(f.fiche === undefined ? {} : { fiche: f.fiche }),
    ...(f.portrait === undefined ? {} : { portrait: f.portrait }),
  });
  const lu = resolu(chiffres, portees);
  // Never half a ship: figures the contract refuses (a class out of range, a fraction) can only come from a design's catalogue.
  if (!lu.success) return { combat: null, manques: [{ quoi: 'conception_inutilisable', cle: chiffres.conception ?? '' }] };
  const seule = ajuste === undefined ? undefined : resolu(nu.chiffres, nu.portees);
  return { combat: lu.data, manques, ...(seule?.success ? { sans_ajustements: seule.data } : {}) };
}

/**
 * The bonus to hit of an NPC crew with a weapon, by the KEY of the weapon (two identical weapons share it): the one the sheet
 * gives, else skill + 2. `null` for a players' crew: it comes from who fires (`equipage-joueurs.ts`).
 */
export function bonusArme(equipage: Equipage, cle: string): number | null {
  if (equipage.genre === 'joueurs') return null;
  const donne = equipage.bonus !== undefined && Object.hasOwn(equipage.bonus, cle) ? equipage.bonus[cle] : undefined;
  return donne ?? bonusParDefaut(equipage.competence);
}

/**
 * The sheet as ONE encounter or race adjusts it (§ 6.6): the crew's numbers one by one, the bonuses weapon by weapon. The
 * sheet received does not move. `ignores` names the adjustments that mean nothing on this ship: a
 * number of crew on a players' ship, a bonus for a weapon it does not carry. `equipiers` is the session's, not read here.
 */
export function ajusterCombat(combat: CombatResolu, a: AjustementsCombat): { combat: CombatResolu; ignores: string[] } {
  const ignores: string[] = [];
  let equipage = combat.equipage;
  if (equipage.genre === 'joueurs') {
    ignores.push(...(['pc', 'competence', 'initiative', 'bonus'] as const).filter((c) => a[c] !== undefined));
  } else {
    const connus = Object.entries(a.bonus ?? {}).filter(([cle]) => {
      const porte = combat.armes.some((x) => x.cle === cle);
      if (!porte) ignores.push(`bonus.${cle}`);
      return porte;
    });
    equipage = {
      ...equipage,
      ...(a.pc === undefined ? {} : { pc: a.pc }),
      ...(a.competence === undefined ? {} : { competence: a.competence }),
      ...(a.initiative === undefined ? {} : { initiative: a.initiative }),
      ...(connus.length === 0 ? {} : { bonus: { ...equipage.bonus, ...Object.fromEntries(connus) } }),
    };
  }
  return { combat: { ...combat, equipage }, ignores };
}
