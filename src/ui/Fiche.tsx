import type { Exercice } from '../lib/types'
import Illustration from './Illustration'
import Texte from './Texte'

export default function Fiche({ exercice: e, video, onVideo }: { exercice: Exercice; video?: string; onVideo?: (url: string) => void }) {
  return (
    <div className="fiche">
      <Illustration exercice={e} />
      {e.securite && (
        <section className="securite">
          <h3>Vérifie l'élastique</h3>
          <ul>{e.securite.map(x => <li key={x}>{x}</li>)}</ul>
        </section>
      )}
      <h3>Position de départ</h3>
      <p><Texte>{e.depart}</Texte></p>
      <h3>Mouvement et respiration</h3>
      <ol>{e.etapes.map(x => <li key={x}><Texte>{x}</Texte></li>)}</ol>
      <h3>Tu dois sentir</h3>
      <p><Texte>{e.sentir}</Texte></p>
      <h3>Erreurs fréquentes</h3>
      <ul>{e.erreurs.map(([err, fix]) => <li key={err}><b>{err}.</b> <Texte>{fix}</Texte></li>)}</ul>
      <h3>Variantes</h3>
      <p><b>Plus facile :</b> <Texte>{e.facile}</Texte></p>
      <p><b>Plus difficile :</b> <Texte>{e.difficile}</Texte></p>
      {video?.startsWith('https://') && <p><a href={video} target="_blank" rel="noreferrer">Voir ma vidéo validée</a></p>}
      {onVideo && (
        <label>Lien vidéo (que tu as vérifié)
          <input type="url" inputMode="url" placeholder="https://" defaultValue={video ?? ''} onBlur={ev => onVideo(ev.target.value.trim())} />
        </label>
      )}
    </div>
  )
}
