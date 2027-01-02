// Reading of a character file (kanevas-personnages-import, AD-personnages-import-4): `lireHistoire` and `lireEtatJeu` check the
// format and the bounds of `docs/donnees.md` and hand back the value kept, or `{erreur: {chemin, raison}}`. Pure: no import
// outside this folder, so no schema library either.
import type { ChoixCreation } from './creation.js'
import type { Histoire, Jeu } from './types.js'

export const MAX_NIVEAUX = 20
export const MAX_LIGNES_EQUIPEMENT = 200

export interface ErreurLecture { chemin: string; raison: string }

const fautif = (chemin: string, raison: string): { erreur: ErreurLecture } => ({ erreur: { chemin, raison } })
const objet = (v: unknown): v is Record<string, any> => v !== null && typeof v === 'object' && !Array.isArray(v)
const entier = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= Number.MAX_SAFE_INTEGER

/** The prototype's identity values the import ignores without refusing (AD-personnages-7, AD-personnages-import-4). */
const IDENTITE_IGNOREE = ['joueur', 'espece', 'monde', 'employeur', 'historique_libelle', 'portrait']
const CHAMPS_HISTOIRE = ['version', 'identite', 'classe', 'partielles', 'creation', 'niveaux', 'equipement', 'ligne_suivante']

function inconnue(o: Record<string, unknown>, permis: string[], chemin: string): { erreur: ErreurLecture } | null {
  const k = Object.keys(o).find((x) => !permis.includes(x))
  return k === undefined ? null : fautif(chemin === '' ? k : `${chemin}.${k}`, 'Champ inconnu.')
}

/** Reads a history as a file carries it. The portrait is dropped with the ignored identity values: it is set elsewhere. */
export function lireHistoire(brut: unknown): { histoire: Histoire } | { erreur: ErreurLecture } {
  if (!objet(brut)) return fautif('histoire', "L'histoire est un objet.")
  const e0 = inconnue(brut, CHAMPS_HISTOIRE, 'histoire')
  if (e0) return e0
  if (brut.version !== 1) return fautif('histoire.version', 'Version : 1.')
  if (!objet(brut.identite)) return fautif('histoire.identite', "L'identité est un objet.")
  const e1 = inconnue(brut.identite, ['nom', 'notes', ...IDENTITE_IGNOREE], 'histoire.identite')
  if (e1) return e1
  const nom = brut.identite.nom
  if (typeof nom !== 'string' || nom.trim().length < 1 || nom.trim().length > 120) return fautif('histoire.identite.nom', 'Le nom doit faire de 1 à 120 caractères.')
  const notes = brut.identite.notes
  if (notes !== undefined && (typeof notes !== 'string' || notes.length > 100000)) return fautif('histoire.identite.notes', 'Notes : un texte de 100 000 caractères au plus.')
  if (typeof brut.classe !== 'string' || brut.classe.length < 1 || brut.classe.length > 64) return fautif('histoire.classe', 'Classe : une clé du catalogue.')
  if (brut.partielles !== undefined && (!Array.isArray(brut.partielles) || brut.partielles.length > 8 || brut.partielles.some((p) => typeof p !== 'string'))) {
    return fautif('histoire.partielles', 'Partielles : une liste de clés.')
  }

  const h: Histoire = { version: 1, identite: { nom: nom.trim(), ...(notes === undefined ? {} : { notes }) }, classe: brut.classe }
  if (brut.partielles !== undefined) h.partielles = brut.partielles

  if (brut.creation !== undefined) {
    if (!objet(brut.creation)) return fautif('histoire.creation', 'La création est un objet.')
    if (brut.creation.methode === 'import') {
      if (!objet(brut.creation.instantane)) return fautif('histoire.creation.instantane', "Une base importée porte son instantané.")
    }
    if (brut.creation.instantane !== undefined && brut.creation.methode !== 'import') {
      return fautif('histoire.creation.instantane', "L'instantané n'appartient qu'à une base importée.")
    }
    h.creation = brut.creation
  }

  if (brut.niveaux !== undefined) {
    if (!Array.isArray(brut.niveaux)) return fautif('histoire.niveaux', 'Niveaux : une liste.')
    if (brut.niveaux.length > MAX_NIVEAUX) return fautif('histoire.niveaux', `Au plus ${MAX_NIVEAUX} niveaux.`)
    for (let i = 0; i < brut.niveaux.length; i++) {
      const n = brut.niveaux[i]
      if (!objet(n)) return fautif(`histoire.niveaux[${i}]`, 'Un niveau est un objet.')
      if (n.des !== undefined && n.pv !== undefined && n.pv !== null) return fautif(`histoire.niveaux[${i}].pv`, 'Des de PV ou maximum saisi, jamais les deux.')
    }
    h.niveaux = brut.niveaux
  }

  if (brut.equipement !== undefined) {
    if (!Array.isArray(brut.equipement)) return fautif('histoire.equipement', 'Équipement : une liste.')
    if (brut.equipement.length > MAX_LIGNES_EQUIPEMENT) return fautif('histoire.equipement', `Au plus ${MAX_LIGNES_EQUIPEMENT} lignes d'équipement.`)
    const vues = new Set<number>()
    for (let i = 0; i < brut.equipement.length; i++) {
      const l = brut.equipement[i]
      if (!objet(l)) return fautif(`histoire.equipement[${i}]`, 'Une ligne est un objet.')
      if (!entier(l.ligne)) return fautif(`histoire.equipement[${i}].ligne`, 'Ligne : un entier positif ou nul.')
      if (vues.has(l.ligne)) return fautif(`histoire.equipement[${i}].ligne`, 'Numéro de ligne en double.')
      vues.add(l.ligne)
      if (typeof l.id !== 'string' || l.id.length < 1) return fautif(`histoire.equipement[${i}].id`, "Clé d'équipement : un texte.")
    }
    h.equipement = brut.equipement
  }

  const lignes = h.equipement ?? []
  if (brut.ligne_suivante !== undefined) {
    if (!entier(brut.ligne_suivante)) return fautif('histoire.ligne_suivante', 'ligne_suivante : un entier positif ou nul.')
    if (lignes.some((l) => l.ligne >= brut.ligne_suivante)) return fautif('histoire.ligne_suivante', 'ligne_suivante doit dépasser toute ligne.')
    h.ligne_suivante = brut.ligne_suivante
  } else if (lignes.length > 0) {
    h.ligne_suivante = Math.max(...lignes.map((l) => l.ligne)) + 1
  }
  return { histoire: h }
}

