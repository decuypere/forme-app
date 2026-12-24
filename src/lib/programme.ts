import exercicesJson from '../data/exercices.json'
import programmeJson from '../data/programme.json'
import elastiques from '../data/elastiques.json'
import type { Exercice, Phase, Etape, NomSeance, Seance, Ligne } from './types'

export const exercices = exercicesJson as unknown as Exercice[]
export const programme = programmeJson as unknown as {
  jours: number[]; semainesAllegees: number[]; phases: Phase[]; echauffement: Etape[]; retourAuCalme: Etape[]
}
export const exo = (id: string) => {
  const e = exercices.find(x => x.id === id)
  if (!e) throw new Error(`Exercice inconnu : ${id}`)
  return e
}

export const jourISO = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const versDate = (iso: string) => { const [a, m, j] = iso.split('-').map(Number); return Date.UTC(a, m - 1, j) }

/** Lundi de la semaine qui contient la première séance prévue à partir d'aujourd'hui. */
export function lundiDeDepart(d: Date): string {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  const j = x.getDay() || 7
  x.setDate(x.getDate() - j + 1 + (j > 5 ? 7 : 0))
  return jourISO(x)
}

export function semaineCourante(debut: string, d: Date): number {
  const jours = Math.round((versDate(jourISO(d)) - versDate(debut)) / 86400000)
  return Math.min(26, Math.max(1, Math.floor(jours / 7) + 1))
}

export const phaseDe = (semaine: number) =>
  programme.phases.find(p => semaine >= p.semaines[0] && semaine <= p.semaines[1])!

/** Les séances tournent A, B, C : une séance manquée n'est pas sautée. */
export const prochaineSeance = (faites: Seance[]): NomSeance =>
  (['A', 'B', 'C'] as const)[faites.filter(s => s.statut === 'terminee').length % 3]

export interface LignePrevue { exercice: string; series: number; cible: number[]; mesure: 'reps' | 'secondes' }

export const semaineAllegee = (semaine: number) => programme.semainesAllegees.includes(semaine)

export function contenuSeance(semaine: number, nom: NomSeance, swingDebloque = false, allegee = semaineAllegee(semaine)): LignePrevue[] {
  const phase = phaseDe(semaine)
  return phase.seances[nom].map((l: Ligne) => {
    const id = l.siVerrouille && !swingDebloque ? l.siVerrouille : l.exercice
    const e = exo(id)
    const series = l.series ?? phase.series
    return {
      exercice: id,
      series: allegee ? Math.max(1, series - 1) : series,
      cible: (e.mesure === 'reps' ? l.reps : l.secondes) ?? (e.mesure === 'reps' ? [8, 12] : [20, 30]),
      mesure: e.mesure,
    }
  })
}

/** Variante plus facile proposée après une douleur. null = on passe l'exercice. */
const plusFacile: Record<string, string> = {
  'squat-goblet': 'squat-pdc', 'souleve-kb': 'pont-fessier', 'souleve-decale': 'souleve-kb', swing: 'souleve-kb',
  'fente-arriere': 'fente-statique', pompes: 'pompes-genoux', 'pompes-genoux': 'pompes-mur',
  'developpe-kb': 'developpe-elastique', 'rowing-kb': 'rowing-elastique', planche: 'planche-genoux',
  'charniere-mur': 'pont-fessier', 'gainage-lateral': 'dead-bug', 'porte-valise': 'porte-poitrine',
}
export const variantePlusFacile = (id: string): string | null => plusFacile[id] ?? null

/** Longueur tendue maximale, en cm. La limite du fabricant (boucle simple) l'emporte si elle est plus basse. */
export function longueurMaxCm(brins: 1 | 2, fabricantCm?: number): number {
  const prudente = (elastiques.tourCompletCm / 2) * elastiques.facteurEtirementMax
  return Math.round(Math.min(prudente, fabricantCm || prudente) / brins)
}

/** Trois jours, jamais deux de suite (dimanche et lundi se suivent). 0 = dimanche. */
export const joursValides = (jours: number[]) =>
  jours.length === 3 && new Set(jours).size === 3 && jours.every(j => !jours.includes((j + 1) % 7))
