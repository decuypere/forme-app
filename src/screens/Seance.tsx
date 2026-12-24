import { useState } from 'react'
import { useLiveQuery } from '../ui/useLive'
import { db } from '../lib/db'
import { exo, longueurMaxCm, phaseDe, programme, variantePlusFacile, jourISO } from '../lib/programme'
import { planSeance, recommander, sansSeance, type Donnees, type Recommandation } from '../lib/progression'
import elastiques from '../data/elastiques.json'
import Fiche from '../ui/Fiche'
import Texte from '../ui/Texte'
import { mmss, useEcranAllume, useRebours } from '../ui/outils'
import type { Elastique, Etape, Profil, Seance as TSeance, Serie } from '../lib/types'

type Pas = { genre: 'echauffement' | 'calme'; titre: string; liste: Etape[] } | { genre: 'exercice'; ligne: Recommandation; origine: string }

export function pasDeSeance(s: TSeance, d: Donnees): Pas[] {
  // les recommandations sont figées sur l'historique d'avant cette séance
  const avant = sansSeance(d, s.id)
  const lignes = planSeance(s.semaine, s.nom, avant, s.date, s.allegee)
  return [
    { genre: 'echauffement', titre: 'Échauffement', liste: programme.echauffement },
    ...lignes.filter(l => !s.ignores.includes(l.origine)).map((l): Pas => {
      const remplace = s.remplacements[l.origine]
      if (!remplace) return { genre: 'exercice', origine: l.origine, ligne: l }
      const r = recommander({ exercice: remplace, series: l.series, cible: l.cible, mesure: l.mesure }, s.semaine, avant, s.date)
      const e = exo(remplace)
      const [min, max] = r ? [r.min, r.max] : e.mesure === 'reps' ? [8, 10] : [20, 30]
      return { genre: 'exercice', origine: l.origine, ligne: { ...(r ?? l), exercice: remplace, origine: l.origine, mesure: e.mesure, min, max, cible: [min, max], objectif: min, consignes: [], raison: 'Variante plus facile, proposée à cause de la douleur signalée.' } }
    }),
    { genre: 'calme', titre: 'Retour au calme', liste: programme.retourAuCalme },
  ]
}

