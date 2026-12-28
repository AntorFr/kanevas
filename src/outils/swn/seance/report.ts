import type { Histoire, Jeu, LigneEquipement } from '../personnages/index.js';
import type { ChoixReport, LigneReport, ParticipantAReporter, ResultatReport, StatutDurable } from '../../table/seance/contrat.js';
import type { Ecart } from '../../table/seance/ecarts.js';
import { ecartsRafraichir, LIEUX, modulePj, objetDeLigne, resteDe, type AmorcePj, type ContextePj, type EtatPj, type Lieu } from './pj.js';

/**
 * The report of a player character (session model § 4.4, § 4.5): what the session proposes to give back to the sheet, what is to
 * be written on it, and what the session then keeps. Pure: the service reads the sheet, writes it, and reads it again.
 *
 * Two kinds of thing go back, and they are never mixed:
 *
 * - FIELDS of play (hit points, system strain, Effort, places, charges): a value, compared with its two markers.
 * - ACTIONS on the inventory and the credits: differences, played on whatever the sheet holds today.
 *
 * In session a line of the sheet is « the sheet's quantity plus a difference ». Once an action is played on the sheet, that
 * difference is taken back from the session in the same entry, and the sheet is read again: what the table sees does not move.
 * A line born in session (`s-…`) becomes the line of the sheet it was given.
 *
 * An object with a FREE NAME is in no catalogue, so no line of a sheet can hold it: its actions are never playable, and their
 * label says that they are to be noted by hand.
 */

type ChampPj = Extract<LigneReport, { sorte: 'champ' }>;
type DurablePj = ParticipantAReporter['durables'][number];
/** The object of a line of the sheet, without its number and its quantity. */
type Objet = Omit<LigneEquipement, 'ligne' | 'qte'>;

/** What a played action keeps (`seance_durables.resultat`), so that it can be taken back: what it did on the sheet, and in session. */
export interface ResultatPj extends Record<string, unknown> {
  /** Per line of the sheet touched: the key it had in session, its number, what its quantity really moved by, its object. */
  lignes: { cle: string; ligne: number; delta: number; objet: Objet }[];
  /** What the credits of the sheet really moved by. */
  credits: number;
  /** The share of the session taken back when it was played, per line of the sheet. */
  seance: { cle: string; delta: number }[];
  seance_credits: number;
}

const NOMS_LIEU: Record<Lieu, string> = { pret: 'prêt', range: 'rangé', bord: 'laissé à bord' };
const cheminRepere = (chemin: string): string => `/reperes/${chemin.replace(/~/g, '~0').replace(/\//g, '~1')}`;
const deSeance = (cle: string): boolean => cle.startsWith('s-');
const serrer = (v: number, max: number): number => Math.min(max, Math.max(0, v));
const court = (s: string, n = 200): string => (s.length <= n ? s : `${s.slice(0, n - 1)}…`);
const cite = (nom: string): string => `« ${court(nom, 100)} »`;

const equipementDe = (h: Histoire): LigneEquipement[] => h.equipement ?? [];
const ligneDe = (h: Histoire, cle: string): LigneEquipement | undefined => equipementDe(h).find((l) => String(l.ligne) === cle);
const qteDe = (l: LigneEquipement | undefined): number => (l === undefined ? 0 : l.qte || 1);
const objetDe = ({ ligne: _ligne, qte: _qte, ...objet }: LigneEquipement): Objet => objet;

// ───────────────────────────────────────────────────────────── the fields

