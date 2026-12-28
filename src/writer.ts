import type { Ask } from './engine/lipi.worker.ts'
import Helper from './engine/lipi.worker.ts?worker'
import type { Choices, Piece } from './engine/sentence.ts'

/**
 * The dictionary lives in a worker, so typing stays smooth while it loads and thinks.
 * Each asker only wants its latest question answered: older ones that are still waiting are dropped.
 */
export function createAsker() {
  let latest: Omit<Ask, 'id'> | null = null
  let busy = false
  let tell: (pieces: Piece[], text: string) => void = () => {}
  const send = () => {
    if (busy || !latest) return
    const { text } = latest
    busy = true
    ask(latest, (pieces) => {
      busy = false
      tell(pieces, text)
      send()
    })
    latest = null
  }
  return {
    ask(text: string, choices: Choices = {}, marks = true) {
      latest = { text, choices, marks }
      send()
    },
    listen(to: typeof tell) {
      tell = to
      return () => {
        tell = () => {}
      }
    },
  }
}

let helper: Worker | null = null
let count = 0
const waiting = new Map<number, (pieces: Piece[]) => void>()
function ask(question: Omit<Ask, 'id'>, then: (pieces: Piece[]) => void) {
  if (!helper) {
    helper = new Helper()
    helper.onmessage = ({ data }: MessageEvent<{ id: number; pieces: Piece[] }>) => {
      waiting.get(data.id)?.(data.pieces)
      waiting.delete(data.id)
    }
  }
  waiting.set(++count, then)
  helper.postMessage({ ...question, id: count })
}
