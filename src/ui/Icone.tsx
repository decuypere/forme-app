const traces = {
  accueil: 'M3 11 12 4l9 7M5 10v10h14V10',
  progres: 'M4 20V11M10 20V5M16 20v-7M3 20h18',
  calendrier: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  exercices: 'M3 9v6M6 7v10M18 7v10M21 9v6M6 12h12',
  reglages: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4',
}
export default function Icone({ nom }: { nom: keyof typeof traces }) {
  return <svg className="icone" viewBox="0 0 24 24" aria-hidden="true"><path d={traces[nom]} /></svg>
}
