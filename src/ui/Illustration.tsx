import type { Exercice, Pose, Point } from '../lib/types'

// Les poses des données ne donnent que les articulations : ce composant les habille.

const plus = (a: Point, x: number, y: number): Point => [a[0] + x, a[1] + y]
const unite = (a: Point, b: Point): Point => {
  const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
  return [(b[0] - a[0]) / d, (b[1] - a[1]) / d]
}

/** Segment de membre effilé, de largeur la en a et lb en b, à bouts ronds. */
function Membre({ a, b, la, lb, cl }: { a: Point; b: Point; la: number; lb: number; cl: string }) {
  const [ux, uy] = unite(a, b)
  const [ra, rb, nx, ny] = [la / 2, lb / 2, -uy, ux]
  return (
    <g className={cl}>
      <path d={`M${a[0] + nx * ra} ${a[1] + ny * ra}L${b[0] + nx * rb} ${b[1] + ny * rb}L${b[0] - nx * rb} ${b[1] - ny * rb}L${a[0] - nx * ra} ${a[1] - ny * ra}Z`} />
      <circle cx={a[0]} cy={a[1]} r={ra} />
      <circle cx={b[0]} cy={b[1]} r={rb} />
    </g>
  )
}

/** Sens du regard, perpendiculaire à l'axe cou-tête (vaut debout, penché, à plat ventre et sur le dos). */
const regard = (pose: Pose): Point => { const [x, y] = unite(pose.s, pose.h); return [-y, x] }

function Jambe({ hanche, genou, pied, face, vers, cl, pointe }: { hanche: Point; genou: Point; pied: Point; face: boolean; vers: Point; cl: string; pointe?: Point }) {
  const [dx, dy] = unite(genou, pied)
  // tibia plutôt vertical : pied à plat vers l'avant ; tibia couché : pointe vers le sol (ou le plafond sur le dos)
  const bout: Point = pointe ? pointe : face ? plus(pied, pied[0] < 50 ? -2 : 2, 1.2)
    : Math.abs(dy) > Math.abs(dx) ? plus(pied, 5.5, 1) : plus(pied, 0.5, vers[1] < -0.5 ? -4 : 4)
  return (
    <g className={cl}>
      <Membre a={genou} b={pied} la={5} lb={3} cl="peau" />
      <Membre a={hanche} b={genou} la={7.5} lb={5} cl="peau" />
      <Membre a={hanche} b={[hanche[0] + (genou[0] - hanche[0]) * 0.65, hanche[1] + (genou[1] - hanche[1]) * 0.65]} la={8.6} lb={6.4} cl="short" />
      <Membre a={pied} b={bout} la={4} lb={3} cl="chaussure" />
    </g>
  )
}

function Bras({ epaule, coude, main, cl }: { epaule: Point; coude: Point; main: Point; cl: string }) {
  return (
    <g className={cl}>
      <Membre a={epaule} b={coude} la={4.8} lb={3.6} cl="peau" />
      <Membre a={coude} b={main} la={3.8} lb={2.6} cl="peau" />
      <Membre a={epaule} b={[(epaule[0] + coude[0]) / 2, (epaule[1] + coude[1]) / 2]} la={6} lb={4.8} cl="haut" />
      <circle className="peau" cx={main[0]} cy={main[1]} r="2" />
    </g>
  )
}

function Tete({ pose, face }: { pose: Pose; face: boolean }) {
  const [hx, hy] = pose.h
  const [ux, uy] = unite(pose.s, pose.h)
  const [rx, ry] = regard(pose)
  const P = (avant: number, haut: number) => `${hx + rx * avant + ux * haut} ${hy + ry * avant + uy * haut}`
  return (
    <g>
      <Membre a={pose.s} b={pose.h} la={4} lb={3.6} cl="peau" />
      <circle className="peau" cx={hx} cy={hy} r="5.6" />
      {face ? (
        <>
          <path className="cheveux" d={`M${P(-5.8, 0.5)}C${P(-6, 8)} ${P(6, 8)} ${P(5.8, 0.5)}C${P(3, 4)} ${P(-3, 4)} ${P(-5.8, 0.5)}Z`} />
          {[-2, 2].map(k => <circle key={k} className="oeil" cx={hx + rx * k} cy={hy + ry * k} r="0.75" />)}
        </>
      ) : (
        <>
          <path className="cheveux" d={`M${P(4, 4)}C${P(1, 7.5)} ${P(-7, 6.5)} ${P(-5.8, -1)}L${P(-4, -2.5)}C${P(-3, 2)} ${P(0, 3.5)} ${P(4, 4)}Z`} />
          <circle className="oeil" cx={hx + rx * 2.8 + ux * 0.8} cy={hy + ry * 2.8 + uy * 0.8} r="0.85" />
          <Membre a={[hx + rx * 4.8, hy + ry * 4.8]} b={[hx + rx * 6.3 - ux, hy + ry * 6.3 - uy]} la={2} lb={1.2} cl="peau" />
        </>
      )}
    </g>
  )
}

function Kettlebell({ c }: { c: Point }) {
  return (
    <g className="kb">
      <path d={`M${c[0] - 3} ${c[1] - 2.5}C${c[0] - 4} ${c[1] - 9} ${c[0] + 4} ${c[1] - 9} ${c[0] + 3} ${c[1] - 2.5}`} />
      <circle cx={c[0]} cy={c[1]} r="4.8" />
    </g>
  )
}

