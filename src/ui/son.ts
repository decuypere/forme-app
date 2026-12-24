import { useEffect, useState } from 'react'

let contexte: AudioContext | undefined
const muet = () => localStorage.getItem('forme-muet') === '1'

/** iOS n'autorise le son qu'après un toucher : à appeler depuis un clic. */
export function armerSon() {
  // « transient » : le bip se superpose à la musique au lieu de la couper (Safari récent)
  const session = (navigator as { audioSession?: { type: string } }).audioSession
  if (session) session.type = 'transient'
  contexte ??= new AudioContext()
  void contexte.resume()
}

/** Programme les bips 3, 2, 1 puis un bip long à l'heure de fin. */
export function useBips(fin: number | null) {
  const [coupe, setCoupe] = useState(muet)
  useEffect(() => {
    if (fin === null || coupe || !contexte) return
    const notes: OscillatorNode[] = []
    for (const [avant, duree, hauteur] of [[3, 0.12, 660], [2, 0.12, 660], [1, 0.12, 660], [0, 0.6, 990]]) {
      const delai = (fin - Date.now()) / 1000 - avant
      if (delai < 0) continue
      const o = contexte.createOscillator(), volume = contexte.createGain()
      o.frequency.value = hauteur
      volume.gain.value = 0.3
      o.connect(volume).connect(contexte.destination)
      o.start(contexte.currentTime + delai)
      o.stop(contexte.currentTime + delai + duree)
      notes.push(o)
    }
    return () => notes.forEach(o => o.disconnect())
  }, [fin, coupe])
  const basculer = () => {
    localStorage.setItem('forme-muet', coupe ? '0' : '1')
    if (coupe) armerSon()
    setCoupe(!coupe)
  }
  return { coupe, basculer }
}
