// Replay of a character's history (the oracle's `calculer`, ported; AD-personnages-socle-1, AD-personnages-12).
// Pure: the state is rebuilt from the creation, then from each level; errors and warnings are noted, never thrown.
import {
  ATTRS, compBonusDe, competenceDeDiscipline, estPsy, idComp, indexer, modif, niveauPourXp, progressionDe, techniqueDeBase,
  xpPourNiveau, type Index,
} from './indexation.js'
import { equiper, sommeTal, talAvec } from './equipement.js'
import { REPORTS_AU_DELA_DE_18, type Catalogue, type EtapeCreation, type Histoire, type Jeu, type Reglages } from './types.js'

const PHYS = ['FOR', 'DEX', 'CON'], MENT = ['INT', 'SAG', 'CHA']
export const REPARTITION = [14, 12, 11, 10, 9, 7]
/** The step of each choice of a creation, by the head of its `sur`. */
const ETAPES: Record<string, EtapeCreation> = {
  methode: 'attributs', attributs: 'attributs', remplace14: 'attributs',
  espece: 'historique', historique: 'historique', gratuite: 'historique', mode: 'historique', gain: 'historique', report: 'historique', gainchoix: 'historique',
  classe: 'classe', partielles: 'classe', discipline: 'classe', partielle: 'classe',
  talent: 'talents', technique: 'talents', loisir: 'finitions', pv: 'finitions',
}
/** `gain:2` is a gain; `remplacement:talent:0` belongs to its talent. */
const etapeDe = (sur: string): EtapeCreation => ETAPES[sur.replace(/^remplacement:/, '').split(':')[0]!] ?? 'finitions'
export const CODES_CLASSE = ['expert', 'guerrier', 'psychique', 'aventurier']
export const PARTIELLES = ['expert_partiel', 'guerrier_partiel', 'psychique_partiel']

