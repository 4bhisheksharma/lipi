import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import type { Choices, Piece } from './engine/sentence.ts'
import { Bar } from './kit/Bar.tsx'
import { calm } from './kit/frame.ts'
import { Icon } from './kit/Icon.tsx'
import { recall, remember } from './kit/memory.ts'
import { copy } from './kit/share.ts'
import { Sheet } from './kit/Sheet.tsx'
import { sendPicture } from './picture.ts'
import { copied, startMusic, wrote } from './sound.ts'
import { createAsker } from './writer.ts'

const examples = ['mero naam sita ho', 'aaja pani paryo', 'timilai kasto cha', 'malai momo man parcha', 'dashain ma ghar aau hai']
const lessons: Array<[string, string]> = [
  ['k xa khabar', 'के छ खबर?'],
  ['ma office ma chu', 'म अफिसमा छु।'],
  ['2 baje aauchu', '२ बजे आउँछु।'],
]

const joined = (pieces: Piece[]) => pieces.map((piece) => piece.text).join('')

/** Types out examples by itself while the page is empty. */
function useExample(on: boolean) {
  const [shown, setShown] = useState({ typed: '', pieces: [] as Piece[] })
  useEffect(() => {
    if (!on) return
    const asker = createAsker()
    const quiet = calm()
    const forget = asker.listen((pieces, typed) => setShown({ typed, pieces }))
    let which = 0
    let at = 0
    let timer = 0
    const next = () => {
      const text = examples[which % examples.length]
      at = quiet ? text.length : at + 1
      asker.ask(text.slice(0, at))
      if (at < text.length) timer = window.setTimeout(next, text[at] === ' ' ? 190 : 85)
      else {
        which++
        at = 0
        timer = window.setTimeout(next, quiet ? 6000 : 3000)
      }
    }
    timer = window.setTimeout(next, 500)
    return () => {
      clearTimeout(timer)
      forget()
    }
  }, [on])
  return shown
}

/** Pieces that are written together, as one word on the page. */
function group(pieces: Piece[]) {
  const groups: Array<{ start: number; gap?: string; pieces: Piece[] }> = []
  let open = false
  pieces.forEach((piece, i) => {
    if (!piece.text) return
    if (/^\s+$/.test(piece.text)) {
      groups.push({ start: i, gap: piece.text, pieces: [] })
      open = false
    } else if (open) groups[groups.length - 1].pieces.push(piece)
    else {
      groups.push({ start: i, pieces: [piece] })
      open = true
    }
  })
  return groups
}