/** The reportable fields: those the session and the sheet both have, each with its label and its maximum when it is a number. */
function champsDe(etat: EtatPj, fiche: EtatPj, ctx: ContextePj): ChampPj[] {
  const ligne = (chemin: string, libelle: string, seance: number | string, vaut: number | string, max?: number): ChampPj => {
    const repere = Object.hasOwn(etat.reperes, chemin) ? etat.reperes[chemin]! : { seance: vaut, fiche: vaut };
    const ici = seance !== repere.seance;
    const la = vaut !== repere.fiche;
    const proposition = seance === vaut ? (ici || la ? 'garder' : 'rien') : !ici ? (la ? 'garder' : 'rien') : la ? 'conflit' : 'ecrire';
    return {
      sorte: 'champ', chemin, libelle: court(libelle), repere, seance, fiche: vaut, proposition,
      ...(max !== undefined && typeof repere.seance === 'number' ? { difference: serrer((vaut as number) + (seance as number) - repere.seance, max) } : {}),
    };
  };
  const nombre = (chemin: string, libelle: string, seance: number, vaut: number, max: number) => ligne(chemin, libelle, serrer(seance, max), vaut, max);
  const { derive: d } = fiche;
  return [
    nombre('/jeu/pv_actuels', 'Points de vie', etat.jeu.pv_actuels, fiche.jeu.pv_actuels, d.pv_max),
    nombre('/jeu/tension', 'Tension', etat.jeu.tension, fiche.jeu.tension, d.tension_max),
    nombre('/jeu/effort_engage/scene', 'Effort engagé pour la scène', etat.jeu.effort_engage.scene, fiche.jeu.effort_engage.scene, d.effort_max),
    nombre('/jeu/effort_engage/jour', 'Effort engagé pour la journée', etat.jeu.effort_engage.jour, fiche.jeu.effort_engage.jour, d.effort_max),
    ...Object.entries(etat.jeu.lignes).flatMap(([n, ici]): ChampPj[] => {
      const la = fiche.jeu.lignes[n];
      // A line with none left has no place to give back: its going is an action.
      if (deSeance(n) || la === undefined || !resteDe(etat, n)) return [];
      const nom = cite(objetDeLigne(etat, n, ctx)?.nom ?? n);
      return [
        ...(ici.etat === undefined || la.etat === undefined ? [] : [ligne(`/jeu/lignes/${n}/etat`, `Place de ${nom}`, ici.etat, la.etat)]),
        ...(ici.charges_restantes === undefined || la.charges_restantes === undefined ? []
          : [nombre(`/jeu/lignes/${n}/charges_restantes`, `Charges de ${nom}`, ici.charges_restantes, la.charges_restantes, d.charges[n]!)]),
      ];
    }),
  ];
}

/** Lays a value on the state of play of the sheet, by the path of its field. */
function poserChamp(jeu: Jeu, chemin: string, v: unknown): void {
  const s = chemin.split('/').slice(2);
  if (s[0] === 'lignes') jeu.lignes = { ...jeu.lignes, [s[1]!]: { ...jeu.lignes?.[s[1]!], [s[2]!]: v } };
  else if (s[0] === 'effort_engage') jeu.effort_engage = { ...jeu.effort_engage, [s[1]!]: v as number };
  else Object.assign(jeu, { [s[0]!]: v });
}

// ───────────────────────────────────────────────────────────── the actions

/** What an action not yet reported weighs in session: its lines, its credits. */
interface Effet {
  d: DurablePj;
  lignes: { cle: string; delta: number; objet: Objet | null; lieu?: Lieu }[];
  credits: number;
  jouable: boolean;
  libelle: string;
}

const resultatDe = (d: DurablePj): ResultatPj | null =>
  (d.resultat !== null && Array.isArray(d.resultat.lignes) && Array.isArray(d.resultat.seance) ? d.resultat as unknown as ResultatPj : null);
const enAttente = (s: StatutDurable): boolean => s === 'a_faire' || s === 'ecarte';

/**
 * Reads the actions in the order they were played and says what each one really took or gave in session. An action never takes
 * more than there was at its turn (an addition before it may have been undone since). Those already on the sheet weigh nothing:
 * the frozen history holds them; those set aside do weigh, for the session keeps their difference.
 */
