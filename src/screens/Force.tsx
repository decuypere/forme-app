import { exo } from '../lib/programme'
import type { Donnees } from '../lib/progression'
import { avantMaintenant, type PointExercice } from '../lib/suivi'
import elastiques from '../data/elastiques.json'

function resistance(p: PointExercice) {
  if (p.elastique) return `${elastiques.bandes.find(b => b.id === p.elastique!.id)?.nom} ${p.elastique.brins === 1 ? 'simple' : 'doublé'}`
  return p.chargeKg ? `${p.chargeKg} kg` : ''
}

export default function Force({ donnees }: { donnees: Donnees }) {
  const lignes = avantMaintenant(donnees)
  const ligne = ({ exercice, avant, maintenant }: (typeof lignes)[number]) => {
    const [a, b] = [resistance(avant), resistance(maintenant)]
    return (
      <li key={exercice}>
        <span>{exo(exercice).nom}{b && <small>{a === b ? b : `${a} → ${b}`}</small>}</span>
        <b>{avant.meilleur} → {maintenant.meilleur}{exo(exercice).mesure === 'secondes' ? ' s' : ' rép.'}</b>
      </li>
    )
  }
  return (
    <section>
      <h2>Depuis le début</h2>
      {lignes.length ? (
        <>
          <p className="note">Meilleure série : la première fois, puis la dernière.</p>
          <ul className="force">{lignes.slice(0, 5).map(ligne)}</ul>
          {lignes.length > 5 && <details><summary>Les {lignes.length - 5} autres exercices</summary><ul className="force">{lignes.slice(5).map(ligne)}</ul></details>}
        </>
      ) : <p>Refais un exercice une deuxième fois : ta progression s'affichera ici.</p>}
    </section>
  )
}
