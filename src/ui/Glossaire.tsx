import { useState } from 'react'
import glossaire from '../data/mouvements.json'
import { exercices } from '../lib/programme'
import type { Exercice } from '../lib/types'
import Illustration from './Illustration'

interface Entree { outil: string; zone: string; en: string; fr: string; depart: string; faire: string; cle: string; prudence?: string; fiche?: string; poses?: Exercice['poses']; douteuse?: string }
const entrees = glossaire as unknown as Entree[]
// le dessin propre au mouvement passe avant celui de la fiche (matériel différent)
const dessin = (x: Entree) => (x.poses ? { poses: x.poses, illustrationDouteuse: x.douteuse } : exercices.find(e => e.id === x.fiche)!)
const zones = ['Bas du corps', 'Poussée', 'Tirage', 'Tronc', 'Corps entier']
const outils = [['elastique', 'Élastique'], ['kettlebell', 'Kettlebell']] as const
const simple = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

export default function Glossaire({ ouvrir }: { ouvrir: (fiche: string) => void }) {
  const [outil, setOutil] = useState<string>('elastique')
  const [mot, setMot] = useState('')
  // une recherche porte sur les deux matériels
  const liste = entrees.filter(x => mot ? simple(`${x.fr} ${x.en}`).includes(simple(mot)) : x.outil === outil)
  return (
    <>
      <label>Chercher un mouvement (français ou anglais)
        <input type="search" value={mot} onChange={e => setMot(e.target.value)} />
      </label>
      {!mot && <div className="choix">{outils.map(([id, nom]) => <button key={id} aria-pressed={outil === id} onClick={() => setOutil(id)}>{nom}</button>)}</div>}
      {!mot && outil === 'kettlebell' && (
        <p className="video">
          <a href="https://www.womenshealthmag.com/uk/fitness/workouts/a708012/kettlebell-exercises/" target="_blank" rel="noreferrer">Voir des vidéos kettlebell</a>
          <small>Article de Women's Health (en anglais). Réseau nécessaire. En cas de différence, suis la fiche.</small>
        </p>
      )}
      {zones.map(zone => {
        const ici = liste.filter(x => x.zone === zone)
        return ici.length > 0 && (
          <section key={zone}>
            <h2>{zone}</h2>
            {ici.map(x => (
              <details className="section" key={x.outil + x.en}>
                <summary><span>{x.fr}<small lang="en">{x.en}{mot && ` · ${x.outil === 'elastique' ? 'Élastique' : 'Kettlebell'}`}</small></span></summary>
                {x.prudence && <p className="raison">{x.prudence}</p>}
                <Illustration exercice={dessin(x)} />
                <p><b>Départ :</b> {x.depart}</p>
                <p><b>Mouvement :</b> {x.faire}</p>
                <p><b>Point clé :</b> {x.cle}</p>
                {x.fiche && <button onClick={() => ouvrir(x.fiche!)}>Voir la fiche détaillée</button>}
              </details>
            ))}
          </section>
        )
      })}
      {!liste.length && <p>Aucun mouvement ne porte ce nom.</p>}
      <p className="note">Avec un élastique : vérifie toute la boucle avant, ne la lâche jamais sous tension et garde le visage hors de son trajet.</p>
      <p className="note">Non inclus, car il faut un point d'ancrage ou un bâton : face pull, tricep pushdown, chest fly, pull through, wood chop, rotation d'épaule, abduction et adduction, entre autres.</p>
    </>
  )
}
