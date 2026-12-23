/*
 * Eigene Strichfiguren für Übungen, zu denen es in free-exercise-db kein passendes Foto gibt.
 * Als data:-URI im Seed, damit sie ohne neue APK und ohne Netz erscheinen.
 */
type P = [number, number]
const BODY = '#1E293B', ACTIVE = '#EF4444', MAT = '#BFDBFE', HINT = '#94A3B8'

const line = (pts: P[], color = BODY, width = 9) =>
  `<polyline points="${pts.map((p) => p.join(',')).join(' ')}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`
const head = ([x, y]: P) => `<circle cx="${x}" cy="${y}" r="15" fill="${BODY}"/>`
const text = (x: number, y: number, s: string, size = 15) => `<text x="${x}" y="${y}" font-family="sans-serif" font-size="${size}" font-weight="700" fill="${HINT}" text-anchor="middle">${s}</text>`
/** Pfeil mit Spitze am Ende */
const arrow = (d: string) => `<path d="${d}" fill="none" stroke="${HINT}" stroke-width="4" stroke-linecap="round" marker-end="url(#a)"/>`
const floor = `<line x1="30" y1="206" x2="290" y2="206" stroke="${HINT}" stroke-width="3"/>`

const svg = (inner: string) => 'data:image/svg+xml,' + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 220" width="640" height="440"><defs><marker id="a" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="4" markerHeight="4" orient="auto"><path d="M0 0L10 5L0 10z" fill="${HINT}"/></marker></defs><rect width="320" height="220" fill="#fff"/>${inner}</svg>`,
).replace(/'/g, '%27')

/** Bauchlage von oben: Kopf oben, Arme rot. left = Ellbogen und Hand links, rechts gespiegelt */
const mirror = ([x, y]: P): P => [320 - x, y]
const prone = (elbow: P, hand: P, label: string, extra = '') => svg(
  `<rect x="105" y="8" width="110" height="204" rx="8" fill="${MAT}"/>` +
  line([[148, 128], [144, 204]]) + line([[172, 128], [176, 204]]) + line([[160, 78], [160, 128]], BODY, 26) + line([[140, 76], [180, 76]]) + head([160, 48]) +
  line([[140, 76], elbow, hand], ACTIVE) + line([[180, 76], mirror(elbow), mirror(hand)], ACTIVE) + extra + text(36, 208, 'von oben', 12) + text(284, 30, label, 22))
const Y = prone([122, 46], [104, 16], 'Y')
const T = prone([106, 76], [70, 76], 'T')
const W = prone([108, 92], [92, 58], 'W')

/** Stehende Figur von vorn */
interface Stand { hip?: P; armL: [P, P]; armR: [P, P]; legL: [P, P]; legR: [P, P]; active?: 'arms' | 'legs' | 'both'; extra?: string; behind?: string }
const stand = ({ hip = [160, 120], armL, armR, legL, legR, active = 'both', extra = '', behind = '' }: Stand) => {
  const legs = active === 'arms' ? BODY : ACTIVE, arms = active === 'legs' ? BODY : ACTIVE
  const [hx, hy] = hip
  return svg(behind + floor + line([[hx - 10, hy], ...legL], legs) + line([[hx + 10, hy], ...legR], legs) + line([[160, 70], hip], BODY, 24) + line([[140, 66], [180, 66]]) +
    head([160, 36]) + line([[140, 66], ...armL], arms) + line([[180, 66], ...armR], arms) + extra)
}
const DOWN_L: [P, P] = [[132, 96], [130, 124]], DOWN_R: [P, P] = [[188, 96], [190, 124]]
const HIPS_L: [P, P] = [[118, 92], [146, 112]], HIPS_R: [P, P] = [[202, 92], [174, 112]]
const FOOT_L: [P, P] = [[148, 162], [146, 202]], FOOT_R: [P, P] = [[172, 162], [174, 202]]
const wall = `<rect x="60" y="6" width="200" height="200" fill="#E2E8F0"/>`

const CHAIR = `<path d="M98 90V206M98 154H152V206" stroke="${HINT}" stroke-width="7" fill="none" stroke-linejoin="round"/>`
const MATTE = `<rect x="24" y="200" width="284" height="7" rx="3" fill="${MAT}"/>`

export const FIGURES = {
  prone_ytw: [Y, T, W],
  prone_w: [prone([108, 92], [92, 58], 'W', text(284, 56, 'ablegen')), prone([112, 98], [98, 64], 'W', text(284, 56, 'anheben'))],
  prone_yw_pulldown: [Y, prone([108, 92], [92, 58], 'W', arrow('M76 30V74') + arrow('M244 30V74'))],
  reverse_snow_angel: [prone([130, 108], [126, 142], ''), prone([106, 76], [70, 76], '', arrow('M84 130Q62 116 60 96') + arrow('M236 130Q258 116 260 96')), prone([122, 46], [104, 16], '')],
  step_jacks: [
    stand({ armL: DOWN_L, armR: DOWN_R, legL: FOOT_L, legR: FOOT_R }),
    stand({ armL: [[122, 40], [138, 10]], armR: [[198, 40], [182, 10]], legL: FOOT_L, legR: [[188, 160], [214, 202]], extra: arrow('M196 190H232') }),
    stand({ armL: DOWN_L, armR: DOWN_R, legL: FOOT_L, legR: FOOT_R }),
    stand({ armL: [[122, 40], [138, 10]], armR: [[198, 40], [182, 10]], legL: [[132, 160], [106, 202]], legR: FOOT_R, extra: arrow('M124 190H88') }),
  ],
  step_touch: [
    stand({ armL: [[126, 92], [148, 108]], armR: [[194, 92], [172, 108]], legL: FOOT_L, legR: [[188, 160], [210, 202]], active: 'legs', extra: arrow('M206 186H240') }),
    stand({ armL: DOWN_L, armR: DOWN_R, legL: [[150, 162], [156, 200]], legR: FOOT_R, active: 'legs', extra: arrow('M110 190H138') }),
    stand({ armL: [[126, 92], [148, 108]], armR: [[194, 92], [172, 108]], legL: [[132, 160], [110, 202]], legR: FOOT_R, active: 'legs', extra: arrow('M114 186H80') }),
    stand({ armL: DOWN_L, armR: DOWN_R, legL: FOOT_L, legR: [[170, 162], [164, 200]], active: 'legs', extra: arrow('M210 190H182') }),
  ],
  hip_opener: [
    stand({ hip: [146, 120], armL: [[112, 92], [132, 112]], armR: [[196, 92], [164, 112]], legL: [[140, 162], [136, 202]], legR: [[172, 162], [184, 202]], active: 'arms', extra: arrow('M118 140A44 14 0 0 0 202 140') }),
    stand({ hip: [174, 120], armL: [[124, 92], [156, 112]], armR: [[208, 92], [188, 112]], legL: [[148, 162], [136, 202]], legR: [[180, 162], [184, 202]], active: 'arms', extra: arrow('M118 140A44 14 0 0 0 202 140') }),
  ],
  wall_slide: [
    stand({ armL: [[104, 72], [102, 36]], armR: [[216, 72], [218, 36]], legL: FOOT_L, legR: FOOT_R, active: 'arms', behind: wall }),
    stand({ armL: [[116, 42], [128, 12]], armR: [[204, 42], [192, 12]], legL: FOOT_L, legR: FOOT_R, active: 'arms', behind: wall, extra: arrow('M84 66V26') + arrow('M236 66V26') }),
  ],
  /** Marsch und Wadenheben von der Seite */
  knee_march: [BODY, HINT].map((front) => {
    const back = front === BODY ? HINT : BODY
    return svg(floor + line([[160, 68], [138, 94], [128, 120]], back) + line([[160, 122], [160, 162], [158, 202], [174, 202]], front === BODY ? BODY : HINT) +
      line([[160, 122], [198, 124], [194, 164], [210, 164]], ACTIVE) + line([[160, 66], [160, 122]], BODY, 22) + head([162, 34]) + line([[160, 68], [186, 92], [204, 68]], front) + arrow('M230 160V118'))
  }),
  calf_raise: [0, 14].map((up) => svg(floor + `<path d="M226 206V112M226 160H262V206" stroke="${HINT}" stroke-width="6" fill="none"/>` + line([[150, 126 - up], [150, 164 - up], [148, 200 - up], [166, 204]], ACTIVE) + line([[150, 68 - up], [150, 126 - up]], BODY, 22) + head([152, 36 - up]) +
    line([[150, 70 - up], [180, 96 - up], [222, 110]]) + (up ? arrow('M112 200V168') : ''))),
  /** Seitenansichten: Kopf, Rumpf, Arme und Beine einzeln gesetzt */
  sit_to_stand: [
    svg(floor + CHAIR + line([[126, 142], [178, 142], [178, 202], [194, 202]], ACTIVE) + line([[130, 84], [126, 138]], BODY, 22) + head([138, 54]) + line([[132, 88], [156, 112], [178, 104]])),
    svg(floor + CHAIR + line([[134, 134], [184, 140], [178, 202], [194, 202]], ACTIVE) + line([[172, 88], [136, 130]], BODY, 22) + head([190, 64]) + line([[172, 90], [198, 110], [222, 104]]) + arrow('M240 100V60')),
    svg(floor + CHAIR + line([[180, 118], [180, 160], [178, 202], [194, 202]], ACTIVE) + line([[180, 64], [180, 116]], BODY, 22) + head([182, 32]) + line([[180, 68], [188, 96], [186, 122]])),
  ],
  leg_extension: [
    svg(floor + CHAIR + line([[126, 142], [178, 142], [178, 202], [194, 202]], ACTIVE) + line([[126, 82], [126, 138]], BODY, 22) + head([128, 50]) + line([[126, 86], [110, 112], [118, 138]])),
    svg(floor + CHAIR + line([[126, 142], [178, 142], [178, 202], [194, 202]], BODY) + line([[126, 140], [180, 140], [238, 138], [240, 122]], ACTIVE) + line([[126, 82], [126, 138]], BODY, 22) + head([128, 50]) + line([[126, 86], [110, 112], [118, 138]]) + arrow('M222 184V152')),
  ],
  bird_dog: [
    svg(floor + line([[112, 126], [112, 202], [74, 202]], ACTIVE) + line([[212, 122], [212, 202]], ACTIVE) + line([[114, 124], [208, 120]], BODY, 22) + head([238, 108])),
    svg(floor + line([[112, 126], [112, 202], [74, 202]]) + line([[212, 122], [212, 202]]) + line([[112, 122], [62, 120], [14, 118]], ACTIVE) + line([[212, 118], [254, 128], [300, 118]], ACTIVE) + line([[114, 124], [208, 120]], BODY, 22) + head([236, 98])),
  ],
  good_morning: [
    svg(floor + line([[160, 122], [162, 162], [158, 202], [174, 202]]) + line([[160, 66], [160, 118]], ACTIVE, 22) + head([162, 34]) + line([[160, 70], [138, 56], [152, 36]])),
    svg(floor + line([[136, 118], [160, 160], [158, 202], [174, 202]]) + line([[196, 90], [142, 114]], ACTIVE, 22) + head([226, 76]) + line([[194, 90], [196, 62], [218, 66]]) + arrow('M112 116H84') + arrow('M196 26Q236 30 252 58')),
  ],
  glute_bridge_march: [
    svg(floor + line([[186, 148], [234, 140], [230, 202], [246, 202]], ACTIVE) + line([[96, 192], [184, 150]], BODY, 22) + head([66, 190]) + line([[100, 198], [160, 202]])),
    svg(floor + line([[186, 148], [234, 140], [230, 202], [246, 202]]) + line([[186, 146], [196, 92], [240, 98]], ACTIVE) + line([[96, 192], [184, 150]], BODY, 22) + head([66, 190]) + line([[100, 198], [160, 202]]) + arrow('M262 150V104')),
  ],
  scapula_pushup: [0, 10].map((back) => svg(floor + `<rect x="252" y="10" width="12" height="196" fill="#CBD5E1"/>` + line([[136, 126], [120, 164], [100, 202], [116, 204]]) + line([[172 - back, 70], [138, 124]], BODY, 22) + head([190 - back / 2, 42]) +
    line([[172 - back, 74], [248, 72]], ACTIVE) + (back ? arrow('M150 58H124') : arrow('M130 58H156')))),
  side_leg_lift: [
    svg(floor + MATTE + line([[178, 184], [236, 188], [296, 192]]) + line([[178, 176], [236, 176], [296, 178]], ACTIVE) + line([[88, 178], [176, 180]], BODY, 22) + head([56, 172]) + line([[92, 188], [66, 196], [34, 194]]) + text(60, 40, 'Seitlage')),
    svg(floor + MATTE + line([[178, 184], [236, 188], [296, 192]]) + line([[178, 174], [230, 142], [280, 110]], ACTIVE) + line([[88, 178], [176, 180]], BODY, 22) + head([56, 172]) + line([[92, 188], [66, 196], [34, 194]]) + text(60, 40, 'Seitlage') + arrow('M296 160V122')),
  ],
  /** Seil kreist neben dem Körper, Füße marschieren */
  rope_swing: [0, 1].map((up) => stand({ armL: DOWN_L, armR: [[200, 94], [222, 104]], legL: up ? [[142, 146], [146, 180]] : FOOT_L, legR: up ? FOOT_R : [[178, 146], [174, 180]],
    behind: `<ellipse cx="248" cy="118" rx="26" ry="86" fill="none" stroke="${ACTIVE}" stroke-width="4"/>`, extra: arrow(up ? 'M292 90V150' : 'M292 150V90') })),
  standing_crunch: [
    stand({ armL: [[108, 52], [144, 30]], armR: [[212, 52], [176, 30]], legL: FOOT_L, legR: FOOT_R }),
    svg(floor + line([[150, 122], [150, 162], [148, 202], [164, 202]]) + line([[150, 122], [194, 104], [190, 146]], ACTIVE) + line([[168, 74], [150, 120]], BODY, 24) + head([188, 48]) + line([[168, 76], [202, 82], [196, 50]], ACTIVE) + arrow('M226 140V104')),
  ],
}