function etaler(etat: EtatPj, fiche: EtatPj, ctx: ContextePj, durables: readonly DurablePj[]): Effet[] {
  const catalogue = new Set((ctx.personnages.catalogue.natures.equipement ?? []).map((o) => o.cle));
  // Where a line born in session went, once an action that names it was played.
  const vers = new Map(durables.filter((d) => d.statut === 'fait').flatMap((d) => (resultatDe(d)?.lignes ?? [])
    .filter((l) => deSeance(l.cle)).map((l) => [l.cle, String(l.ligne)] as const)));
  const cle = (ref: unknown): string => vers.get(String(ref)) ?? String(ref);
  const nomDe = (k: string, o: { id?: unknown; nom?: unknown } | null): string => {
    if (typeof o?.nom === 'string') return o.nom;
    const id = o?.id;
    return typeof id === 'string' ? (ctx.personnages.catalogue.natures.equipement ?? []).find((x) => x.cle === id)?.nom ?? id
      : objetDeLigne(etat, k, ctx)?.nom ?? 'objet inconnu';
  };

  const passe = (surplus: ReadonlyMap<string, number>): { effets: Effet[]; total: Map<string, number>; retires: Set<string> } => {
    const total = new Map<string, number>();
    const retires = new Set<string>();
    const nees = new Map<string, { quoi: { id?: string; nom?: string }; objet: Objet | null; surFiche: boolean }>();
    const dispo = (k: string): number => Math.max(0, (deSeance(k) ? 0 : qteDe(ligneDe(etat.histoire, k))) + (total.get(k) ?? 0));
    const connue = (k: string) => {
      const l = ligneDe(fiche.histoire, k) ?? ligneDe(etat.histoire, k);
      return nees.get(k) ?? (l ? { quoi: l, objet: objetDe(l), surFiche: ligneDe(fiche.histoire, k) !== undefined } : undefined);
    };
    const effets = durables.flatMap((d): Effet[] => {
      if (d.statut === 'a_defaire' || d.statut === 'defait') return [];
      const compte = enAttente(d.statut);
      const a = d.action as { type: string; ligne?: unknown; nouvelle?: unknown; n: number; qte: number; delta: number; id?: string; nom?: string; vers: Lieu; lieu: Lieu };
      const effet = (e: Omit<Effet, 'd' | 'credits'> & { credits?: number }): Effet[] => {
        if (!compte) return [];
        for (const l of e.lignes) total.set(l.cle, (total.get(l.cle) ?? 0) + l.delta);
        return [{ d, credits: 0, ...e }];
      };
      if (a.type === 'credits') return effet({ lignes: [], credits: a.delta, jouable: true, libelle: `${a.delta < 0 ? 'Retirer' : 'Ajouter'} ${Math.abs(a.delta)} crédits` });
      const k = cle(a.ligne);
      if (a.type === 'ajouter') {
        const quoi = connue(k)?.quoi ?? { ...(a.id === undefined ? {} : { id: a.id }), ...(a.nom === undefined ? {} : { nom: a.nom }) };
        const objet = connue(k)?.objet ?? (a.id !== undefined && catalogue.has(a.id) ? { id: a.id } : null);
        // Set aside, it is not on the sheet: what is taken from it afterwards has nowhere to go either.
        nees.set(k, { quoi, objet, surFiche: connue(k)?.surFiche === true || (objet !== null && d.statut === 'a_faire') });
        const quoiDit = `${a.qte > 1 ? `${a.qte} ` : ''}${cite(nomDe(k, quoi))}`;
        return effet({
          lignes: [{ cle: k, delta: a.qte, objet, lieu: a.lieu }], jouable: objet !== null,
          libelle: objet === null ? `${quoiDit} (${quoi.id === undefined ? 'nom libre' : 'absent du catalogue'}) : à noter à la main sur la fiche` : `Ajouter ${quoiDit}, ${NOMS_LIEU[a.lieu]}`,
        });
      }
      const source = connue(k);
      const nom = cite(nomDe(k, source?.quoi ?? null));
      const jouable = source?.surFiche === true && source.objet !== null;
      const objet = source?.objet ?? null;
      const suite = jouable ? '' : ' : à noter à la main sur la fiche';
      if (a.type === 'consommer') {
        const n = Math.min(a.n, dispo(k));
        return effet({ lignes: [{ cle: k, delta: 0 - n, objet }], jouable, libelle: `Retirer ${a.n > 1 ? `${a.n} ` : ''}${nom}${suite}` });
      }
      if (a.type === 'retirer') {
        retires.add(k);
        return effet({ lignes: [{ cle: k, delta: 0 - Math.max(0, dispo(k) - (surplus.get(k) ?? 0)), objet }], jouable, libelle: `Enlever ${nom} de l’équipement${suite}` });
      }
      if (a.nouvelle === undefined) return effet({ lignes: [], jouable, libelle: `${nom}, ${NOMS_LIEU[a.vers]}${suite}` });
      const n = Math.min(a.n, dispo(k));
      const autre = cle(a.nouvelle);
      // Already on the sheet, the line says itself what it is: its source may be gone since.
      if (!connue(autre)) nees.set(autre, { quoi: source?.quoi ?? {}, objet, surFiche: jouable && d.statut === 'a_faire' });
      return effet({ lignes: [{ cle: k, delta: 0 - n, objet }, { cle: autre, delta: n, objet, lieu: a.vers }], jouable, libelle: `Séparer ${a.n > 1 ? `${a.n} ` : ''}${nom}, ${NOMS_LIEU[a.vers]}${suite}` });
    });
    return { effets, total, retires };
  };

  const premier = passe(new Map());
  // Objects bought on the sheet, or given back by hand, since the line was emptied: the action did not take those.
  const surplus = new Map([...premier.retires].flatMap((k): [string, number][] => {
    const s = etat.stock[k];
    if (s === undefined || 'qte' in s) return [];
    const defaits = durables.filter((d) => d.statut === 'a_defaire').flatMap((d) => resultatDe(d)?.seance ?? []).filter((x) => x.cle === k).reduce((t, x) => t + x.delta, 0);
    const reste = s.delta + defaits - (premier.total.get(k) ?? 0);
    return reste > 0 ? [[k, reste]] : [];
  }));
  return surplus.size === 0 ? premier.effets : passe(surplus).effets;
}

