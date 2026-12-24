import { useState, type ReactNode } from 'react'
import glossaire from '../data/glossaire.json'

const termes = Object.keys(glossaire).sort((a, b) => b.length - a.length)
const motif = new RegExp(`(?<![\\p{L}])(${termes.join('|')})(?![\\p{L}])`, 'giu')

/** Texte dont les termes techniques s'ouvrent au toucher. */
export default function Texte({ children }: { children: string }): ReactNode {
  const [ouvert, setOuvert] = useState<string | null>(null)
  const morceaux = children.split(motif)
  return (
    <>
      {morceaux.map((m, i) =>
        i % 2 ? (
          <button type="button" key={i} className="terme" aria-expanded={ouvert === m.toLowerCase()}
            onClick={() => setOuvert(ouvert === m.toLowerCase() ? null : m.toLowerCase())}>{m}</button>
        ) : m,
      )}
      {ouvert && (
        <span className="definition" role="note">
          <b>{ouvert}</b> : {(glossaire as Record<string, string>)[ouvert]}
        </span>
      )}
    </>
  )
}
