import { useEffect, useState } from 'react'

/** Garde l'écran allumé tant que le composant est affiché. */
export function useEcranAllume() {
  const [actif, setActif] = useState(false)
  useEffect(() => {
    let verrou: WakeLockSentinel | undefined
    let fini = false
    const demander = async () => {
      if (document.visibilityState !== 'visible') return
      try {
        const v = await navigator.wakeLock.request('screen')
        if (fini) return void v.release()
        verrou = v
        setActif(true)
        v.addEventListener('release', () => setActif(false))
      } catch { setActif(false) }
    }
    void demander()
    document.addEventListener('visibilitychange', demander)
    return () => { fini = true; document.removeEventListener('visibilitychange', demander); void verrou?.release() }
  }, [])
  return actif
}

/** Compte à rebours basé sur l'heure de fin : reste juste après une mise en veille. */
export function useRebours(fin: number | null) {
  const [maintenant, setMaintenant] = useState(Date.now())
  useEffect(() => {
    if (fin === null) return
    setMaintenant(Date.now())
    const t = setInterval(() => setMaintenant(Date.now()), 250)
    return () => clearInterval(t)
  }, [fin])
  return fin === null ? 0 : Math.max(0, Math.ceil((fin - maintenant) / 1000))
}

export const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
