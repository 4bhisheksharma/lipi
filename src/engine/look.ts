import { everyday } from './everyday.ts'
import { createGuesser } from './guess.ts'
import { createMatcher, type Found, type Habits, type Lexicon } from './match.ts'

/** How a small word typed after another is joined to it, and the ways people type it. */
const joined: Array<[ending: string, typed: string]> = [
  ['को', 'ko'],
  ['का', 'ka kaa'],
  ['की', 'ki kee'],
  ['ले', 'le lay'],
  ['लाई', 'lai laai lae laii'],
  ['मा', 'ma maa'],
  ['बाट', 'bata baata baat'],
  ['देखि', 'dekhi'],
  ['सम्म', 'samma sama'],
  ['सँग', 'sanga sangha snga'],
  ['सँगै', 'sangai'],
  ['तिर', 'tira'],
  ['हरू', 'haru hru'],
  ['हरूको', 'haruko'],
  ['हरूका', 'haruka'],
  ['हरूले', 'harule'],
  ['हरूलाई', 'harulai harulaai'],
  ['हरूमा', 'haruma'],
  ['हरूसँग', 'harusanga'],
  ['हरूबाट', 'harubata'],
  ['कै', 'kai'],
  ['मै', 'mai'],
  ['वाला', 'wala'],
]
const endings = joined.flatMap(([ending, typed]) => typed.split(' ').map((letters) => [letters, ending] as const)).sort((a, b) => b[0].length - a[0].length)
export const endingFor = new Map(endings)

/** What a spelling guessed from its letters alone pays, next to one that is a known word. */
const UNKNOWN = 6
/** What a fixed spelling is ahead by. */
const FIXED = 4

const swallowed: Array<[RegExp, string, number]> = [
  [/ira(?=k[oai]|x|ch)/, 'irahe', 2],
  [/([aiu])(k[oai])$/, '$1e$2', 2.4],
]
const VERBAL = /(?:ेको|एको|ेर|एर|ने|नु|नुस्|नुहोस्|ा|दा|दै|े|ए|ी|ई|ऊ|औं|ौं|औ|ौ|ोस्|ओस्)$/

export interface Lists {
  lexicon: Lexicon
  habits: Habits
  /** English words, spelt the way Nepali spells them. */
  english: Array<[typed: string, word: string]>
}

/** गर्यो is written गर्‍यो: before some vowels the र keeps its short stroke. */
export const tidy = (word: string) => word.replace(/र्य(?=[ोौ]|ाउ|ाए|ाइ|ाई)/g, 'र्‍य')

/** Sooo and hajurrr are so and hajur. */
export const plain = (typed: string) => typed.toLowerCase().replace(/[^a-z]/g, '').replace(/(.)\1{2,}/g, '$1')

export function createLook({ lexicon, habits, english }: Lists) {
  const words = [...lexicon.words]
  const { find } = createMatcher({ ...lexicon, words }, habits)
  const guess = createGuesser(
    words.map(([word]) => word),
    habits,
  )
  const fixed = new Map<string, string>(english)
  for (const line of everyday.trim().split('\n'))
    for (const entry of line.split('|')) {
      const gap = entry.indexOf(' ')
      fixed.set(entry.slice(0, gap), entry.slice(gap + 1))
    }

  function search(typed: string): Found[] {
    const best = new Map<string, number>()
    const add = (word: string, cost: number) => {
      word = tidy(word)
      if (cost < (best.get(word) ?? Infinity)) best.set(word, cost)
    }
    for (const { word, cost } of find(typed)) add(word, cost)
    // Talk swallows sounds: garirako is गरिरहेको, banako is बनाएको.
    for (const [shape, full, price] of swallowed) if (shape.test(typed)) for (const { word, cost } of find(typed.replace(shape, full), 3)) add(word, cost + price)
    // Any verb can be turned round with न.
    if (/^na[^aeiou]..|^na(?:aa|u)/.test(typed)) for (const { word, cost } of find(typed.slice(2), 4)) if (VERBAL.test(word)) add(`न${word}`, cost + 3.6)
    const least = Math.min(...best.values())
    // A guess always has an answer, so names nobody listed still come out.
    for (const { word, cost } of guess(typed)) add(word, cost + UNKNOWN)
    const word = fixed.get(typed)
    if (word) add(word, Math.min(least, 20) - FIXED)
    else
      for (const [letters, ending] of endings) {
        // Officema is अफिस and मा.
        const start = typed.length > letters.length + 1 && typed.endsWith(letters) ? fixed.get(typed.slice(0, -letters.length)) : undefined
        if (start && !start.includes(' ')) add(start + ending, least > 13 ? Math.min(least, 20) - 2 : least + 2)
      }
    return [...best].map(([word, cost]) => ({ word, cost })).sort((a, b) => a.cost - b.cost)
  }

  const seen = new Map<string, Found[]>()
  /** The likeliest words for some letters, best first. There is always at least one. */
  function look(typed: string): Found[] {
    let found = seen.get(typed)
    if (!found) {
      found = search(typed)
      if (seen.size > 4000) seen.clear()
      seen.set(typed, found)
    }
    return found
  }
  return { look, isFixed: (typed: string) => fixed.has(typed) }
}
