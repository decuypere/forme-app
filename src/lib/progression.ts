// Moteur de progression : fonctions pures. Rien n'est mémorisé, tout se recalcule à partir des séances notées.
import regles from '../data/regles.json'
import elastiques from '../data/elastiques.json'
import { contenuSeance, exo, phaseDe, programme, variantePlusFacile, jourISO, semaineAllegee, type LignePrevue } from './programme'
import type { Elastique, NomSeance, Profil, Seance, Serie } from './types'

export interface Donnees { seances: Seance[]; series: Serie[]; profil?: Pick<Profil, 'kettlebells' | 'swingAtteste' | 'bandes' | 'jours' | 'dernierExport' | 'blocage'> & { debut?: string } }

export interface Recommandation extends LignePrevue {
  origine: string
  min: number
  max: number
  objectif: number
  raison: string
  consignes: string[]
  bande?: Elastique
  chargeKg?: number
}

export type Levier = 'charge' | 'bande' | 'pause' | 'lent' | 'serie' | 'variante'

const plusDifficile = regles.plusDifficile as Record<string, string>
const jour = (iso: string) => { const [a, m, j] = iso.split('-').map(Number); return Date.UTC(a, m - 1, j) / 86400000 }
export const ecart = (de: string, a: string) => Math.round(jour(a) - jour(de))
const lundi = (iso: string) => jour(iso) - ((new Date(jour(iso) * 86400000).getUTCDay() + 6) % 7)

/** Dates où au moins une série a été faite. */
const joursEntraines = (d: Donnees) => [...new Set(d.series.map(s => s.date))].sort()

const palierReprise = (jours: number) => regles.reprise.find(r => jours > r.auDelaJours)

const estAllegee = (s: Seance) => s.allegee ?? semaineAllegee(s.semaine)

function exerciceDur(series: Serie[], min: number): boolean {
  // des séries manquantes ne prouvent rien : un appel ou un imprévu n'est pas un échec
  return series.filter(s => s.valeur < min).length * 2 >= series.length
    || series.filter(s => s.reserve === 0).length >= Math.min(2, series.length)
}

function seanceDure(seance: Seance, d: Donnees): boolean {
  if (seance.ressenti === 5) return true
  const series = d.series.filter(s => s.seanceId === seance.id)
  const ids = [...new Set(series.map(s => s.exercice))]
  const durs = ids.filter(id => {
    const o = { seance, date: seance.date, series: series.filter(s => s.exercice === id) }
    const p = prevu(o)
    return exerciceDur(o.series, p.min)
  })
  return durs.length >= ids.length * regles.blocagePhase.partDExercicesDurs
}

/** La phase est-elle encore trop dure pour passer à la suivante ? */
function phaseTropDure(faites: Seance[], phase: number, d: Donnees): boolean {
  const c = regles.blocagePhase
  const dernieres = faites.filter(s => phaseDe(s.semaine).id === phase && !estAllegee(s)).slice(-c.seancesExaminees)
  return dernieres.length >= 3 && dernieres.filter(s => seanceDure(s, d)).length >= dernieres.length * c.partDeSeancesDures
}

/** Les dernières semaines non allégées de la phase, celles qu'on refait. */
function semainesARefaire(phase: number): number[] {
  const [debut, fin] = programme.phases.find(p => p.id === phase)!.semaines
  return Array.from({ length: fin - debut + 1 }, (_, i) => debut + i).filter(s => !semaineAllegee(s)).slice(-regles.blocagePhase.semainesRepetees)
}

/** Trop de semaines d'affilée sans allègement (arrive quand une phase est répétée). */
function allegementDu(faites: Seance[], aujourdhui: string): boolean {
  const semaines = new Set<number>()
  let suivante = aujourdhui
  for (let i = faites.length - 1; i >= 0; i--) {
    const s = faites[i]
    if (palierReprise(ecart(s.date, suivante))) break
    if (estAllegee(s)) {
      if (lundi(s.date) === lundi(aujourdhui)) return true // toute la semaine reste allégée
      break
    }
    semaines.add(lundi(s.date))
    suivante = s.date
  }
  semaines.delete(lundi(aujourdhui))
  return semaines.size >= regles.semainesMaxSansAllegement
}

