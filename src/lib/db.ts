import Dexie, { type EntityTable } from 'dexie'
import type { Profil, Seance, Serie } from './types'

export const db = new Dexie('forme') as Dexie & {
  profil: EntityTable<Profil, 'id'>
  seances: EntityTable<Seance, 'id'>
  series: EntityTable<Serie, 'id'>
}
db.version(1).stores({ profil: 'id', seances: '++id, date, statut', series: '++id, seanceId, exercice, date' })

export const VERSION_EXPORT = 1

export async function exporter(): Promise<string> {
  const [profil, seances, series] = await Promise.all([db.profil.toArray(), db.seances.toArray(), db.series.toArray()])
  return JSON.stringify({ app: 'forme', version: VERSION_EXPORT, date: new Date().toISOString(), profil, seances, series }, null, 1)
}

/** Remplace toutes les données. Lève une erreur sans rien toucher si le fichier est invalide. */
export async function importer(texte: string): Promise<void> {
  const d = JSON.parse(texte)
  if (d?.app !== 'forme' || d.version !== VERSION_EXPORT || ![d.profil, d.seances, d.series].every(Array.isArray))
    throw new Error("Ce fichier n'est pas une sauvegarde Forme.")
  await db.transaction('rw', db.profil, db.seances, db.series, async () => {
    await Promise.all([db.profil.clear(), db.seances.clear(), db.series.clear()])
    await db.profil.bulkAdd(d.profil)
    await db.seances.bulkAdd(d.seances)
    await db.series.bulkAdd(d.series)
  })
}
