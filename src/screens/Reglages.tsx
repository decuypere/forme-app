import { useState } from 'react'
import { db, exporter, importer } from '../lib/db'
import { jourISO, longueurMaxCm } from '../lib/programme'
import elastiques from '../data/elastiques.json'

export default function Reglages({ kettlebells }: { kettlebells: number[] }) {
  const [message, setMessage] = useState('')

  async function sauver() {
    const nom = `forme-${jourISO(new Date())}.json`
    const fichier = new File([await exporter()], nom, { type: 'application/json' })
    // sur iPhone, la feuille de partage permet « Enregistrer dans Fichiers »
    if (navigator.canShare?.({ files: [fichier] })) {
      await navigator.share({ files: [fichier] }).catch(() => {})
      return
    }
    const a = document.createElement('a')
    a.href = URL.createObjectURL(fichier)
    a.download = nom
    a.click()
    URL.revokeObjectURL(a.href)
  }

  async function charger(f?: File) {
    if (!f || !confirm('Remplacer toutes les données actuelles par ce fichier ?')) return
    try { await importer(await f.text()); setMessage('Sauvegarde restaurée.') }
    catch (e) { setMessage(e instanceof SyntaxError ? 'Ce fichier est illisible.' : (e as Error).message) }
  }

  return (
    <main>
      <h1>Réglages</h1>
      <h2>Mes données</h2>
      <p>Elles restent sur ce téléphone. Exporte-les de temps en temps.</p>
      <button className="principal" onClick={sauver}>Exporter</button>
      <label>Importer une sauvegarde<input type="file" accept="application/json,.json" onChange={e => { void charger(e.target.files?.[0]); e.target.value = '' }} /></label>
      {message && <p role="status">{message}</p>}
      <h2>Élastiques (boucles de {elastiques.tourCompletCm} cm de tour)</h2>
      <ul>{elastiques.bandes.map(b => <li key={b.id}>{b.nom} : {b.livres} ({b.kg})</li>)}</ul>
      <p>Étirement maximal : {longueurMaxCm(1)} cm en simple, {longueurMaxCm(2)} cm en doublé. {elastiques.note}</p>
      <h2>Kettlebells que tu possèdes</h2>
      <div className="choix">
        {[8, 12, 16].map(n => (
          <button key={n} aria-pressed={kettlebells.includes(n)} disabled={n === 8}
            onClick={() => void db.profil.update(1, { kettlebells: kettlebells.includes(n) ? kettlebells.filter(x => x !== n) : [...kettlebells, n].sort((a, b) => a - b) })}>{n} kg</button>
        ))}
      </div>
      <p className="note">L'application fonctionne avec la seule 8 kg.</p>
      <h2>Jours d'entraînement</h2>
      <p>Lundi, mercredi, vendredi.</p>
    </main>
  )
}
