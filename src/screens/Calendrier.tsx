import { jourISO, programme } from '../lib/programme'
import type { Donnees } from '../lib/progression'
import { calendrier, court, joursDeLaSemaine, type SemaineCalendrier } from '../lib/suivi'
import { pluriel } from '../ui/texte-outils'

const lettres = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim']
const etats = { fait: 'fait', prevu: 'prévu', manque: 'non fait', repos: 'repos' }

function quand(s: SemaineCalendrier) {
  if (s.premier) return s.premier === s.dernier ? `Séance du ${court(s.premier)}` : `Séances du ${court(s.premier)} au ${court(s.dernier!)}`
  return s.lundi ? `Prévue semaine du ${court(s.lundi)}` : 'Pas de séance notée'
}

export default function Calendrier({ donnees }: { donnees: Donnees }) {
  const aujourdhui = jourISO(new Date())
  const semaines = calendrier(donnees, aujourdhui)
  const courante = semaines.find(s => s.courante)!
  return (
    <main>
      <h1>Calendrier</h1>
      <h2>Cette semaine</h2>
      <ol className="jours-semaine">
        {joursDeLaSemaine(donnees, aujourdhui).map((j, i) => (
          <li key={j.date} className={`jour-${j.etat}${j.aujourdhui ? ' aujourdhui' : ''}`}>
            <span>{lettres[i]}</span><b>{j.date.slice(8)}</b><small>{etats[j.etat]}</small>
          </li>
        ))}
      </ol>
      <h2>Les 26 semaines</h2>
      <p className="note">Les dates à venir glissent si tu t'arrêtes ou si une phase est refaite.</p>
      {programme.phases.map(p => (
        <details className="section" key={p.id} open={p.id === courante.phase}>
          <summary><span>Phase {p.id} · {p.nom}</span><small>semaines {p.semaines[0]} à {p.semaines[1]}</small></summary>
          <p className="note">{p.series} séries · {p.reserve} répétitions en réserve</p>
          <ul className="semaines">
            {semaines.filter(s => s.phase === p.id).map(s => (
              <li key={s.semaine} aria-current={s.courante ? 'step' : undefined}>
                <span>Semaine {s.semaine}{s.courante ? ' · en cours' : ''}<small>{quand(s)}{s.allegee ? ' · allégée' : ''}</small></span>
                <span className="points" role="img" aria-label={pluriel(s.seances, 'séance')}>
                  {Array.from({ length: Math.max(3, s.seances) }, (_, i) => <i key={i} className={i < s.seances ? 'plein' : ''} />)}
                </span>
              </li>
            ))}
          </ul>
        </details>
      ))}
    </main>
  )
}
