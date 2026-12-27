import type { Found, Habits } from './match.ts'
import { spell, unspell } from './script.ts'

/** How many different sounds there can be, counting the end of a word. */
const N = 80
const WIDTH = 24

interface Step {
  sounds: string
  a: number
  b: number
  cost: number
}

/**
 * For names and words nobody listed. It knows which sounds tend to follow each other in Nepali,
 * and works from left to right keeping the likeliest few spellings.
 */
export function createGuesser(words: Iterable<string>, habits: Habits) {
  const code = new Map<string, number>([['', 0]])
  const id = (sound: string) => {
    let n = code.get(sound)
    if (n === undefined) code.set(sound, (n = code.size))
    return n
  }
  for (const sound of Object.keys(habits)) id(sound)
  const one = new Float32Array(N)
  const two = new Float32Array(N * N)
  const three = new Float32Array(N * N * N)
  const seen2 = new Float32Array(N)
  const seen3 = new Float32Array(N * N)
  const kinds2 = new Float32Array(N)
  const kinds3 = new Float32Array(N * N)
  let all = 0
  const count = (sounds: string) => {
    let [a, b] = [0, 0]
    for (let i = 0; i <= sounds.length; i++) {
      const c = i < sounds.length ? id(sounds[i]) : 0
      one[c]++
      all++
      if (!two[b * N + c]++) kinds2[b]++
      seen2[b]++
      if (!three[(a * N + b) * N + c]++) kinds3[a * N + b]++
      seen3[a * N + b]++
      ;[a, b] = [b, c]
    }
  }
  for (const word of words) count(spell(word))
  // Pairs and triples that were never seen fall back on shorter ones.
  const price = (a: number, b: number, c: number) => {
    const p1 = (one[c] + 0.5) / (all + N * 0.5)
    const p2 = (two[b * N + c] + kinds2[b] * p1) / (seen2[b] + kinds2[b] || 1)
    const ab = a * N + b
    const p3 = (three[ab * N + c] + kinds3[ab] * p2) / (seen3[ab] + kinds3[ab] || 1)
    return -Math.log((seen3[ab] ? p3 : p2) || 1e-9)
  }
  // The other way round: which sounds may each letter stand for?
  const quiet: Array<[string, number, number]> = []
  const starts = new Map<string, Array<[letters: string, sound: string, id: number, cost: number]>>()
  for (const [sound, list] of Object.entries(habits))
    for (const [letters, cost] of list) {
      if (!letters) quiet.push([sound, id(sound), cost])
      else starts.set(letters[0], [...(starts.get(letters[0]) ?? []), [letters, sound, id(sound), cost]])
    }

  /** Different spellings that end the same way go on the same way, so only the best of each is kept, and only the best few of those. */
  function trim(list: Step[]) {
    const best = new Map<number, Step>()
    for (const step of list) {
      const key = step.a * N + step.b
      const other = best.get(key)
      if (!other || step.cost < other.cost) best.set(key, step)
    }
    return [...best.values()].sort((x, y) => x.cost - y.cost).slice(0, WIDTH)
  }
  const go = (step: Step, sound: string, c: number, cost: number): Step => ({ sounds: step.sounds + sound, a: step.b, b: c, cost: step.cost + cost + price(step.a, step.b, c) })

  return function guess(typed: string, keep = 4): Found[] {
    const line: Step[][] = Array.from({ length: typed.length + 4 }, () => [])
    line[0].push({ sounds: '', a: 0, b: 0, cost: 0 })
    for (let i = 0; i <= typed.length; i++) {
      let steps = trim(line[i])
      if (i) {
        // Some sounds need no letters, like the vowel that ends राम. There can be two in a row, but no more.
        const more = trim(steps.flatMap((step) => quiet.map(([sound, c, cost]) => go(step, sound, c, cost))))
        steps = trim([...steps, ...more, ...more.flatMap((step) => quiet.map(([sound, c, cost]) => go(step, sound, c, cost)))])
      }
      line[i] = steps
      if (i === typed.length) break
      for (const step of steps) {
        for (const [letters, sound, c, cost] of starts.get(typed[i]) ?? []) if (typed.startsWith(letters, i)) line[i + letters.length].push(go(step, sound, c, cost))
        // A letter that fits nowhere is left out, so there is always an answer.
        line[i + 1].push({ ...step, cost: step.cost + 14 })
      }
    }
    const done = new Map<string, number>()
    for (const { sounds, a, b, cost } of line[typed.length]) {
      const word = unspell(sounds)
      // A word can be reached with the wrong idea of which vowels are silent. That way counts for less.
      const total = cost + price(a, b, 0) + (sounds === spell(word) ? 0 : 3)
      if (word && total < (done.get(word) ?? Infinity)) done.set(word, total)
    }
    return [...done].map(([word, cost]) => ({ word, cost })).sort((x, y) => x.cost - y.cost).slice(0, keep)
  }
}
