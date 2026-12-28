import type { Data } from './sentence.ts'

export interface Packed {
  words: string
  pairs: string
  english: string
  rules: Pick<Data['lexicon'], 'verbs' | 'endings' | 'tails'> & Pick<Data, 'habits'>
}

/** Undoes the packing. Words are in order, so each only says how much of the last one it shares. */
export function unpack({ words, pairs, english, rules }: Packed): Data {
  const list: Array<[string, number]> = []
  let last = ''
  for (const [, shared, rest, cost] of words.matchAll(/([0-9a-z])([^!-~]*)([!-~])/g)) {
    last = last.slice(0, parseInt(shared, 36)) + rest
    list.push([last, (cost.charCodeAt(0) - 33) / 6.6 + 2])
  }
  const together = new Map<string, number>()
  for (const line of pairs.split('\n')) {
    const gap = line.indexOf(' ')
    for (const [, right, bonus] of line.slice(gap + 1).matchAll(/([^\d]+)(\d)/g)) together.set(`${line.slice(0, gap)} ${right}`, Number(bonus) / 1.5)
  }
  return {
    lexicon: { words: list, verbs: rules.verbs, endings: rules.endings, tails: rules.tails },
    habits: rules.habits,
    english: english.split('\n').map((line) => {
      const gap = line.indexOf(' ')
      return [line.slice(0, gap), line.slice(gap + 1)]
    }),
    pairs: together,
  }
}