const aDefaire = (d: DurablePj): boolean => { const r = resultatDe(d); return r !== null && (r.lignes.length > 0 || r.credits !== 0); };
function libelleADefaire(etat: EtatPj, ctx: ContextePj, d: DurablePj): string {
  const r = resultatDe(d);
  if (!r || !aDefaire(d)) return 'Annulé dans la séance après le report : à reprendre à la main sur la fiche';
  const signe = (n: number): string => (n < 0 ? `−${-n}` : `+${n}`);
  const objets = r.lignes.filter((l) => l.delta !== 0).map((l) => {
    const nom = l.objet.nom ?? (ctx.personnages.catalogue.natures.equipement ?? []).find((o) => o.cle === l.objet.id)?.nom ?? objetDeLigne(etat, String(l.ligne), ctx)?.nom ?? l.objet.id;
    return `${cite(nom)} ${signe(-l.delta)}`;
  });
  return `Annulé dans la séance : ${[...objets, ...(r.credits === 0 ? [] : [`${signe(-r.credits)} crédits`])].join(', ')}`;
}

// ───────────────────────────────────────────────────────────── what is proposed, and what is written

/** What the report proposes for a character: its fields against the sheet of now, then the actions still to do or to take back. */
export function proposerReportPj(etat: EtatPj, amorce: AmorcePj, ctx: ContextePj, durables: readonly DurablePj[]): LigneReport[] {
  const fiche = modulePj.vide(amorce, ctx);
  const effets = new Map(etaler(etat, fiche, ctx, durables).map((e) => [e.d, e]));
  return [
    ...champsDe(etat, fiche, ctx),
    ...durables.flatMap((d): LigneReport[] => {
      const commun = { sorte: 'durable' as const, entree: d.entree, n: d.n, statut: d.statut, action: d.action };
      if (d.statut === 'a_defaire') return [{ ...commun, libelle: court(libelleADefaire(etat, ctx, d)), jouable: aDefaire(d) }];
      const e = d.statut === 'a_faire' ? effets.get(d) : undefined;
      return e ? [{ ...commun, libelle: court(e.libelle), jouable: e.jouable }] : [];
    }),
  ];
}

