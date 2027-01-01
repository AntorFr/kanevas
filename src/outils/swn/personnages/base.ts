// The imported base (B-183, AD-personnages-creer-7): `verifierBase` is the one check of `histoire.creation.instantane` against the
// catalogue, with the class and partial classes it goes with. It reads no figure of the level progression, and no rule of
// acquisition: a base is taken as given. Pure, like the whole folder.
import { CODES_CLASSE, PARTIELLES } from './calcul.js'
import { ATTRS, compBonusDe, estPsy, indexer, type Index } from './indexation.js'
import { ATTRIBUTS } from './problemes.js'
import type { Catalogue } from './types.js'

export interface BaseImportee { classe: string; partielles?: string[]; instantane: Record<string, any> }
/** `champ`: the field of the line that is refused (`competences.<key>`, `talents.<rank>`…). */
export interface RefusBase { code: 'base_illisible'; champ: string; raison: string }

const objet = (v: unknown): v is Record<string, any> => v !== null && typeof v === 'object' && !Array.isArray(v)
const entier = (v: unknown, min: number, max = Number.MAX_SAFE_INTEGER): boolean => typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max
const absent = (ligne: string, cle: unknown) => `${ligne} : « ${String(cle)} » n'est pas au catalogue.`

class Refus { constructor(readonly champ: string, readonly raison: string) {} }
const refuser = (champ: string, raison: string): never => { throw new Refus(champ, raison) }

function controler(brut: unknown, ix: Index): BaseImportee {
  if (!objet(brut) || !objet(brut.instantane)) return refuser('instantane', 'La base est illisible.')
  const I = brut.instantane
  if (!entier(I.niveau, 1, 20)) refuser('niveau', 'Niveau : de 1 à 20.')

  const classe = brut.classe
  if (typeof classe !== 'string' || !classe) return refuser('classe', 'Classe : à choisir.')
  if (!ix.classes[classe]) refuser('classe', absent('Classe', classe))
  const code = (cle: string) => String(ix.classes[cle]?.donnees?.code ?? '')
  if (!CODES_CLASSE.includes(code(classe))) refuser('classe', `Classe : « ${ix.classes[classe]!.nom} » n'est pas une classe.`)
  const partielles = brut.partielles ?? []
  if (!Array.isArray(partielles) || partielles.some((p) => typeof p !== 'string')) return refuser('partielles', 'Les classes partielles sont illisibles.')
  partielles.forEach((p, i) => { if (!ix.classes[p]) refuser(`partielles.${i}`, absent(`Classe partielle ${i + 1}`, p)) })
  if (code(classe) === 'aventurier') {
    if (partielles.length !== 2 || new Set(partielles).size !== 2 || partielles.some((p) => !PARTIELLES.includes(code(p)))) {
      refuser('partielles', 'L\'Aventurier choisit deux classes partielles différentes.')
    }
  } else if (partielles.length) refuser('partielles', 'Les classes partielles ne vont qu\'avec l\'Aventurier.')

  if (!objet(I.attributs)) return refuser('attributs', 'Les attributs sont illisibles.')
  for (const a of ATTRS) if (!entier(I.attributs[a], 3, 18)) refuser(`attributs.${a}`, `${ATTRIBUTS[a]} : de 3 à 18.`)
  if (Object.keys(I.attributs).some((a) => !(ATTRS as readonly string[]).includes(a))) refuser('attributs', 'Attribut inconnu.')

  // Skills and disciplines share one map; each is numbered on its own rows. An unknown key counts among the skills.
  const competences = I.competences ?? {}
  if (!objet(competences)) return refuser('competences', 'Les compétences sont illisibles.')
  let rangCompetence = 0, rangDiscipline = 0
  for (const [cle, niveau] of Object.entries(competences)) {
    const ligne = estPsy(ix, cle) ? `Discipline ${++rangDiscipline}` : `Compétence ${++rangCompetence}`
    if (!ix.comp[cle]) refuser(`competences.${cle}`, absent(ligne, cle))
    if (!entier(niveau, 0)) refuser(`competences.${cle}`, `${ligne} : le niveau est un nombre entier.`)
  }
  const discipline = I.discipline_partielle
  if (discipline !== undefined && (typeof discipline !== 'string' || !estPsy(ix, discipline))) {
    refuser('discipline_partielle', absent('Discipline', discipline))
  }

  const talents = I.talents ?? []
  if (!Array.isArray(talents)) return refuser('talents', 'Les talents sont illisibles.')
  talents.forEach((t, i) => {
    const ligne = `Talent ${i + 1}`, champ = `talents.${i}`
    if (!objet(t)) return refuser(champ, `${ligne} : illisible.`)
    const T = ix.tal[t.id]
    if (!T) return refuser(champ, absent(ligne, t.id))
    if (t.niveau !== undefined && !entier(t.niveau, 1, T.donnees?.niveau_2 ? 2 : 1)) refuser(champ, `${ligne} : ${T.nom} n'a pas de niveau ${String(t.niveau)}.`)
    for (const c of [t.competence, t.competence_bonus, t.bonus, t.remplacement]) if (c && !ix.comp[c]) refuser(champ, absent(ligne, c))
    if (T.donnees?.repetable && !compBonusDe(ix, T).includes(t.competence)) refuser(champ, `${ligne} : ${T.nom} demande sa compétence.`)
  })

  const techniques = I.techniques ?? []
  if (!Array.isArray(techniques)) return refuser('techniques', 'Les techniques sont illisibles.')
  techniques.forEach((id, i) => { if (!ix.tech[id]) refuser(`techniques.${i}`, absent(`Technique ${i + 1}`, id)) })

  if (!entier(I.pv_max, 1)) refuser('pv_max', 'Points de vie maximum : un nombre entier.')
  if (I.ameliorations_attributs !== undefined && !entier(I.ameliorations_attributs, 0)) refuser('ameliorations_attributs', 'Améliorations d\'attributs : un nombre entier.')
  if (I.points_gardes !== undefined && !entier(I.points_gardes, 0)) refuser('points_gardes', 'Points gardés : un nombre entier.')
  return JSON.parse(JSON.stringify({ classe, partielles, instantane: I })) as BaseImportee
}

export function verifierBase(brut: unknown, catalogue: Catalogue): { base: BaseImportee } | { refus: RefusBase } {
  try {
    return { base: controler(brut, indexer(catalogue)) }
  } catch (e) {
    if (e instanceof Refus) return { refus: { code: 'base_illisible', champ: e.champ, raison: e.raison } }
    throw e
  }
}
