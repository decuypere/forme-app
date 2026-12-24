import { useState } from 'react'
import { db } from '../lib/db'
import { exo, jourISO } from '../lib/programme'
import { semaineProgramme, type Donnees } from '../lib/progression'
import { cardioSemaines, court, historiqueExercice, objectifCardio, regularite } from '../lib/suivi'
import elastiques from '../data/elastiques.json'
import Graphe from '../ui/Graphe'
import type { Cardio, Intensite } from '../lib/types'

const intensites: [Intensite, string, string][] = [
  ['tranquille', 'Tranquille', 'tu peux chanter'],
  ['moderee', 'Modérée', 'tu parles, sans chanter'],
  ['soutenue', 'Soutenue', 'quelques mots seulement'],
]
const ressentis = ['Très facile', 'Facile', 'Juste bien', 'Dure', 'Trop dure']

export function SaisieMarche() {
  const aujourdhui = jourISO(new Date())
  const [minutes, setMinutes] = useState(30)
  const [intensite, setIntensite] = useState<Intensite | null>(null)
  const [date, setDate] = useState(aujourdhui)
  return (
    <>
      <div className="compteur">
        <span>Durée</span>
        <div>
          <button aria-label="Durée : moins" onClick={() => setMinutes(Math.max(5, minutes - 5))}>−</button>
          <output>{minutes} min</output>
          <button aria-label="Durée : plus" onClick={() => setMinutes(Math.min(240, minutes + 5))}>+</button>
        </div>
      </div>
      <div className="choix">
        {intensites.map(([k, t, aide]) => <button key={k} aria-pressed={intensite === k} onClick={() => setIntensite(k)}>{t}<small>{aide}</small></button>)}
      </div>
      <label>Jour<input type="date" value={date} max={aujourdhui} onChange={e => setDate(e.target.value)} /></label>
      <button className="principal" disabled={!intensite || !date} onClick={() => { void db.cardio.add({ date, minutes, intensite: intensite! }); setIntensite(null) }}>Ajouter ma marche</button>
    </>
  )
}

function Marche({ donnees, cardio }: { donnees: Donnees; cardio: Cardio[] }) {
  const aujourdhui = jourISO(new Date())
  const objectif = objectifCardio(semaineProgramme(donnees, aujourdhui).semaine)
  const semaines = cardioSemaines(cardio, aujourdhui)
  const actuelle = semaines.at(-1)!
  return (
    <>
      <h2>Marche et cardio</h2>
      <p><b>{actuelle.moderees} / {objectif} min</b> modérées cette semaine{actuelle.tranquilles ? `, plus ${actuelle.tranquilles} min tranquilles` : ''}.</p>
      <p className="raison">L'objectif monte de 10 min par semaine jusqu'à 150 min, le minimum conseillé par l'OMS.</p>
      <SaisieMarche />
      <Graphe titre="Minutes modérées par semaine" type="barres" repere={objectif}
        points={semaines.map(s => ({ etiquette: court(s.lundi), valeur: s.moderees, detail: `Semaine du ${court(s.lundi)} : ${s.moderees} min modérées` }))} />
      {cardio.length > 0 && (
        <details>
          <summary>Dernières saisies</summary>
          <ul className="cardio-liste">
            {[...cardio].sort((a, b) => b.date.localeCompare(a.date) || b.id! - a.id!).slice(0, 7).map(c => (
              <li key={c.id}><span>{court(c.date)} · {c.minutes} min · {intensites.find(i => i[0] === c.intensite)![1]}</span>
                <button onClick={() => { if (confirm('Supprimer cette saisie ?')) void db.cardio.delete(c.id!) }}>Supprimer</button></li>
            ))}
          </ul>
        </details>
      )}
    </>
  )
}

function Exercice({ donnees }: { donnees: Donnees }) {
  const ids = [...new Set(donnees.series.map(s => s.exercice))].sort((a, b) => exo(a).nom.localeCompare(exo(b).nom))
  const [choix, setChoix] = useState('')
  const id = ids.includes(choix) ? choix : ids[0]
  if (!id) return <><h2>Répétitions et résistance</h2><p>Termine une première série, elle apparaîtra ici.</p></>
  const e = exo(id)
  const unite = e.mesure === 'reps' ? 'répétitions' : 'secondes'
  const h = historiqueExercice(donnees, id).slice(-12)
  return (
    <>
      <h2>Répétitions et résistance</h2>
      <label>Exercice<select value={id} onChange={ev => setChoix(ev.target.value)}>{ids.map(i => <option key={i} value={i}>{exo(i).nom}</option>)}</select></label>
      <h3>Meilleure série ({unite})</h3>
      <Graphe key={id} titre={`Meilleure série, ${unite}`} type="courbe"
        points={h.map(p => ({ etiquette: court(p.date), valeur: p.meilleur, detail: `${court(p.date)} : ${p.meilleur} ${unite}, total ${p.total}, réserve moyenne ${p.reserve}` }))} />
      {e.materiel.includes('kettlebell') && (
        <><h3>Kettlebell (kg)</h3>
          <Graphe key={`kg-${id}`} titre="Charge en kg" type="barres" max={16}
            points={h.map(p => ({ etiquette: court(p.date), valeur: p.chargeKg ?? 8, detail: `${court(p.date)} : ${p.chargeKg ?? 8} kg` }))} /></>
      )}
      {e.materiel.includes('elastique') && (
        <><h3>Élastique</h3>
          <table>
            <thead><tr><th>Date</th><th>Boucle</th><th>Brins</th><th>Longueur</th></tr></thead>
            <tbody>{h.filter(p => p.elastique).reverse().map((p, n) => (
              <tr key={n}><td>{court(p.date)}</td><td>{elastiques.bandes.find(b => b.id === p.elastique!.id)?.nom}</td>
                <td>{p.elastique!.brins === 1 ? 'Simple' : 'Doublé'}</td><td>{p.elastique!.longueurCm} cm</td></tr>
            ))}</tbody>
          </table></>
      )}
    </>
  )
}

export default function Suivi({ donnees, cardio }: { donnees: Donnees; cardio: Cardio[] }) {
  const semaines = regularite(donnees, jourISO(new Date()))
  const notees = donnees.seances.filter(s => s.ressenti).sort((a, b) => a.date.localeCompare(b.date) || a.id! - b.id!).slice(-12)
  return (
    <>
      <h2>Régularité</h2>
      <p><b>{semaines.at(-1)!.seances} séance(s) sur 3</b> cette semaine.</p>
      <Graphe titre="Séances par semaine" type="barres" repere={3}
        points={semaines.map(s => ({ etiquette: court(s.lundi), valeur: s.seances, detail: `Semaine du ${court(s.lundi)} : ${s.seances} séance(s)` }))} />
      <Marche donnees={donnees} cardio={cardio} />
      <Exercice donnees={donnees} />
      <h2>Ressenti</h2>
      {notees.length ? (
        <><p className="note">De 1 (très facile) à 5 (trop dure).</p>
          <Graphe titre="Ressenti par séance" type="courbe" max={5}
            points={notees.map(s => ({ etiquette: court(s.date), valeur: s.ressenti!, detail: `${court(s.date)}, séance ${s.nom} : ${ressentis[s.ressenti! - 1]}` }))} /></>
      ) : <p>Il apparaîtra après ta première séance terminée.</p>}
    </>
  )
}
