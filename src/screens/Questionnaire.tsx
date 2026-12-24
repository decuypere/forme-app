import { useState } from 'react'
import { db } from '../lib/db'
import { lundiDeDepart } from '../lib/programme'

const questions = [
  ['poitrine', "As-tu une douleur ou une gêne à la poitrine, au repos ou à l'effort ?"],
  ['malaise', 'As-tu des malaises, des vertiges ou des pertes de connaissance ?'],
  ['coeur', "As-tu un problème cardiaque connu ou de l'hypertension ?"],
  ['blessure', 'As-tu une blessure récente ?'],
]

const aInstaller = () => /iPhone|iPad|iPod/.test(navigator.userAgent)
  && !window.matchMedia('(display-mode: standalone)').matches && !(navigator as { standalone?: boolean }).standalone

export default function Questionnaire() {
  const [installer, setInstaller] = useState(aInstaller)
  const [age, setAge] = useState('')
  const [rep, setRep] = useState<Record<string, boolean>>({})
  const [avis, setAvis] = useState(false)
  const alertes = questions.filter(([k]) => rep[k]).map(([k]) => k)
  const complet = Number(age) >= 18 && Number(age) < 100 && questions.every(([k]) => k in rep)
  const feuVert = alertes.length === 0 || avis

  if (installer) return (
    <main>
      <h1>Installe d'abord l'appli</h1>
      <ol>
        <li>Touche <b>Partager</b>, en bas de Safari.</li>
        <li>Choisis <b>Sur l'écran d'accueil</b>.</li>
        <li>Ouvre <b>Forme</b> depuis son icône.</li>
      </ol>
      <p>Sur iPhone, Safari et l'appli installée gardent des données séparées. En installant maintenant, tu ne perds rien.</p>
      <button className="secondaire" onClick={() => setInstaller(false)}>Continuer dans Safari quand même</button>
    </main>
  )

  return (
    <main>
      <h1>Avant de commencer</h1>
      <p>4 questions de santé. Les réponses restent sur ce téléphone.</p>
      <label>Ton âge<input type="number" inputMode="numeric" value={age} onChange={e => setAge(e.target.value)} /></label>
      {questions.map(([k, q]) => (
        <fieldset key={k}>
          <legend>{q}</legend>
          <div className="choix">
            {[true, false].map(v => (
              <button type="button" key={String(v)} aria-pressed={rep[k] === v} onClick={() => setRep({ ...rep, [k]: v })}>{v ? 'Oui' : 'Non'}</button>
            ))}
          </div>
        </fieldset>
      ))}
      {complet && alertes.length > 0 && (
        <section className="securite">
          <h2>Vois un médecin avant de commencer</h2>
          <p>Au moins une de tes réponses demande un avis médical. Douleur à la poitrine qui dure : appelle le 15 ou le 112.</p>
          <label className="case"><input type="checkbox" checked={avis} onChange={e => setAvis(e.target.checked)} /> Un médecin m'a donné son accord</label>
        </section>
      )}
      <button className="principal" disabled={!complet || !feuVert}
        onClick={() => db.profil.put({ id: 1, age: Number(age), alertes, feuVert, debut: lundiDeDepart(new Date()), videos: {}, couleurs: {} })}>
        {complet && feuVert ? 'Continuer' : 'Réponds à tout pour continuer'}
      </button>
    </main>
  )
}
