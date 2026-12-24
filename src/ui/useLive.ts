import { useEffect, useState, type DependencyList } from 'react'
import { liveQuery } from 'dexie'

/** Résultat d'une requête IndexedDB, rafraîchi à chaque changement. undefined = en chargement. */
export function useLiveQuery<T>(requete: () => Promise<T> | T, deps: DependencyList): T | undefined {
  const [valeur, setValeur] = useState<T>()
  useEffect(() => {
    setValeur(undefined)
    const s = liveQuery(requete).subscribe({ next: setValeur, error: console.error })
    return () => s.unsubscribe()
  }, deps)
  return valeur
}
