import Dexie, { type EntityTable } from 'dexie'
import type { Cardio, Profil, Seance, Serie } from './types'

export const db = new Dexie('forme') as Dexie & {
  profil: EntityTable<Profil, 'id'>
  seances: EntityTable<Seance, 'id'>
  series: EntityTable<Serie, 'id'>
  cardio: EntityTable<Cardio, 'id'>
}
db.version(1).stores({ profil: 'id', seances: '++id, date, statut', series: '++id, seanceId, exercice, date' })
db.version(2).stores({ cardio: '++id, date' })

export const VERSION_EXPORT = 2

export async function exporter(): Promise<string> {
  const [profil, seances, series, cardio] = await Promise.all([db.profil.toArray(), db.seances.toArray(), db.series.toArray(), db.cardio.toArray()])
  return JSON.stringify({ app: 'forme', version: VERSION_EXPORT, date: new Date().toISOString(), profil, seances, series, cardio }, null, 1)
}

/** Remplace toutes les données. Lève une erreur sans rien toucher si le fichier est invalide. */
export async function importer(texte: string): Promise<void> {
  const d = JSON.parse(texte)
  // les sauvegardes de la version 1 n'ont pas encore la marche
  if (d?.version === 1) d.cardio = []
  if (d?.app !== 'forme' || ![1, VERSION_EXPORT].includes(d.version) || ![d.profil, d.seances, d.series, d.cardio].every(Array.isArray))
    throw new Error("Ce fichier n'est pas une sauvegarde Forme.")
  await db.transaction('rw', [db.profil, db.seances, db.series, db.cardio], async () => {
    await Promise.all([db.profil.clear(), db.seances.clear(), db.series.clear(), db.cardio.clear()])
    await db.profil.bulkAdd(d.profil)
    await db.seances.bulkAdd(d.seances)
    await db.series.bulkAdd(d.series)
    await db.cardio.bulkAdd(d.cardio)
  })
}