// The choices of a draft (AD-personnages-creer-5): their form only, what they are worth is the replay's to judge. A draft is a
// history in the making: nothing is required, and it carries no level, equipment nor note.
const TEXTES_CREATION = ['methode', 'remplace14', 'espece', 'historique', 'historique_nom', 'mode_historique', 'choix_gratuite',
  'discipline_partielle', 'loisir', 'source']
const LISTES_CREATION: Record<string, 'texte' | 'objet'> = { gains_historique: 'objet', talents: 'objet', techniques: 'texte', competences_psy: 'texte' }
const OBJETS_CREATION = ['attributs', 'des_attributs', 'paquetage', 'instantane']
const NOMBRES_CREATION = ['de_pv', 'pv']
const court = (v: unknown, max = 80) => typeof v === 'string' && v.length <= max

export function lireChoix(brut: unknown): { choix: ChoixCreation } | { erreur: ErreurLecture } {
  if (!objet(brut)) return fautif('choix', 'Les choix sont un objet.')
  const e0 = inconnue(brut, ['identite', 'classe', 'partielles', 'creation'], 'choix')
  if (e0) return e0
  const identite = brut.identite ?? {}
  if (!objet(identite)) return fautif('choix.identite', "L'identité est un objet.")
  const e1 = inconnue(identite, ['nom'], 'choix.identite')
  if (e1) return e1
  if (identite.nom !== undefined && !court(identite.nom)) return fautif('choix.identite.nom', 'Le nom doit faire de 1 à 80 caractères.')
  const classe = brut.classe ?? ''
  if (!court(classe, 64)) return fautif('choix.classe', 'Classe : une clé du catalogue.')
  const partielles = brut.partielles ?? []
  if (!Array.isArray(partielles) || partielles.length > 8 || partielles.some((p) => !court(p, 64))) return fautif('choix.partielles', 'Partielles : une liste de clés.')
  const creation = brut.creation ?? {}
  if (!objet(creation)) return fautif('choix.creation', 'La création est un objet.')
  for (const [k, v] of Object.entries(creation)) {
    const liste = Object.hasOwn(LISTES_CREATION, k) ? LISTES_CREATION[k] : undefined
    let bon: boolean
    if (TEXTES_CREATION.includes(k)) bon = court(v)
    else if (liste) bon = Array.isArray(v) && v.length <= 40 && v.every(liste === 'texte' ? (x) => court(x) : objet)
    else if (OBJETS_CREATION.includes(k)) bon = objet(v)
    else if (NOMBRES_CREATION.includes(k)) bon = v === null || typeof v === 'number'
    else return fautif(`choix.creation.${k}`, 'Champ inconnu.')
    if (!bon) return fautif(`choix.creation.${k}`, 'Valeur illisible.')
  }
  if (creation.instantane !== undefined && creation.methode !== 'import') {
    return fautif('choix.creation.instantane', "L'instantané n'appartient qu'à une base importée.")
  }
  const nom = typeof identite.nom === 'string' ? identite.nom.trim() : ''
  return { choix: { identite: nom ? { nom } : {}, classe: classe as string, partielles: partielles as string[], creation } }
}

