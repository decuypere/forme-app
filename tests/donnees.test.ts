import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { contenuSeance, exercices, exo, joursValides, longueurMaxCm, lundiDeDepart, programme, semaineCourante, variantePlusFacile } from '../src/lib/programme'
import { db, exporter, importer } from '../src/lib/db'
import glossaire from '../src/data/mouvements.json'
import videos from '../src/data/videos.json'

const seances = ['A', 'B', 'C'] as const
const semaines = Array.from({ length: 26 }, (_, i) => i + 1)

describe('fiches', () => {
  it('sont complètes et sans tiret cadratin', () => {
    for (const e of exercices) {
      expect(e.etapes.length, e.id).toBeGreaterThanOrEqual(3)
      expect(e.erreurs, e.id).toHaveLength(3)
      for (const t of [e.depart, e.sentir, e.facile, e.difficile]) expect(t.length, e.id).toBeGreaterThan(5)
      if (e.materiel.includes('elastique')) expect(e.securite?.length, e.id).toBeGreaterThan(0)
    }
    expect(JSON.stringify([exercices, programme])).not.toContain('—')
    expect(new Set(exercices.map(e => e.id)).size).toBe(exercices.length)
  })
  it('les variantes faciles existent', () => {
    for (const e of exercices) { const v = variantePlusFacile(e.id); if (v) expect(exo(v)).toBeDefined() }
  })
})

describe('programme', () => {
  it.each(semaines)('semaine %i : tous les mouvements sont travaillés', s => {
    const mouvements = new Set(seances.flatMap(n => contenuSeance(s, n).map(l => exo(l.exercice).mouvement)))
    expect([...mouvements].sort()).toEqual(['charniere', 'fente', 'gainage', 'porte', 'poussee', 'squat', 'tirage'])
  })
  it('le swing reste verrouillé tant qu’il n’est pas validé', () => {
    const ids = semaines.flatMap(s => seances.flatMap(n => contenuSeance(s, n).map(l => l.exercice)))
    expect(ids).not.toContain('swing')
  })
  it('une semaine allégée toutes les 6 semaines, avec une série de moins', () => {
    expect(programme.semainesAllegees).toEqual([6, 12, 18, 24])
    expect(contenuSeance(6, 'A')[0].series).toBe(contenuSeance(5, 'A')[0].series - 1)
  })
  it('calcule la semaine', () => {
    expect(lundiDeDepart(new Date(2026, 11, 24))).toBe('2026-12-21')
    expect(lundiDeDepart(new Date(2026, 11, 26))).toBe('2026-12-28')
    expect(semaineCourante('2026-12-28', new Date(2027, 0, 4))).toBe(2)
    expect(semaineCourante('2026-12-28', new Date(2028, 0, 1))).toBe(26)
  })
  it('limite l’étirement des boucles de 2,2 m', () => {
    expect(longueurMaxCm(1)).toBe(220)
    expect(longueurMaxCm(2)).toBe(110)
  })
})

describe('export et import', () => {
  it('restaure les données et refuse un fichier étranger', async () => {
    await db.series.add({ seanceId: 1, exercice: 'squat-pdc', numero: 1, valeur: 8, reserve: 3, date: '2026-12-28' })
    const sauvegarde = await exporter()
    await db.series.clear()
    await importer(sauvegarde)
    expect(await db.series.count()).toBe(1)
    await expect(importer('{"app":"autre"}')).rejects.toThrow()
    expect(await db.series.count()).toBe(1)
  })
})

describe('réglages', () => {
  it('accepte 3 jours non consécutifs seulement', () => {
    expect(joursValides([1, 3, 5])).toBe(true)
    expect(joursValides([2, 4, 0])).toBe(true)
    expect(joursValides([1, 2, 4])).toBe(false)
    expect(joursValides([0, 1, 4])).toBe(false)
    expect(joursValides([1, 3])).toBe(false)
  })
  it('applique la limite du fabricant seulement si elle est plus basse', () => {
    expect(longueurMaxCm(1, 180)).toBe(180)
    expect(longueurMaxCm(2, 180)).toBe(90)
    expect(longueurMaxCm(1, 500)).toBe(220)
  })
})

describe('vidéos proposées', () => {
  it('chaque lien vise un exercice existant, en https sur YouTube, avec un titre', () => {
    const connus = new Set(exercices.map(e => e.id))
    for (const [id, v] of Object.entries(videos)) {
      expect(connus.has(id), id).toBe(true)
      expect(v.url).toMatch(/^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11}$/)
      expect(v.titre.length).toBeGreaterThan(3)
    }
  })
})

describe('glossaire', () => {
  it('donne un nom français et anglais, sans tiret cadratin, et vise des fiches existantes', () => {
    expect(JSON.stringify(glossaire)).not.toContain('—')
    for (const g of glossaire) {
      for (const t of [g.fr, g.en, g.depart, g.faire, g.cle]) expect(t.length, g.en).toBeGreaterThan(3)
      const fiche = (g as { fiche?: string }).fiche
      expect('poses' in g || !!fiche, g.en).toBe(true)
      if (fiche) expect(exercices.some(e => e.id === fiche), fiche).toBe(true)
    }
  })
})
