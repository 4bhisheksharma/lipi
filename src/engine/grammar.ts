import type { Lexicon } from './match.ts'

/** 1 is I, 11 is we, 2 is you, 22 is the polite you, 3 is everybody else. */
export type Person = 1 | 11 | 2 | 22 | 3

export interface Verb {
  person: Person
  /** गरेको: ends a sentence in talk, but only where nothing follows. */
  loose: boolean
  /** Told to do something: गर, जाऊ, गर्नुस्. */
  order: boolean
  stem: string
}

const set = (list: string) => new Set(list.split(' '))

const PERSON: Array<[RegExp, Person]> = [
  [/(?:नुहोस्|नुस्|नुहुन्छ|नुहुन्न|नुहुनेछ|नुहुन्थ्यो|नुहुँदैन|नुभयो|नुभएन|नुहोला|नोस्)$/, 22],
  [/(?:छु|थें|थिएँ|ें|एँ|नँ|ूँ|ऊँ|ूँला|ऊँला|ूला|ऊला)$/, 1],
  [/(?:छौं|यौं|नौं|ौं|औं|ौंला|औंला)$/, 11],
  [/(?:छौ|छस्|यौ|नौ|नस्|औ|ौ|ौला|औला|लास्|िस्|इस्|ऊ|ू|हाल|राख)$/, 2],
  [/(?:छ|छन्|छे|छिन्|छेस्|यो|ए|े|थे|थिन्|ला|लान्|लिन्|न्न|न्नन्|ैन|ेन|एन|नन्|िन्|इन्|ोस्|ओस्|ून्|ऊन्)$/, 3],
]
const LOOSE = /(?:ेको|एको|राखेको|भएको)$/
const NOT_AN_END = /(?:ुन्जेल|ीकन|ईकन)$/

/** The verbs "to be" don't follow the pattern. */
const BE: Record<string, Person> = {}
for (const [person, list] of [
  [1, 'हुँ छु छैनँ होइनँ थिएँ थिइनँ रहेछु'],
  [11, 'हौं छौं छैनौं होइनौं थियौं थिएनौं रहेछौं'],
  [2, 'हौ छौ छस् छैनौ होइनौ थियौ थिएनौ रहेछौ छैनस् होस्'],
  [3, 'हो हुन् छ छन् छे छिन् छैन छैनन् होइन होइनन् हैन थियो थिए थिइन् थिएन थिएनन् भो होला होलान् रहेछ रहेछन् रहेनछ चाहियो चाहिन्छ चाहिँदैन पुग्छ'],
] as const)
  for (const word of list.split(' ')) BE[word] = person

/** Orders with no ending look like nouns (सुन is also gold), so only these everyday ones count. */
const BARE = set('गर भन हेर सुन बस राख पढ लेख सोच उठ सुत पर्ख छोड खोल खेल बोल हाँस खोज सोध रोक चढ माग')
/** These happen to somebody, so a missing "I" is not to be guessed. */
const IMPERSONAL = set('लाग पर हु भ मिल चाहि सकि हो छ दुख')

export function createGrammar({ verbs, endings }: Pick<Lexicon, 'verbs' | 'endings'>) {
  const stems = new Map<string, string>()
  for (const [stem, kind] of verbs) stems.set(stem, (stems.get(stem) ?? '') + kind)
  const known = new Map(Object.entries(endings).map(([kind, list]) => [kind, new Set(list.map(([ending]) => ending))]))
  const seen = new Map<string, Verb | null>()

  function work(word: string): Verb | null {
    if (BE[word]) return { person: BE[word], loose: false, order: false, stem: 'हो' }
    if (BARE.has(word) || (word.startsWith('न') && BARE.has(word.slice(1)))) return { person: 2, loose: false, order: true, stem: word }
    // जाऊ, देऊ, नबोलाऊ
    if (word.endsWith('ऊ')) for (const bare of [word, word.replace(/^न/, '')]) if (stems.has(bare.slice(0, -1)) || /^(?:देऊ|लेऊ|होऊ|जाऊ)$/.test(bare)) return { person: 2, loose: false, order: true, stem: bare.slice(0, -1) }
    if (NOT_AN_END.test(word)) return null
    for (const bare of word.startsWith('न') ? [word, word.slice(1)] : [word])
      for (let i = bare.length - 1; i > 0; i--) {
        const stem = bare.slice(0, i)
        const kinds = stems.get(stem)
        if (!kinds) continue
        const ending = bare.slice(i)
        if (![...kinds].some((kind) => known.get(kind)!.has(ending))) continue
        if (LOOSE.test(ending) || ending === 'ने') return { person: 3, loose: true, order: false, stem }
        for (const [shape, person] of PERSON) if (shape.test(ending)) return { person, loose: false, order: /^(?:ू|ऊ|.*नुस्|.*नुहोस्|.*नोस्|.*देऊ|ओस्|ोस्)$/.test(ending), stem }
      }
    return null
  }

  /** What a verb says about who did it, or null for anything that can't end a sentence. */
  function verb(word: string): Verb | null {
    const plain = word.replaceAll('\u200d', '')
    let found = seen.get(plain)
    if (found === undefined) seen.set(plain, (found = work(plain)))
    return found
  }
  return { verb, impersonal: (found: Verb) => IMPERSONAL.has(found.stem) }
}

/** The same verb for another person where only the nasal differs: गरे they did, गरें I did. */
export function agree(word: string, person: Person): string {
  const swap = (from: RegExp, to: string) => (word = word.replace(from, to))
  if (person === 11) {
    swap(/ौ$/, 'ौं')
    swap(/औ$/, 'औं')
    swap(/ौला$/, 'ौंला')
    swap(/औला$/, 'औंला')
  } else if (person === 2 || person === 22) {
    swap(/ौं$/, 'ौ')
    swap(/औं$/, 'औ')
    swap(/ौंला$/, 'ौला')
    swap(/औंला$/, 'औला')
  }
  if (person === 1) {
    swap(/([^न])े$/, '$1ें')
    swap(/ए$/, 'एँ')
    swap(/न्न$/, 'न्नँ')
    swap(/ऊ$/, 'ऊँ')
    swap(/ू$/, 'ूँ')
    swap(/ूला$/, 'ूँला')
    swap(/ऊला$/, 'ऊँला')
    swap(/^(छैन|होइन)$/, '$1ँ')
  } else {
    swap(/ें$/, 'े')
    swap(/एँ$/, 'ए')
    swap(/ऊँ$/, 'ऊ')
    swap(/^(छैन|होइन)ँ$/, '$1')
  }
  return word
}