/** Semaine du programme : elle avance avec le calendrier, recule après un arrêt, se répète si la phase est trop dure. */
export function semaineProgramme(d: Donnees, aujourdhui: string): { semaine: number; allegee: boolean; raison?: string } {
  const avecSeries = new Set(d.series.map(s => s.seanceId))
  // les essais faits avant la date de début ne font pas avancer le programme
  const faites = d.seances.filter(s => avecSeries.has(s.id!) && s.date >= (d.profil?.debut ?? '')).sort((a, b) => a.date.localeCompare(b.date) || a.id! - b.id!)
  const derniere = faites.at(-1)
  if (!derniere) return { semaine: 1, allegee: false }
  const resultat = (semaine: number, raison?: string) =>
    ({ semaine, allegee: semaineAllegee(semaine) || allegementDu(faites, aujourdhui), raison })
  const jours = ecart(derniere.date, aujourdhui)
  const r = palierReprise(jours)
  if (r) return resultat(Math.max(1, derniere.semaine - r.semainesEnArriere), `Reprise après ${jours} jours d'arrêt : on revient ${r.semainesEnArriere} semaine(s) en arrière.`)
  const prevue = Math.min(26, derniere.semaine + Math.max(0, Math.round((lundi(aujourdhui) - lundi(derniere.date)) / 7)))
  const phase = phaseDe(derniere.semaine).id
  if (phaseDe(prevue).id > phase && phaseTropDure(faites, phase, d)) {
    const refaire = semainesARefaire(phase)
    return resultat(refaire[0], `Séances encore trop dures : on refait les semaines ${refaire.join(' et ')} avant la phase suivante.`)
  }
  return resultat(prevue)
}

interface Occurrence { date: string; series: Serie[]; seance: Seance }

function occurrences(exercice: string, d: Donnees): Occurrence[] {
  return d.seances
    .map(seance => ({ seance, date: seance.date, series: d.series.filter(s => s.seanceId === seance.id && s.exercice === exercice) }))
    .filter(o => o.series.length)
    .sort((a, b) => a.date.localeCompare(b.date) || a.seance.id! - b.seance.id!)
}

export interface Etat {
  paliers: Levier[]
  cible: number | null
  enHaut: number
  dures: number
  seriesMoins: number
  chargeKg: number
  chargeRefusee: boolean
  bande?: Elastique
  raison?: string
}

function leviersDe(exercice: string): Levier[] {
  const m = exo(exercice).materiel
  const famille = m.includes('kettlebell') ? 'kettlebell' : m.includes('elastique') ? 'elastique' : 'poids-du-corps'
  return (regles.leviers as Record<string, string[]>)[famille] as Levier[]
}

const rangBande = (id: string) => elastiques.bandes.findIndex(b => b.id === id)
/** La boucle plus forte que tu possèdes. */
const bandeSuivante = (id: string, d: Donnees) =>
  elastiques.bandes.slice(rangBande(id) + 1).find(b => !d.profil?.bandes || d.profil.bandes.includes(b.id))
const chargeSuivante = (kg: number, d: Donnees) => [...(d.profil?.kettlebells ?? [8])].sort((a, b) => a - b).find(x => x > kg)

function prochainLevier(exercice: string, e: Etat, d: Donnees): Levier | undefined {
  return leviersDe(exercice).find(l => {
    if (l === 'charge') return !e.chargeRefusee && chargeSuivante(e.chargeKg, d) !== undefined
    if (l === 'bande') return !!e.bande && !!bandeSuivante(e.bande.id, d) && !e.paliers.includes('bande')
    if (l === 'variante') return !!plusDifficile[exercice] && !e.paliers.includes(l)
    return !e.paliers.includes(l)
  })
}

