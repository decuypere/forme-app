import { jourISO, programme } from '../lib/programme'
import type { Donnees } from '../lib/progression'
import { calendrier, court } from '../lib/suivi'

export default function Calendrier({ donnees }: { donnees: Donnees }) {
  const semaines = calendrier(donnees, jourISO(new Date()))
  return (
    <main>
      <h1>Calendrier</h1>
      <p className="note">26 semaines. Les dates à venir sont prévues : elles glissent si tu t'arrêtes ou si une phase est refaite.</p>
      {programme.phases.map(p => (
        <section key={p.id}>
          <h2>Phase {p.id} · {p.nom}</h2>
          <p className="note">Semaines {p.semaines[0]} à {p.semaines[1]} · {p.series} séries · {p.reserve} répétitions en réserve</p>
          <ul className="semaines">
            {semaines.filter(s => s.phase === p.id).map(s => (
              <li key={s.semaine} aria-current={s.courante ? 'step' : undefined}>
                <span>Semaine {s.semaine}{s.courante ? ' · en cours' : ''}<small>{s.lundi ? `Semaine du ${court(s.lundi)}` : 'Pas de séance notée'}{s.allegee ? ' · allégée' : ''}</small></span>
                <span>{s.seances ? `${s.seances} séance(s)` : ''}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </main>
  )
}
