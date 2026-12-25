import { describe, expect, it } from 'vitest'
import { criteresSwing, etat, kettlebellUtile, planSeance, recommander, sansSeance, semaineProgramme, type Donnees } from '../src/lib/progression'
import { exo, prochaineSeance, type LignePrevue } from '../src/lib/programme'
import type { Seance, Serie } from '../src/lib/types'

const plus = (iso: string, jours: number) => new Date(Date.parse(iso) + jours * 86400000).toISOString().slice(0, 10)
const LUNDI = '2027-01-04'
const vide = (): Donnees => ({ seances: [], series: [], profil: {} })

/** Ajoute une séance d'un seul exercice. */
function faire(d: Donnees, jour: number, exercice: string, valeurs: number[], reserve = 2,
  o: { semaine?: number; prevu?: { min: number; max: number; series: number }; extra?: Partial<Serie> } = {}) {
  const id = d.seances.length + 1
  const date = plus(LUNDI, jour)
  d.seances.push({ id, date, nom: 'A', semaine: o.semaine ?? 2, statut: 'terminee', etape: 0, remplacements: {}, ignores: [], douleurs: [] })
  valeurs.forEach((valeur, i) => d.series.push({ seanceId: id, exercice, numero: i + 1, valeur, reserve, date, prevu: o.prevu ?? { min: 8, max: 12, series: valeurs.length }, ...o.extra }))
  return d
}
const apres = (d: Donnees) => plus(d.seances.at(-1)!.date, 2)
const ligne = (exercice: string): LignePrevue => ({ exercice, series: 3, cible: [8, 12], mesure: 'reps' })
const reco = (d: Donnees, ex: string, quand = apres(d)) => recommander(ligne(ex), 7, d, quand)!

describe('double progression', () => {
  it('commence en bas de la fourchette, avec une raison', () => {
    const r = recommander(ligne('squat-goblet'), 7, vide(), LUNDI)!
    expect(r.objectif).toBe(8)
    expect(r.raison).toMatch(/Première fois/)
  })
  it('ajoute une répétition quand la réserve est suffisante', () => {
    expect(reco(faire(vide(), 0, 'squat-goblet', [8, 8, 8], 3), 'squat-goblet').objectif).toBe(9)
  })
  it('ne monte pas avec moins de 2 en réserve', () => {
    expect(reco(faire(vide(), 0, 'squat-goblet', [8, 8, 8], 1), 'squat-goblet').objectif).toBe(8)
  })
  it('après 2 séances en haut : difficulté en plus et retour à 8', () => {
    const d = faire(faire(vide(), 0, 'squat-goblet', [12, 12, 12]), 2, 'squat-goblet', [12, 12, 12])
    const r = reco(d, 'squat-goblet')
    expect(r.objectif).toBe(8)
    expect(r.consignes.join()).toMatch(/pause/)
  })
  it('passe à la kettlebell suivante si elle est disponible, puis y renonce si elle est trop lourde', () => {
    const d = vide()
    d.profil = { kettlebells: [8, 12] }
    for (const j of [0, 2]) faire(d, j, 'squat-goblet', [12, 12, 12], 3, { extra: { chargeKg: 8 } })
    expect(reco(d, 'squat-goblet').chargeKg).toBe(12)
    for (const j of [4, 7]) faire(d, j, 'squat-goblet', [5, 5, 5], 0, { extra: { chargeKg: 12 } })
    const r = reco(d, 'squat-goblet')
    expect(r.chargeKg).toBe(8)
    for (const j of [9, 11]) faire(d, j, 'squat-goblet', [12, 12, 12], 3, { extra: { chargeKg: 8 } })
    expect(reco(d, 'squat-goblet').consignes.join()).toMatch(/pause/)
  })
  it('propose la boucle plus forte', () => {
    const bande = { id: 'leger', brins: 2 as const, longueurCm: 90 }
    const d = vide()
    for (const j of [0, 2]) faire(d, j, 'rowing-elastique', [12, 12, 12], 3, { extra: { elastique: bande } })
    expect(reco(d, 'rowing-elastique').bande).toEqual({ ...bande, id: 'moyen' })
  })
})