/** What is left to do in a level is never a fault (AD-personnages-12, rule 6). */
export const AFAIRE = ['PV maximum du niveau non indiqués', 'un niveau de talent est à choisir', 'à choisir']
export const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? 's' : ''}`

export interface Classes {
  expert: boolean; guerrier: boolean; psychique: boolean; psyPartiel: boolean
  guerrierComplet: boolean; guerrierPartiel: boolean; expertComplet: boolean; expertPartiel: boolean
  /** Entry keys that could not be resolved. */
  inconnues: string[]
}

export function classesEffectives(P: Histoire, ix: Index): Classes {
  const inconnues: string[] = []
  const code = (cle: string | undefined) => {
    if (!cle) return ''
    const e = ix.classes[cle]
    if (!e) { inconnues.push(cle); return '' }
    return String(e.donnees?.code ?? '')
  }
  const c = code(P.classe)
  const part = c === 'aventurier' ? (P.partielles ?? []).map(code) : []
  return {
    expert: c === 'expert' || part.includes('expert_partiel'),
    guerrier: c === 'guerrier' || part.includes('guerrier_partiel'),
    psychique: c === 'psychique', psyPartiel: part.includes('psychique_partiel'),
    guerrierComplet: c === 'guerrier', guerrierPartiel: part.includes('guerrier_partiel'),
    expertComplet: c === 'expert', expertPartiel: part.includes('expert_partiel'),
    inconnues,
  }
}

export const niveauDeBase = (P: Histoire) => (P.creation?.methode === 'import' ? Number(P.creation.instantane?.niveau) || 1 : 1)
/** The level is never stored: the base's level plus one entry per level gained. */
export const niveauDe = (P: Histoire) => niveauDeBase(P) + (P.niveaux ?? []).length


/** Replays the whole history; returns the raw state (see `fiche.ts` for what leaves the module). */
/** What a replay holds before the last level, kept to judge the actions of that level without replaying the others. */
export interface Acquis {
  avant?: { niveau: number; E: any; reste: number; resteExpert: number; restePsy: number; resteComp: number; formation: number }
}

/** A replayed state to resume from: its lists and maps are copied, their entries are replaced and never changed. */
function figer(E: any): any {
  const R: any = { ...E }
  for (const k in R) {
    const v = R[k]
    if (v !== null && typeof v === 'object') R[k] = Array.isArray(v) ? v.slice() : { ...v }
  }
  return R
}

/**
 * `acquis`: shared by replays of histories that differ only in the content of the level in progress (same creation, class,
 * experience and earlier levels, same catalogue and settings). The first one fills it, the next ones start from it.
 */
export function calculerEtat(P: Histoire, ix: Index, reglages: Reglages | null | undefined, jeu?: Jeu, acquis?: Acquis): any {
  const prog = progressionDe(ix)
  const E: any = {
    attributs: {}, competences: {}, talents: {}, techniques: [], pv_max: 0, ameliorations: 0,
    erreurs: [], avertissements: [], points: { reste: 0, reste_expert: 0, reste_psy: 0 }, journal: [],
    reserves: {}, notes: [],
  }
  /** The choice of the creation being replayed; `null` outside a creation, whose errors carry no note. */
  let courant: string | null = null
  const err = (m: string, ou?: string, a_faire = false) => {
    const i = E.erreurs.push(ou ? `${ou} : ${m}` : m) - 1
    if (courant !== null) E.notes.push({ i, sur: courant, etape: etapeDe(courant), a_faire, raison: m })
  }
  const sur = (choix: string) => { if (courant !== null) courant = choix }
  const avert = (m: string, ou?: string) => E.avertissements.push(ou ? `${ou} : ${m}` : m)
  const nomComp = (id: string) => ix.comp[id]?.nom ?? id
  const K = classesEffectives(P, ix)
  if (P.creation?.methode !== 'import') courant = 'classe'
  if (!P.classe) err('classe manquante', 'Classe', true)
  // An unknown partial class is the partial classes' fault: the class itself still holds
  for (const c of K.inconnues) {
    sur(c === P.classe ? 'classe' : 'partielles')
    err(`classe inconnue « ${c} » : absente du catalogue`, 'Classe')
  }
  const niveau = niveauDe(P)
  const C: any = P.creation ?? {}
  const talDe = (cle: string) => talAvec(E, ix, cle)

  // A level of skill obtained by a « choice » (background, talent, hobby, psychic class).
  const choisir = (id: string | undefined, ou: string, { psyOk = false, remplacable = false } = {}) => {
    if (!id) return err('compétence à choisir', ou, true)
    if (!ix.comp[id]) return err(`compétence inconnue « ${id} » : absente du catalogue`, ou)
    if (estPsy(ix, id) && !psyOk) return err(`${nomComp(id)} est psychique : interdit ici`, ou)
    const n = E.competences[id]
    if (n === undefined) E.competences[id] = 0
    else if (n === 0) E.competences[id] = 1
    else {
      err(`${nomComp(id)} déjà au niveau 1 : il faut choisir une autre compétence`, ou, remplacable)
      if (remplacable && courant !== null) E.notes[E.notes.length - 1].remplacer = true
    }
  }
  // Third time a skill is obtained at creation: another non-psychic skill is taken instead (ignored if not needed).
  const choisirOuRemplacer = (id: string | undefined, remplacement: string | undefined, ou: string, opts?: { psyOk?: boolean }) =>
  {
    if (!(id && E.competences[id] === 1 && remplacement)) return choisir(id, ou, { ...opts, remplacable: true })
    const avant = courant
    sur(`remplacement:${avant}`)
    choisir(remplacement, ou)
    courant = avant
  }
  let suivi: any = null   // during a level: points paid by talents and levels to exempt, per skill
  const discPartielle: string | undefined = C.discipline_partielle || C.instantane?.discipline_partielle

  // A talent taken while levelling: its bonus skill counts as 3 points spent in that skill, even without the character
  // level required; what does not pay a level stays set aside for that skill. Skill already at its maximum: the 3 points
  // go to another skill (returned, kept for skills).
  const bonusTroisPoints = (c: string, ou: string, T: any) => {
    const nom = nomComp(c)
    E.reserves[c] = (E.reserves[c] || 0) + 3
    for (;;) {
      const cur = E.competences[c], vers = cur === undefined ? 0 : cur + 1
      const ligne = prog.cout_competence.find(x => x.vers_niveau === vers)
      if (!ligne) {
        const r = E.reserves[c]; E.reserves[c] = 0
        E.journal.push(`${ou} : ${nom} déjà au maximum, les ${r} points du talent ${T.nom} vont à une autre compétence`)
        return r
      }
      if (E.reserves[c] < ligne.cout) break
      E.reserves[c] -= ligne.cout; E.competences[c] = vers
      if (suivi) {
        suivi.talent[c] = (suivi.talent[c] || 0) + ligne.cout
        if (suivi.niveau < ligne.niveau_perso_min) suivi.exempt[c] = (suivi.exempt[c] || []).concat([[vers, ligne.cout, ligne.niveau_perso_min, ligne.cout]])
      }
      E.journal.push(`${ou} : ${nom}-${vers} (talent ${T.nom})`)
    }
    if (E.reserves[c]) E.journal.push(`${ou} : ${E.reserves[c]} point(s) du talent ${T.nom} gardé(s) pour ${nom}`)
    return 0
  }
  // Returns the points given back (bonus skill already at its maximum), else 0.
  const ajouterTalent = (t: any, ou: string, contexte: string | null, progression = false): number => {
    const T = ix.tal[t.id]
    if (!T) { err(`talent inconnu « ${t.id} » : absent du catalogue`, ou); return 0 }
    const d = T.donnees ?? {}
    const bonusListe = compBonusDe(ix, T)
    if (d.repetable) {
      if (!t.competence) { err(`${T.nom} : choisir la compétence`, ou, true); return 0 }
      if (!bonusListe.includes(t.competence)) { err(`${T.nom} : ${nomComp(t.competence)} n'est pas une compétence possible pour ce talent`, ou); return 0 }
      if (t.competence_bonus && t.competence_bonus !== t.competence) err(`${T.nom} : la compétence bonus est celle du talent (${nomComp(t.competence)})`, ou)
    }
    const cle = d.repetable ? `${t.id}:${t.competence}` : t.id
    const avant = E.talents[cle] ? E.talents[cle].niveau : 0
    const vers = Number(t.niveau) || avant + 1
    if (vers !== avant + 1) { err(`${T.nom} : passage au niveau ${vers} impossible depuis le niveau ${avant}`, ou); return 0 }
    if (vers > (d.niveau_2 ? 2 : 1)) { err(`${T.nom} n'a pas de niveau ${vers}`, ou); return 0 }
    if (d.psychique === 'requis' && !(K.psychique || K.psyPartiel)) err(`${T.nom} est réservé aux psychiques`, ou)
    if (d.psychique === 'interdit' && (K.psychique || K.psyPartiel)) err(`${T.nom} est interdit aux psychiques`, ou)
    if (contexte === 'combat' && d.type !== 'combat') err(`${T.nom} n'est pas un talent de combat`, ou)
    if (contexte === 'non_combat' && d.type !== 'non_combat') err(`${T.nom} n'est pas un talent hors combat`, ou)
    // `pris_au`: the level it was last taken at (1 at creation)
    E.talents[cle] = { ...(E.talents[cle] || {}), id: t.id, niveau: vers, competence: t.competence || null, pris_au: suivi?.niveau ?? 1 }
    if (vers === 1 && bonusListe.length) {
      const c = d.repetable ? t.competence : (t.competence_bonus || (bonusListe.length === 1 ? bonusListe[0] : null))
      if (!c) { err(`${T.nom} : choisir la compétence bonus`, ou, true); return 0 }
      if (!bonusListe.includes(c)) { err(`${T.nom} : ${nomComp(c)} n'est pas une compétence bonus de ce talent`, ou); return 0 }
      // A partial psychic's training: only in its starting discipline (the talent's prerequisite)
      if (d.effets_calc?.formation_psychique && K.psyPartiel && !K.psychique && c !== discPartielle) {
        err(`${T.nom} : le Psychique partiel ne le prend que dans sa discipline (${discPartielle ? nomComp(discPartielle) : '?'})`, ou); return 0
      }
      E.talents[cle].bonus = c
      if (progression) return bonusTroisPoints(c, ou, T)
      choisirOuRemplacer(c, t.remplacement, ou, { psyOk: estPsy(ix, c) })
    }
    return 0
  }
  // Free techniques: chosen list, expected per discipline (`{ discipline: n }`; '*' = any), and what makes one acceptable.
  const verifierTechniques = (liste: string[], attendues: Record<string, number>, ou: string, refus: (T: any) => string) => {
    const vues = new Set<string>(E.techniques), parDisc: Record<string, number> = {}
    const derniere: Record<string, number> = {}
    for (const [i, id] of liste.entries()) {
      sur(`technique:${i}`)
      const T = ix.tech[id]
      if (!T) { err(`technique inconnue « ${id} » : absente du catalogue`, ou); continue }
      const r = refus(T)
      if (r) { err(`${T.nom} : ${r}`, ou); continue }
      if (vues.has(id) && !T.repetable) { err(`${T.nom} déjà connue : en choisir une autre`, ou); continue }
      vues.add(id); E.techniques.push(id)
      const k = attendues['*'] !== undefined ? '*' : T.discipline
      parDisc[k] = (parDisc[k] || 0) + 1
      derniere[k] = i
    }
    for (const [d, n] of Object.entries(attendues)) {
      const eu = parDisc[d] || 0, nomD = d === '*' ? '' : ` (${nomComp(d)})`
      if (eu >= n) continue
      // What is still free to choose: if everything is known (often bought at the same level) it is a fault to correct
      const libres = Object.values(ix.tech).filter(T => (d === '*' || T.discipline === d) && !refus(T) && (!vues.has(T.cle) || T.repetable)).length
      const aChoisir = Math.min(n - eu, libres), bloquees = n - eu - aChoisir
      sur(`technique:${Math.max(0, liste.length - 1)}`)
      if (aChoisir) err(`${aChoisir} technique${aChoisir > 1 ? 's' : ''} gratuite${aChoisir > 1 ? 's' : ''} à choisir${nomD}`, ou, true)
      if (bloquees) err(`plus aucune technique libre pour ${bloquees > 1 ? `${bloquees} techniques gratuites` : 'la technique gratuite'}${nomD} : en prendre une gratuite au lieu de l'acheter`, ou)
    }
    for (const [d, eu] of Object.entries(parDisc)) {
      const trop = eu - (attendues[d] || 0)
      sur(`technique:${derniere[d] ?? 0}`)
      if (trop > 0) err(`${trop} technique${trop > 1 ? 's' : ''} gratuite${trop > 1 ? 's' : ''} de trop${d === '*' ? '' : ` (${nomComp(d)})`}`, ou)
    }
  }
  // Refusal of a free technique of a psychic (class or partial): not the basic power, the discipline at the right level
  const refusPsy = (T: any) => T.base ? 'le pouvoir de base vient avec la discipline'
    : (E.competences[T.discipline] === undefined || E.competences[T.discipline] < T.niveau) ? `demande ${nomComp(T.discipline)}-${T.niveau}`
    : (K.psyPartiel && !K.psychique && T.discipline !== discPartielle) ? 'hors de la discipline du Psychique partiel' : ''
  // Refusal of a wild psychic's power: a basic power or a level-1 technique
  const refusSauvage = (T: any) => T.niveau > 1 ? 'le Psychique sauvage ne prend qu\'un pouvoir de base ou une technique de niveau 1' : ''
  // Levels gained in the psychic disciplines between two states (level 0 gives the basic power only)
  const gainsPsy = (avant: Record<string, number>) => {
    const g: Record<string, number> = {}
    for (const [id, n] of Object.entries<number>(E.competences)) if (estPsy(ix, id)) { const d = n - Math.max(0, avant[id] ?? 0); if (d > 0) g[id] = d }
    return g
  }

  // 1) Starting point: a whole creation or an imported snapshot -----------------------------------
  let premierNiveauRejoue = niveauDeBase(P) + 1
  sur('espece')
  if (C.espece && !ix.especes[C.espece]) err(`espèce inconnue « ${C.espece} » : absente du catalogue`, 'Création')
  if (C.methode === 'import') {
    const I = C.instantane ?? {}
    Object.assign(E.attributs, I.attributs)
    Object.assign(E.competences, I.competences || {})
    for (const id of Object.keys(I.competences || {})) if (!ix.comp[id]) err(`compétence inconnue « ${id} » : absente du catalogue`, 'Base importée')
    for (const t of I.talents || []) {
      const T = ix.tal[t.id]
      if (!T) { err(`talent inconnu « ${t.id} » : absent du catalogue`, 'Base importée'); continue }
      const liste = compBonusDe(ix, T)
      E.talents[t.competence ? `${t.id}:${t.competence}` : t.id] = { ...t, bonus: t.bonus || t.competence_bonus || t.competence || (liste.length === 1 ? liste[0] : undefined) }
    }
    for (const id of I.techniques || []) if (!ix.tech[id]) err(`technique inconnue « ${id} » : absente du catalogue`, 'Base importée')
    E.techniques.push(...(I.techniques || []))
    E.pv_max = I.pv_max
    E.ameliorations = I.ameliorations_attributs || 0
    avert(`fiche importée au niveau ${I.niveau} : la création et les niveaux 1 à ${I.niveau} ne sont pas vérifiés`)
  } else {
    // Attributes
    const base = C.attributs || {}
    sur('methode')
    if (!['repartition', 'tirage'].includes(C.methode)) err('choisir la façon de faire les attributs (répartir ou tirer)', 'Attributs', !C.methode)
    sur('attributs')
    const manquants: string[] = [], horsBornes: string[] = []
    for (const a of ATTRS) {
      if (Number.isInteger(base[a]) && base[a] >= 3 && base[a] <= 18) E.attributs[a] = base[a]
      else (base[a] === undefined || base[a] === null || base[a] === '' ? manquants : horsBornes).push(a)
    }
    if (manquants.length) err(`${manquants.length === 6 ? 'les six scores' : manquants.length > 1 ? `scores de ${manquants.join(', ')}` : `score de ${manquants[0]}`} à placer`, 'Attributs', true)
    for (const a of horsBornes) err(`score de ${a} hors de 3 à 18`, 'Attributs')
    if (C.methode === 'repartition' && !manquants.length) {
      const v = ATTRS.map(a => base[a]).sort((x, y) => y - x)
      if (v.join() !== REPARTITION.join()) err(`la répartition doit utiliser 14, 12, 11, 10, 9 et 7 (ici ${v.join(', ')})`, 'Attributs')
      sur('remplace14')
      if (C.remplace14) err('remplacer un score par 14 n\'est permis qu\'avec le tirage', 'Attributs')
    } else if (C.methode === 'tirage') {
      // The dice noted, if any, must give the scores
      if (C.des_attributs) for (const a of ATTRS) {
        const d = C.des_attributs[a]
        if (Array.isArray(d) && (d.length !== 3 || d.some((x: any) => !Number.isInteger(x) || x < 1 || x > 6) || d.reduce((x: number, y: number) => x + y, 0) !== base[a])) err(`${a} : les dés notés ne donnent pas ${base[a]}`, 'Attributs')
      }
      sur('remplace14')
      if (C.remplace14) {
        if (!(ATTRS as readonly string[]).includes(C.remplace14)) err('attribut remplacé par 14 inconnu', 'Attributs')
        else E.attributs[C.remplace14] = 14
      }
    }
    // Background
    sur('historique')
    const H = ix.hist[C.historique]
    if (C.historique === 'personnalise') {
      // No background fits: describe the past to the GM and choose three skills (no free skill apart); the same twice = level 1.
      const gains = C.gains_historique || []
      sur(`gain:${Math.max(0, gains.length - 1)}`)
      if (gains.length !== 3) err('historique personnalisé : choisir trois compétences qui correspondent au passé du héros', 'Historique', gains.length < 3)
      for (const [i, g] of gains.entries()) {
        sur(`gain:${i}`)
        if (!ix.comp[g.code] || estPsy(ix, g.code)) err(`« ${g.code} » : il faut une compétence non psychique`, 'Historique (personnalisé)', !g.code)
        else choisirOuRemplacer(g.code, g.remplacement, 'Historique (personnalisé)')
      }
    } else if (!C.historique) err('historique manquant', 'Historique', true)
    else if (!H) err(`origine inconnue « ${C.historique} » : absente du catalogue`, 'Historique')
    else {
      const hd = H.donnees ?? {}
      sur('gratuite')
      const gratuite = hd.code_competence_gratuite === 'any-combat' ? C.choix_gratuite : hd.code_competence_gratuite
      if (hd.code_competence_gratuite === 'any-combat' && !ix.combat.includes(gratuite)) err('compétence gratuite : choisir une compétence de combat', 'Historique', !gratuite)
      else choisir(gratuite, `Historique (${H.nom}), compétence gratuite`)
      const gains = C.gains_historique || []
      sur(gains.length ? `gain:${gains.length - 1}` : 'mode')
      if (C.mode_historique === 'choix') {
        if (gains.length !== 2) err('en mode « choix », il faut exactement deux compétences de la table Apprentissage', 'Historique', gains.length < 2)
      } else if (C.mode_historique === 'tirage') {
        if (gains.length !== 3) err('en mode « tirage », il faut exactement trois résultats', 'Historique', gains.length < 3)
      } else if (C.mode_historique === 'rapide') {
        // The three quick skills, the free one among them (already counted): the other two, as they are
        const attendus = (hd.codes_competences_rapides || []).filter((c: string) => c !== hd.code_competence_gratuite)
        if (gains.some((g: any) => g.table !== 'rapide') || gains.map((g: any) => g.code).sort().join() !== attendus.slice().sort().join()) {
          // The fault stands on the first gain that does not hold, never on one that does; with none, some are missing
          const restants = attendus.slice()
          const faux = gains.findIndex((g: any) => !(g.table === 'rapide' && restants.includes(g.code) && restants.splice(restants.indexOf(g.code), 1)))
          const manque = faux < 0
          if (!manque) sur(`gain:${faux}`)
          err(`compétences rapides : ${(hd.codes_competences_rapides || []).map(nomComp).join(', ')}, rien d'autre`, 'Historique', manque)
        }
      } else err('mode d\'historique manquant (choix, tirage ou rapide)', 'Historique', !C.mode_historique)
      let surplus = 0
      const reports: any[] = []   // carry-overs beyond 18, checked once every bonus is set
      for (const [i, g] of gains.entries()) {
        sur(`gain:${i}`)
        const ou = `Historique (${H.nom})`
        const table = g.table === 'croissance' ? hd.codes_croissance : g.table === 'apprentissage' ? hd.codes_apprentissage : null
        if (C.mode_historique === 'choix' && g.table !== 'apprentissage') err('en mode « choix », on ne prend que dans la table Apprentissage', ou)
        if (C.mode_historique !== 'rapide' && (!table || !table.includes(g.code))) err(`« ${g.code} » n'est pas dans la table ${g.table}`, ou)
        if (C.mode_historique === 'choix' && g.code === 'any-skill') err('« N\'importe quelle compétence » ne peut pas être choisie, seulement tirée', ou)
        if (g.code === '+1 ATTR' || g.code === '+2 PHYS' || g.code === '+2 MENT') {
          const rep = g.attributs || {}, total = g.code === '+1 ATTR' ? 1 : 2
          const permis = g.code === '+2 PHYS' ? PHYS : g.code === '+2 MENT' ? MENT : (ATTRS as readonly string[])
          const vals = Object.values<any>(rep)
          if (vals.some(x => !Number.isInteger(x) || x <= 0)) err(`${g.code} : des points entiers et positifs`, ou)
          const somme = vals.reduce((s, x) => s + x, 0)
          if (somme !== total) err(`${g.code} : répartir exactement ${total} point(s)`, ou, somme < total)
          // The permitted attributes first; the carry-over (house rule) only when all permitted attributes are at 18
          const entrees = Object.entries<any>(rep).sort(([a], [b]) => (permis.includes(a) ? 0 : 1) - (permis.includes(b) ? 0 : 1))
          for (const [a, x] of entrees) {
            if (!(ATTRS as readonly string[]).includes(a)) { err(`${g.code} : attribut inconnu « ${a} »`, ou); continue }
            if (!permis.includes(a)) {
              if (!(g.report || []).includes(a)) err(`${g.code} ne s'applique pas à ${a}`, ou)
              else reports.push([g.code, a, permis, ou, i])
            }
            if (E.attributs[a] !== undefined && Number.isInteger(x) && x > 0) E.attributs[a] += x
          }
        } else {
          const code: string = g.code || ''
          const aChoisir = code === 'any-skill' || code === 'any-combat' || code.includes('|')
          const id = aChoisir ? g.choix : code
          if (aChoisir && !id) {
            err(`choisir la compétence (${code === 'any-skill' ? 'n\'importe laquelle' : code === 'any-combat' ? 'une compétence de combat' : code.split('|').map(nomComp).join(' ou ')})`, ou, true)
            continue
          }
          if (aChoisir) sur(`gainchoix:${i}`)
          if (code === 'any-combat' && !ix.combat.includes(id)) err('« N\'importe quelle compétence de combat » : une compétence de combat', ou)
          if (code.includes('|') && !code.split('|').includes(id)) err(`choisir entre ${code.split('|').join(' et ')}`, ou)
          choisirOuRemplacer(id, g.remplacement, ou)
        }
      }
      // A carry-over leaves the bonus's category when the category is all at 18, or, by the house rule, as soon as one of it is
      for (const [code, a, permis, ou, i] of reports) {
        if (!permis.some((b: string) => E.attributs[b] !== undefined && E.attributs[b] < 18)) continue
        const plein = permis.find((b: string) => E.attributs[b] >= 18)
        sur(`report:${i}`)
        if (!plein) err(`${code} : le report sur ${a} n'est permis que quand ${permis.join(', ')} sont à 18`, ou)
        else if (reglages?.report_au_dela_de_18 !== REPORTS_AU_DELA_DE_18[1]) err(`Le report du bonus de ${plein} sur ${a} n'est plus permis par la règle maison.`, ou)
      }
      for (const a of ATTRS) if (E.attributs[a] > 18) { surplus += E.attributs[a] - 18; E.attributs[a] = 18 }
      sur('gain:0')
      // Lost when every attribute is at 18: there is nowhere to carry it
      if (surplus && ATTRS.some(a => !(E.attributs[a] >= 18))) err(`${surplus} point(s) au-delà de 18 : les reporter sur un autre attribut (règle maison)`, 'Historique', true)
    }
    // Class
    const part = P.partielles || []
    const codeDe = (cle: string) => String(ix.classes[cle]?.donnees?.code ?? '')
    sur('classe')
    if (P.classe && K.inconnues.length === 0 && !CODES_CLASSE.includes(codeDe(P.classe))) err('classe manquante', 'Classe')
    sur('partielles')
    if (codeDe(P.classe) !== 'aventurier' && part.length) err('les classes partielles ne vont qu\'avec l\'Aventurier', 'Classe')
    if (codeDe(P.classe) === 'aventurier') {
      for (const p of part) if (!ix.classes[p]) err(`classe inconnue « ${p} » : absente du catalogue`, 'Classe')
      const impropres = new Set(part).size !== part.length || part.some(p => ix.classes[p] && !PARTIELLES.includes(codeDe(p)))
      if (part.length !== 2 || impropres) err('l\'Aventurier choisit deux classes partielles différentes', 'Classe', part.length < 2 && !impropres)
    }
    if (K.psychique) {
      const ps = C.competences_psy || []
      sur(`discipline:${Math.max(0, ps.length - 1)}`)
      if (ps.length !== 2) err('le Psychique choisit deux compétences psychiques (deux fois la même = niveau 1)', 'Classe', ps.length < 2)
      for (const [i, id] of ps.entries()) {
        sur(`discipline:${i}`)
        if (!ix.comp[id]) err(`compétence inconnue « ${id} » : absente du catalogue`, 'Classe (Psychique)')
        else if (!estPsy(ix, id)) err(`${nomComp(id)} n'est pas une discipline psychique`, 'Classe (Psychique)')
        else choisir(id, 'Classe (Psychique)', { psyOk: true })
      }
    }
    if (K.psyPartiel) {
      sur('partielle')
      if (!C.discipline_partielle || !estPsy(ix, C.discipline_partielle)) err('le Psychique partiel choisit une discipline', 'Classe', !C.discipline_partielle)
      else choisir(C.discipline_partielle, 'Classe (Psychique partiel)', { psyOk: true })
    }
    // Starting talents: 1 free, +1 non-combat (Expert), +1 combat (Warrior). Level 1 of a talent comes before its level 2,
    // whichever slot it was taken in.
    const premier: Record<string, number> = {}
    ;(C.talents || []).forEach((t: any, i: number) => { if (premier[t.id] === undefined) premier[t.id] = i })
    const ranges: [any, number][] = (C.talents || []).map((t: any, i: number) => [t, i])
    ranges.sort(([a, i], [b, j]) => (premier[a.id]! - premier[b.id]!) || ((a.niveau || 1) - (b.niveau || 1)) || (i - j))
    const tl = ranges.map(([t]) => t)
    const attendus = 1 + (K.expert ? 1 : 0) + (K.guerrier ? 1 : 0)
    const manquant = tl.length < attendus, dernier = `talent:${Math.max(0, tl.length - 1)}`
    sur(dernier)
    if (tl.length !== attendus) err(`${attendus} niveau(x) de talent attendu(s) à la création, ${tl.length} pris`, 'Talents', manquant)
    for (const [t, i] of ranges) { sur(`talent:${i}`); ajouterTalent(t, 'Talents de départ', t.source === 'expert' ? 'non_combat' : t.source === 'guerrier' ? 'combat' : null) }
    sur(dernier)
    if (K.expert && !tl.some((t: any) => t.source === 'expert')) err('le talent hors combat gratuit de l\'Expert n\'est pas indiqué (source « expert »)', 'Talents', manquant)
    if (K.guerrier && !tl.some((t: any) => t.source === 'guerrier')) err('le talent de combat gratuit du Guerrier n\'est pas indiqué (source « guerrier »)', 'Talents', manquant)
    // Hobby skill
    sur('loisir')
    if (!C.loisir) err('compétence de loisir manquante', 'Finalisation', true)
    else choisir(C.loisir, 'Finalisation (loisir)')
    // Free techniques of the creation: psychic, one per level gained in a discipline (level 1 at creation);
    // wild psychic, one power per level of the talent; nobody else.
    const techs: string[] = C.techniques || []
    const sauvage = talDe('psychique_sauvage')
    sur(`technique:${Math.max(0, techs.length - 1)}`)
    if (K.psychique || K.psyPartiel) verifierTechniques(techs, gainsPsy({}), 'Talents (techniques gratuites)', refusPsy)
    else if (sauvage) verifierTechniques(techs, { '*': sauvage.niveau }, 'Talents (Psychique sauvage)', refusSauvage)
    else if (techs.length) err('pas de technique gratuite pour ce personnage', 'Talents')
    // Starting hit points: 1d6 + CON modifier (at least 1), + 2 Warrior and the talents' bonus per level
    const conm = E.attributs.CON === undefined ? 0 : modif(E.attributs.CON)
    const bonusPv = (K.guerrier ? 2 : 0) + sommeTal(E, ix, 'pv_par_niveau')
    const pvMax = Math.max(1, 6 + conm) + bonusPv, pvMin = Math.max(1, 1 + conm) + bonusPv
    const deVu = C.de_pv !== undefined && C.de_pv !== null
    let pv = C.pv
    const conInconnue = E.attributs.CON === undefined
    const saisi = pv !== undefined && pv !== null
    sur('pv')
    if (deVu && (pv === undefined || pv === null) && Number.isInteger(C.de_pv) && C.de_pv >= 1 && C.de_pv <= 6) pv = Math.max(1, C.de_pv + conm) + bonusPv   // derived from the kept die
    if (pv === undefined || pv === null) err('PV de départ à lancer', 'Finalisation', true)
    // Without the Constitution, the bounds are not known yet
    else if (!Number.isInteger(pv) || (!conInconnue && (pv < pvMin || pv > pvMax))) err(`PV de départ ${pv} hors de ${pvMin} à ${pvMax}`, 'Finalisation')
    else if (deVu && !(Number.isInteger(C.de_pv) && C.de_pv >= 1 && C.de_pv <= 6)) err(`dé de PV ${C.de_pv} : de 1 à 6`, 'Finalisation')
    else if (deVu && pv !== Math.max(1, C.de_pv + conm) + bonusPv) err(`PV de départ à recalculer : ${C.de_pv} au dé donne ${Math.max(1, C.de_pv + conm) + bonusPv}`, 'Finalisation')
    E.pv_max = Number.isInteger(pv) ? pv : 0
    // A figure that waits for a choice reads as unknown on the sheet (AD-personnages-creer-3)
    E.pv_inconnu = !Number.isInteger(pv) || (conInconnue && !saisi)
    // A history that records no creation at all is not one in progress: it reads as before
    E.en_creation = P.creation !== undefined
    E.pv_inconnu = E.pv_inconnu && E.en_creation
  }
  courant = null

  // 2) Following levels ---------------------------------------------------------------------------
  const niveaux = (P.niveaux || []).slice().sort((a, b) => a.niveau - b.niveau)
  const vusNiv: Record<number, boolean> = {}
  for (const n of P.niveaux || []) {
    if (vusNiv[n.niveau]) avert(`le niveau ${n.niveau} est noté deux fois : seul le premier compte`, 'Niveaux')
    else if (n.niveau < premierNiveauRejoue || n.niveau > niveau) avert(`le niveau ${n.niveau} est noté mais n'est pas joué (personnage niveau ${niveau})`, 'Niveaux')
    vusNiv[n.niveau] = true
  }
  // Skill points set aside at import (never spent on the old sheet).
  let reste = C.methode === 'import' ? (C.instantane?.points_gardes || 0) : 0, resteExpert = 0, restePsy = 0, resteComp = 0, formation = 0
  E.techniques_dues = null
  const repris = acquis?.avant?.niveau === niveau ? acquis.avant : undefined
  if (repris) {
    Object.assign(E, figer(repris.E))
    ;({ reste, resteExpert, restePsy, resteComp, formation } = repris)
  }
  for (let L = repris ? niveau : premierNiveauRejoue; L <= niveau; L++) {
    if (L === niveau && acquis && !repris) acquis.avant = { niveau, E: figer(E), reste, resteExpert, restePsy, resteComp, formation }
    const N: any = niveaux.find(n => n.niveau === L)
    const ou = `Niveau ${L}`
    if (!N) { err('choix de ce niveau manquants', ou); continue }
    reste += 3; if (K.expert) resteExpert += 1
    let psyDepense = 0
    suivi = { niveau: L, talent: {}, exempt: {} }
    const psyAvant = Object.fromEntries(Object.entries<number>(E.competences).filter(([id]) => estPsy(ix, id)))
    const techAvant = E.techniques.length
    // Talent at the levels of the table (before the purchases: the 3 points of its bonus skill serve this level's purchases)
    if (prog.niveaux_talents.includes(L)) {
      if (!N.talent) err('un niveau de talent est à choisir à ce niveau', ou)
      else resteComp += ajouterTalent(N.talent, ou, null, true) || 0
    } else if (N.talent) err('pas de nouveau talent à ce niveau', ou)
    // Psychic training level 2: one point per level for its discipline (raise it or buy its techniques),
    // retroactive from the level it is taken
    const pf = talDe('formation_psychique')
    if (pf && pf.niveau >= 2 && pf.bonus) {
      const pris = N.talent && N.talent.id === pf.id && N.talent.niveau === 2
      const gain = pris ? L - 1 : 1
      formation += gain
      E.journal.push(`${ou} : ${pluriel(gain, 'point')} de Formation psychique pour ${nomComp(pf.bonus)}`)
    }
    // Hit points (after the talent: a hit-point talent taken at this level counts at once, retroactively): reroll of Ld6
    // (+CON per die, min 1 per die), +2/level Warrior and the talents'; if no better, old max + 1
    const conm = E.attributs.CON === undefined ? 0 : modif(E.attributs.CON)
    const maxJet = L * Math.max(1, 6 + conm) + (K.guerrier ? 2 * L : 0)
    const minJet = L * Math.max(1, 1 + conm) + (K.guerrier ? 2 * L : 0)
    const dh = sommeTal(E, ix, 'pv_par_niveau') * L
    const desValides = Array.isArray(N.des) && N.des.length === L && N.des.every((x: any) => Number.isInteger(x) && x >= 1 && x <= 6)
    if (Array.isArray(N.des) && !desValides) err(`dés de PV : ${L} dés de 1 à 6 attendus`, ou)
    // The dice are kept: the hit points follow them (a talent taken after the roll recomputes them)
    const deDes = desValides ? (() => {
      const total = N.des.reduce((s: number, x: number) => s + Math.max(1, x + conm), 0) + (K.guerrier ? 2 * L : 0) + dh
      return total > E.pv_max ? total : E.pv_max + 1
    })() : null
    const pvNiv = N.pv !== undefined && N.pv !== null ? N.pv : deDes
    if (pvNiv === undefined || pvNiv === null) err('PV maximum du niveau non indiqués', ou)
    else if (!Number.isInteger(pvNiv)) err(`PV ${pvNiv} : il faut un nombre entier`, ou)
    else {
      const plusUn = pvNiv === E.pv_max + 1 && minJet + dh <= E.pv_max   // a roll that does not pass the old max
      const jet = pvNiv > E.pv_max && pvNiv >= minJet + dh && pvNiv <= maxJet + dh
      if (!plusUn && !jet) err(`PV ${pvNiv} impossibles (jet ${minJet + dh} à ${maxJet + dh}${minJet + dh <= E.pv_max ? `, ou ancien maximum + 1 = ${E.pv_max + 1}` : ''})`, ou)
      else if (desValides && N.pv !== undefined && N.pv !== null && N.pv !== deDes) err(`PV ${N.pv} à recalculer : les dés ${N.des.join(', ')} donnent ${deDes}`, ou)
    }
    // The level's hit points as the page writes them out, for the level in progress
    if (L === niveau) {
      const parNiveau = [
        ...[P.classe, ...(P.partielles ?? [])].flatMap(c => (['guerrier', 'guerrier_partiel'].includes(ix.classes[c]?.donnees?.code) ? [{ nom: ix.classes[c]!.nom, valeur: 2 }] : [])),
        ...Object.values<any>(E.talents).flatMap(t => { const v = Number(ix.tal[t.id]?.donnees?.effets_calc?.pv_par_niveau) || 0; return v ? [{ nom: ix.tal[t.id]!.nom, valeur: v }] : [] }),
      ]
      E.pv_niveau = {
        niveau: L, des: desValides ? [...N.des] : null, pv: N.pv ?? null, con: conm, par_niveau: parNiveau,
        total: desValides ? N.des.reduce((s: number, x: number) => s + Math.max(1, x + conm), 0) : null,
        ancien: E.pv_max, nouveau: Number.isInteger(pvNiv) ? pvNiv : null,
      }
    }
    if (Number.isInteger(pvNiv)) E.pv_max = pvNiv
    // Purchases: each pays first with the points set by a talent (its skill) and those of psychic training (its
    // discipline); the rest is paid after the batch, whatever the order of the clicks (below).
    const du = { horsCombat: 0, combat: 0, psy: 0, attributs: 0, techniques: 0 }
    for (const a of N.achats || []) {
      if (a.type === 'competence') {
        if (!ix.comp[a.id]) { err(`compétence inconnue « ${a.id} » : absente du catalogue`, ou); continue }
        const avant = E.competences[a.id], vers = avant === undefined ? 0 : avant + 1
        const ligne = prog.cout_competence.find(c => c.vers_niveau === vers)
        if (!ligne) { err(`${nomComp(a.id)} ne peut pas dépasser le niveau ${prog.cout_competence.length - 1}`, ou); continue }
        if (K.psyPartiel && !K.psychique && estPsy(ix, a.id) && a.id !== discPartielle) err('le Psychique partiel ne progresse que dans sa discipline', ou)
        if (estPsy(ix, a.id) && !K.psychique && !K.psyPartiel) err(`${nomComp(a.id)} est réservé aux psychiques`, ou)
        const res = Math.min(E.reserves[a.id] || 0, ligne.cout)
        let cout = ligne.cout - res
        if (res) { E.reserves[a.id] -= res; suivi.talent[a.id] = (suivi.talent[a.id] || 0) + res }
        if (L < ligne.niveau_perso_min) suivi.exempt[a.id] = (suivi.exempt[a.id] || []).concat([[vers, ligne.cout, ligne.niveau_perso_min, res]])
        if (pf && pf.bonus === a.id) { const x = Math.min(formation, cout); formation -= x; cout -= x }
        du[estPsy(ix, a.id) ? 'psy' : ix.combat.includes(a.id) ? 'combat' : 'horsCombat'] += cout
        E.competences[a.id] = vers
        E.journal.push(`${ou} : ${nomComp(a.id)}-${vers} (${pluriel(ligne.cout, 'pt')})`)
      } else if (a.type === 'attribut') {
        if (!(ATTRS as readonly string[]).includes(a.id)) { err(`attribut inconnu « ${a.id} »`, ou); continue }
        const rang = E.ameliorations + 1
        const ligne = prog.cout_attribut_table.find(c => c.amelioration === rang)
        if (!ligne) { err(`pas plus de ${prog.cout_attribut_table.length} améliorations d'attribut`, ou); continue }
        if (L < ligne.niveau_perso_min) err(`${rang}e amélioration d'attribut : niveau ${ligne.niveau_perso_min} requis`, ou)
        du.attributs += ligne.cout; E.ameliorations = rang
        if (E.attributs[a.id] !== undefined) E.attributs[a.id] += 1
        if (E.attributs[a.id] > 18) err(`${a.id} au-delà de 18`, ou)
        E.journal.push(`${ou} : +1 ${a.id} (${pluriel(ligne.cout, 'pt')})`)
      } else if (a.type === 'technique') {
        const T = ix.tech[a.id]
        if (!T) { err(`technique inconnue « ${a.id} » : absente du catalogue`, ou); continue }
        if (T.base) { err(`${T.nom} : le pouvoir de base vient avec la discipline, il ne s'achète pas`, ou); continue }
        if (!K.psychique && !K.psyPartiel) { err(`${T.nom} : seuls les psychiques apprennent des techniques`, ou); continue }
        if (K.psyPartiel && !K.psychique && T.discipline !== discPartielle) err(`${T.nom} : hors de la discipline du Psychique partiel`, ou)
        const nc = E.competences[T.discipline]
        if (nc === undefined || nc < T.niveau) err(`${T.nom} demande ${nomComp(T.discipline)}-${T.niveau}`, ou)
        if (E.techniques.includes(a.id) && !T.repetable) err(`${T.nom} déjà connue`, ou)
        let cout = T.niveau
        if (pf && pf.bonus === T.discipline) { const x = Math.min(formation, cout); formation -= x; cout -= x }
        du.techniques += cout; E.techniques.push(a.id)
        E.journal.push(`${ou} : technique ${T.nom} (${pluriel(T.niveau, 'pt')})`)
      } else err(`achat inconnu « ${a.type} »`, ou)
    }
    // Required level: the 3 points of a talent ignore it, the others do not. A level that asks a higher character level
    // must be paid whole by the talent's points set on that skill.
    for (const [c, liste] of Object.entries<any[]>(suivi.exempt)) {
      // Each locked rank counts the talent's points set on it, not those that paid an earlier rank
      if (liste.some(([, cout, , paye]) => paye < cout)) {
        const [v, , min] = liste[liste.length - 1]
        err(`${nomComp(c)}-${v} demande le niveau de personnage ${min}${suivi.talent[c] ? ' (les points du talent ne paient pas ce niveau en entier)' : ''}`, ou)
      }
    }
    // Payment of the batch: Expert's point to the non-combat skills; the points a talent gave back, to skills (non-psychic
    // first); the level's points pay the rest. The order of the clicks changes nothing.
    { const x = Math.min(resteExpert, du.horsCombat); resteExpert -= x; du.horsCombat -= x }
    {
      const x = Math.min(resteComp, du.horsCombat + du.combat); resteComp -= x; let r = x
      const a1 = Math.min(r, du.horsCombat); du.horsCombat -= a1; r -= a1; du.combat -= r
    }
    { const x = Math.min(resteComp, du.psy); resteComp -= x; du.psy -= x }
    reste -= du.horsCombat + du.combat + du.psy + du.attributs + du.techniques
    psyDepense += du.psy + du.techniques
    // Free techniques of the level: psychic, one per level gained in a discipline; wild psychic taken at this level, one power
    const tg: string[] = N.techniques_gratuites || []
    const sauvageIci = N.talent && ix.tal[N.talent.id]?.donnees?.effets_calc?.psychique_sauvage && talDe('psychique_sauvage')
    let dues: Record<string, number> | null = null
    if (K.psychique || K.psyPartiel) dues = gainsPsy(psyAvant)
    else if (sauvageIci) dues = { '*': 1 }
    if (dues) verifierTechniques(tg, dues, ou, K.psychique || K.psyPartiel ? refusPsy : refusSauvage)
    else if (tg.length) err('pas de technique gratuite à ce niveau', ou)
    if (L === niveau) E.techniques_dues = { dues: dues ? Object.values(dues).reduce((a, b) => a + b, 0) : 0, choisies: E.techniques.length - techAvant - (N.achats || []).filter((a: any) => a.type === 'technique').length, par_discipline: dues || {} }
    // Psychic constraint: at least 1 of the 3 points of each level goes to the psychic (it can be kept)
    if (K.psychique || K.psyPartiel) { restePsy += 1; restePsy = Math.max(0, restePsy - psyDepense) }
    if (reste < 0) err(`${-reste} point(s) de compétence dépensé(s) en trop`, ou)
    if (restePsy > 0 && restePsy > reste) err('les points réservés au psychique ont été dépensés ailleurs', ou)
    suivi = null
  }
  const pfFin = talDe('formation_psychique')
  E.points = {
    reste: Math.max(0, reste), reste_expert: resteExpert, reste_psy: restePsy, reste_comp: resteComp,
    formation: pfFin && pfFin.bonus ? { competence: pfFin.bonus, reste: formation } : null,
  }

  // The basic technique of a discipline comes with the skill (level 0 and up).
  for (const d of Object.keys(ix.disciplines)) {
    const base = techniqueDeBase(ix, d)
    if (E.competences[d] !== undefined && base && !E.techniques.includes(base)) E.techniques.unshift(base)
  }

  // 3) Derived values -----------------------------------------------------------------------------
  const m: Record<string, number> = Object.fromEntries(ATTRS.map(a => [a, E.attributs[a] === undefined ? 0 : modif(E.attributs[a])]))
  E.mods = m
  E.niveau = niveau
  E.xp_prochain = xpPourNiveau(niveau + 1, prog)
  if (P.xp !== undefined && !P.libre && niveauPourXp(P.xp, prog) < niveau) err(`${P.xp} XP ne suffisent pas pour le niveau ${niveau} (il en faut ${xpPourNiveau(niveau, prog)})`, 'Niveau')
  E.bonus_attaque = K.guerrierComplet ? niveau : Math.floor(niveau / 2) + (K.guerrierPartiel ? (niveau >= 5 ? 2 : 1) : 0)
  E.sauvegardes = {
    physique: 16 - niveau - Math.max(m.FOR!, m.CON!),
    evasion: 16 - niveau - Math.max(m.DEX!, m.INT!),
    mentale: 16 - niveau - Math.max(m.SAG!, m.CHA!),
  }
  E.initiative = m.DEX! + sommeTal(E, ix, 'initiative')
  // Effort
  const psyNiv = Object.entries<number>(E.competences).filter(([id]) => estPsy(ix, id)).map(([, n]) => n)
  const sauvage = talDe('psychique_sauvage')
  if (psyNiv.length) {
    E.effort = Math.max(1, 1 + Math.max(...psyNiv) + Math.max(m.SAG!, m.CON!))
    E.effort += sommeTal(E, ix, 'effort')
    E.disciplines_connues = true
    // A discipline's basic technique (acquired with the skill): its thresholds each give +1 Effort
    for (const [id, d] of Object.entries(ix.disciplines)) {
      const n = E.competences[id]
      if (n !== undefined) for (const seuil of (d.donnees?.effort_seuils ?? []) as number[]) if (n >= seuil) E.effort += 1
    }
  } else if (sauvage) {
    const palier = (ix.tal[sauvage.id]?.donnees?.effets_calc?.effort_sauvage ?? [1, 2]) as number[]
    E.effort = palier[Math.min(sauvage.niveau, palier.length) - 1] ?? 1
  } else E.effort = 0
  E.tension_max = E.attributs.CON

  // Equipment: AC, weapons, encumbrance
  equiper(E, P, ix, jeu)
  return E
}

