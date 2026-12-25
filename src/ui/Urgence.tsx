import { useState } from 'react'
import { db } from '../lib/db'
import { court } from '../lib/suivi'

export default function Urgence({ date }: { date: string }) {
  const [avis, setAvis] = useState(false)
  return (
    <main>
      <h1>Séances bloquées</h1>
      <div className="securite">
        <h2>Le {court(date)}, tu as signalé une douleur à la poitrine ou un malaise</h2>
        <p>Si cela dure ou revient, appelle tout de suite.</p>
        <div className="choix"><a className="appel" href="tel:15">Appeler le 15</a><a className="appel" href="tel:112">Appeler le 112</a></div>
      </div>
      <p>Vois un médecin avant de reprendre, même si tu te sens mieux.</p>
      <label className="case"><input type="checkbox" checked={avis} onChange={e => setAvis(e.target.checked)} />Un médecin m'a donné son accord pour reprendre.</label>
      <button className="principal" disabled={!avis} onClick={() => void db.profil.update(1, { blocage: undefined })}>{avis ? 'Débloquer les séances' : "Coche l'accord médical pour débloquer"}</button>
    </main>
  )
}