function reculer(e: Etat, paliers: number) {
  for (let i = 0; i < paliers; i++) retirerPalier(e)
  e.enHaut = 0
  e.dures = 0
}

function retirerPalier(e: Etat) {
  const retire = e.paliers.pop()
  if (retire === 'charge') { e.chargeKg = e.chargeKg > 12 ? 12 : 8; e.chargeRefusee = true }
  if (retire === 'bande' && e.bande) e.bande = { ...e.bande, id: elastiques.bandes[Math.max(0, rangBande(e.bande.id) - 1)].id }
  if (!retire) e.cible = null // déjà au plus bas : on repart du bas de la fourchette
}

/** Bornes prévues le jour où la série a été faite (les séries de l'étape 1 ne les contiennent pas). */
function prevu(o: Occurrence): { min: number; max: number; series: number } {
  const s = o.series[0]
  if (s.prevu) return s.prevu
  const l = contenuSeance(o.seance.semaine, o.seance.nom).find(x => x.exercice === s.exercice)
  const defaut = exo(s.exercice).mesure === 'reps' ? [8, 12] : [20, 30]
  return { min: (l?.cible ?? defaut)[0], max: (l?.cible ?? defaut)[1], series: l?.series ?? 2 }
}

function evaluer(exercice: string, e: Etat, o: Occurrence, d: Donnees) {
  const { min, max, series } = prevu(o)
  const u = exo(exercice)
  const pas = u.mesure === 'reps' ? regles.pasReps : regles.pasSecondes
  const faites = o.series
  const moins = Math.min(...faites.map(s => s.valeur))
  const reserveOk = faites.every(s => s.reserve >= regles.reserveMin)
  const dernier = faites.at(-1)!
  if (dernier.elastique) e.bande = dernier.elastique
  if (dernier.chargeKg) e.chargeKg = dernier.chargeKg
  const cible = Math.min(max, Math.max(min, e.cible ?? min))

  const dur = o.seance.ressenti === 5 || exerciceDur(faites, min)
  if (!dur && faites.length < series * (u.unilateral ? 2 : 1)) {
    e.cible = cible
    e.raison = "Exercice interrompu la dernière fois : même objectif, ce n'est pas un échec."
    return
  }

  if (dur) {
    e.enHaut = 0
    e.dures++
    e.cible = cible
    if (e.dures < regles.seancesDuresAvantReduction) { e.raison = 'Dernière séance difficile : on garde le même objectif.'; return }
    e.dures = 0
    if (e.paliers.length) { retirerPalier(e); e.raison = 'Deux séances trop dures : on retire la dernière difficulté ajoutée.' }
    else if (cible > min) { e.cible = Math.max(min, cible - 2 * pas); e.raison = "Deux séances trop dures : on baisse l'objectif." }
    else { e.seriesMoins = 1; e.raison = 'Deux séances trop dures : une série de moins.' }
    return
  }

  e.dures = 0
  if (reserveOk && moins >= max) {
    e.enHaut++
    e.cible = max
    if (e.enHaut < regles.seancesEnHautAvantPalier) { e.raison = 'Tu as atteint le maximum prévu : refais-le une fois pour confirmer.'; return }
    e.enHaut = 0
    if (e.seriesMoins) { e.seriesMoins = 0; e.cible = min; e.raison = 'Tu as repris le dessus : on remet la série retirée.'; return }
    const levier = prochainLevier(exercice, e, d)
    if (!levier) { e.raison = 'Tu es au maximum de cet exercice : garde un geste propre.'; return }
    e.paliers.push(levier)
    e.cible = min
    if (levier === 'charge') { e.chargeKg = chargeSuivante(e.chargeKg, d)!; e.raison = `Objectif réussi 2 fois : passe à ${e.chargeKg} kg et repars du bas.` }
    else if (levier === 'bande') {
      e.bande = { ...e.bande!, id: bandeSuivante(e.bande!.id, d)!.id }
      e.raison = `Objectif réussi 2 fois : passe à la boucle « ${elastiques.bandes[rangBande(e.bande.id)].nom} ».`
    } else if (levier === 'variante') e.raison = `Objectif réussi 2 fois : passe à « ${exo(plusDifficile[exercice]).nom} ».`
    else if (levier === 'serie') e.raison = 'Objectif réussi 2 fois : une série de plus.'
    else e.raison = `Objectif réussi 2 fois : ${levier === 'pause' ? 'ajoute une pause' : 'ralentis la descente'} et repars du bas.`
    return
  }

  e.enHaut = 0
  if (reserveOk && moins >= cible) {
    e.cible = Math.min(max, moins + pas)
    e.raison = `Objectif atteint avec de la réserve : vise ${e.cible}${u.mesure === 'reps' ? ' répétitions' : ' secondes'}.`
  } else {
    e.cible = cible
    e.raison = 'Consolide cet objectif avant de monter.'
  }
}

