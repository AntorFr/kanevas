// The frontier between the session core and a game system (AD-seance-1, session model § 9.3), held on the sources:
// the pure folder of the core imports nothing but itself and zod; the module `table` imports nothing of the module `swn`
// and names none of its notions; neither pure folder reaches chance, the clock, the process, the file system or the base.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const SOCLE = 'src/outils/table/seance'
const TABLE = 'src/outils/table'
const REGLES = 'src/outils/swn/seance'

/** The source files of a folder, tests left out; `profond` goes down the sub-folders. */
function sources(dossier: string, profond = false): string[] {
  if (!existsSync(dossier)) return []
  const out: string[] = []
  for (const e of readdirSync(dossier, { withFileTypes: true })) {
    if (e.isDirectory()) { if (profond) out.push(...sources(join(dossier, e.name), true).map(f => join(e.name, f))) }
    else if (e.name.endsWith('.ts') && !e.name.endsWith('.test.ts')) out.push(e.name)
  }
  return out.sort()
}

/** A source without its comments: what is judged is the code and its texts. */
const code = (chemin: string): string =>
  readFileSync(chemin, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')

/** The modules a source names: static, bare, dynamic and required. */
const imports = (src: string): string[] => [
  ...[...src.matchAll(/\bfrom\s+['"]([^'"]+)['"]/g)].map(m => m[1]!),
  ...[...src.matchAll(/\bimport\s+['"]([^'"]+)['"]/g)].map(m => m[1]!),
  ...[...src.matchAll(/\bimport\s*\(\s*['"]([^'"]+)['"]/g)].map(m => m[1]!),
  ...[...src.matchAll(/\brequire\s*\(\s*['"]([^'"]+)['"]/g)].map(m => m[1]!),
]

const INTERDITS = [
  ['hasard', /\bMath\.random\b|\bcrypto\b/], ['horloge', /\bDate\b|\bperformance\.now\b|\bsetTimeout\b|\bsetInterval\b/],
  ['processus', /\bprocess\b/], ['fs', /\bfs\b/], ['base', /\bbetter-sqlite3\b|\bdb\.prepare\b/],
] as const

/** Faults of the pure folder of the core: an import that is neither a neighbour nor zod, a computed import, a forbidden global. */
function fautesSocle(dossier: string): string[] {
  const out: string[] = []
  for (const f of sources(dossier)) {
    const src = code(join(dossier, f))
    for (const s of imports(src)) if (!/^\.\/[^/]+$/.test(s) && s !== 'zod') out.push(`${f} : import « ${s} » hors du dossier`)
    if (/\bimport\s*\(\s*[^'"\s]/.test(src) || /\brequire\s*\(\s*[^'"\s]/.test(src)) out.push(`${f} : import calculé`)
    for (const [nom, re] of INTERDITS) if (re.test(src)) out.push(`${f} : ${nom}`)
  }
  return out
}

/** The notions of a game system the core must not name (§ 9.3), as a word or as a part of an identifier. */
const MOTS = ['pv', 'effort', 'initiative', 'competence', 'sauvegarde', 'round']
const majuscule = (m: string) => m[0]!.toUpperCase() + m.slice(1)
const MOT_BAS = new RegExp(`(?<![a-zA-Z])(${MOTS.join('|')})(?![a-z])`)
const MOT_HAUT = new RegExp(`(?<![A-Z])(${MOTS.map(majuscule).join('|')})(?![a-z])`)
const MOT_CRIE = new RegExp(`(?<![a-zA-Z])(${MOTS.map(m => m.toUpperCase()).join('|')})(?![a-zA-Z])`)

/** Faults of the whole module `table`: an import of the module `swn`, or one of its notions written in the code. */
function fautesFrontiere(dossier: string): string[] {
  const out: string[] = []
  for (const f of sources(dossier, true)) {
    const src = code(join(dossier, f))
    for (const s of imports(src)) if (/(^|\/)swn(\/|$)/.test(s)) out.push(`${f} : import « ${s} » du module swn`)
    // Rounding a number is arithmetic, not the notion of a game.
    const sansArrondi = src.replace(/\bMath\.round\b/g, '')
    for (const re of [MOT_BAS, MOT_HAUT, MOT_CRIE]) {
      const m = re.exec(sansArrondi)
      if (m) out.push(`${f} : mot « ${m[1]} » d'un système de jeu`)
    }
  }
  return out
}

/** Faults of the pure folder of the rules: a forbidden global. Its declaration (`index.ts`) is not a pure file. */
function fautesRegles(dossier: string): string[] {
  const out: string[] = []
  for (const f of sources(dossier).filter(n => n !== 'index.ts')) {
    const src = code(join(dossier, f))
    for (const [nom, re] of INTERDITS) if (re.test(src)) out.push(`${f} : ${nom}`)
  }
  return out
}

test('aucun fichier du socle de séance n\'importe hors de son dossier, zod excepté, ni ne touche base, horloge, hasard, fs', () => {
  assert.ok(sources(SOCLE).length >= 8, 'les contrats sont là')
  assert.deepEqual(fautesSocle(SOCLE), [])
})

test('le module table n\'importe rien du module swn et ne nomme aucune notion d\'un système de jeu', () => {
  assert.ok(sources(TABLE, true).some(f => f === 'index.ts'), 'la déclaration du module est là')
  assert.deepEqual(fautesFrontiere(TABLE), [])
})

test('aucun fichier de règles de séance du module swn ne touche base, horloge, hasard, fs', () => {
  assert.ok(sources(REGLES).length >= 2, 'les types sont là')
  assert.deepEqual(fautesRegles(REGLES), [])
})

test('le détecteur échoue sur un import hors du dossier, un import du module swn, un mot de système de jeu, l\'horloge et le hasard', () => {
  const d = mkdtempSync(join(tmpdir(), 'seance-source-'))
  try {
    mkdirSync(join(d, 'sous'))
    writeFileSync(join(d, 'a.ts'), "import { x } from '../../services/db.js'\nexport const a = x\n")
    writeFileSync(join(d, 'b.ts'), "import fs from 'node:fs'\nexport const b = fs\n")
    writeFileSync(join(d, 'c.ts'), "export const c = Date.now() + Math.random()\n")
    writeFileSync(join(d, 'd.ts'), "import { z } from 'zod'\nimport type { T } from './types.js'\nexport const d: T | null = z.null().parse(null)\n")
    writeFileSync(join(d, 'e.ts'), "import { lancer } from '../swn/personnages/des.js'\nexport const e = lancer\n")
    writeFileSync(join(d, 'f.ts'), "export const f = { pv_max: 3 }\n")
    writeFileSync(join(d, 'g.ts'), "export const prochainRound = 2\n")
    writeFileSync(join(d, 'h.ts'), "// the round of a fight is none of the core's business\nexport const h = Math.round(1.5) + ['around'].length\n")
    writeFileSync(join(d, 'sous', 'i.ts'), "export const i = 'initiative'\n")
    writeFileSync(join(d, 'j.test.ts'), "export const j = Date.now()\n")
    const pur = fautesSocle(d)
    assert.ok(pur.some(l => l.startsWith('a.ts') && l.includes('../../services/db.js')))
    assert.ok(pur.some(l => l.startsWith('b.ts') && l.includes('node:fs')))
    assert.ok(pur.some(l => l.startsWith('c.ts') && l.includes('horloge')))
    assert.ok(pur.some(l => l.startsWith('c.ts') && l.includes('hasard')))
    assert.ok(!pur.some(l => l.startsWith('d.ts')), 'un import voisin et zod sont permis')
    assert.ok(!pur.some(l => l.startsWith('j.test.ts')), 'un essai n\'est pas jugé')
    const frontiere = fautesFrontiere(d)
    assert.ok(frontiere.some(l => l.startsWith('e.ts') && l.includes('module swn')))
    assert.ok(frontiere.some(l => l.startsWith('f.ts') && l.includes('« pv »')))
    assert.ok(frontiere.some(l => l.startsWith('g.ts') && l.includes('« Round »')))
    assert.ok(frontiere.some(l => l.startsWith(join('sous', 'i.ts')) && l.includes('« initiative »')), 'les sous-dossiers sont jugés')
    assert.ok(!frontiere.some(l => l.startsWith('h.ts')), 'un commentaire, un arrondi et un mot plus long ne sont pas des fautes')
    assert.deepEqual(fautesRegles(d).filter(l => l.startsWith('c.ts')).length, 2)
  } finally { rmSync(d, { recursive: true, force: true }) }
})
