import { useEffect, useState } from 'react'
import { useLiveQuery } from '../ui/useLive'
import { db } from '../lib/db'
import { exo, longueurMaxCm, phaseDe, programme, variantePlusFacile, jourISO } from '../lib/programme'
import { planSeance, recommander, sansSeance, type Donnees, type Recommandation } from '../lib/progression'
import elastiques from '../data/elastiques.json'
import Fiche from '../ui/Fiche'
import Texte from '../ui/Texte'
import { mmss, useEcranAllume, useRebours } from '../ui/outils'
import { armerSon, useBips } from '../ui/son'
import { bilan } from '../lib/suivi'
import Illustration from '../ui/Illustration'
import LienVideo from '../ui/LienVideo'
import ChoixCouleur, { Pastille } from '../ui/Couleur'
import { materielNom, pluriel } from '../ui/texte-outils'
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
  const [termine, setTermine] = useState(false)
  if (!seance || !toutes) return null
  const series = toutes.filter(s => s.seanceId === id)

  const pas = pasDeSeance(seance, { seances: seances!, series: toutes, profil })
  const i = Math.min(seance.etape, pas.length - 1)
  const p = pas[i]
  const aller = (n: number) => { window.scrollTo(0, 0); void db.seances.update(id, { etape: n }) }
  const terminer = async (statut: 'terminee' | 'abandonnee', ressenti?: number) => {
    await db.seances.update(id, { statut, ressenti, date: jourISO(new Date()) })
    if (statut === 'terminee') { window.scrollTo(0, 0); setTermine(true) } else quitter()
  }

  if (termine) {
    const b = bilan({ seances: seances!, series: toutes, profil }, id, jourISO(new Date()))
    return (
      <main className="bilan">
        <h1>Séance faite</h1>
        <p className="objectif">{pluriel(b.series, 'série')} · {pluriel(b.cetteSemaine, 'séance')} cette semaine</p>
        {b.progres && <p><b>Tu progresses :</b> {exo(b.progres.exercice).nom}, de {b.progres.de} à {b.progres.a}{exo(b.progres.exercice).mesure === 'secondes' ? ' s' : ' répétitions'}.</p>}
        <p>Prochaine séance : {b.prochain}. Le repos fait partie de l'entraînement.</p>
        <button className="principal" onClick={quitter}>Retour à l'accueil</button>
      </main>
    )
  }

  // poitrine ou malaise : on arrête tout et les séances restent bloquées
  const urgence = async () => {
    if (!confirm("Arrêter la séance ? Les séances seront bloquées jusqu'à l'accord d'un médecin. Si cela dure, appelle le 15 ou le 112.")) return
    const jour = jourISO(new Date())
    await db.profil.update(1, { blocage: jour })
    await db.seances.update(id, { statut: 'abandonnee', urgence: true, reposFin: undefined, date: jour })
    window.scrollTo(0, 0)
    quitter()
  }

  // une douleur notée par erreur doit pouvoir s'annuler
  const derniereDouleur = seance.douleurs.at(-1)
  const annulerDouleur = async () => {
    const d = derniereDouleur!
    const remplacements = { ...seance.remplacements }
    if (d.remplaceAvant) remplacements[d.origine!] = d.remplaceAvant
    else delete remplacements[d.origine!]
    await db.seances.update(id, { douleurs: seance.douleurs.slice(0, -1), remplacements, ignores: seance.ignores.filter(x => x !== d.origine), etape: d.etape })
  }

  return (
    <main className="seance">
      <header>
        <button onClick={() => { void db.seances.update(id, { reposFin: undefined }); quitter() }}>Pause</button>
        <span>{i + 1} / {pas.length}{allume ? ' · écran allumé' : ''}</span>
        <button onClick={() => { if (confirm('Arrêter cette séance ? Les séries notées restent enregistrées.')) void terminer('abandonnee') }}>Arrêter</button>
      </header>
      <progress value={i + 1} max={pas.length} />
      {derniereDouleur?.origine && (
        <div className="notee" role="status"><span>Douleur notée : {exo(derniereDouleur.exercice).nom}.</span><button onClick={annulerDouleur}>Annuler</button></div>
      )}
      {p.genre === 'exercice'
        ? <PasExercice key={`${i}-${p.ligne.exercice}`} seance={seance} ligne={p.ligne} origine={p.origine} profil={profil} series={series} etape={i} apres={pas[i + 1]?.genre === 'exercice' ? (pas[i + 1] as Extract<Pas, { genre: 'exercice' }>).ligne.exercice : undefined} suivant={() => aller(i + 1)} arreter={() => void urgence()} />
        : <PasListe key={p.genre} titre={p.titre} liste={p.liste} suivant={p.genre === 'echauffement' ? () => aller(i + 1) : undefined} fin={r => terminer(series.length ? 'terminee' : 'abandonnee', r || undefined)} vide={!series.length} arreter={() => void urgence()} />}
      {i > 0 && <button className="lien" onClick={() => aller(i - 1)}>Revenir à l'étape précédente</button>}
    </main>
  )
}

