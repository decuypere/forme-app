import { useEffect, useState } from 'react'
import { registerSW } from 'virtual:pwa-register'

let installer: (() => void) | undefined
let ecouteur: (() => void) | undefined
if (import.meta.env.PROD) {
  const appliquer = registerSW({ onNeedRefresh: () => { installer = () => void appliquer(true); ecouteur?.() } })
}

/** Proposé hors séance seulement, pour ne jamais recharger en plein effort. */
export default function MiseAJour() {
  const [prete, setPrete] = useState(!!installer)
  useEffect(() => { ecouteur = () => setPrete(true); setPrete(!!installer); return () => { ecouteur = undefined } }, [])
  if (!prete) return null
  return <div className="maj" role="status"><span>Nouvelle version disponible.</span><button onClick={() => installer?.()}>Mettre à jour</button></div>
}