describe('réduction, reprise et douleur', () => {
  it('une séance trop dure ne change rien, deux réduisent', () => {
    const d = faire(faire(vide(), 0, 'squat-goblet', [10, 10, 10], 3), 2, 'squat-goblet', [6, 6, 6], 0)
    expect(reco(d, 'squat-goblet').objectif).toBe(11)
    faire(d, 4, 'squat-goblet', [6, 6, 6], 0)
    expect(reco(d, 'squat-goblet').objectif).toBe(9)
  })
  it('deux séances ratées au plus bas : une série de moins', () => {
    const d = vide()
    for (const j of [0, 2]) faire(d, j, 'squat-goblet', [8, 8, 8], 0, { prevu: { min: 8, max: 12, series: 3 } })
    expect(reco(d, 'squat-goblet').series).toBe(2)
  })
  it.each([[10, 0], [11, 1], [22, 3]])('après %i jours : %i semaine(s) en arrière', (jours, recul) => {
    const d = faire(vide(), 0, 'squat-goblet', [8, 8, 8], 2, { semaine: 9 })
    const s = semaineProgramme(d, plus(LUNDI, jours))
    expect(s.semaine).toBe(recul ? 9 - recul : 10)
    expect(!!s.raison).toBe(recul > 0)
  })
  it('après un arrêt, retire la difficulté ajoutée', () => {
    const d = faire(faire(vide(), 0, 'squat-goblet', [12, 12, 12]), 2, 'squat-goblet', [12, 12, 12])
    const r = reco(d, 'squat-goblet', plus(LUNDI, 20))
    expect(r.consignes).toEqual([])
    expect(r.raison).toMatch(/Reprise/)
  })
  it('la douleur propose une variante plus facile pendant 14 jours', () => {
    const d = faire(vide(), 0, 'squat-goblet', [8])
    d.seances[0].douleurs = [{ exercice: 'squat-goblet', date: `${LUNDI}T12:00:00` }]
    expect(reco(d, 'squat-goblet', plus(LUNDI, 7)).exercice).toBe('squat-pdc')
    expect(reco(d, 'squat-goblet', plus(LUNDI, 14)).exercice).toBe('squat-goblet')
  })
  it('une semaine allégée ne fait ni monter ni descendre', () => {
    const d = faire(vide(), 0, 'squat-goblet', [12, 12], 3, { semaine: 6 })
    expect(etat('squat-goblet', d, apres(d)).cible).toBeNull()
  })
})

describe('swing', () => {
  const pret = () => {
    const d = vide()
    for (const j of [0, 7]) faire(d, j, 'souleve-kb', [12, 12, 12], 3, { semaine: 7 })
    faire(d, 9, 'planche', [30], 2, { semaine: 8, prevu: { min: 20, max: 30, series: 1 } })
    d.profil = { swingAtteste: true }
    return d
  }
  it('se débloque quand tous les critères sont remplis', () => {
    expect(criteresSwing(pret(), apres(pret())).debloque).toBe(true)
    expect(planSeance(12, 'A', pret(), apres(pret())).map(l => l.exercice)).toContain('swing')
  })
  it('reste verrouillé sans la vidéo, avec une douleur récente ou avant la phase 3', () => {
    const sans = pret(); sans.profil = {}
    expect(criteresSwing(sans, apres(sans)).debloque).toBe(false)
    const mal = pret(); mal.seances[2].douleurs = [{ exercice: 'souleve-kb', date: `${mal.seances[2].date}T12:00:00` }]
    expect(criteresSwing(mal, apres(mal)).debloque).toBe(false)
    expect(planSeance(9, 'A', pret(), apres(pret())).map(l => l.exercice)).not.toContain('swing')
  })
})

describe('kettlebell plus lourde', () => {
  it('seulement après pause, tempo lent et 3 séances faciles', () => {
    const d = vide()
    const haut = (j: number) => faire(d, j, 'squat-goblet', [12, 12, 12], 4, { extra: { chargeKg: 8 } })
    for (let j = 0; j < 3; j++) haut(j * 2)
    expect(kettlebellUtile(d)).toEqual([])
    for (let j = 3; j < 6; j++) haut(j * 2)
    expect(kettlebellUtile(d)).toEqual([{ exercice: 'squat-goblet', kg: 8, vers: 12 }])
  })
})