export default function Seance({ id, profil, quitter }: { id: number; profil: Profil; quitter: () => void }) {
  const allume = useEcranAllume()
  const seances = useLiveQuery(() => db.seances.toArray(), [])
  const toutes = useLiveQuery(() => db.series.toArray(), [])
  const seance = seances?.find(s => s.id === id)
  if (!seance || !toutes) return null
  const series = toutes.filter(s => s.seanceId === id)

  const pas = pasDeSeance(seance, { seances: seances!, series: toutes, profil })
  const i = Math.min(seance.etape, pas.length - 1)
  const p = pas[i]
  const aller = (n: number) => { window.scrollTo(0, 0); void db.seances.update(id, { etape: n }) }
  const terminer = async (statut: 'terminee' | 'abandonnee', ressenti?: number) => {
    await db.seances.update(id, { statut, ressenti, date: jourISO(new Date()) })
    quitter()
  }

  return (
    <main className="seance">
      <header>
        <button onClick={quitter}>Pause</button>
        <span>{i + 1} / {pas.length}{allume ? ' · écran allumé' : ''}</span>
        <button onClick={() => { if (confirm('Arrêter cette séance ? Les séries notées restent enregistrées.')) void terminer('abandonnee') }}>Arrêter</button>
      </header>
      <progress value={i + 1} max={pas.length} />
      {p.genre === 'exercice'
        ? <PasExercice key={`${i}-${p.ligne.exercice}`} seance={seance} ligne={p.ligne} origine={p.origine} profil={profil} series={series} suivant={() => aller(i + 1)} />
        : <PasListe key={p.genre} titre={p.titre} liste={p.liste} suivant={p.genre === 'echauffement' ? () => aller(i + 1) : undefined} fin={r => terminer('terminee', r)} />}
      {i > 0 && <button className="lien" onClick={() => aller(i - 1)}>Revenir à l'étape précédente</button>}
    </main>
  )
}

function PasListe({ titre, liste, suivant, fin }: { titre: string; liste: Etape[]; suivant?: () => void; fin: (ressenti: number) => void }) {
  const [chrono, setChrono] = useState<{ n: number; fin: number } | null>(null)
  const reste = useRebours(chrono?.fin ?? null)
  const [ressenti, setRessenti] = useState<number>()
  return (
    <>
      <h1>{titre}</h1>
      <ul className="etapes">
        {liste.map((e, n) => (
          <li key={e.nom}>
            <div><b>{e.nom}</b><p><Texte>{e.consigne}</Texte></p></div>
            <button onClick={() => setChrono({ n, fin: Date.now() + e.secondes * 1000 })}>
              {chrono?.n === n ? (reste ? mmss(reste) : 'Fait') : mmss(e.secondes)}
            </button>
          </li>
        ))}
      </ul>
      {suivant ? <button className="principal" onClick={suivant}>Passer aux exercices</button> : (
        <>
          <fieldset>
            <legend>Comment était la séance ?</legend>
            <div className="choix">
              {['Très facile', 'Facile', 'Juste bien', 'Dure', 'Trop dure'].map((t, n) => (
                <button key={t} aria-pressed={ressenti === n + 1} onClick={() => setRessenti(n + 1)}>{t}</button>
              ))}
            </div>
          </fieldset>
          <button className="principal" disabled={!ressenti} onClick={() => fin(ressenti!)}>Terminer la séance</button>
        </>
      )}
    </>
  )
}

function Compteur({ label, valeur, pas = 1, min = 0, max = 300, unite = '', changer }:
  { label: string; valeur: number; pas?: number; min?: number; max?: number; unite?: string; changer: (v: number) => void }) {
  return (
    <div className="compteur">
      <span>{label}</span>
      <div>
        <button aria-label={`${label} : moins`} onClick={() => changer(Math.max(min, valeur - pas))}>−</button>
        <output>{valeur}{unite}</output>
        <button aria-label={`${label} : plus`} onClick={() => changer(Math.min(max, valeur + pas))}>+</button>
      </div>
    </div>
  )
}

function PasExercice({ seance, ligne, origine, profil, series, suivant }:
  { seance: TSeance; ligne: Recommandation; origine: string; profil: Profil; series: Serie[]; suivant: () => void }) {
  const e = exo(ligne.exercice)
  const phase = phaseDe(seance.semaine)
  const faites = series.filter(s => s.exercice === e.id)
  const parSerie = e.unilateral ? 2 : 1
  const numero = Math.floor(faites.length / parSerie) + 1
  const cote = e.unilateral ? (faites.length % 2 ? 'D' : 'G') : undefined
  const fini = faites.length >= ligne.series * parSerie
  const elastique = e.materiel.includes('elastique')

  // dernière série connue de cet exercice, pour préremplir
  const derniere = useLiveQuery(async () => (await db.series.where('exercice').equals(e.id).sortBy('id')).at(-1) ?? null, [e.id])

  const [valeur, setValeur] = useState<number | null>(null)
  const [reserve, setReserve] = useState<number | null>(null)
  const [bande, setBande] = useState<Elastique | null>(null)
  const [repos, setRepos] = useState<number | null>(null)
  const reste = useRebours(repos)
  const [effort, setEffort] = useState<number | null>(null)
  const chrono = useRebours(effort)

  const [charge, setCharge] = useState<number | null>(null)

  if (derniere === undefined) return null
  const v = valeur ?? ligne.objectif
  const kg = charge ?? ligne.chargeKg ?? 8
  const kettlebells = profil.kettlebells ?? [8]
  // pendant la séance on garde le dernier réglage saisi, sinon la recommandation
  const defautBande: Elastique = faites.at(-1)?.elastique ?? ligne.bande ?? derniere?.elastique ?? {
    id: elastiques.bandes[0].id, brins: e.id === 'developpe-elastique' ? 1 : 2, longueurCm: e.id === 'developpe-elastique' ? 140 : 90,
  }
  const b = bande ?? defautBande
  const max = longueurMaxCm(b.brins, profil.etirementMaxCm)
  const mesBandes = elastiques.bandes.filter(x => !profil.bandes || profil.bandes.includes(x.id))
  const tropLong = elastique && b.longueurCm > max
  // une boucle décochée dans les réglages ne peut plus être validée
  const bandeAbsente = elastique && !mesBandes.some(x => x.id === b.id)

  async function noter() {
    await db.series.add({
      seanceId: seance.id!, exercice: e.id, numero, cote, valeur: v, reserve: reserve!, date: jourISO(new Date()),
      prevu: { min: ligne.min, max: ligne.max, series: ligne.series },
      chargeKg: e.materiel.includes('kettlebell') ? kg : undefined, elastique: elastique ? b : undefined,
    })
    setReserve(null)
    setEffort(null)
    // pas de long repos entre les deux côtés
    if (cote !== 'G' && faites.length + 1 < ligne.series * parSerie) setRepos(Date.now() + phase.repos * 1000)
  }

  async function douleur() {
    const variante = variantePlusFacile(e.id)
    const message = variante ? `Arrête cet exercice. Le remplacer par « ${exo(variante).nom} » ?` : 'Arrête cet exercice et passe au suivant ?'
    if (!confirm(message)) return
    const douleurs = [...seance.douleurs, { exercice: e.id, date: new Date().toISOString() }]
    if (variante) await db.seances.update(seance.id!, { douleurs, remplacements: { ...seance.remplacements, [origine]: variante } })
    else { await db.seances.update(seance.id!, { douleurs, ignores: [...seance.ignores, origine] }); suivant() }
  }

  const unite = e.mesure === 'secondes' ? ' s' : ''

  return (
    <>
      <h1>{e.nom}</h1>
      <p className="objectif">{ligne.series} × {ligne.objectif}{unite || ' répétitions'}{e.unilateral ? ' par côté' : ''}{e.materiel.includes('kettlebell') ? ` · ${kg} kg` : ''}</p>
      <p className="note">Fourchette {ligne.min} à {ligne.max}{unite}. <Texte>{`Garde ${phase.reserve} répétitions en réserve.`}</Texte></p>
      <p className="raison"><Texte>{ligne.raison}</Texte></p>
      <p className="note"><Texte>{`Tempo : ${phase.tempo}. ${ligne.consignes.join(' ')}`}</Texte></p>
      {e.materiel.includes('kettlebell') && kettlebells.length > 1 && (
        <div className="choix">{kettlebells.map(n => <button key={n} aria-pressed={kg === n} onClick={() => setCharge(n)}>{n} kg</button>)}</div>
      )}

      {repos !== null && reste > 0 ? (
        <section className="repos" role="timer">
          <span>Repos</span><strong>{mmss(reste)}</strong>
          <div className="choix"><button onClick={() => setRepos(repos + 30000)}>+30 s</button><button onClick={() => setRepos(null)}>Couper le repos</button></div>
        </section>
      ) : fini ? (
        <section className="repos"><strong>Terminé</strong></section>
      ) : (
        <section className="saisie">
          <h2>Série {numero} sur {ligne.series}{cote ? (cote === 'G' ? ' · côté gauche' : ' · côté droit') : ''}</h2>
          {e.mesure === 'secondes' && (
            <button onClick={() => setEffort(Date.now() + v * 1000)}>{effort === null ? `Lancer ${v} s` : chrono ? mmss(chrono) : 'Temps écoulé'}</button>
          )}
          <Compteur label={e.mesure === 'reps' ? 'Répétitions faites' : 'Secondes tenues'} valeur={v} pas={e.mesure === 'reps' ? 1 : 5} changer={setValeur} />
          {elastique && (
            <>
              <div className="choix">
                {mesBandes.map(x => <button key={x.id} aria-pressed={b.id === x.id} onClick={() => setBande({ ...b, id: x.id })}>{x.nom}<small>{profil.couleurs[x.id] || x.kg}</small></button>)}
              </div>
              <div className="choix">
                {([1, 2] as const).map(n => <button key={n} aria-pressed={b.brins === n} onClick={() => setBande({ ...b, brins: n, longueurCm: Math.min(b.longueurCm, longueurMaxCm(n, profil.etirementMaxCm)) })}>{n === 1 ? 'Simple' : 'Doublé'}</button>)}
              </div>
              <Compteur label={`Longueur tendue (max ${max} cm)`} valeur={b.longueurCm} pas={5} min={40} max={max} unite=" cm" changer={n => setBande({ ...b, longueurCm: n })} />
              <p className="note">Distance entre les deux bouts de la boucle, lue sur tes repères.</p>
              {bandeAbsente && <p className="securite">Choisis une de tes boucles.</p>}
              {tropLong && <p className="securite">Trop étiré : reste sous {max} cm.</p>}
            </>
          )}
          <fieldset>
            <legend><Texte>Combien en réserve ?</Texte></legend>
            <div className="choix">
              {[0, 1, 2, 3, 4].map(n => <button key={n} aria-pressed={reserve === n} onClick={() => setReserve(n)}>{n === 4 ? '4+' : n}</button>)}
            </div>
          </fieldset>
          <button className="principal" disabled={reserve === null || tropLong || bandeAbsente} onClick={noter}>{reserve === null ? 'Choisis ta réserve' : 'Valider la série'}</button>
        </section>
      )}

      <div className="choix">
        <button className="douleur" onClick={douleur}>J'ai mal</button>
        <button className={fini ? 'principal' : ''} onClick={suivant}>{fini ? 'Exercice suivant' : "Sauter l'exercice"}</button>
      </div>
      <details open={faites.length === 0}>
        <summary>Comment faire</summary>
        <Fiche exercice={e} />
      </details>
    </>
  )
}