/** Why the choices cannot be written: `choix_invalide` names a line that is not there, `choix_incomplet` one that waits for another. */
export interface RefusReport { code: 'choix_invalide' | 'choix_incomplet' | 'inventaire_plein'; raison: string; champ?: string }
/** What to write on the sheet, and what is needed to conclude once it is written. */
export interface PreparationReport {
  /** Whether an action of the inventory or of the credits was played or taken back: the session then reads the sheet again. */
  touche: boolean;
  /** The new history and credits, `null` when they are what the sheet already holds. */
  inventaire: { histoire: Histoire; credits: number } | null;
  /** The new state of play, `null` when nothing of it is written. The tool normalises it. */
  jeu: Jeu | null;
  durables: ResultatReport['durables'];
  /** The fields whose markers move. */
  champs: string[];
  /** Lines that came back on the sheet: their two markers start again. */
  revenues: ReadonlySet<string>;
  /** The lines born in session that became lines of the sheet. */
  nees: ReadonlyMap<string, number>;
  /** What the session takes back of its own differences, per line of the sheet, and of its credits. */
  reprises: ReadonlyMap<string, number>;
  credits: number;
}

/** The lines of equipment a character may have, as the tool bounds them. */
const MAX_LIGNES = 200;

/** Applies the choices of the GM to the sheet as it is now. Nothing is written here. */
export function preparerReportPj(etat: EtatPj, amorce: AmorcePj, ctx: ContextePj, durables: readonly DurablePj[], choix: readonly ChoixReport[]):
PreparationReport | { refus: RefusReport } {
  const fiche = modulePj.vide(amorce, ctx);
  const effets = etaler(etat, fiche, ctx, durables);
  const invalide = (champ: string): { refus: RefusReport } => ({ refus: { code: 'choix_invalide', raison: 'Ce choix ne correspond à aucune ligne du report.', champ } });

  // The choices first: each names one line, once.
  const lignes = new Map(champsDe(etat, fiche, ctx).map((l) => [l.chemin, l]));
  const champs = new Map<string, unknown>();
  const pris = new Map<DurablePj, 'fait' | 'ecarte' | 'defait'>();
  for (const c of choix) {
    if (c.sorte === 'champ') {
      const l = lignes.get(c.chemin);
      const voulu = l && (c.choix === 'difference' ? l.difference : l[c.choix]);
      if (voulu === undefined || champs.has(c.chemin)) return invalide(c.chemin);
      champs.set(c.chemin, voulu);
      continue;
    }
    const d = durables.find((x) => x.entree === c.entree && x.n === c.n);
    if (!d || pris.has(d) || d.statut !== (c.statut === 'defait' ? 'a_defaire' : 'a_faire')) return invalide(`${c.entree}/${c.n}`);
    pris.set(d, c.statut);
  }

  const jeu = structuredClone(amorce.jeu);
  const travail = new Map(equipementDe(amorce.histoire).map((l) => [l.ligne, { ...l }]));
  const qtes = new Map([...travail].map(([n, l]) => [n, qteDe(l)]));
  const numeros = [...travail.keys(), ...Object.keys(etat.stock).filter((k) => !deSeance(k)).map(Number)];
  let suivante = Math.max(amorce.histoire.ligne_suivante ?? 1, 1 + Math.max(0, ...numeros));
  let credits = amorce.credits;
  const nees = new Map<string, number>();
  const revenues = new Set<string>();
  const reprises = new Map<string, number>();
  const reprendre = (cle: string, n: number): void => { if (!deSeance(cle)) reprises.set(cle, (reprises.get(cle) ?? 0) + n); };
  let creditsRepris = 0;

  const bouger = (n: number, delta: number, objet: Objet): number => {
    const avant = qtes.get(n) ?? 0;
    const apres = Math.max(0, avant + delta);
    if (!travail.has(n) && apres > 0) {
      travail.set(n, { ...objet, ligne: n });
      revenues.add(String(n));
      const la = etat.jeu.lignes[String(n)]?.etat;
      if (la !== undefined) poserChamp(jeu, `/jeu/lignes/${n}/etat`, la);
    }
    qtes.set(n, apres);
    return apres - avant;
  };
  const payer = (delta: number): number => { const avant = credits; credits = Math.max(0, credits + delta); return credits - avant; };

  const faits = new Map<DurablePj, ResultatPj>();
  for (const [d, statut] of pris) {
    const r = statut === 'defait' ? resultatDe(d) : null;
    if (!r) continue;
    for (const l of r.lignes) bouger(l.ligne, -l.delta, l.objet);
    payer(-r.credits);
    for (const s of r.seance) reprendre(s.cle, s.delta);
    creditsRepris += r.seance_credits;
  }
  for (const e of effets) {
    if (pris.get(e.d) !== 'fait' || !e.jouable) continue;
    const r: ResultatPj = { lignes: [], credits: payer(e.credits), seance: [], seance_credits: e.credits };
    for (const l of e.lignes) {
      if (l.delta === 0) continue;
      let n = deSeance(l.cle) ? nees.get(l.cle) : Number(l.cle);
      if (n === undefined) {
        // The line is not on the sheet yet: this action opens it, or the one that does was not chosen.
        const ouvre = effets.find((x) => x.lignes.some((y) => y.cle === l.cle && y.delta > 0));
        if (l.delta <= 0 || l.objet === null) {
          if (ouvre && pris.get(ouvre.d) === 'ecarte') continue;
          return { refus: { code: 'choix_incomplet', raison: `« ${court(e.libelle, 120)} » attend une autre ligne : « ${court(ouvre?.libelle ?? '', 120)} ».`, champ: `${e.d.entree}/${e.d.n}` } };
        }
        n = suivante;
        suivante += 1;
        nees.set(l.cle, n);
        const s = etat.stock[l.cle];
        poserChamp(jeu, `/jeu/lignes/${n}/etat`, s !== undefined && 'lieu' in s ? s.lieu : l.lieu ?? LIEUX[1]);
        const restantes = etat.jeu.lignes[l.cle]?.charges_restantes;
        if (restantes !== undefined) poserChamp(jeu, `/jeu/lignes/${n}/charges_restantes`, restantes);
      }
      const objet = l.objet ?? { id: '' };
      const reel = bouger(n, l.delta, objet);
      r.lignes.push({ cle: l.cle, ligne: n, delta: reel, objet });
      if (!deSeance(l.cle)) r.seance.push({ cle: l.cle, delta: l.delta });
      reprendre(l.cle, -l.delta);
    }
    creditsRepris -= e.credits;
    faits.set(e.d, r);
  }

  const equipement = [...travail.values()].flatMap((l): LigneEquipement[] => {
    const qte = qtes.get(l.ligne)!;
    return qte === 0 ? [] : qte === qteDe(l) ? [l] : [{ ...l, qte }];
  });
  if (equipement.length > MAX_LIGNES) return { refus: { code: 'inventaire_plein', raison: `Un personnage a au plus ${MAX_LIGNES} lignes d’équipement.` } };
  const touche = faits.size > 0 || [...pris].some(([d, s]) => s === 'defait' && aDefaire(d));
  const histoire: Histoire = { ...amorce.histoire, equipement, ...(suivante > (amorce.histoire.ligne_suivante ?? 1) ? { ligne_suivante: suivante } : {}) };

  for (const [chemin, voulu] of champs) poserChamp(jeu, chemin, voulu);
  if (touche) {
    // An object whose place was never said is where there is room: taking one away must not move the others.
    const places = (e: EtatPj): Map<string, Lieu | undefined> => new Map(Object.entries(e.jeu.lignes).map(([n, l]) => [n, l.etat]));
    const apres = places(modulePj.vide({ ...amorce, histoire, credits, jeu }, ctx));
    const avant = [...places(fiche)].filter(([n]) => apres.has(n) && !champs.has(`/jeu/lignes/${n}/etat`));
    if (avant.some(([n, lieu]) => apres.get(n) !== lieu)) for (const [n, lieu] of avant) poserChamp(jeu, `/jeu/lignes/${n}/etat`, lieu);
  }
  return {
    touche,
    inventaire: touche && JSON.stringify([histoire, credits]) !== JSON.stringify([amorce.histoire, amorce.credits]) ? { histoire, credits } : null,
    jeu: touche || champs.size > 0 ? jeu : null,
    durables: [...pris].map(([d, statut]) => ({ entree: d.entree, n: d.n, statut, resultat: faits.get(d) ?? null })),
    champs: [...champs.keys()], revenues, nees, reprises, credits: creditsRepris,
  };
}

