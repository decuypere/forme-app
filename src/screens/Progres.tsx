import { db } from '../lib/db'
import { exo, jourISO } from '../lib/programme'
import { criteresSwing, kettlebellUtile, type Donnees } from '../lib/progression'
import Suivi from './Suivi'
import type { Cardio } from '../lib/types'
import regles from '../data/regles.json'

export default function Progres({ donnees, cardio }: { donnees: Donnees; cardio: Cardio[] }) {
  const swing = criteresSwing(donnees, jourISO(new Date()))
  const lourde = kettlebellUtile(donnees)
  const c = regles.kettlebellLourde
  return (
    <main>
      <h1>Progrès</h1>
      <Suivi donnees={donnees} cardio={cardio} />
      <h2>Swing : {swing.debloque ? 'débloqué' : 'verrouillé'}</h2>
      <ul className="critere">{swing.criteres.map(x => <li key={x.texte}>{x.ok ? '✅' : '⬜'} {x.texte}</li>)}</ul>
      <p className="note">Il apparaît dans les séances à partir de la semaine 11, une fois tout validé.</p>
      <fieldset>
        <legend>Filme-toi au soulevé de terre, de côté. Coche la case seulement si tout est vrai :</legend>
        <ul>{regles.swing.autoEvaluation.map(x => <li key={x}>{x}</li>)}</ul>
        <label className="case">
          <input type="checkbox" checked={!!donnees.profil?.swingAtteste} onChange={e => void db.profil.update(1, { swingAtteste: e.target.checked })} />
          J'ai vérifié ma vidéo
        </label>
      </fieldset>
      <h2>Kettlebell plus lourde</h2>
      {lourde.length ? (
        <ul>{lourde.map(x => <li key={x.exercice}><b>{exo(x.exercice).nom} :</b> une {x.vers} kg devient utile, tu domines la {x.kg} kg.</li>)}</ul>
      ) : <p>Pas encore utile.</p>}
      <p className="note">Critère : sur un même exercice, {c.seances} séances de suite en haut de la fourchette avec {c.reserveMin} en réserve ou plus, malgré la pause et la descente lente, sans douleur.</p>
    </main>
  )
}
