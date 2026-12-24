import { useState } from 'react'
import { db, exporter, importer } from '../lib/db'
import { jourISO, joursValides, longueurMaxCm, programme } from '../lib/programme'
import elastiques from '../data/elastiques.json'
import type { Profil } from '../lib/types'

const semaine = [[1, 'Lun'], [2, 'Mar'], [3, 'Mer'], [4, 'Jeu'], [5, 'Ven'], [6, 'Sam'], [0, 'Dim']] as const
const installee = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
const maj = (changement: Partial<Profil>) => void db.profil.update(1, changement)

export default function Reglages({ profil }: { profil: Profil }) {
  const [message, setMessage] = useState('')
  const [jours, setJours] = useState(profil.jours ?? programme.jours)
  const kettlebells = profil.kettlebells ?? [8]
  const bandes = profil.bandes ?? elastiques.bandes.map(b => b.id)

  function basculerJour(j: number) {
    const choix = jours.includes(j) ? jours.filter(x => x !== j) : [...jours, j]
    setJours(choix)
    if (joursValides(choix)) maj({ jours: choix })
  }

  async function sauver() {
    const nom = `forme-${jourISO(new Date())}.json`
    const fichier = new File([await exporter()], nom, { type: 'application/json' })
    // sur iPhone, la feuille de partage permet « Enregistrer dans Fichiers »
    if (navigator.canShare?.({ files: [fichier] })) {
      try { await navigator.share({ files: [fichier] }) } catch { return }
    } else {
      const a = document.createElement('a')
      a.href = URL.createObjectURL(fichier)
      a.download = nom
      a.click()
      URL.revokeObjectURL(a.href)
    }
    maj({ dernierExport: jourISO(new Date()) })
  }

  async function charger(f?: File) {
    if (!f || !confirm('Remplacer toutes les données actuelles par ce fichier ?')) return
    try { await importer(await f.text()); setMessage('Sauvegarde restaurée.') }
    catch (e) { setMessage(e instanceof SyntaxError ? 'Ce fichier est illisible.' : (e as Error).message) }
  }

  return (
    <main>
      <h1>Réglages</h1>
      {!installee() && <p className="raison">Sur iPhone, installe l'appli : dans Safari, Partager puis « Sur l'écran d'accueil ». Saisis ensuite tes données dans l'appli installée.</p>}

      <h2>Mes données</h2>
      <p>Elles restent sur ce téléphone. {profil.dernierExport ? `Dernière sauvegarde : ${profil.dernierExport.split('-').reverse().join('/')}.` : 'Aucune sauvegarde pour le moment.'}</p>
      <button className="principal" onClick={sauver}>Exporter</button>
      <label>Importer une sauvegarde<input type="file" accept="application/json,.json" onChange={e => { void charger(e.target.files?.[0]); e.target.value = '' }} /></label>
      {message && <p role="status">{message}</p>}

      <h2>Jours d'entraînement</h2>
      <div className="choix jours">{semaine.map(([j, t]) => <button key={j} aria-pressed={jours.includes(j)} onClick={() => basculerJour(j)}>{t}</button>)}</div>
      <p className="note" role="status">{joursValides(jours) ? 'Enregistré.' : 'Choisis 3 jours, jamais deux de suite. Rien ne change tant que ce n\'est pas le cas.'}</p>

      <h2>Kettlebells que tu possèdes</h2>
      <div className="choix">
        {[8, 12, 16].map(n => (
          <button key={n} aria-pressed={kettlebells.includes(n)} disabled={n === 8}
            onClick={() => maj({ kettlebells: kettlebells.includes(n) ? kettlebells.filter(x => x !== n) : [...kettlebells, n].sort((a, b) => a - b) })}>{n} kg</button>
        ))}
      </div>

      <h2>Élastiques (boucles de {elastiques.tourCompletCm} cm de tour)</h2>
      {elastiques.bandes.map(b => (
        <div key={b.id} className="bande-reglage">
          <label className="case">
            <input type="checkbox" checked={bandes.includes(b.id)} disabled={bandes.length === 1 && bandes.includes(b.id)}
              onChange={e => maj({ bandes: e.target.checked ? [...bandes, b.id] : bandes.filter(x => x !== b.id) })} />
            {b.nom} : {b.livres} ({b.kg})
          </label>
          <label>Couleur<input defaultValue={profil.couleurs[b.id] ?? ''} onBlur={e => maj({ couleurs: { ...profil.couleurs, [b.id]: e.target.value.trim() } })} /></label>
        </div>
      ))}
      <label>Étirement maximal du fabricant, en cm (si tu le trouves)
        <input type="number" inputMode="numeric" min="110" max="400" defaultValue={profil.etirementMaxCm ?? ''}
          onBlur={e => { const n = Number(e.target.value); maj({ etirementMaxCm: n >= 110 ? n : undefined }) }} />
      </label>
      <p>Limite appliquée : {longueurMaxCm(1, profil.etirementMaxCm)} cm en simple, {longueurMaxCm(2, profil.etirementMaxCm)} cm en doublé. La limite prudente du coach (2 fois la longueur au repos) n'est jamais dépassée.</p>

      <h2>D'où viennent les conseils</h2>
      <p><b>OMS :</b> 150 à 300 min d'activité modérée par semaine et renforcement au moins 2 jours.</p>
      <p><b>ACSM 2026</b> (d'après des résumés) : grands groupes au moins 2 fois par semaine, élastiques et poids du corps valables, échec musculaire non nécessaire.</p>
      <p><b>Choix du coach :</b> phases, semaines allégées, seuils de progression et de reprise, blocage de phase, swing, kettlebell plus lourde, limite d'élastique.</p>
      <p className="note">Cette application ne remplace pas un avis médical. Douleur à la poitrine qui dure : appelle le 15 ou le 112.</p>
    </main>
  )
}
