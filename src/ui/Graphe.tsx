import { useState } from 'react'

export interface Point { etiquette: string; valeur: number; detail: string }

/** Une seule série par graphe. Toucher une colonne affiche sa valeur ; le tableau reprend tout. */
export default function Graphe({ titre, points, type, repere, max }:
  { titre: string; points: Point[]; type: 'barres' | 'courbe'; repere?: number; max?: number }) {
  const [choisi, setChoisi] = useState<number | null>(null)
  if (!points.length) return null
  const haut = Math.max(max ?? 0, repere ?? 0, ...points.map(p => p.valeur), 1)
  const [L, H, g, b] = [340, 150, 30, 20]
  const pas = (L - g) / points.length
  const x = (i: number) => g + pas * (i + 0.5)
  const y = (v: number) => 8 + (H - b - 8) * (1 - v / haut)
  const i = choisi ?? points.length - 1
  const tous = Math.ceil(points.length / 6)
  return (
    <div className="graphe">
      <svg viewBox={`0 0 ${L} ${H}`} role="img" aria-label={titre}>
        {[0, haut].map(v => (
          <g key={v}><line className="grille" x1={g} x2={L} y1={y(v)} y2={y(v)} /><text x={g - 4} y={y(v) + 4} textAnchor="end">{Math.round(v)}</text></g>
        ))}
        <rect className="choisi" x={g + pas * i} y="4" width={pas} height={H - b - 4} />
        {type === 'barres'
          ? points.map((p, n) => {
              const w = Math.min(24, pas - 6), h = y(0) - y(p.valeur), r = Math.min(4, h)
              return <path key={n} className="barre" d={`M${x(n) - w / 2} ${y(0)}v${-(h - r)}q0 ${-r} ${r} ${-r}h${w - 2 * r}q${r} 0 ${r} ${r}v${h - r}Z`} />
            })
          : <>
              <polyline className="courbe" points={points.map((p, n) => `${x(n)},${y(p.valeur)}`).join(' ')} />
              {points.map((p, n) => <circle key={n} className="point" cx={x(n)} cy={y(p.valeur)} r="4.5" />)}
            </>}
        {repere !== undefined && <line className="repere" x1={g} x2={L} y1={y(repere)} y2={y(repere)} />}
        {points.map((p, n) => (n % tous === 0 ? <text key={n} x={x(n)} y={H - 5} textAnchor="middle">{p.etiquette}</text> : null))}
        {points.map((_, n) => <rect key={n} className="zone" x={g + pas * n} y="0" width={pas} height={H} onClick={() => setChoisi(n)} />)}
      </svg>
      <p aria-live="polite">{points[i].detail}</p>
      <details>
        <summary>Voir le tableau</summary>
        <table><tbody>{points.map((p, n) => <tr key={n}><td>{p.detail}</td></tr>)}</tbody></table>
      </details>
    </div>
  )
}