/**
 * The deltas of the entry `table/socle:reporter`, once the sheet is written and read again (`amorce`): the differences the sheet
 * now holds are taken back, the sheet is read again, the lines born in session become its lines, the markers move.
 *
 * Without a word on the inventory the sheet is not read again for the table: that is another gesture (`rafraichir`). Only its
 * versions follow, when nothing else of it changed, so that nobody is told that the sheet moved because of this report.
 */
export function conclureReportPj(etat: EtatPj, espace: string, amorce: AmorcePj, ctx: ContextePj, p: PreparationReport): Ecart[] {
  const fiche = modulePj.vide(amorce, ctx);
  const retirer = (chemin: string, avant: unknown): Ecart[] => (avant === undefined ? [] : [{ espace, chemin, g: 'valeur', avant }]);
  // Without bounds: a bound that no longer exists (the line is gone from the sheet) would make the whole delta void.
  const ajouter = (chemin: string, delta: number): Ecart[] => (delta === 0 ? [] : [{ espace, chemin, g: 'nombre', delta }]);
  const frais = ecartsRafraichir(espace, etat, amorce, ctx);
  const seance = new Map(champsDe(etat, fiche, ctx).map((l) => [l.chemin, l]));
  return [
    ...[...p.reprises].flatMap(([n, delta]) => (etat.stock[n] === undefined ? [] : ajouter(`/stock/${n}/delta`, delta))),
    ...ajouter('/credits_delta', p.credits),
    ...(p.touche || frais.every((e) => e.chemin === '/source') ? frais : []),
    ...[...p.nees].flatMap(([cle, n]) => {
      const s = etat.stock[cle];
      const surFiche = ligneDe(amorce.histoire, String(n));
      return [
        ...retirer(`/stock/${cle}`, s), ...retirer(`/jeu/lignes/${cle}`, etat.jeu.lignes[cle]), ...retirer(`/derive/charges/${cle}`, etat.derive.charges[cle]),
        // What is left to report of that line, if some of its actions were kept for later.
        ...(surFiche ? ajouter(`/stock/${n}/delta`, (s !== undefined && 'qte' in s ? s.qte : 0) - qteDe(surFiche)) : []),
      ];
    }),
    ...p.champs.flatMap((chemin): Ecart[] => {
      const l = seance.get(chemin);
      return l ? [{ espace, chemin: cheminRepere(chemin), g: 'valeur', avant: l.repere, apres: { seance: l.seance, fiche: l.fiche } }] : [];
    }),
    ...[...p.revenues].flatMap((n) => (['etat', 'charges_restantes'] as const).flatMap((quoi): Ecart[] => {
      const [ici, la] = [etat.jeu.lignes[n]?.[quoi], fiche.jeu.lignes[n]?.[quoi]];
      return ici === undefined || la === undefined ? []
        : [{ espace, chemin: cheminRepere(`/jeu/lignes/${n}/${quoi}`), g: 'valeur', apres: { seance: ici, fiche: la } }];
    })),
  ];
}
