import elastiques from '../data/elastiques.json'

const couleurs = elastiques.couleurs as Record<string, string>
export const Pastille = ({ nom }: { nom?: string }) => (nom && couleurs[nom] ? <i className="pastille" style={{ background: couleurs[nom] }} aria-hidden="true" /> : null)

export default function ChoixCouleur({ label, valeur, changer }: { label: string; valeur?: string; changer: (c: string) => void }) {
  return (
    <fieldset>
      <legend>{label}</legend>
      <div className="couleurs">
        {Object.keys(couleurs).map(c => <button type="button" key={c} aria-pressed={valeur === c} onClick={() => changer(c)}><Pastille nom={c} />{c}</button>)}
      </div>
    </fieldset>
  )
}
