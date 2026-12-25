import videos from '../data/videos.json'

const proposees: Record<string, { url: string; titre: string; langue: string }> = videos

/** La vidéo choisie par l'utilisateur passe avant la vidéo proposée. */
export default function LienVideo({ id, perso }: { id: string; perso?: string }) {
  const mienne = perso?.startsWith('https://') ? perso : undefined
  const v = proposees[id]
  const url = mienne ?? v?.url
  if (!url) return null
  return (
    <p className="video">
      <a href={url} target="_blank" rel="noreferrer">{mienne ? 'Voir ma vidéo' : 'Voir la vidéo'}</a>
      <small>{mienne ? 'Ton lien.' : `« ${v.titre} » (${v.langue === 'fr' ? 'français' : 'anglais'}), à valider.`} Réseau nécessaire. En cas de différence, suis la fiche.</small>
    </p>
  )
}