export function etat(exercice: string, d: Donnees, aujourdhui: string): Etat {
  const e: Etat = { paliers: [], cible: null, enHaut: 0, dures: 0, seriesMoins: 0, chargeKg: 8, chargeRefusee: false }
  const jours = joursEntraines(d)
  let precedent: string | null = null
  const absences = (de: string, a: string) => {
    const bornes = [de, ...jours.filter(j => j > de && j < a), a]
    for (let i = 1; i < bornes.length; i++) {
      const g = ecart(bornes[i - 1], bornes[i])
      const r = palierReprise(g)
      if (r) { reculer(e, r.paliersRetires); e.raison = `Reprise après ${g} jours d'arrêt : on redescend d'un cran.` }
    }
  }
  for (const o of occurrences(exercice, d)) {
    if (precedent) absences(precedent, o.date)
    precedent = o.date
    // une semaine allégée ne fait ni monter ni descendre
    if (!estAllegee(o.seance)) evaluer(exercice, e, o, d)
  }
  if (precedent) absences(precedent, aujourdhui)
  return e
}

/** Dernière douleur signalée sur cet exercice, si elle est récente. */
function douleurRecente(exercice: string, d: Donnees, aujourdhui: string, jours = regles.douleurJours) {
  return d.seances.some(s => s.douleurs.some(x => x.exercice === exercice && ecart(jourISO(new Date(x.date)), aujourdhui) < jours))
}

export interface Critere { texte: string; ok: boolean }

export function criteresSwing(d: Donnees, aujourdhui: string): { criteres: Critere[]; debloque: boolean } {
  const c = regles.swing
  const souleves = occurrences(c.souleve.exercice, d)
    .filter(o => o.series.filter(s => s.valeur >= c.souleve.reps && s.reserve >= c.souleve.reserve).length >= c.souleve.series)
  const planche = d.series.some(s => s.exercice === c.planche.exercice && s.valeur >= c.planche.secondes)
  const sensibles = d.seances.flatMap(s => s.douleurs).filter(x => ['souleve-kb', 'souleve-decale', 'swing', 'charniere-mur'].includes(x.exercice))
  const criteres = [
    { texte: `Semaine ${c.apresSemaine + 1} du programme atteinte`, ok: semaineProgramme(d, aujourdhui).semaine > c.apresSemaine },
    { texte: `Soulevé de terre ${c.souleve.series} × ${c.souleve.reps} avec ${c.souleve.reserve} en réserve, ${c.souleve.seances} séances`, ok: souleves.length >= c.souleve.seances },
    { texte: `Planche tenue ${c.planche.secondes} secondes`, ok: planche },
    { texte: `Aucune douleur sur la charnière depuis ${c.joursSansDouleur} jours`, ok: sensibles.every(x => ecart(jourISO(new Date(x.date)), aujourdhui) >= c.joursSansDouleur) },
    { texte: 'Vidéo de ton soulevé de terre vérifiée par toi', ok: !!d.profil?.swingAtteste },
  ]
  return { criteres, debloque: criteres.every(x => x.ok) }
}

