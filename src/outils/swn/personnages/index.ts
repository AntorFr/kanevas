// Entry point of the character module (AD-personnages-socle-1): `calculer` and `niveauPourXp`.
// Plain TypeScript with no import outside this folder (no database, clock, random, fs): the server imports it from `src/`,
// the browser from `frontend/src/` by a relative path. Nothing here reads storage; the catalogue arrives resolved
// (AD-personnages-socle-2).
import { calculerEtat, niveauDe, niveauDeBase } from './calcul.js'
import { ATTRS, competenceDeDiscipline, indexer, SANS_PROGRESSION, type Index } from './indexation.js'
import { etapesNiveau } from './etapes.js'
import { possibilites } from './options.js'
import { problemesDe } from './problemes.js'
import type { Catalogue, Fiche, Histoire, Jeu, Reglages, Resultat } from './types.js'

export * from './types.js'
export { CLE_PROGRESSION, niveauPourXp, SANS_PROGRESSION, xpPourNiveau } from './indexation.js'
export { fautes, problemesDe } from './problemes.js'
export { appliquerAction, type ActionNiveau, type Contexte, type Refus } from './actions.js'
export { etapesNiveau, type Etape } from './etapes.js'
export { marcheurAleatoire, type Marche } from './marcheur.js'
export {
  appliquerCreation, choixVides, EDITIONS_CREATION, ETAPES_CREATION, etapesCreation, fautesCreation, offresCreation, relireCreation,
  type ChoixCreation, type ContexteCreation, type EditionCreation, type Etat as EtatEtapeCreation, type IssueCreation,
  type OffreCreation, type Paquetage, type PlaceTalent,
} from './creation.js'
export { verifierBase, type BaseImportee, type RefusBase } from './base.js'
export { departDe, type Depart } from './depart.js'
export { chancesTables } from './chances.js'
export { resumerCreation } from './resume.js'
export * from './des.js'
export { lireChoix, lireHistoire, lireEtatJeu, MAX_NIVEAUX, MAX_LIGNES_EQUIPEMENT, type ErreurLecture } from './lecture.js'

const borne = (v: unknown, min: number, max: number, defaut: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.trunc(v))) : defaut)

/** Effect codes of a talent that the dice read (AD-personnages-jouer-1); absent when the catalogue has none. */
const effetsDes = (ec: any) => {
  const o: Record<string, unknown> = {}
  for (const k of ['des_test', 'initiative_garde_meilleur', 'rate_degats']) if (ec?.[k]) o[k] = ec[k]
  return o
}
/** Effect codes of a class that the dice read. */
const codesDe = (c: any) => {
  const o: Record<string, unknown> = {}
  for (const k of ['relance_competence', 'rate_touche']) if (c.donnees?.[k]) o[k] = c.donnees[k]
  return o
}

