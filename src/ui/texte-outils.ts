export const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? 's' : ''}`
export const materielNom: Record<string, string> = { kettlebell: 'kettlebell', elastique: 'élastique', tapis: 'tapis' }