/** Exercices pour lesquels la kettlebell au-dessus devient utile, sur critères mesurables. */
export function kettlebellUtile(d: Donnees): { exercice: string; kg: number; vers: number }[] {
  const c = regles.kettlebellLourde
  const juger = c.jugerSur as Record<string, string>
  const resultat: { exercice: string; kg: number; vers: number }[] = []
  const candidats = [...new Set(d.series.filter(s => s.chargeKg).map(s => s.exercice))].filter(id => !juger[id])
  for (const id of candidats) {
    const dernieres = occurrences(id, d).filter(o => !estAllegee(o.seance)).slice(-c.seances)
    if (dernieres.length < c.seances) continue
    const kg = dernieres.at(-1)!.series.at(-1)!.chargeKg!
    if (kg >= 16) continue
    const e = etat(id, { ...d, profil: { kettlebells: [kg] } }, dernieres.at(-1)!.date)
    const pret = c.paliersRequis.every(p => e.paliers.includes(p as Levier)) && dernieres.every(o =>
      o.seance.douleurs.every(x => x.exercice !== id) && o.series.every(s => s.chargeKg === kg && s.valeur >= prevu(o).max && s.reserve >= c.reserveMin))
    if (pret) resultat.push({ exercice: id, kg, vers: kg === 8 ? 12 : 16 })
  }
  return resultat
}

export function recommander(ligne: LignePrevue, semaine: number, d: Donnees, aujourdhui: string, allegee = semaineAllegee(semaine)): Recommandation | null {
  let id = ligne.exercice
  let raison: string | undefined
  if (douleurRecente(id, d, aujourdhui)) {
    const facile = variantePlusFacile(id)
    if (!facile) return null
    id = facile
    raison = 'Douleur signalée récemment : variante plus facile pendant 2 semaines.'
  } else {
    while (plusDifficile[id] && etat(id, d, aujourdhui).paliers.includes('variante') && !douleurRecente(plusDifficile[id], d, aujourdhui)) {
      raison = `Tu as réussi « ${exo(id).nom} » : voici l'étape suivante.`
      id = plusDifficile[id]
    }
  }
  const u = exo(id)
  const e = etat(id, d, aujourdhui)
  const [min, max] = u.mesure === ligne.mesure ? ligne.cible : u.mesure === 'reps' ? [8, 10] : [20, 30]
  const series = Math.min(regles.seriesMax, Math.max(1, ligne.series - e.seriesMoins + (!allegee && e.paliers.includes('serie') ? 1 : 0)))
  const objectif = Math.min(max, Math.max(min, e.cible ?? min))
  const consignes = (['pause', 'lent'] as const).filter(x => e.paliers.includes(x)).map(x => regles.consignes[x])
  if (allegee) raison = 'Semaine allégée : une série de moins pour récupérer.'
  raison ??= e.raison ?? 'Première fois : on commence avec peu, le temps d\'apprendre le geste.'
  return {
    origine: ligne.exercice, exercice: id, series, cible: [min, max], mesure: u.mesure, min, max, objectif, raison, consignes,
    bande: u.materiel.includes('elastique') ? e.bande : undefined,
    chargeKg: u.materiel.includes('kettlebell') ? e.chargeKg : undefined,
  }
}

/** La séance du jour, ajustée à partir de l'historique (hors séance en cours). */
export function planSeance(semaine: number, nom: NomSeance, d: Donnees, aujourdhui: string, allegee = semaineAllegee(semaine)): Recommandation[] {
  const swing = criteresSwing(d, aujourdhui).debloque && phaseDe(semaine).id >= 3
  return contenuSeance(semaine, nom, swing, allegee).flatMap(l => recommander(l, semaine, d, aujourdhui, allegee) ?? [])
}

export const sansSeance = (d: Donnees, id?: number): Donnees =>
  ({ ...d, seances: d.seances.filter(s => s.id !== id), series: d.series.filter(s => s.seanceId !== id) })
