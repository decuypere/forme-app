import type { Exercice, Pose, Point } from '../lib/types'

const trait = (...pts: (Point | undefined)[]) => pts.filter(Boolean).map(p => p!.join(',')).join(' ')

function Figure({ pose, poses, titre }: { pose: Pose; poses: Exercice['poses']; titre: string }) {
  const { s, p, h } = pose
  return (
    <figure>
      <svg viewBox="0 0 100 100" role="img" aria-label={titre}>
        <line className="sol" x1="2" y1="93" x2="98" y2="93" />
        {poses.tapis && <rect className="tapis" x="4" y="90.5" width="92" height="2.5" />}
        {poses.mur && <line className="sol" x1={poses.mur} y1="8" x2={poses.mur} y2="93" />}
        {/* membres du côté éloigné, plus clairs ; absents = superposés au côté proche */}
        <g className="loin">
          {pose.k2 && <polyline points={trait(p, pose.k2, pose.f2)} />}
          {pose.e2 && <polyline points={trait(s, pose.e2, pose.m2)} />}
        </g>
        <polyline className="tronc" points={trait(s, p)} />
        <polyline points={trait(p, pose.k1, pose.f1)} />
        <polyline points={trait(s, pose.e1, pose.m1)} />
        <circle className="tete" cx={h[0]} cy={h[1]} r="6" />
        {pose.bande && <polyline className="bande" points={trait(...pose.bande)} />}
        {pose.kb && (
          <g className="kb">
            <path d={`M${pose.kb[0] - 3} ${pose.kb[1] - 3}a3 3.5 0 0 1 6 0`} />
            <circle cx={pose.kb[0]} cy={pose.kb[1]} r="4.5" />
          </g>
        )}
      </svg>
      <figcaption>{titre}</figcaption>
    </figure>
  )
}

export default function Illustration({ exercice }: { exercice: Exercice }) {
  const { poses } = exercice
  return (
    <div className="illustrations">
      <Figure pose={poses.debut} poses={poses} titre="Début" />
      <Figure pose={poses.fin} poses={poses} titre="Fin" />
      <p className="note">{poses.face ? 'Vue de face.' : 'Vue de côté.'} Schéma simplifié.</p>
      {exercice.illustrationDouteuse && <p className="definition">Illustration pas assez claire. {exercice.illustrationDouteuse}</p>}
    </div>
  )
}
