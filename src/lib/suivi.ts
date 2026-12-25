// Calculs du suivi : fonctions pures, à partir des données notées.
import regles from '../data/regles.json'
import { programme, semaineAllegee } from './programme'
import { ecart, semaineProgramme, type Donnees } from './progression'
import type { Cardio, Elastique } from './types'

const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10)
export const ajouterJours = (date: string, n: number) => iso(Date.parse(date) + n * 86400000)
export const lundiDe = (date: string) => ajouterJours(date, -((new Date(date).getUTCDay() + 6) % 7))
export const court = (date: string) => `${date.slice(8, 10)}/${date.slice(5, 7)}`

const dernieresSemaines = (aujourdhui: string, n: number) => Array.from({ length: n }, (_, i) => ajouterJours(lundiDe(aujourdhui), (i - n + 1) * 7))

/** Séances avec au moins une série, par semaine du calendrier. */
export function regularite(d: Donnees, aujourdhui: string, n = 8) {
  const faites = new Set(d.series.map(s => s.seanceId))
  return dernieresSemaines(aujourdhui, n).map(lundi => ({
    lundi, seances: d.seances.filter(s => faites.has(s.id!) && lundiDe(s.date) === lundi).length,
  }))
}

export const objectifCardio = (semaine: number) =>
  Math.min(regles.cardio.objectifMinutes, regles.cardio.departMinutes + regles.cardio.hausseParSemaine * (semaine - 1))

/** Minutes équivalentes modérées : la marche tranquille est comptée à part. */
export function cardioSemaines(cardio: Cardio[], aujourdhui: string, n = 8) {
  return dernieresSemaines(aujourdhui, n).map(lundi => {
    const s = cardio.filter(c => lundiDe(c.date) === lundi)
    const somme = (i: Cardio['intensite']) => s.filter(c => c.intensite === i).reduce((t, c) => t + c.minutes, 0)
    return { lundi, moderees: somme('moderee') + somme('soutenue') * regles.cardio.coefficientSoutenu, tranquilles: somme('tranquille') }
  })
}

export interface PointExercice { date: string; meilleur: number; total: number; reserve: number; chargeKg?: number; elastique?: Elastique }

export function historiqueExercice(d: Donnees, exercice: string): PointExercice[] {
  return d.seances
    .map(s => ({ s, series: d.series.filter(x => x.seanceId === s.id && x.exercice === exercice) }))
    .filter(o => o.series.length)
    .sort((a, b) => a.s.date.localeCompare(b.s.date) || a.s.id! - b.s.id!)
    .map(({ s, series }) => ({
      date: s.date,
      meilleur: Math.max(...series.map(x => x.valeur)),
      total: series.reduce((t, x) => t + x.valeur, 0),
      reserve: Math.round((series.reduce((t, x) => t + x.reserve, 0) / series.length) * 10) / 10,
      chargeKg: series.at(-1)!.chargeKg,
      elastique: series.at(-1)!.elastique,
    }))
}

export interface SemaineCalendrier { semaine: number; phase: number; allegee: boolean; courante: boolean; seances: number; lundi?: string; premier?: string; dernier?: string }

/** Les 26 semaines : séances faites, et dates prévues à partir d'aujourd'hui (elles glissent en cas d'arrêt). */
export function calendrier(d: Donnees, aujourdhui: string): SemaineCalendrier[] {
  const actuelle = semaineProgramme(d, aujourdhui)
  const faites = new Set(d.series.map(s => s.seanceId))
  const debut = d.profil?.debut ?? ''
  // avant la date de début, la semaine 1 est posée sur cette date
  const base = debut > aujourdhui ? lundiDe(debut) : lundiDe(aujourdhui)
  return Array.from({ length: 26 }, (_, i) => {
    const semaine = i + 1
    const seances = d.seances.filter(s => faites.has(s.id!) && s.semaine === semaine && s.date >= debut).sort((a, b) => ecart(b.date, a.date))
    const courante = semaine === actuelle.semaine
    return {
      semaine,
      phase: programme.phases.find(p => semaine >= p.semaines[0] && semaine <= p.semaines[1])!.id,
      allegee: courante ? actuelle.allegee : semaineAllegee(semaine),
      courante,
      seances: seances.length,
      premier: seances.map(s => s.date).sort()[0],
      dernier: seances.map(s => s.date).sort().at(-1),
      lundi: semaine >= actuelle.semaine ? ajouterJours(base, (semaine - actuelle.semaine) * 7) : seances.length ? lundiDe(seances.at(-1)!.date) : undefined,
    }
  })
}

const jourNom = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi']

/** Résumé affiché à la fin d'une séance. */
export function bilan(d: Donnees, seanceId: number, aujourdhui: string) {
  const series = d.series.filter(s => s.seanceId === seanceId)
  const avec = new Set(d.series.map(s => s.seanceId))
  const cetteSemaine = d.seances.filter(s => avec.has(s.id!) && lundiDe(s.date) === lundiDe(aujourdhui)).length
  let progres: { exercice: string; de: number; a: number } | undefined
  for (const id of new Set(series.map(s => s.exercice))) {
    const h = historiqueExercice(d, id)
    if (h.length < 2) continue
    const [avant, apres] = h.slice(-2)
    // on compare à charge égale seulement
    if (apres.meilleur > avant.meilleur && apres.chargeKg === avant.chargeKg && apres.elastique?.id === avant.elastique?.id) {
      progres = { exercice: id, de: avant.meilleur, a: apres.meilleur }
      break
    }
  }
  const jours = d.profil?.jours ?? programme.jours
  const j = new Date(aujourdhui).getUTCDay()
  const prochain = jourNom[[1, 2, 3, 4, 5, 6, 7].map(i => (j + i) % 7).find(x => jours.includes(x))!]
  return { series: series.length, cetteSemaine, progres, prochain }
}

/** Les 7 jours de la semaine en cours : faits, prévus ou repos. */
export function joursDeLaSemaine(d: Donnees, aujourdhui: string) {
  const prevus = d.profil?.jours ?? programme.jours
  const avec = new Set(d.series.map(s => s.seanceId))
  // avant la toute première séance, rien n'est « manqué »
  const premier = d.seances.map(s => s.date).sort()[0]
  const faits = new Set(d.seances.filter(s => avec.has(s.id!)).map(s => s.date))
  return Array.from({ length: 7 }, (_, i) => {
    const date = ajouterJours(lundiDe(aujourdhui), i)
    const etat = faits.has(date) ? 'fait' : date < (d.profil?.debut ?? '') ? 'repos' : prevus.includes((i + 1) % 7) ? (date >= aujourdhui ? 'prevu' : premier && date >= premier ? 'manque' : 'repos') : 'repos'
    return { date, etat: etat as 'fait' | 'prevu' | 'manque' | 'repos', aujourdhui: date === aujourdhui }
  })
}

/** Première et dernière fois de chaque exercice, pour répondre à « suis-je plus fort ? ». */
export function avantMaintenant(d: Donnees) {
  return [...new Set(d.series.map(s => s.exercice))]
    .map(exercice => ({ exercice, points: historiqueExercice(d, exercice) }))
    .filter(x => x.points.length > 1)
    .sort((a, b) => b.points.length - a.points.length)
    .map(x => ({ exercice: x.exercice, avant: x.points[0], maintenant: x.points.at(-1)! }))
}
