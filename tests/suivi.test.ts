import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { avantMaintenant, bilan, calendrier, joursDeLaSemaine, cardioSemaines, historiqueExercice, lundiDe, objectifCardio, regularite } from '../src/lib/suivi'
import { db, exporter, importer } from '../src/lib/db'
import type { Donnees } from '../src/lib/progression'

const d: Donnees = {
  seances: [{ id: 1, date: '2027-01-04', nom: 'A', semaine: 1, statut: 'terminee', etape: 0, remplacements: {}, ignores: [], douleurs: [] }],
  series: [8, 10].map((valeur, i) => ({ seanceId: 1, exercice: 'squat-goblet', numero: i + 1, valeur, reserve: 2 + i, chargeKg: 8, date: '2027-01-04' })),
}

describe('suivi', () => {
  it('trouve le lundi, même un dimanche', () => {
    expect(lundiDe('2027-01-10')).toBe('2027-01-04')
    expect(lundiDe('2027-01-04')).toBe('2027-01-04')
  })
  it('compte les séances par semaine', () => {
    expect(regularite(d, '2027-01-12', 2).map(s => s.seances)).toEqual([1, 0])
  })
  it('résume un exercice', () => {
    expect(historiqueExercice(d, 'squat-goblet')).toMatchObject([{ meilleur: 10, total: 18, reserve: 2.5, chargeKg: 8 }])
  })
  it('monte l’objectif de marche jusqu’à 150 min', () => {
    expect([1, 5, 10, 26].map(objectifCardio)).toEqual([60, 100, 150, 150])
  })
  it('compte double la marche soutenue et à part la marche tranquille', () => {
    const c = [['moderee', 30], ['soutenue', 10], ['tranquille', 45]] as const
    expect(cardioSemaines(c.map(([intensite, minutes]) => ({ date: '2027-01-05', intensite, minutes })), '2027-01-06', 1)[0])
      .toMatchObject({ moderees: 50, tranquilles: 45 })
  })
  it('affiche 26 semaines avec la semaine en cours', () => {
    const c = calendrier(d, '2027-01-12')
    expect(c).toHaveLength(26)
    expect(c.filter(s => s.courante).map(s => s.semaine)).toEqual([2])
    expect(c[0]).toMatchObject({ seances: 1, lundi: '2027-01-04' })
    expect(c[2].lundi).toBe('2027-01-18')
  })
})

describe('sauvegardes', () => {
  it('garde la marche, et relit une sauvegarde de la version 1', async () => {
    await db.cardio.add({ date: '2027-01-05', minutes: 30, intensite: 'moderee' })
    const v2 = await exporter()
    await db.cardio.clear()
    await importer(v2)
    expect(await db.cardio.count()).toBe(1)
    await importer(JSON.stringify({ app: 'forme', version: 1, profil: [], seances: [], series: [] }))
    expect(await db.cardio.count()).toBe(0)
  })
})

describe('bilan de séance', () => {
  it('compte les séries et signale un progrès à charge égale', () => {
    const plus: Donnees = {
      seances: [...d.seances, { ...d.seances[0], id: 2, date: '2027-01-06' }],
      series: [...d.series, { seanceId: 2, exercice: 'squat-goblet', numero: 1, valeur: 11, reserve: 2, chargeKg: 8, date: '2027-01-06' }],
    }
    expect(bilan(plus, 2, '2027-01-06')).toEqual({ series: 1, cetteSemaine: 2, progres: { exercice: 'squat-goblet', de: 10, a: 11 }, prochain: 'vendredi' })
    plus.series.at(-1)!.chargeKg = 12
    expect(bilan(plus, 2, '2027-01-06').progres).toBeUndefined()
  })
})

describe('semaine en cours', () => {
  it('distingue fait, non fait, prévu et repos', () => {
    expect(joursDeLaSemaine(d, '2027-01-07').map(j => j.etat)).toEqual(['fait', 'repos', 'manque', 'repos', 'prevu', 'repos', 'repos'])
  })
})

describe('avant / maintenant', () => {
  it('compare la première et la dernière fois', () => {
    const plus: Donnees = {
      seances: [...d.seances, { ...d.seances[0], id: 2, date: '2027-01-06' }],
      series: [...d.series, { seanceId: 2, exercice: 'squat-goblet', numero: 1, valeur: 11, reserve: 2, chargeKg: 8, date: '2027-01-06' }],
    }
    const [l] = avantMaintenant(plus)
    expect([l.avant.meilleur, l.maintenant.meilleur]).toEqual([10, 11])
    expect(avantMaintenant(d)).toEqual([])
  })
})

describe('date de début', () => {
  const profil = { debut: '2027-01-04' }
  const essai = { id: 1, date: '2026-12-21', nom: 'A' as const, semaine: 1, statut: 'terminee' as const, etape: 0, remplacements: {}, ignores: [], douleurs: [] }
  const d = { seances: [essai], series: [{ seanceId: 1, exercice: 'squat-pdc' }] as never, profil }
  it('pose la semaine 1 sur la date choisie et ignore les essais', () => {
    const c = calendrier(d, '2026-12-28')
    expect(c[0]).toMatchObject({ courante: true, lundi: '2027-01-04', seances: 0 })
    expect(c[1].lundi).toBe('2027-01-11')
    expect(joursDeLaSemaine(d, '2026-12-28').map(j => j.etat)).not.toContain('prevu')
  })
  it('reste en semaine 1 la semaine du début', () => {
    expect(calendrier(d, '2027-01-04').find(s => s.courante)!.semaine).toBe(1)
  })
})
