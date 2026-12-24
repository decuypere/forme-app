import { db } from '../lib/db'
import { contenuSeance, exo, phaseDe, programme, prochaineSeance, semaineCourante, jourISO } from '../lib/programme'
import type { Profil, Seance } from '../lib/types'

const noms = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi']

export default function Accueil({ profil, seances, ouvrir }: { profil: Profil; seances: Seance[]; ouvrir: (id: number) => void }) {
  const d = new Date()
  const semaine = semaineCourante(profil.debut, d)
  const enCours = seances.find(s => s.statut === 'en-cours')
  const nom = enCours?.nom ?? prochaineSeance(seances)
  const sem = enCours?.semaine ?? semaine
  const phase = phaseDe(sem)
  const faiteAujourdhui = seances.some(s => s.statut === 'terminee' && s.date === jourISO(d))
  const jourPrevu = programme.jours.includes(d.getDay())
  const prochainJour = [1, 2, 3, 4, 5, 6, 7].map(i => (d.getDay() + i) % 7).find(j => programme.jours.includes(j))!
  const raison = enCours ? 'Tu as une séance commencée, reprends où tu en étais.'
    : faiteAujourdhui ? `Séance faite aujourd'hui, récupère jusqu'à ${noms[prochainJour]}.`
    : jourPrevu ? "C'est un de tes jours d'entraînement."
    : `Aujourd'hui est un jour de repos, la prochaine séance prévue est ${noms[prochainJour]}.`

  async function commencer() {
    const id = enCours?.id ?? await db.seances.add({
      date: jourISO(d), nom, semaine: sem, statut: 'en-cours', etape: 0, remplacements: {}, ignores: [], douleurs: [],
    })
    ouvrir(id!)
  }

  return (
    <main>
      <p className="surtitre">Semaine {sem} sur 26 · {phase.nom}</p>
      <h1>Séance {nom}</h1>
      <p className="raison">{raison}</p>
      {programme.semainesAllegees.includes(sem) && <p className="raison">Semaine allégée : une série de moins pour récupérer.</p>}
      <ul className="liste">
        {contenuSeance(sem, nom).map((l, i) => (
          <li key={i}><span>{exo(l.exercice).nom}</span><span>{l.series} × {l.cible.join(' à ')}{l.mesure === 'secondes' ? ' s' : ''}</span></li>
        ))}
      </ul>
      <p className="note">Environ 45 min, échauffement et retour au calme compris.</p>
      <div className="bas"><button className="principal" onClick={commencer}>{enCours ? 'Reprendre' : 'Commencer'}</button></div>
    </main>
  )
}