function Poitrine({ arreter }: { arreter: () => void }) {
  return (
    <div className="securite">
      <h2>Poitrine, malaise, essoufflement anormal</h2>
      <p>Arrête tout. Si cela dure, appelle maintenant.</p>
      <div className="choix"><a className="appel" href="tel:15">Appeler le 15</a><a className="appel" href="tel:112">Appeler le 112</a></div>
      <button className="arret" onClick={arreter}>Arrêter la séance</button>
    </div>
  )
}

function PasListe({ titre, liste, suivant, fin, vide, arreter }: { titre: string; liste: Etape[]; suivant?: () => void; fin: (ressenti: number) => void; vide: boolean; arreter: () => void }) {
  const [mal, setMal] = useState(false)
  const [courant, setCourant] = useState(0)
  const [finChrono, setFinChrono] = useState<number | null>(null)
  const reste = useRebours(finChrono)
  useBips(finChrono)
  const [ressenti, setRessenti] = useState<number>()
  const lancer = (n: number) => { setCourant(n); setFinChrono(n < liste.length ? Date.now() + liste[n].secondes * 1000 : null) }

  // les mouvements s'enchaînent ; on attend la fin du bip long avant de passer au suivant
  useEffect(() => {
    if (finChrono === null || reste > 0 || Date.now() < finChrono) return
    const t = setTimeout(() => lancer(courant + 1), 700)
    return () => clearTimeout(t)
  }, [finChrono, reste])

  const actuel = liste[courant]
  if (mal) return (
    <section className="panneau">
      <h1>Où as-tu mal ?</h1>
      <Poitrine arreter={arreter} />
      <h2>Muscle, articulation, dos</h2>
      <p>Arrête ce mouvement. Ne force pas sur une douleur.</p>
      <button className="principal" onClick={() => { setMal(false); lancer(courant + 1); setFinChrono(null) }}>Passer ce mouvement</button>
      <button className="lien" onClick={() => setMal(false)}>Fausse alerte, je continue</button>
    </section>
  )
  return (
    <>
      <h1>{titre}</h1>
      {actuel ? (
        <section className="repos">
          <span>{courant + 1} sur {liste.length}</span>
          <h2>{actuel.nom}</h2>
          <p><Texte>{actuel.consigne}</Texte></p>
          <strong>{mmss(finChrono ? reste : actuel.secondes)}</strong>
          {finChrono
            ? <div className="choix"><button onClick={() => setFinChrono(null)}>Arrêter le chrono</button><button onClick={() => lancer(courant + 1)}>Mouvement suivant</button></div>
            : <button className="principal" onClick={() => { armerSon(); lancer(courant) }}>Démarrer</button>}
        </section>
      ) : <section className="repos"><strong className="fin">Terminé</strong></section>}
      <ol className="etapes">
        {liste.map((e, n) => <li key={e.nom} className={n < courant ? 'faite' : n === courant ? 'en-cours' : ''}><span>{e.nom}</span><span>{n < courant ? 'fait' : mmss(e.secondes)}</span></li>)}
      </ol>
      {!suivant && (vide ? (
        <>
          <p>Aucune série notée : cette séance ne comptera pas.</p>
          <button className="principal" onClick={() => fin(0)}>Quitter sans compter</button>
        </>
      ) : (
        <>
          <fieldset>
            <legend>Comment était la séance ?</legend>
            <div className="choix">
              {['Très facile', 'Facile', 'Juste bien', 'Dure', 'Trop dure'].map((t, n) => (
                <button key={t} aria-pressed={ressenti === n + 1} onClick={() => setRessenti(n + 1)}>{t}</button>
              ))}
            </div>
          </fieldset>
          <button className="principal" disabled={!ressenti} onClick={() => fin(ressenti!)}>{ressenti ? 'Terminer la séance' : 'Choisis ton ressenti'}</button>
        </>
      ))}
      <div className="barre">
        {suivant && <button className={actuel ? 'secondaire' : 'principal'} onClick={suivant}>Passer aux exercices</button>}
        <div className="choix"><button className="douleur" onClick={() => { window.scrollTo(0, 0); setFinChrono(null); setMal(true) }}>J'ai mal</button></div>
      </div>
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

const enTexte = (b: Elastique) => `${elastiques.bandes.find(x => x.id === b.id)?.nom} · ${b.brins === 1 ? 'simple' : 'doublé'} · ${b.longueurCm} cm`

function Reserve({ valeur, phase, changer, titre, bloque }: { valeur?: number; phase: string; changer: (n: number) => void; titre: string; bloque?: boolean }) {
  // la zone visée change avec la phase : « 3 à 4 » au début, puis « 2 à 3 », puis « 2 »
  const [bas, haut = bas] = (phase.match(/\d+/g) ?? ['2', '3']).map(Number)
  const mot = (n: number) => (n === 0 ? 'à bout' : n < bas ? 'dur' : n <= haut ? 'visé' : 'facile')
  return (
    <fieldset>
      <legend><Texte>{titre}</Texte></legend>
      <div className="choix reserve">{[0, 1, 2, 3, 4].map(n => <button key={n} className={mot(n) === 'visé' ? 'vise' : undefined} disabled={bloque} aria-pressed={valeur === undefined ? undefined : valeur === n} onClick={() => changer(n)}>{n === 4 ? '4+' : n}<small>{mot(n)}</small></button>)}</div>
    </fieldset>
  )
}

/** Séries déjà notées : on les voit, on les corrige, on les supprime. */
function Faites({ faites, mesure, phase }: { faites: Serie[]; mesure: 'reps' | 'secondes'; phase: string }) {
  const [edite, setEdite] = useState<Serie | null>(null)
  if (!faites.length) return null
  const unite = mesure === 'secondes' ? ' s' : ''
  return (
    <section aria-label="Séries notées">
      <ul className="faites">
        {faites.map(s => (
          <li key={s.id}>
            <button aria-expanded={edite?.id === s.id} onClick={() => setEdite(edite?.id === s.id ? null : s)}>
              <em>Série {s.numero}{s.cote ? ` ${s.cote === 'G' ? 'gauche' : 'droite'}` : ''} : <b>{s.valeur}{unite}</b>, réserve {s.reserve === 4 ? '4+' : s.reserve}</em><span>Modifier</span>
            </button>
          </li>
        ))}
      </ul>
      {edite && (
        <div className="saisie">
          <Compteur label={mesure === 'reps' ? 'Répétitions' : 'Secondes'} valeur={edite.valeur} pas={mesure === 'reps' ? 1 : 5} changer={valeur => setEdite({ ...edite, valeur })} />
          <Reserve titre="Combien en réserve ?" phase={phase} valeur={edite.reserve} changer={reserve => setEdite({ ...edite, reserve })} />
          <button className="principal" onClick={() => { void db.series.put(edite); setEdite(null) }}>Enregistrer la correction</button>
          <button className="lien" onClick={() => { if (confirm('Supprimer cette série ?')) { void db.series.delete(edite.id!); setEdite(null) } }}>Supprimer cette série</button>
        </div>
      )}
    </section>
  )
}

function PasExercice({ seance, ligne, origine, profil, series, etape, apres, suivant, arreter }:
  { seance: TSeance; ligne: Recommandation; origine: string; profil: Profil; series: Serie[]; etape: number; apres?: string; suivant: () => void; arreter: () => void }) {
  const e = exo(ligne.exercice)
  const phase = phaseDe(seance.semaine)
  const faites = series.filter(s => s.exercice === e.id)
  const parSerie = e.unilateral ? 2 : 1
  const nbCote = (c: 'G' | 'D') => faites.filter(s => s.cote === c).length
  const cote = e.unilateral ? (nbCote('G') <= nbCote('D') ? 'G' : 'D') : undefined
  const numero = (cote ? nbCote(cote) : faites.length) + 1
  const fini = faites.length >= ligne.series * parSerie
  const elastique = e.materiel.includes('elastique')

  // dernière série connue de cet exercice, pour préremplir
  const derniere = useLiveQuery(async () => (await db.series.where('exercice').equals(e.id).sortBy('id')).at(-1) ?? null, [e.id])

  const [valeur, setValeur] = useState<number | null>(null)
  const [notee, setNotee] = useState<number | null>(null)
  const [occupe, setOccupe] = useState(false)
  const [bande, setBande] = useState<Elastique | null>(null)
  const [repos, setReposLocal] = useState<number | null>(() => (seance.reposExercice === e.id && (seance.reposFin ?? 0) > Date.now() ? seance.reposFin! : null))
  const setRepos = (fin: number | null) => {
    setReposLocal(fin)
    void db.seances.update(seance.id!, { reposFin: fin ?? undefined, reposExercice: e.id })
  }
  const precedente = useLiveQuery(async () => (await db.series.where('exercice').equals(e.id).sortBy('id')).filter(s => s.seanceId !== seance.id).at(-1) ?? null, [e.id])
  const reste = useRebours(repos)
  const [effort, setEffort] = useState<number | null>(null)
  const chrono = useRebours(effort)

  const [charge, setCharge] = useState<number | null>(null)
  const [pret, setPret] = useState(false)
  const [reglage, setReglage] = useState<boolean | null>(null)
  const [mal, setMal] = useState(false)
  const son = useBips(repos)
  useBips(effort)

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

  async function noter(reserve: number) {
    if (occupe) return
    // un seul toucher valide : on ignore le double toucher
    setOccupe(true)
    setTimeout(() => setOccupe(false), 900)
    armerSon()
    const nouvelle = await db.series.add({
      seanceId: seance.id!, exercice: e.id, numero, cote, valeur: v, reserve, date: jourISO(new Date()),
      prevu: { min: ligne.min, max: ligne.max, series: ligne.series },
      chargeKg: e.materiel.includes('kettlebell') ? kg : undefined, elastique: elastique ? b : undefined,
    })
    setNotee(nouvelle!)
    window.scrollTo(0, 0)
    setEffort(null)
    // pas de long repos entre les deux côtés
    setReglage(false)
    if (cote !== 'G' && faites.length + 1 < ligne.series * parSerie) setRepos(Date.now() + phase.repos * 1000)
    else setRepos(null)
  }

  async function annulerSerie() {
    await db.series.delete(notee!)
    setNotee(null)
    setRepos(null)
  }
  const annulable = notee !== null && faites.some(s => s.id === notee)

  const variante = variantePlusFacile(e.id)
  async function douleur() {
    const douleurs = [...seance.douleurs, { exercice: e.id, date: new Date().toISOString(), origine, etape, remplaceAvant: seance.remplacements[origine] }]
    // un exercice retiré fait avancer la liste tout seul : ne pas passer en plus au suivant
    if (variante) await db.seances.update(seance.id!, { douleurs, remplacements: { ...seance.remplacements, [origine]: variante } })
    else await db.seances.update(seance.id!, { douleurs, ignores: [...seance.ignores, origine] })
    window.scrollTo(0, 0)
  }

  const unite = e.mesure === 'secondes' ? ' s' : ''

  const preparation = !pret && faites.length === 0
  const reglageOuvert = reglage ?? (!derniere || tropLong || bandeAbsente)
  const garde = e.mesure === 'reps' ? `Garde ${phase.reserve} répétitions en réserve.` : "Arrête avant que la position se déforme."

  const sansCouleur = elastique ? mesBandes.filter(x => !profil.couleurs[x.id]) : []
  const suite = apres ? exo(apres) : undefined
  // téléphone au sol : pendant le repos, seul le chrono doit ressortir
  const enRepos = !preparation && repos !== null && reste > 0
  const laterale = cote ? (cote === 'G' ? 'côté gauche' : 'côté droit') : ''

  const dernierefois = precedente && `Dernière fois : ${precedente.valeur}${unite || ' répétitions'}, réserve ${precedente.reserve === 4 ? '4+' : precedente.reserve}${precedente.elastique ? `, ${enTexte(precedente.elastique)}` : ''}.`

  if (mal) return (
    <section className="panneau">
      <h1>Où as-tu mal ?</h1>
      <Poitrine arreter={arreter} />
      <h2>Muscle, articulation, dos</h2>
      <p>{variante ? `L'exercice est remplacé par « ${exo(variante).nom} »` : "L'exercice est retiré"} pendant 2 semaines. Tu pourras annuler.</p>
      <button className="principal" onClick={() => { setMal(false); void douleur() }}>Arrêter cet exercice</button>
      <button className="lien" onClick={() => setMal(false)}>Fausse alerte, je continue</button>
    </section>
  )

  const annulation = annulable && <button className="lien" onClick={annulerSerie}>Annuler la dernière série</button>

  return (
    <>
      <h1>{e.nom}</h1>
      {!enRepos && !fini && (
        <>
          {repos !== null && !preparation && <p className="signal" role="status">Repos fini, reprends</p>}
          <div className="cible">
            <p><strong>{ligne.objectif}</strong><span>{e.mesure === 'reps' ? 'répétitions' : 'secondes'}{e.unilateral ? ' par côté' : ''}{e.materiel.includes('kettlebell') ? ` · ${kg} kg` : ''}</span></p>
            <h2>{preparation ? pluriel(ligne.series, 'série') : `Série ${numero} sur ${ligne.series}${laterale ? ` · ${laterale}` : ''}`}</h2>
          </div>
          {!preparation && annulation}
        </>
      )}

      {preparation ? (
        <>
          <p className="note"><Texte>{ligne.raison}</Texte></p>
          {precedente && <p className="note">{dernierefois}</p>}
          {e.securite && (
            <section className="securite">
              <h2>Vérifie l'élastique</h2>
              <ul>{e.securite.map(x => <li key={x}>{x}</li>)}</ul>
            </section>
          )}
          <Illustration exercice={e} />
          <LienVideo id={e.id} perso={profil.videos[e.id]} />
          <p><Texte>{e.depart}</Texte></p>
          {sansCouleur.slice(0, 1).map(x => (
            <ChoixCouleur key={x.id} label={`De quelle couleur est ta boucle « ${x.nom} » (${x.kg}) ?`} changer={c => void db.profil.update(1, { couleurs: { ...profil.couleurs, [x.id]: c } })} />
          ))}
        </>
      ) : enRepos ? (
        <section className={reste <= 3 ? 'repos bientot' : 'repos'} role="timer">
          <span className="suite">Repos, puis série {numero}{cote ? (cote === 'G' ? ' gauche' : ' droite') : ''}</span><strong>{mmss(reste)}</strong>
          <span className="suite">{ligne.objectif}{unite || ' rép.'}{elastique ? ` · ${enTexte(b)}` : ''}</span>
          <div className="choix"><button onClick={() => setRepos(repos! + 30000)}>+30 s</button><button onClick={() => setRepos(null)}>Couper le repos</button></div>
          <button className="lien" aria-pressed={son.coupe} onClick={son.basculer}>{son.coupe ? 'Réactiver le bip' : 'Désactiver le bip'}</button>
          {annulation}
        </section>
      ) : fini ? (
        <section className="repos">
          <strong className="fin">Terminé</strong>
          {suite && <p>Ensuite : {suite.nom}{suite.materiel.some(m => materielNom[m]) ? `. Prépare : ${suite.materiel.map(m => materielNom[m]).filter(Boolean).join(', ')}` : ''}.</p>}
          {annulation}
        </section>
      ) : (
        <>
          {e.materiel.includes('kettlebell') && kettlebells.length > 1 && (
            <div className="choix">{kettlebells.map(n => <button key={n} aria-pressed={kg === n} onClick={() => setCharge(n)}>{n} kg</button>)}</div>
          )}
          <section className={repos !== null ? 'saisie reprends' : 'saisie'}>
            {e.mesure === 'secondes' && (
              <button className={chrono ? 'effort en-cours' : 'effort'} onClick={() => { armerSon(); setEffort(Date.now() + v * 1000) }}>{effort === null ? `Lancer ${v} s` : chrono ? mmss(chrono) : 'Temps écoulé'}</button>
            )}
            <Compteur label={e.mesure === 'reps' ? 'Répétitions faites' : 'Secondes tenues'} valeur={v} pas={e.mesure === 'reps' ? 1 : 5} changer={setValeur} />
            {elastique && (
              <>
                <button className="resume" aria-expanded={reglageOuvert} onClick={() => setReglage(!reglageOuvert)}>
                  <span><Pastille nom={profil.couleurs[b.id]} />{enTexte(b)}</span><span>{reglageOuvert ? 'Fermer' : 'Changer'}</span>
                </button>
                {reglageOuvert && (
                  <>
                    <div className="choix">
                      {mesBandes.map(x => <button key={x.id} aria-pressed={b.id === x.id} onClick={() => setBande({ ...b, id: x.id })}><Pastille nom={profil.couleurs[x.id]} />{x.nom}<small>{profil.couleurs[x.id] || x.kg}</small></button>)}
                    </div>
                    <div className="choix">
                      {([1, 2] as const).map(n => <button key={n} aria-pressed={b.brins === n} onClick={() => setBande({ ...b, brins: n, longueurCm: Math.min(b.longueurCm, longueurMaxCm(n, profil.etirementMaxCm)) })}>{n === 1 ? 'Simple' : 'Doublé'}</button>)}
                    </div>
                    <Compteur label={`Longueur tendue (max ${max} cm)`} valeur={b.longueurCm} pas={5} min={40} max={max} unite=" cm" changer={n => setBande({ ...b, longueurCm: n })} />
                    <p className="note">Distance entre les deux bouts de la boucle, lue sur tes repères.</p>
                  </>
                )}
                {bandeAbsente && <p className="securite">Choisis une de tes boucles.</p>}
                {tropLong && <p className="securite">Trop étiré : reste sous {max} cm.</p>}
              </>
            )}
          </section>
          <p className="consigne"><Texte>{`${e.mesure === 'reps' ? `${phase.tempo}. ` : ''}${garde} ${ligne.consignes.join(' ')}`}</Texte></p>
          <p className="note"><Texte>{ligne.raison}</Texte></p>
          {precedente && <p className="note">{dernierefois}</p>}
        </>
      )}
      {!preparation && <Faites faites={faites} mesure={e.mesure} phase={phase.reserve} />}

      <div className="barre">
        {preparation
          ? <button className="principal" onClick={() => { armerSon(); setPret(true); window.scrollTo(0, 0) }}>{elastique ? "Élastique vérifié, c'est parti" : "C'est parti"}</button>
          : fini
            ? <button className="principal" onClick={suivant}>Exercice suivant</button>
            : !enRepos && <Reserve titre={e.mesure === 'reps' ? 'En réserve ? Toucher valide' : 'Marge ? Toucher valide'} phase={phase.reserve} changer={noter} bloque={occupe || tropLong || bandeAbsente} />}
        <div className="choix">
          <button className="douleur" onClick={() => { window.scrollTo(0, 0); setMal(true) }}>J'ai mal</button>
          {!fini && <button onClick={suivant}>Sauter l'exercice</button>}
        </div>
      </div>
      <details>
        <summary>Comment faire</summary>
        <Fiche exercice={e} video={profil.videos[e.id]} />
      </details>
    </>
  )
}