describe('blocage de phase', () => {
  const quatreSemaines = (reserve: number, valeur: number) => {
    const d = vide()
    for (let j = 0; j < 6; j++) faire(d, [7, 9, 11, 14, 16, 18][j] + 7, 'squat-goblet', [valeur, valeur], reserve, { semaine: j < 3 ? 3 : 4 })
    return d
  }
  const lundiSuivant = plus(LUNDI, 28)
  it('refait les semaines 3 et 4 si les séances sont trop dures', () => {
    const s = semaineProgramme(quatreSemaines(0, 5), lundiSuivant)
    expect(s.semaine).toBe(3)
    expect(s.raison).toMatch(/3 et 4/)
  })
  it('passe à la phase suivante quand les séances redeviennent faisables', () => {
    expect(semaineProgramme(quatreSemaines(3, 10), lundiSuivant).semaine).toBe(5)
    const d = quatreSemaines(0, 5)
    for (const j of [28, 30, 32, 35, 37, 39]) faire(d, j, 'squat-goblet', [8, 8], 3, { semaine: j < 35 ? 3 : 4 })
    expect(semaineProgramme(d, plus(LUNDI, 42)).semaine).toBe(5)
  })
})

// ---------- Simulation de 26 semaines ----------

interface ProfilSimule {
  nom: string
  vient: (semaine: number, jour: number) => boolean
  /** ce que la personne fait, selon l'objectif et le nombre de fois où elle a déjà fait l'exercice */
  serie: (objectif: number, fois: number, n: number) => { valeur: number; reserve: number }
  mal: (n: number) => boolean
}

const regulier: ProfilSimule = { nom: 'régulier', vient: () => true, serie: objectif => ({ valeur: objectif, reserve: 3 }), mal: () => false }
const irregulier: ProfilSimule = {
  nom: 'irrégulier',
  // arrêts de 2 semaines puis de 4 semaines, et une séance manquée sur trois
  vient: (s, j) => !(s >= 8 && s <= 9) && !(s >= 16 && s <= 19) && !(j === 4 && s % 2 === 0),
  serie: objectif => ({ valeur: objectif, reserve: 2 }), mal: () => false,
}
const enDifficulte: ProfilSimule = {
  nom: 'en difficulté', vient: () => true,
  serie: (objectif, fois, n) => (fois % 5 < 3 ? { valeur: Math.max(1, objectif - 4), reserve: 0 } : { valeur: objectif, reserve: n % 2 ? 1 : 2 }),
  mal: n => n % 17 === 0,
}

function simuler(p: ProfilSimule) {
  const d: Donnees = { seances: [], series: [], profil: { swingAtteste: true } }
  const fois: Record<string, number> = {}
  const journal: { date: string; semaine: number; allegee: boolean; lignes: ReturnType<typeof planSeance>; recul: boolean }[] = []
  let n = 0
  for (let s = 1; s <= 26; s++) for (const j of [0, 2, 4]) {
    if (!p.vient(s, j)) continue
    const date = plus(LUNDI, (s - 1) * 7 + j)
    const { semaine, allegee, raison } = semaineProgramme(d, date)
    const nom = prochaineSeance(d.seances)
    const lignes = planSeance(semaine, nom, d, date, allegee)
    journal.push({ date, semaine, allegee, lignes, recul: !!raison?.startsWith('Reprise') })
    const seance: Seance = { id: d.seances.length + 1, date, nom, semaine, allegee, statut: 'terminee', etape: 0, remplacements: {}, ignores: [], douleurs: [] }
    d.seances.push(seance)
    for (const l of lignes) {
      n++
      if (p.mal(n)) seance.douleurs.push({ exercice: l.exercice, date: `${date}T12:00:00` })
      const u = exo(l.exercice)
      fois[l.exercice] = (fois[l.exercice] ?? 0) + 1
      for (let k = 0; k < l.series * (u.unilateral ? 2 : 1); k++) {
        d.series.push({
          seanceId: seance.id!, exercice: l.exercice, numero: k + 1, date, ...p.serie(l.objectif, fois[l.exercice], n),
          prevu: { min: l.min, max: l.max, series: l.series }, chargeKg: l.chargeKg,
          elastique: u.materiel.includes('elastique') ? l.bande ?? { id: 'leger', brins: 2, longueurCm: 90 } : undefined,
        })
      }
    }
  }
  return { d, journal }
}