export default function App() {
  const input = useRef<HTMLTextAreaElement>(null)
  const page = useRef<HTMLDivElement>(null)
  const paper = useRef<HTMLDivElement>(null)
  const strip = useRef<HTMLDivElement>(null)
  const [asker] = useState(createAsker)
  const [text, setText] = useState(() => recall('draft', ''))
  const [choices, setChoices] = useState<Choices>(() => recall<Choices>('choices', {}))
  const [marks, setMarks] = useState(() => recall('marks', true))
  const [pieces, setPieces] = useState<Piece[]>([])
  const [caret, setCaret] = useState(() => text.length)
  /** Where the word that was tapped begins. */
  const [picked, setPicked] = useState<number | null>(null)
  const [cleared, setCleared] = useState('')
  const [note, setNote] = useState('')
  const [help, setHelp] = useState(false)
  const example = useExample(!text)

  useEffect(startMusic, [])

  useEffect(() => {
    let words = -1
    return asker.listen((next) => {
      setPieces(next)
      const now = next.filter((piece) => piece.options).length
      if (words >= 0 && now === words + 1) wrote()
      words = now
    })
  }, [asker])

  useEffect(() => {
    asker.ask(text, choices, marks)
    const wait = setTimeout(() => {
      remember('draft', text)
      remember('choices', choices)
      remember('marks', marks)
    }, 300)
    return () => clearTimeout(wait)
  }, [asker, text, choices, marks])

  // The page is only as tall as what the keyboard leaves free.
  useEffect(() => {
    const view = window.visualViewport
    if (!view) return
    const fit = () => {
      const shrunk = view.scale < 1.02 && innerHeight - view.height > 60
      page.current?.style.setProperty('height', shrunk ? `${view.height}px` : '')
      page.current?.style.setProperty('top', shrunk ? `${view.offsetTop}px` : '')
    }
    fit()
    view.addEventListener('resize', fit)
    view.addEventListener('scroll', fit)
    return () => {
      view.removeEventListener('resize', fit)
      view.removeEventListener('scroll', fit)
    }
  }, [])

  useEffect(() => {
    if (!note) return
    const wait = setTimeout(() => setNote(''), 2200)
    return () => clearTimeout(wait)
  }, [note])

  const words = useMemo(() => pieces.filter((piece) => piece.options), [pieces])
  const current = words.find((word) => word.from === picked) ?? words.find((word) => caret >= word.from && caret <= word.to) ?? words.filter((word) => word.to <= caret).pop() ?? null
  const result = joined(pieces).trim()

  // The box grows with what's in it, and the word being written stays in sight.
  useLayoutEffect(() => {
    const box = input.current!
    box.style.height = 'auto'
    box.style.height = `${box.scrollHeight}px`
  }, [text])
  useEffect(() => {
    paper.current?.querySelector('[data-now]')?.scrollIntoView({ block: 'nearest' })
    strip.current?.scrollTo({ left: 0 })
  }, [current?.from, pieces.length])

  function change(next: string) {
    setText(next)
    setPicked(null)
    if (next) setCleared('')
  }

  const follow = () => {
    setCaret(input.current!.selectionStart)
    setPicked(null)
  }

  function choose(word: Piece, option: string) {
    setChoices((before) => ({ ...before, [word.key!]: option }))
  }

  async function copyAll() {
    if (!result) return
    if (await copy(result)) {
      copied()
      setNote('Copied')
    } else setNote('Your browser wouldn’t copy that')
  }

  async function picture() {
    if (result && (await sendPicture(result))) setNote('Picture saved')
  }

  function clear() {
    setCleared(text)
    change('')
    setCaret(0)
    input.current?.focus()
  }

  function bringBack() {
    setText(cleared)
    setCaret(cleared.length)
    setCleared('')
    input.current?.focus()
  }

  function onKey(event: KeyboardEvent) {
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
      event.preventDefault()
      void copyAll()
    }
  }

  /** Left and right go from word to word on the page. */
  function walk(event: KeyboardEvent, word: Piece) {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
    if (step) {
      const next = words[words.indexOf(word) + step]
      if (!next) return
      setPicked(next.from)
      paper.current?.querySelector<HTMLElement>(`[data-from="${next.from}"]`)?.focus()
      event.preventDefault()
    } else if (event.key === 'Enter' || event.key === ' ') {
      setPicked(word.from)
      event.preventDefault()
    }
  }

  // Buttons near the keyboard must not close it.
  const hold = (event: PointerEvent) => event.preventDefault()
  const empty = !text.trim()

  return (
    <div className="page" ref={page}>
      <Bar name="Lipi">
        <button type="button" className="tool" aria-label="How it works" title="How it works" onClick={() => setHelp(true)}>
          <Icon name="help" />
        </button>
      </Bar>
      <main>
        <div className="paper" ref={paper} lang="ne" data-long={result.length > 90 || undefined} onPointerDown={(event) => event.target === event.currentTarget && setTimeout(() => input.current?.focus())}>
          {empty ? (
            <p className="written ghost" aria-hidden="true">
              {joined(example.pieces) || ' '}
            </p>
          ) : (
            <p className="written">
              {group(pieces).map(({ start, gap, pieces: parts }) =>
                gap ? (
                  gap.includes('\n') ? gap : ' '
                ) : (
                  <span className="word" key={start}>
                    {parts.map((piece) =>
                      piece.options ? (
                        <span
                          key={piece.from}
                          role="button"
                          tabIndex={piece === current ? 0 : -1}
                          data-from={piece.from}
                          data-now={piece === current || undefined}
                          aria-pressed={piece === current}
                          onClick={() => setPicked(piece.from)}
                          onPointerDown={hold}
                          onKeyDown={(event) => walk(event, piece)}
                        >
                          {piece.text}
                        </span>
                      ) : (
                        <span key={`${piece.from} ${piece.added}`} className={piece.added && 'added'}>
                          {piece.text}
                        </span>
                      ),
                    )}
                  </span>
                ),
              )}
            </p>
          )}
        </div>
        <div className="desk">
          <div className="others" ref={strip} role="group" aria-label={current ? `Other ways to write ${current.text}` : 'Other ways to write it'}>
            {empty && <p>Type Nepali with English letters</p>}
            {!empty &&
              current?.options?.map((option, i, all) => (
                <button key={option} type="button" lang={i === all.length - 1 ? 'en' : 'ne'} aria-pressed={option === current.text} onPointerDown={hold} onClick={() => choose(current, option)}>
                  {option}
                </button>
              ))}
          </div>
          <textarea
            ref={input}
            value={text}
            rows={1}
            aria-label="Type Nepali with English letters"
            placeholder={example.typed || examples[0]}
            autoCapitalize="none"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            autoFocus={!matchMedia('(pointer: coarse)').matches}
            onChange={(event) => {
              change(event.target.value)
              setCaret(event.target.selectionStart)
            }}
            onSelect={follow}
            onKeyDown={onKey}
          />
          <div className="tools">
            <button type="button" className="tool mark" aria-label="Add full stops and question marks" title="Add full stops and question marks" aria-pressed={marks} onPointerDown={hold} onClick={() => setMarks(!marks)}>
              <span aria-hidden="true">।?</span>
            </button>
            {empty && cleared ? (
              <button type="button" className="tool" aria-label="Bring it back" title="Bring it back" onPointerDown={hold} onClick={bringBack}>
                <Icon name="undo" />
              </button>
            ) : (
              <button type="button" className="tool" aria-label="Clear" title="Clear" disabled={empty} onPointerDown={hold} onClick={clear}>
                <Icon name="bin" />
              </button>
            )}
            <button type="button" className="tool" aria-label="Save as a picture" title="Save as a picture" disabled={empty} onPointerDown={hold} onClick={picture}>
              <Icon name="picture" />
            </button>
            <button type="button" className="copy" disabled={empty} onPointerDown={hold} onClick={copyAll}>
              <Icon name={note === 'Copied' ? 'check' : 'copy'} />
              {note === 'Copied' ? 'Copied' : 'Copy'}
            </button>
          </div>
        </div>
      </main>
      <p className={note && note !== 'Copied' ? 'note' : 'hush'} role="status">
        {note}
      </p>
      <Sheet open={help} title="How it works" onClose={() => setHelp(false)}>
        <p>Type Nepali the way you would in a message. Any spelling will do.</p>
        <dl className="lessons">
          {lessons.map(([typed, written]) => (
            <div key={typed}>
              <dt>{typed}</dt>
              <dd lang="ne">{written}</dd>
            </div>
          ))}
        </dl>
        <p>If a word comes out wrong, tap it and pick another. Lipi remembers what you picked. The last choice keeps your own letters.</p>
        <p>Marks in red were added for you. Turn them off with the button marked ।?</p>
        <p>It all happens on your device. Nothing you type is sent anywhere.</p>
      </Sheet>
    </div>
  )
}
