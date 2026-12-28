import { CONSONANT, spell, unspell } from './script.ts'

/** For each sound, the letters people type for it and how unusual that is (0 is always). */
export type Habits = Record<string, Array<[letters: string, cost: number]>>

export interface Lexicon {
  /** Whole words. The cost is how rare a word is. */
  words: Iterable<[word: string, cost: number]>
  /** Verb stems, each with the set of endings it takes. */
  verbs: Iterable<[stem: string, kind: string, cost: number]>
  endings: Record<string, Array<[ending: string, cost: number]>>
  /** What may be joined to the end of a word: को, मा, हरू… */
  tails: Array<[tail: string, cost: number]>
}

export interface Found {
  word: string
  cost: number
}

const SILENT = 0
/** Most endings joined to one word, as in साथी+हरू+को. */
const JOINS = 3

/** Every word shares its beginning with others, so they are kept as a tree and searched all at once. */
export function createMatcher({ words, verbs, endings, tails }: Lexicon, habits: Habits) {
  let room = 1 << 18
  let size = 0
  let sound = new Uint16Array(room)
  let child = new Int32Array(room)
  let sibling = new Int32Array(room)
  let ends = new Float32Array(room)
  let best = new Float32Array(room)
  let next = new Int32Array(room)

  function node(unit: number) {
    if (size === room) {
      room *= 2
      const grow = <T extends Uint16Array | Int32Array | Float32Array>(old: T): T => {
        const made = new (old.constructor as new (size: number) => T)(room)
        made.set(old)
        return made
      }
      ;[sound, child, sibling, ends, best, next] = [grow(sound), grow(child), grow(sibling), grow(ends), grow(best), grow(next)]
    }
    sound[size] = unit
    ends[size] = best[size] = Infinity
    return size++
  }
  function add(root: number, sounds: string, cost: number, then = 0) {
    let at = root
    if (cost < best[at]) best[at] = cost
    for (let i = 0; i < sounds.length; i++) {
      const unit = sounds.charCodeAt(i)
      let to = child[at]
      while (to && sound[to] !== unit) to = sibling[to]
      if (!to) {
        to = node(unit)
        sibling[to] = child[at]
        child[at] = to
      }
      at = to
      if (cost < best[at]) best[at] = cost
    }
    if (cost < ends[at]) {
      ends[at] = cost
      next[at] = then
    }
  }

  node(0) // 0 means "none"
  const tailRoot = node(0)
  for (const [tail, cost] of tails) add(tailRoot, spell(tail), cost, tailRoot)
  const kinds: Record<string, number> = {}
  for (const [kind, list] of Object.entries(endings)) {
    kinds[kind] = node(0)
    // गर takes endings straight on its consonant. In सम्झ + न्छ the consonant's own "a" comes first.
    for (const [ending, cost] of list) add(kinds[kind], (ending === '' ? '5' : kind === 's' && !/^[ा-्]/.test(ending) ? '0' : '') + spell(ending, true), cost, tailRoot)
  }
  const wordRoot = node(0)
  for (const [word, cost] of words) add(wordRoot, spell(word), cost, tailRoot)
  // A stem can't stand alone: it ends at the point where its endings begin.
  const verbRoots: Record<string, number> = {}
  for (const [stem, kind, cost] of verbs) {
    const least = best[kinds[kind]]
    add((verbRoots[kind] ??= node(0)), spell(stem + 'ा').slice(0, -1) + (kind === 'p' && CONSONANT.test(stem[stem.length - 1]) ? '0' : ''), cost + least, kinds[kind])
  }
  const roots = [wordRoot, ...Object.values(verbRoots)]
  const isEnding = new Map(Object.entries(kinds).map(([kind, root]) => [root, best[root] && kind]))
  const leasts = new Map(Object.values(kinds).map((root) => [root, best[root]]))

  const typings = new Map<number, Array<[string, number]>>(Object.entries(habits).map(([unit, list]) => [unit.charCodeAt(0), list]))

  // The search always goes on from the most promising place, so it can stop at the first few it finishes.
  const most = 1 << 16
  const where = new Int32Array(most)
  const from = new Int32Array(most)
  const place = new Uint8Array(most)
  const joins = new Uint8Array(most)
  const paid = new Float32Array(most)
  const hope = new Float32Array(most)
  let heap: number[] = []
  let used = 0
  const push = (at: number, pos: number, cost: number, total: number, parent: number, joined: number) => {
    if (used === most) return
    where[used] = at
    place[used] = pos
    paid[used] = cost
    hope[used] = total
    from[used] = parent
    joins[used] = joined
    let i = heap.push(used++) - 1
    while (i) {
      const up = (i - 1) >> 1
      if (hope[heap[up]] <= hope[heap[i]]) break
      ;[heap[up], heap[i]] = [heap[i], heap[up]]
      i = up
    }
  }
  const pop = () => {
    const top = heap[0]
    const last = heap.pop()!
    if (heap.length) {
      heap[0] = last
      for (let i = 0; ; ) {
        let to = 2 * i + 1
        if (to >= heap.length) break
        if (to + 1 < heap.length && hope[heap[to + 1]] < hope[heap[to]]) to++
        if (hope[heap[i]] <= hope[heap[to]]) break
        ;[heap[i], heap[to]] = [heap[to], heap[i]]
        i = to
      }
    }
    return top
  }

  /** The likeliest words for what was typed (small letters only), best first. */
  function find(typed: string, keep = 6, margin = 9, patience = 6000): Found[] {
    heap = []
    used = 0
    for (const root of roots) push(root, 0, 0, best[root], -1, 0)
    const found = new Map<string, number>()
    let first = Infinity
    while (heap.length && patience--) {
      const now = pop()
      const total = hope[now]
      if (total > first + margin) break
      const at = where[now]
      const pos = place[now]
      if (at < 0) {
        // Finished: read the word back.
        let word = ''
        for (let i = from[now]; i >= 0; i = from[i]) {
          const unit = sound[where[i]]
          if (unit && (i === from[now] || where[i] !== where[from[i]])) word = String.fromCharCode(unit) + word
        }
        word = unspell(word)
        if (!found.has(word)) found.set(word, total)
        if (total < first) first = total
        if (found.size >= keep) break
        continue
      }
      const cost = paid[now]
      if (ends[at] < Infinity) {
        const verb = isEnding.has(next[at])
        if (pos === typed.length && !verb) push(-1, pos, cost, cost + ends[at], now, joins[now])
        if (next[at] && (verb || joins[now] < JOINS)) {
          const done = cost + ends[at] - (leasts.get(next[at]) ?? 0)
          push(next[at], pos, done, done + best[next[at]], now, joins[now] + (verb ? 0 : 1))
        }
      }
      for (let to = child[at]; to; to = sibling[to]) {
        const list = typings.get(sound[to])
        if (!list) {
          push(to, pos, cost + SILENT, cost + best[to], now, joins[now])
          continue
        }
        for (const [letters, price] of list) if (typed.startsWith(letters, pos)) push(to, pos + letters.length, cost + price, cost + price + best[to], now, joins[now])
      }
    }
    return [...found].map(([word, cost]) => ({ word, cost }))
  }
  return { find, size: () => size }
}