/** The sheet as the screens read it, from the raw state of the replay. */
function fiche(E: any, P: Histoire, ix: Index, jeu: Jeu | undefined): Fiche {
  const nomComp = (id: string) => ix.comp[id]?.nom ?? id
  const classe = ix.classes[P.classe]
  const traitsDe = (cle: string) => ((ix.classes[cle]?.donnees?.traits ?? []) as any[]).map(t => ({ source: cle, source_nom: ix.classes[cle]!.nom, nom: t.nom, resume: t.resume ?? null, description: t.description ?? null }))
  const partielles = (P.partielles ?? []).filter(c => ix.classes[c])
  const C = P.creation ?? {}
  // State of play, bounded by the current maxima
  const pvMax: number = E.pv_max
  const effortMax: number = E.effort
  const engSc = borne(jeu?.effort_engage?.scene, 0, effortMax, 0)
  const engJo = borne(jeu?.effort_engage?.jour, 0, effortMax - engSc, 0)
  // A creation in progress: a figure that waits for a choice is `null`, never a zero (AD-personnages-creer-3)
  const inconnu = new Set<string>(E.en_creation ? ATTRS.filter(a => E.attributs[a] === undefined) : [])
  const connu = <T>(valeur: T, ...attributs: string[]): T | null => (attributs.some(a => inconnu.has(a)) ? null : valeur)
  const competences = Object.entries<number>(E.competences).map(([cle, niveau]) => ({
    cle, nom: nomComp(cle), niveau, attribut: ix.comp[cle]?.donnees?.attribut ?? null, psychique: !!ix.comp[cle]?.donnees?.psychique, resume: ix.comp[cle]?.resume ?? null, description: ix.comp[cle]?.description ?? null,
  })).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))
  const talents = Object.entries<any>(E.talents).map(([cle, t]) => {
    const T = ix.tal[t.id], d = T?.donnees ?? {}
    return {
      cle, id: t.id, nom: T ? (t.competence ? `${T.nom} (${nomComp(t.competence)})` : T.nom) : t.id, niveau: t.niveau, competence: t.competence ?? null, bonus: t.bonus ?? null,
      type: d.type ?? null, effets: effetsDes(d.effets_calc), resume: T?.resume ?? null, description: T?.description ?? null, texte: [d.niveau_1, t.niveau >= 2 ? d.niveau_2 : null].filter(Boolean), pris_au: t.pris_au ?? null,
    }
  })
  const techniques = E.techniques.map((id: string) => {
    const T = ix.tech[id]
    return { id, nom: T?.nom ?? id, niveau: T?.niveau ?? 0, discipline: T?.discipline ?? null, discipline_nom: T ? nomComp(T.discipline) : null, base: !!T?.base, resume: T?.resume ?? null, description: T?.description ?? null }
  })
  const disciplines = Object.keys(ix.disciplines).filter(d => E.competences[d] !== undefined).map(d => ({
    cle: d, nom: nomComp(d), niveau: E.competences[d], resume: ix.disciplines[d]!.resume ?? null, description: ix.disciplines[d]!.description ?? null,
  }))
  const xpRestants = P.xp === undefined ? null : Math.max(0, E.xp_prochain - P.xp)
  return {
    identite: P.identite ?? {},
    classe: classe ? { cle: classe.cle, nom: classe.nom, codes: codesDe(classe), resume: classe.resume ?? null, description: classe.description ?? null } : null,
    partielles: partielles.map(c => ({ cle: c, nom: ix.classes[c]!.nom, codes: codesDe(ix.classes[c]!) })),
    traits_classe: [...(classe ? traitsDe(classe.cle) : []), ...partielles.flatMap(traitsDe)],
    origine: C.historique && ix.hist[C.historique] ? { cle: C.historique, nom: ix.hist[C.historique]!.nom } : null,
    espece: C.espece && ix.especes[C.espece] ? { cle: C.espece, nom: ix.especes[C.espece]!.nom, description: ix.especes[C.espece]!.description ?? null } : null,
    niveau: E.niveau, xp: P.xp ?? null, credits: P.credits ?? null, xp_prochain: E.xp_prochain, xp_restants: xpRestants,
    attributs: inconnu.size
      ? ATTRS.map(id => ({ id, score: connu(E.attributs[id], id) ?? null, mod: connu(E.mods[id], id) }))
      : Object.entries<number>(E.attributs).map(([id, score]) => ({ id, score, mod: E.mods[id] })),
    mods: inconnu.size ? Object.fromEntries(ATTRS.map(a => [a, connu(E.mods[a], a)])) : E.mods, competences,
    sauvegardes: inconnu.size
      ? { physique: connu(E.sauvegardes.physique, 'FOR', 'CON'), evasion: connu(E.sauvegardes.evasion, 'DEX', 'INT'), mentale: connu(E.sauvegardes.mentale, 'SAG', 'CHA') }
      : E.sauvegardes,
    bonus_attaque: E.en_creation && !classe ? null : E.bonus_attaque, initiative: connu(E.initiative, 'DEX'),
    pv: E.pv_inconnu ? { max: null, actuels: null } : { max: pvMax, actuels: borne(jeu?.pv_actuels, 0, pvMax, pvMax) },
    tension: { max: E.tension_max ?? null, actuelle: borne(jeu?.tension, 0, E.tension_max ?? 0, 0) },
    effort: effortMax && (inconnu.has('SAG') || inconnu.has('CON')) && E.disciplines_connues
      ? { max: null, engage: { scene: 0, jour: 0 }, libres: null }
      : { max: effortMax, engage: { scene: engSc, jour: engJo }, libres: effortMax - engSc - engJo },
    ca: connu(E.ca, 'DEX'), ca_source: E.ca_source, reduction: E.reduction, notes_combat: E.notes_combat, malus_tests: E.malus_tests,
    armes: E.armes, enc: inconnu.has('FOR') ? { ...E.enc, pret_max: null, range_max: null } : E.enc, equipement: E.equipement, entretien: E.entretien,
    talents, techniques, disciplines, points: E.points, reserves: E.reserves, techniques_dues: E.techniques_dues,
    journal: E.journal, ameliorations: E.ameliorations, pv_niveau: E.pv_niveau ?? null,
    creation: {
      methode: C.methode ?? null, attributs: C.attributs ?? null, des_attributs: C.des_attributs ?? null, historique: C.historique ?? null,
      mode_historique: C.mode_historique ?? null, loisir: C.loisir ?? null, de_pv: C.de_pv ?? null, instantane: C.methode === 'import' ? (C.instantane ?? null) : null,
    },
    libre: !!P.libre,
    avertissements: E.avertissements,
  }
}

/**
 * Replays `histoire` against the resolved `catalogue` and the tool's `reglages`; `jeu` is the state of play.
 * Never throws: a history the module cannot read comes back as named errors. An entry missing from the catalogue for a key
 * of the history is an error naming the key, never a silent default. A catalogue without a level progression computes nothing:
 * an empty sheet, the one sentence, `manque` (AD-personnages-progression-2).
 */
export function calculer(histoire: Histoire, catalogue: Catalogue, reglages?: Reglages | null, jeu?: Jeu,
  bonusOffrables?: ReadonlySet<string>): Resultat {
  const ix = indexer(catalogue)
  if (!ix.progression) return { fiche: {}, options: null, erreurs: [SANS_PROGRESSION], avertissements: [], problemes: null, manque: 'progression' }
  let E: any
  try {
    E = calculerEtat(histoire, ix, reglages, jeu)
  } catch (e) {
    return { fiche: {}, options: null, erreurs: [`Histoire illisible : ${e instanceof Error ? e.message : String(e)}`], avertissements: [], problemes: null }
  }
  const problemes = problemesDe(histoire, catalogue, reglages)
  let options = null
  try { options = possibilites(histoire, ix, reglages, E, problemes?.[0] ?? null, bonusOffrables) } catch { options = null }
  const v = jeu?.versions_enregistrees
  const perime = v ? (v.catalogue !== undefined && v.catalogue !== catalogue.version) || (v.reglages !== undefined && v.reglages !== reglages?.version) : undefined
  const res: Resultat = { fiche: { ...fiche(E, histoire, ix, jeu), etapes: etapesNiveau(histoire, options) }, options, erreurs: E.erreurs, avertissements: E.avertissements, problemes }
  if (perime !== undefined) res.perime = perime
  return res
}

export { niveauDe, niveauDeBase, competenceDeDiscipline }
