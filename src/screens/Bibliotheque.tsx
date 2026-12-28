import { useState } from 'react'
import { db } from '../lib/db'
import { exercices } from '../lib/programme'
import Fiche from '../ui/Fiche'
import Glossaire from '../ui/Glossaire'
import type { Profil } from '../lib/types'

const materiels: Record<string, string> = { kettlebell: 'Kettlebell', elastique: 'Élastique', 'poids-du-corps': 'Poids du corps', tapis: 'Tapis' }
const mouvements: Record<string, string> = { squat: 'Squat', charniere: 'Charnière de hanche', poussee: 'Poussée', tirage: 'Tirage', fente: 'Fente', gainage: 'Gainage', porte: 'Portés' }

export default function Bibliotheque({ profil }: { profil: Profil }) {
  const [mat, setMat] = useState('')
  const [mouv, setMouv] = useState('')
  const [choisi, setChoisi] = useState<string | null>(null)
  const [vue, setVue] = useState<'fiches' | 'glossaire'>('fiches')
  const ouvrir = (id: string) => { window.scrollTo(0, 0); setChoisi(id) }
  const e = exercices.find(x => x.id === choisi)

  if (e) return (
    <main>
      <button onClick={() => setChoisi(null)}>Retour à la liste</button>
      <h1>{e.nom}</h1>
      {e.verrou && <p className="raison">{e.verrou}</p>}
      <Fiche exercice={e} video={profil.videos[e.id]} onVideo={url => void db.profil.update(1, { videos: { ...profil.videos, [e.id]: url } })} />
    </main>
  )

  const liste = exercices.filter(x => (!mat || x.materiel.includes(mat)) && (!mouv || x.mouvement === mouv))
  return (
    <main>
      <h1>Exercices</h1>
      <div className="choix">
        <button aria-pressed={vue === 'fiches'} onClick={() => setVue('fiches')}>Mon programme</button>
        <button aria-pressed={vue === 'glossaire'} onClick={() => setVue('glossaire')}>Glossaire</button>
      </div>
      {vue === 'glossaire' ? <Glossaire ouvrir={ouvrir} /> : <>
      <label>Matériel
        <select value={mat} onChange={ev => setMat(ev.target.value)}>
          <option value="">Tout</option>{Object.entries(materiels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </label>
      <label>Mouvement
        <select value={mouv} onChange={ev => setMouv(ev.target.value)}>
          <option value="">Tous</option>{Object.entries(mouvements).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </label>
      <ul className="liste">
        {liste.map(x => <li key={x.id}><button onClick={() => ouvrir(x.id)}><span>{x.nom}</span><small>{mouvements[x.mouvement]}</small></button></li>)}
      </ul>
      {!liste.length && <p>Aucun exercice avec ces deux filtres. Remets un filtre sur « Tout ».</p>}
      </>}
    </main>
  )
}
