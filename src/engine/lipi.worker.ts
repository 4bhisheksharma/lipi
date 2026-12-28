import english from './data/english.txt?raw'
import pairs from './data/pairs.txt?raw'
import rules from './data/rules.json'
import words from './data/words.txt?raw'
import { unpack, type Packed } from './data.ts'
import { createWriter, type Choices } from './sentence.ts'

export interface Ask {
  id: number
  text: string
  choices: Choices
  marks: boolean
}

const write = createWriter(unpack({ words, pairs, english, rules: rules as unknown as Packed['rules'] }))
onmessage = ({ data }: MessageEvent<Ask>) => postMessage({ id: data.id, pieces: write(data.text, data.choices, data.marks) })
