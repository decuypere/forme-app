export type Point = [number, number]
export interface Pose {
  h: Point; s: Point; p: Point; k1: Point; f1: Point; e1: Point; m1: Point
  k2?: Point; f2?: Point; e2?: Point; m2?: Point
  kb?: Point; bande?: Point[]; o1?: Point // pointe du pied, si elle compte
}
export interface Exercice {
  id: string; nom: string; mouvement: string; materiel: string[]
  mesure: 'reps' | 'secondes'; unilateral?: boolean; verrou?: string
  depart: string; etapes: string[]; sentir: string; erreurs: string[][]
  facile: string; difficile: string; securite?: string[]; illustrationDouteuse?: string
  poses: { debut: Pose; fin: Pose; mur?: number; tapis?: boolean; face?: boolean; sansFleche?: boolean; inter?: Pose[] }
}
export interface Ligne { exercice: string; reps?: number[]; secondes?: number[]; series?: number; siVerrouille?: string }
export type NomSeance = 'A' | 'B' | 'C'
export interface Phase {
  id: number; nom: string; semaines: number[]; series: number; reserve: string; repos: number; tempo: string
  seances: Record<NomSeance, Ligne[]>
}
export interface Etape { nom: string; secondes: number; consigne: string }

export interface Profil {
  id: 1; age: number; alertes: string[]; feuVert: boolean; debut: string
  // jour d'une alerte poitrine ou malaise : aucune séance sans avis médical
  blocage?: string
  videos: Record<string, string>; couleurs: Record<string, string>
  kettlebells?: number[]; swingAtteste?: boolean
  jours?: number[]; bandes?: string[]; etirementMaxCm?: number; dernierExport?: string
}
export interface Elastique { id: string; brins: 1 | 2; longueurCm: number }
export interface Serie {
  id?: number; seanceId: number; exercice: string; numero: number; cote?: 'G' | 'D'
  valeur: number; reserve: number; chargeKg?: number; elastique?: Elastique; date: string
  prevu?: { min: number; max: number; series: number }
}
export type Intensite = 'tranquille' | 'moderee' | 'soutenue'
export interface Cardio { id?: number; date: string; minutes: number; intensite: Intensite }
export interface Douleur { exercice: string; date: string; origine?: string; etape?: number; remplaceAvant?: string }
export interface Seance {
  id?: number; date: string; nom: NomSeance; semaine: number
  statut: 'en-cours' | 'terminee' | 'abandonnee'
  allegee?: boolean
  // état de reprise : l'application peut être fermée en pleine séance
  etape: number; remplacements: Record<string, string>; ignores: string[]
  douleurs: Douleur[]; ressenti?: number
  // arrêt pour douleur à la poitrine ou malaise
  urgence?: boolean
  // repos en cours, pour le retrouver après une fermeture de l'application
  reposFin?: number; reposExercice?: string
}
