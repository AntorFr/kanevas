// The lines of « Comment choisir la table ? » (B-180, AD-personnages-creer-3): each table's chances counted on the entries of the
// chosen background, what each attribute bonus would change on today's scores, and the skills of « Apprentissage ». Pure.
import { calculerEtat } from './calcul.js'
import { historiqueDe, nomCode, PERMIS, type ChoixCreation, type ContexteCreation } from './creation.js'
import { indexer, modif } from './indexation.js'
import type { Progression } from './types.js'

// A creation reads no figure of the progression, the replay only the next threshold: a blank one lets it run without
const AUCUNE: Progression = { table_xp: [{ niveau: 1, xp: 0 }], xp_par_niveau_suivant: 0, cout_competence: [], cout_attribut_table: [], niveaux_talents: [] }

const chances = (n: number, total: number) => `${n} chance${n > 1 ? 's' : ''} sur ${total}`
const signe = (n: number) => (n < 0 ? `−${-n}` : `+${n}`)
const majuscule = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** No line without a background of the catalogue: a custom one has no table. */
export function chancesTables(choix: ChoixCreation, { catalogue, reglages }: ContexteCreation): string[] {
  const ix = indexer(catalogue)
  const hd = historiqueDe(ix, choix)?.donnees
  if (!hd) return []
  const histoire = { identite: choix.identite, classe: choix.classe, partielles: choix.partielles, creation: choix.creation }
  const E = calculerEtat(histoire, ix.progression ? ix : { ...ix, progression: AUCUNE }, reglages)
  const lignes: string[] = []

  const croissance = (hd.codes_croissance ?? []) as string[]
  if (croissance.length) {
    const bonus = croissance.filter((c) => PERMIS[c])
    lignes.push(`Croissance : ${chances(bonus.length, croissance.length)} d'un bonus d'attribut`)
    for (const code of new Set(bonus)) {
      for (const a of PERMIS[code]!.permis) {
        const score: number | undefined = E.attributs[a]
        // A score not placed yet says nothing; at 18, the bonus goes elsewhere
        if (score === undefined || score >= 18) continue
        const apres = Math.min(18, score + PERMIS[code]!.total)
        const effet = modif(apres) === modif(score) ? 'ne change aucun modificateur' : `le modificateur passe de ${signe(modif(score))} à ${signe(modif(apres))}`
        lignes.push(`${majuscule(nomCode(ix, code))}, ${a} ${score} → ${apres} : ${effet}`)
      }
    }
  }

  const apprentissage = (hd.codes_apprentissage ?? []) as string[]
  for (const code of new Set(apprentissage)) {
    const n = apprentissage.filter((c) => c === code).length
    const acquise = code.split('|').every((c) => E.competences[c] !== undefined)
    lignes.push(`Apprentissage, ${majuscule(nomCode(ix, code))} : ${chances(n, apprentissage.length)}${acquise ? ', déjà acquise' : ''}`)
  }
  return lignes
}
