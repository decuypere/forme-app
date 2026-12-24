import { useEffect, useRef, useState } from 'react'
import { db } from './lib/db'
import { useLiveQuery } from './ui/useLive'
import Accueil from './screens/Accueil'
import Seance from './screens/Seance'
import Bibliotheque from './screens/Bibliotheque'
import Reglages from './screens/Reglages'
import Progres from './screens/Progres'
import Calendrier from './screens/Calendrier'
import MiseAJour from './ui/MiseAJour'
import Icone from './ui/Icone'
import Questionnaire from './screens/Questionnaire'

const onglets = [['accueil', 'Accueil'], ['progres', 'Progrès'], ['calendrier', 'Calendrier'], ['exercices', 'Exercices'], ['reglages', 'Réglages']] as const

export default function App() {
  const [onglet, setOnglet] = useState<(typeof onglets)[number][0]>('accueil')
  const [seanceId, setSeanceId] = useState<number | null>(null)
  const profil = useLiveQuery(async () => (await db.profil.get(1)) ?? null, [])
  const seances = useLiveQuery(() => db.seances.toArray(), [])
  const series = useLiveQuery(() => db.series.toArray(), [])

  const cardio = useLiveQuery(() => db.cardio.toArray(), [])
  // fermée en plein repos : on revient directement dans la séance
  const reouverte = useRef(false)
  useEffect(() => {
    if (!seances || reouverte.current) return
    reouverte.current = true
    const s = seances.find(x => x.statut === 'en-cours' && (x.reposFin ?? 0) > Date.now() - 10 * 60000)
    if (s) setSeanceId(s.id!)
  }, [seances])

  if (profil === undefined || !seances || !series || !cardio) return null
  if (!profil?.feuVert) return <Questionnaire />
  if (seanceId !== null) return <Seance id={seanceId} profil={profil} quitter={() => { window.scrollTo(0, 0); setSeanceId(null) }} />

  return (
    <>
      {onglet === 'accueil' && <Accueil donnees={{ seances, series, profil }} cardio={cardio} ouvrir={setSeanceId} />}
      {onglet === 'progres' && <Progres donnees={{ seances, series, profil }} cardio={cardio} />}
      {onglet === 'calendrier' && <Calendrier donnees={{ seances, series, profil }} />}
      {onglet === 'exercices' && <Bibliotheque profil={profil} />}
      {onglet === 'reglages' && <Reglages profil={profil} />}
      <MiseAJour />
      <nav>
        {onglets.map(([k, t]) => <button key={k} aria-current={onglet === k ? 'page' : undefined} onClick={() => { window.scrollTo(0, 0); setOnglet(k) }}><Icone nom={k} />{t}</button>)}
      </nav>
    </>
  )
}
