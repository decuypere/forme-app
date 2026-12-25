import { useState } from 'react'
import { db } from '../lib/db'
import Urgence from '../ui/Urgence'
import { materielNom } from '../ui/texte-outils'
import { contenuSeance, exo, phaseDe, programme, prochaineSeance, jourISO, semaineAllegee } from '../lib/programme'
import { planSeance, sansSeance, semaineProgramme, type Donnees } from '../lib/progression'
import type { Cardio, Seance } from '../lib/types'
import { cardioSemaines, objectifCardio } from '../lib/suivi'
import { SaisieMarche } from './Suivi'

const noms = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi']
const enJour = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })

export default function Accueil({ donnees, cardio, ouvrir }: { donnees: Donnees; cardio: Cardio[]; ouvrir: (id: number) => void }) {
  const seances: Seance[] = donnees.seances
  const d = new Date()
  const { semaine, allegee: legere, raison: reprise } = semaineProgramme(donnees, jourISO(d))
  const enCours = seances.find(s => s.statut === 'en-cours')
  const debut = donnees.profil?.debut ?? ''
  const aVenir = debut > jourISO(d)
  const nom = enCours?.nom ?? prochaineSeance(seances.filter(s => s.date >= debut))
  const sem = enCours?.semaine ?? semaine
  const phase = phaseDe(sem)
  const allegee = enCours ? enCours.allegee ?? semaineAllegee(sem) : legere
  const faiteAujourdhui = seances.some(s => s.statut === 'terminee' && s.date === jourISO(d))
  const jours = donnees.profil?.jours ?? programme.jours
  const jourPrevu = jours.includes(d.getDay())
  const prochainJour = [1, 2, 3, 4, 5, 6, 7].map(i => (d.getDay() + i) % 7).find(j => jours.includes(j))!
  const raison = enCours ? 'Tu as une séance commencée, reprends où tu en étais.'
    : aVenir ? `Ton programme commence le ${enJour(debut)}. Une séance avant cette date est un essai, elle ne fait pas avancer les semaines.`
    : faiteAujourdhui ? `Séance faite aujourd'hui, récupère jusqu'à ${noms[prochainJour]}.`
    : jourPrevu ? "C'est un de tes jours d'entraînement."
    : `Aujourd'hui est un jour de repos, la prochaine séance prévue est ${noms[prochainJour]}.`

  const avant = sansSeance(donnees, enCours?.id)
  const plan = planSeance(sem, nom, avant, enCours?.date ?? jourISO(d), allegee)
  // sans variante plus facile, l'exercice est retiré : on le dit
  const retires = contenuSeance(sem, nom, false, allegee).filter(l => !plan.some(p => p.origine === l.exercice) && l.exercice !== 'swing')

  const { dernierExport } = donnees.profil ?? {}
  const aExporter = seances.filter(s => s.statut === 'terminee').length >= 3
    && (!dernierExport || Date.parse(jourISO(d)) - Date.parse(dernierExport) > 14 * 86400000)

  // une raison commune à plusieurs exercices n'est écrite qu'une fois
  const compte = new Map<string, number>()
  for (const l of plan) compte.set(l.raison, (compte.get(l.raison) ?? 0) + 1)
  const commune = [...compte].filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1])[0]?.[0]
  const marche = cardioSemaines(cardio, jourISO(d), 1)[0]
  const materiel = [...new Set(plan.flatMap(l => exo(l.exercice).materiel))].map(m => materielNom[m]).filter(Boolean)
  const [carte, setCarte] = useState(() => localStorage.getItem('forme-carte') !== 'vue')

  if (donnees.profil?.blocage) return <Urgence date={donnees.profil.blocage} />

  async function commencer() {
    const id = enCours?.id ?? await db.seances.add({
      date: jourISO(d), nom, semaine: sem, allegee, statut: 'en-cours', etape: 0, remplacements: {}, ignores: [], douleurs: [],
    })
    ouvrir(id!)
  }

  return (
    <main>
      <p className="surtitre">Semaine {sem} sur 26 · {phase.nom}</p>
      <h1>Séance {nom}</h1>
      <p className="raison">{raison}</p>
      {!enCours && reprise && <p className="raison">{reprise}</p>}
      {allegee && <p className="raison">Semaine allégée : une série de moins pour récupérer.</p>}
      {carte && !seances.length && (
        <section className="carte">
          <h2>Comment ça marche</h2>
          <ul>
            <li>45 minutes : échauffement, exercices, retour au calme.</li>
            <li>Après chaque série, note combien tu aurais pu en faire en plus.</li>
            <li>Garde toujours un peu de marge. « J'ai mal » arrête l'exercice.</li>
          </ul>
          <button onClick={() => { localStorage.setItem('forme-carte', 'vue'); setCarte(false) }}>Compris</button>
        </section>
      )}
      <p><b>Prépare :</b> {materiel.join(', ') || 'un peu de place'}.</p>
      {commune && <p className="note">{commune.startsWith('Première fois') ? 'Nouveaux exercices : on commence avec peu, pour apprendre les gestes.' : `Pour la plupart : ${commune}`}</p>}
      <ul className="liste">
        {plan.map((l, i) => (
          <li key={i}>
            <span>{exo(l.exercice).nom}{l.raison !== commune && <small className="pourquoi">{l.raison}</small>}</span>
            <span>{l.series} × {l.objectif}{l.mesure === 'secondes' ? ' s' : ''}</span>
          </li>
        ))}
      </ul>
      {retires.length > 0 && <p className="raison">Retiré 2 semaines à cause d'une douleur : {retires.map(l => exo(l.exercice).nom).join(', ')}. Si elle persiste, consulte un médecin.</p>}
      <p className="note">Environ 45 min, échauffement et retour au calme compris.</p>
      <div className="bas"><button className={(faiteAujourdhui || aVenir) && !enCours ? 'secondaire' : 'principal'} onClick={commencer}>{enCours ? 'Reprendre' : aVenir ? "Faire un essai" : faiteAujourdhui ? 'Faire une autre séance' : 'Commencer'}</button></div>
      <details className="marche">
        <summary>+ Noter ma marche · {marche.moderees} / {objectifCardio(sem)} min cette semaine</summary>
        <SaisieMarche />
      </details>
      {aExporter && <p className="raison">Pense à sauvegarder : Réglages, puis Exporter. Ta dernière sauvegarde a plus de 14 jours ou n'existe pas.</p>}
    </main>
  )
}