describe.each([regulier, irregulier, enDifficulte])('simulation 26 semaines : $nom', p => {
  const { d, journal } = simuler(p)
  it('reste toujours dans des bornes sûres, avec une raison', () => {
    for (const s of journal) {
      expect(s.semaine).toBeGreaterThanOrEqual(1)
      expect(s.semaine).toBeLessThanOrEqual(26)
      for (const l of s.lignes) {
        expect(l.series).toBeGreaterThanOrEqual(1)
        expect(l.series).toBeLessThanOrEqual(4)
        expect(l.objectif).toBeGreaterThanOrEqual(l.min)
        expect(l.objectif).toBeLessThanOrEqual(l.max)
        expect(l.raison.length).toBeGreaterThan(10)
        expect(l.chargeKg ?? 8).toBe(8) // fonctionne sans achat
      }
    }
  })
  it('n’introduit le swing qu’après validation', () => {
    journal.forEach(s => {
      if (!s.lignes.some(l => l.exercice === 'swing')) return
      const avant = sansSeance(d, d.seances.find(x => x.date === s.date)!.id)
      const passe = { ...avant, seances: avant.seances.filter(x => x.date < s.date), series: avant.series.filter(x => x.date < s.date) }
      expect(criteresSwing(passe, s.date).debloque).toBe(true)
    })
  })
  it('n’enchaîne jamais plus de 5 semaines sans allègement', () => {
    let suite = new Set<number>()
    let precedent = journal[0].date
    for (const s of journal) {
      if (s.allegee || Date.parse(s.date) - Date.parse(precedent) > 10 * 86400000) suite = new Set()
      if (!s.allegee) suite.add(Math.floor((Date.parse(s.date) - Date.parse(LUNDI)) / (7 * 86400000)))
      precedent = s.date
      expect(suite.size).toBeLessThanOrEqual(5)
    }
  })
  it('a le comportement attendu', () => {
    const raisons = journal.flatMap(s => s.lignes.map(l => l.raison))
    const tous = journal.flatMap(s => s.lignes.map(l => l.exercice))
    if (p === regulier) {
      expect(journal.at(-1)!.semaine).toBe(26)
      expect(tous).toContain('swing')
      expect(raisons.some(r => r.includes('réussi'))).toBe(true)
    }
    if (p === irregulier) {
      expect(journal.filter(s => s.recul).length).toBe(2)
      expect(journal.at(-1)!.semaine).toBeLessThan(26)
    }
    if (p === enDifficulte) {
      // des phases sont répétées : la phase 3 n'est jamais atteinte
      expect(Math.max(...journal.map(s => s.semaine))).toBeLessThanOrEqual(10)
      expect(raisons.some(r => r.startsWith('Deux séances trop dures'))).toBe(true)
      expect(raisons.some(r => r.startsWith('Douleur'))).toBe(true)
      expect(tous).not.toContain('swing')
    }
    console.log(p.nom, { semaineMax: Math.max(...journal.map(s => s.semaine)), semaines: [...new Set(journal.map(s => s.semaine))].join(','), parSemaine: journal.filter((_, i) => i % 3 === 0).map(s => s.semaine).join(' '), seances: journal.length, semaineFinale: journal.at(-1)!.semaine, swing: tous.includes('swing'), kettlebell: kettlebellUtile(d).map(x => x.exercice) })
  })
})

describe('interruption', () => {
  const prevu = { min: 8, max: 12, series: 3 }
  it("deux exercices arrêtés en route ne comptent pas comme des échecs", () => {
    const d = faire(faire(vide(), 0, 'squat-goblet', [10], 2, { prevu }), 2, 'squat-goblet', [10], 2, { prevu })
    const r = reco(d, 'squat-goblet')
    expect(r.raison).toMatch(/interrompu/)
    expect(r.series).toBe(3)
  })
  it('un arrêt à bout de forces reste un échec', () => {
    const r = reco(faire(vide(), 0, 'squat-goblet', [10], 0, { prevu }), 'squat-goblet')
    expect(r.raison).toMatch(/difficile/)
  })
})
