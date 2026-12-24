import { useState } from 'react'
import { db } from './lib/db'
import { useLiveQuery } from './ui/useLive'
import Accueil from './screens/Accueil'
import Seance from './screens/Seance'
import Bibliotheque from './screens/Bibliotheque'
import Reglages from './screens/Reglages'
import Questionnaire from './screens/Questionnaire'

const onglets = [['accueil', 'Accueil'], ['exercices', 'Exercices'], ['reglages', 'Réglages']] as const

export default function App() {
  const [onglet, setOnglet] = useState<(typeof onglets)[number][0]>('accueil')
  const [seanceId, setSeanceId] = useState<number | null>(null)
  const profil = useLiveQuery(async () => (await db.profil.get(1)) ?? null, [])
  const seances = useLiveQuery(() => db.seances.toArray(), [])

  if (profil === undefined || !seances) return null
  if (!profil?.feuVert) return <Questionnaire />
  if (seanceId !== null) return <Seance id={seanceId} quitter={() => { window.scrollTo(0, 0); setSeanceId(null) }} />

  return (
    <>
      {onglet === 'accueil' && <Accueil profil={profil} seances={seances} ouvrir={setSeanceId} />}
      {onglet === 'exercices' && <Bibliotheque profil={profil} />}
      {onglet === 'reglages' && <Reglages />}
      <nav>
        {onglets.map(([k, t]) => <button key={k} aria-current={onglet === k ? 'page' : undefined} onClick={() => { window.scrollTo(0, 0); setOnglet(k) }}>{t}</button>)}
      </nav>
    </>
  )
}