/** Flèche entre la position de départ et d'arrivée de l'articulation qui bouge le plus. */
function Fleche({ de, a }: { de: Pose; a: Pose }) {
  const trajets = (['m1', 'm2', 'p', 's', 'f1'] as const)
    .filter(k => de[k] && a[k]).map(k => [de[k]!, a[k]!] as const)
    .map(([x, y]) => ({ x, y, d: Math.hypot(y[0] - x[0], y[1] - x[1]) }))
  const t = trajets.reduce((m, x) => (x.d > m.d ? x : m))
  if (t.d < 7) return null
  const [ux, uy] = unite(t.x, t.y)
  // décalée sur le côté pour ne pas couvrir le corps
  const n: Point = -uy * ((t.y[0] + t.x[0]) / 2 - a.p[0]) + ux * ((t.y[1] + t.x[1]) / 2 - a.p[1]) >= 0 ? [-uy, ux] : [uy, -ux]
  const d0 = plus(t.x, n[0] * 8, n[1] * 8), d1 = plus(t.y, n[0] * 8, n[1] * 8)
  return (
    <g className="fleche">
      <line x1={d0[0]} y1={d0[1]} x2={d1[0]} y2={d1[1]} />
      <path d={`M${d1[0]} ${d1[1]}L${d1[0] - ux * 4 - uy * 2.5} ${d1[1] - uy * 4 + ux * 2.5}L${d1[0] - ux * 4 + uy * 2.5} ${d1[1] - uy * 4 - ux * 2.5}Z`} />
    </g>
  )
}

function Figure({ pose, avant, poses, titre, cadre }: { pose: Pose; avant?: Pose; poses: Exercice['poses']; titre: string; cadre: number[] }) {
  const { s, p } = pose
  const face = !!poses.face && !poses.tapis // de face et debout : épaules et hanches écartées
  const de_face = !!poses.face
  const vers = regard(pose)
  const [ox, oy] = face ? [5.5, 0] : [0, 0]
  const hx = face ? 3.5 : 0
  // en vue de côté, le membre éloigné absent des données est dessiné juste derrière
  const loin = (x: Point | undefined, proche: Point) => x ?? plus(proche, -2.5, -1.2)
  const bras2 = <Bras cl={face ? '' : 'loin'} epaule={plus(s, ox, oy)} coude={loin(pose.e2, pose.e1)} main={loin(pose.m2, pose.m1)} />
  const jambe2 = <Jambe cl={face ? '' : 'loin'} hanche={plus(p, hx, 0)} genou={loin(pose.k2, pose.k1)} pied={loin(pose.f2, pose.f1)} face={face} vers={vers} />
  return (
    <figure>
      <svg viewBox={cadre.join(' ')} role="img" aria-label={titre}>
        {poses.tapis && <rect className="tapis" x={cadre[0] + 2} y="92" width={cadre[2] - 4} height="2" rx="1" />}
        <line className="sol" x1={cadre[0]} y1="94" x2={cadre[0] + cadre[2]} y2="94" />
        {poses.mur && <rect className="mur" x={poses.mur} y={cadre[1]} width="3" height={94 - cadre[1]} />}
        {bras2}
        {jambe2}
        <Jambe cl="" hanche={plus(p, -hx, 0)} genou={pose.k1} pied={pose.f1} face={face} vers={vers} pointe={pose.o1} />
        <Membre a={s} b={p} la={face ? 14 : 10} lb={face ? 10 : 9} cl="haut" />
        <Membre a={[p[0] + (s[0] - p[0]) * 0.18, p[1] + (s[1] - p[1]) * 0.18]} b={p} la={face ? 10.4 : 9.4} lb={face ? 10.4 : 9.4} cl="short" />
        <Tete pose={pose} face={de_face} />
        <Bras cl="" epaule={plus(s, -ox, -oy)} coude={pose.e1} main={pose.m1} />
        {pose.bande && <polyline className="bande" points={pose.bande.map(x => x.join(',')).join(' ')} />}
        {pose.kb && <Kettlebell c={pose.kb} />}
        {avant && !poses.sansFleche && <Fleche de={avant} a={pose} />}
      </svg>
      <figcaption>{titre}</figcaption>
    </figure>
  )
}

/** Cadrage commun aux deux positions, au plus près du personnage. */
function cadrer({ debut, fin, mur, inter = [] }: Exercice['poses']) {
  const pts = [debut, ...inter, fin].flatMap(o => Object.values(o).flatMap(v => (Array.isArray(v[0]) ? (v as Point[]) : [v as Point])))
  const xs = pts.map(q => q[0]).concat(mur ? [mur + 3] : [])
  const gauche = Math.min(...xs) - 11, droite = Math.max(...xs) + 11
  const haut = Math.min(...pts.map(q => q[1])) - 10
  let largeur = droite - gauche
  const hauteur = 97 - haut
  const minimum = hauteur * 0.75
  const x = largeur < minimum ? gauche - (minimum - largeur) / 2 : gauche
  largeur = Math.max(largeur, minimum)
  return [x, haut, largeur, hauteur].map(v => Math.round(v))
}

export default function Illustration({ exercice }: { exercice: Pick<Exercice, 'poses' | 'illustrationDouteuse'> }) {
  const { poses } = exercice
  const cadre = cadrer(poses)
  const large = cadre[2] / cadre[3] > 1.25 // mouvements au sol : une image par ligne
  return (
    <div className={large ? 'illustrations large' : 'illustrations'}>
      <Figure pose={poses.debut} poses={poses} titre="Début" cadre={cadre} />
      {poses.inter?.map((x, i) => <Figure key={i} pose={x} poses={poses} titre={`Étape ${i + 2}`} cadre={cadre} />)}
      <Figure pose={poses.fin} avant={poses.debut} poses={poses} titre="Fin" cadre={cadre} />
      <p className="note">{poses.face ? 'Vue de face.' : 'Vue de côté.'}</p>
      {exercice.illustrationDouteuse && <p className="definition">Illustration pas assez claire. {exercice.illustrationDouteuse}</p>}
    </div>
  )
}