const ETATS_LIGNE = ['pret', 'range', 'bord']

/** Reads a state of play. Values are bounded when read (never refused for exceeding a maximum), only their kind is checked. */
export function lireEtatJeu(brut: unknown): { jeu: Jeu } | { erreur: ErreurLecture } {
  if (!objet(brut)) return fautif('etat_jeu', "L'état de jeu est un objet.")
  const e0 = inconnue(brut, ['pv_actuels', 'tension', 'effort_engage', 'lignes'], 'etat_jeu')
  if (e0) return e0
  const jeu: Jeu = {}
  for (const k of ['pv_actuels', 'tension'] as const) {
    if (brut[k] === undefined) continue
    if (!entier(brut[k])) return fautif(`etat_jeu.${k}`, 'Un entier positif ou nul.')
    jeu[k] = brut[k]
  }
  if (brut.effort_engage !== undefined) {
    const ef = brut.effort_engage
    if (!objet(ef)) return fautif('etat_jeu.effort_engage', 'Un objet {scene, jour}.')
    const e1 = inconnue(ef, ['scene', 'jour'], 'etat_jeu.effort_engage')
    if (e1) return e1
    for (const k of ['scene', 'jour']) if (ef[k] !== undefined && !entier(ef[k])) return fautif(`etat_jeu.effort_engage.${k}`, 'Un entier positif ou nul.')
    jeu.effort_engage = { ...(ef.scene === undefined ? {} : { scene: ef.scene }), ...(ef.jour === undefined ? {} : { jour: ef.jour }) }
  }
  if (brut.lignes !== undefined) {
    if (!objet(brut.lignes)) return fautif('etat_jeu.lignes', 'Un objet indexé par numéro de ligne.')
    const lignes: NonNullable<Jeu['lignes']> = {}
    for (const [num, v] of Object.entries(brut.lignes)) {
      if (!/^\d+$/.test(num)) return fautif(`etat_jeu.lignes.${num}`, 'Numéro de ligne : un entier.')
      if (!objet(v)) return fautif(`etat_jeu.lignes.${num}`, 'Un objet {etat, charges_restantes}.')
      const e2 = inconnue(v, ['etat', 'charges_restantes'], `etat_jeu.lignes.${num}`)
      if (e2) return e2
      if (v.etat !== undefined && !ETATS_LIGNE.includes(v.etat)) return fautif(`etat_jeu.lignes.${num}.etat`, 'État : pret, range ou bord.')
      if (v.charges_restantes !== undefined && !entier(v.charges_restantes)) return fautif(`etat_jeu.lignes.${num}.charges_restantes`, 'Un entier positif ou nul.')
      lignes[num] = { ...(v.etat === undefined ? {} : { etat: v.etat }), ...(v.charges_restantes === undefined ? {} : { charges_restantes: v.charges_restantes }) }
    }
    jeu.lignes = lignes
  }
  return { jeu }
}
