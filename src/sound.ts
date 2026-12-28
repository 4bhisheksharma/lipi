import { degree } from './kit/instruments.ts'
import { glow, soothe } from './kit/music.ts'
import { hiss, play, setUpSound, whenSoundStarts } from './kit/sound.ts'

setUpSound({ tail: 5, brightness: 0.16 })

const ROOT = -7
const scale = [0, 2, 4, 7, 9]

/** Very quiet, for company while you write. */
export const startMusic = () =>
  whenSoundStarts((desk) => {
    const player = soothe(desk, {
      root: ROOT,
      chords: [[-12, 0, 4, 7], [-15, -3, 4, 9], [-19, -3, 0, 5], [-17, -5, 2, 7]],
      slow: 11,
      gain: 0.03,
      hum: 0.022,
      air: 0.012,
      open: 0.42,
      flute: { gain: 0.02, rest: [16, 30], beat: 1.15 },
    })
    return player.stop
  })

let step = 3
/** A brush lifting off the page, with a faint note that wanders up and down as you go. */
export const wrote = () =>
  play((desk) => {
    step = Math.max(0, Math.min(8, step + [-2, -1, 1, 1, 2][Math.floor(Math.random() * 5)]))
    hiss(desk, { colour: 'pink', freq: 1100, to: 500, q: 0.6, gain: 0.014, attack: 0.05, decay: 0.16, room: 0.1 })
    glow(desk, { freq: degree(ROOT, scale, step), gain: 0.016, length: 2.4, pan: (step - 4) * 0.1, room: 0.8 }, 0.12)
  })

export const copied = () =>
  play((desk) => {
    const now = desk.ctx.currentTime
    ;[5, 7, 9].forEach((note, i) => glow(desk, { freq: degree(ROOT, scale, note), gain: 0.022, length: 3, when: now + i * 0.16, room: 0.9 }, 0.12))
  })
