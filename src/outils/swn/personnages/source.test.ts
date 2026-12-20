// The module stays pure (AD-personnages-socle-1): no file of this folder imports outside of it, and none reaches the
// database, the clock, chance or the file system.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ICI = dirname(fileURLToPath(import.meta.url))

/** Faults of a folder: one line per import leaving it or per forbidden global. Tests of the folder are not scanned. */
function fautes(dossier: string): string[] {
  const out: string[] = []
  for (const f of readdirSync(dossier).filter(n => n.endsWith('.ts') && !n.endsWith('.test.ts'))) {
    const src = readFileSync(join(dossier, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
    const specs = [
      ...[...src.matchAll(/\bfrom\s+['"]([^'"]+)['"]/g)].map(m => m[1]!),
      ...[...src.matchAll(/\bimport\s+['"]([^'"]+)['"]/g)].map(m => m[1]!),
      ...[...src.matchAll(/\bimport\s*\(\s*['"]([^'"]+)['"]/g)].map(m => m[1]!),
      ...[...src.matchAll(/\brequire\s*\(\s*['"]([^'"]+)['"]/g)].map(m => m[1]!),
    ]
    for (const s of specs) if (!/^\.\/[^/]+$/.test(s)) out.push(`${f} : import « ${s} » hors du dossier`)
    if (/\bimport\s*\(\s*[^'"\s]/.test(src) || /\brequire\s*\(\s*[^'"\s]/.test(src)) out.push(`${f} : import calculé`)
    for (const [nom, re] of [
      ['hasard', /\bMath\.random\b|\bcrypto\b/], ['horloge', /\bDate\b|\bperformance\.now\b|\bsetTimeout\b|\bsetInterval\b/],
      ['processus', /\bprocess\b/], ['fs', /\bfs\b/], ['base', /\bbetter-sqlite3\b|\bdb\.prepare\b/],
    ] as const) if (re.test(src)) out.push(`${f} : ${nom}`)
  }
  return out
}

test('aucun fichier du dossier n\'importe hors de lui ni ne touche base, horloge, hasard, fs', () => {
  assert.ok(readdirSync(ICI).filter(n => n.endsWith('.ts') && !n.endsWith('.test.ts')).length >= 5, 'le module est là')
  assert.deepEqual(fautes(ICI), [])
})

test('le détecteur échoue sur un import hors du dossier, un import node, la base, l\'horloge et le hasard', () => {
  const d = mkdtempSync(join(tmpdir(), 'pers-source-'))
  try {
    writeFileSync(join(d, 'a.ts'), "import { x } from '../../services/db.js'\nexport const a = x\n")
    writeFileSync(join(d, 'b.ts'), "import fs from 'node:fs'\nexport const b = fs\n")
    writeFileSync(join(d, 'c.ts'), "export const c = Date.now() + Math.random()\n")
    writeFileSync(join(d, 'd.ts'), "import type { T } from './types.js'\nexport const d: T | null = null\n")
    const f = fautes(d)
    assert.ok(f.some(l => l.startsWith('a.ts') && l.includes('../../services/db.js')))
    assert.ok(f.some(l => l.startsWith('b.ts') && l.includes('node:fs')))
    assert.ok(f.some(l => l.startsWith('c.ts') && l.includes('horloge')))
    assert.ok(f.some(l => l.startsWith('c.ts') && l.includes('hasard')))
    assert.ok(!f.some(l => l.startsWith('d.ts')), 'un import voisin est permis')
  } finally { rmSync(d, { recursive: true, force: true }) }
})
