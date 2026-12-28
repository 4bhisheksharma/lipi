import { letters } from './everyday.ts'
import { agree, createGrammar, type Person } from './grammar.ts'
import { createLook, endingFor, plain, type Lists } from './look.ts'

export interface Piece {
  /** Which part of the typed text this stands for. */
  from: number
  to: number
  text: string
  /** For words: everything it could be, best first, and lastly the letters as typed. */
  options?: string[]
  /** What a choice for this word is remembered under. */
  key?: string
  /** A mark nobody typed. */
  added?: true
}

export type Choices = Record<string, string>

export interface Data extends Lists {
  /** Which of two words that sound alike goes with which neighbour: "पानी पर्‍यो" → 3. */
  pairs: Map<string, number>
}

interface Word {
  typed: string
  from: number
  to: number
  /** The letters alone, small. */
  key: string
  found: Array<{ word: string; cost: number }>
  word: string
  /** Written onto the end of the word before. */
  joined: boolean
  /** Settled by the person typing or by a rule, so neighbours don't change it. */
  sure: boolean
  /** Nothing but a space stands between this word and the one before. */
  follows: boolean
  extra?: string[]
}

const set = (list: string) => new Set(list.split(' '))

const PATTERN =
  /(?<raw>(?:https?:\/\/|www\.)\S+|[\w.+-]+@[\w-]+(?:\.[\w-]+)+|[@#]\w+|[\w-]+\.(?:com|org|net|np|io|app|edu|gov)\b(?:[./]\S*)?|(?:[:;=]['’-]?[)(DPpOo3*|/\\]+|<3+|[xX]D)(?![^\s]))|(?<initials>(?:[A-Za-z]\.){2,}(?:[A-Za-z](?![A-Za-z]))?)|(?<number>\d+(?:[.,:/-]\d+)*)(?<nth>(?:st|nd|rd|th)\b)?|(?<word>[A-Za-z]+(?:['’][A-Za-z]+)*)|(?<line>\n)|(?<space>[^\S\n]+)|(?<bar>\|{1,2})|(?<dots>\.{2,}|…)|(?<dot>\.)|(?<other>[^])/gu

const LINKS = set('र अनि तर वा अथवा कि किनकि किनभने भने त नि है नै पनि चाहिँ पो रे न यदि त्यसैले भनेर तब ल लौ ओहो आहा अरे ए हे मात्र मात्रै बरु जब नत्र')
const WHEN = set('अब आज हिजो भोलि पर्सि अस्ति अहिले अझै अझ फेरि पछि अघि पहिले पहिला कहिले कहिलेकाहीँ सधैं कहिल्यै यसपालि त्यसपछि राति बिहान बेलुका दिउँसो साँझ बिना भर्खर तुरुन्तै नमस्ते नमस्कार हेलो हाई धन्यवाद कहाँ किन कसरी सायद शायद यसरी त्यसरी यहाँ त्यहाँ')
const PEOPLE = set('दाइ दिदी भाइ बहिनी सर म्याडम मिस साथी यार हजुर गुरु आमा बुबा बुवा बाबा बा काका काकी मामा अंकल आन्टी ब्रो बाबु नानी तिमी तपाईं हामी उनी उहाँ मान्छे केटा केटी मानिस व्यक्ति बुढा बुढी')
/** यो and ऊ change before an ending: यो + को is यसको. */
const BEFORE: Record<string, string> = { यो: 'यस', त्यो: 'त्यस', ऊ: 'उस', यी: 'यिन', ती: 'तिन' }
const WHOLE: Record<string, string> = { 'म को': 'मेरो', 'म ले': 'मैले', 'म लाई': 'मलाई', 'तँ को': 'तेरो', 'तँ ले': 'तैंले', 'तिमी को': 'तिम्रो', 'तिमी का': 'तिम्रा', 'हामी को': 'हाम्रो', 'हामी का': 'हाम्रा', 'को ले': 'कसले', 'को लाई': 'कसलाई', 'को को': 'को को' }
const SHE = set('बहिनी दिदी आमा छोरी श्रीमती पत्नी बुढी भाउजू सासू हजुरआमा नानी रानी साली प्रेमिका केटी मम्मी काकी माइजू फुपू दुलही बुहारी')
const ALL_THROUGH = set('दिन रात राति वर्ष महिना हप्ता देश संसार नेपाल गाउँ शहर जीवन जिन्दगी साल बाटो घर आँखा मुख मन')
const HAS_ENDING = /..(?:ले|लाई|बाट|सँग|सँगै|देखि|सम्म)$|[ेए]र$/

const ASKS = set('के को कहाँ किन कति कसरी कहिले कुन कस्तो कस्ती कस्ता कसले कसलाई कसको कता कतिवटा कसैले केको केले केमा कतिको कहाँको कहाँबाट कसकहाँ कतिबेला')
const HOW = set('कति कस्तो कस्ती')
const PRAISE = set('राम्रो राम्री मिठो सुन्दर रमाइलो दामी गाह्रो प्यारो प्यारी ठूलो धेरै गजब माया खुसी सजिलो चिसो तातो')
/** Little words that can come after the verb. */
const AFTER = set('है नि त र न नै रे पो ल यार दाइ दिदी भाइ बहिनी सर म्याडम साथी ब्रो हजुर बाबु नानी प्लिज क्या के अरे लौ गुरु काका कि पनि ज्यू साथीहरू बुढा बुढी माया')
/** What a new sentence often starts with, when somebody runs two together. */
const STARTS = set('म मेरो मेरी मलाई मैले हामी हाम्रो हामीलाई हामीले तिमी तिम्रो तिमीलाई तिमीले तपाईं तपाईंको तपाईंलाई तपाईंले उनी उनको उनले ऊ उसको उसले उसलाई उहाँ उहाँको यो त्यो त्यसैले आज भोलि हिजो अब अहिले के कहाँ किन कसरी कति कहिले यहाँ')
/** After these a second verb belongs to the same sentence. */
const LEANS = set('जे जो जुन जब जहाँ जति यदि जस्तो जसले जसरी जसलाई जसको')
const THINKS = /^(?:लाग्|लागे|लाग|भन|सोच|थाहा|सुन|देख|चाह|मान|ठान|सोध|बताउ|बता|पक्का)/
const I = set('म मैले')
const WE = set('हामी हामीले हामीहरू हामीहरूले')
const YOU = set('तिमी तिमीले तिमीहरू तिमीहरूले तँ तैंले')

/** Pani is "also" far more often than it is "water", so water needs a hand: it falls, gets drunk, is hot or cold. */
const WET = /^(?:पर्\u200d?[यछनद]|परे|परि|पि[उएयऊ]|तता|उमाल|भर|रोकि|चुहि)/
const HANDED = /^(?:देऊ|दे$|दिनु|ल्याऊ|ल्याइ|खाऊ|खान|खाने)/
const JUGS = set('तातो चिसो सफा गिलास ग्लास बोतल लिटर मनतातो खाने पिउने दर्के')
const water = (left: string, right: string) => (WET.test(right) || JUGS.has(left) ? 9 : (left === '^' || left === 'मलाई') && HANDED.test(right) ? 11 : 0)

const nagari = (digits: string) => digits.replace(/\d/g, (d) => String.fromCharCode(0x966 + Number(d)))
const spelt = (word: string) => [...word.toLowerCase()].map((letter) => letters[letter] ?? '').join('')
const TITLES = set('dr er mr mrs ms prof adv rs no st')

export function createWriter(data: Data) {
  const { look, isFixed } = createLook(data)
  const { verb, impersonal } = createGrammar(data.lexicon)
  const { pairs } = data
  const ends = (word: string) => {
    const found = verb(word.slice(word.lastIndexOf(' ') + 1))
    return found && !found.loose ? found : null
  }
  /** A verb that has closed its clause. (सुन and बस are left out: they are nouns too.) */
  const closed = (word: string) => {
    const found = ends(word)
    return !!found && !(found.order && !/(?:ऊ|\u094d)$/.test(word))
  }

  function start(typed: string, from: number, follows: boolean, shouting: boolean, choices: Choices, before?: Word): Word {
    const key = plain(typed)
    const word: Word = { typed, from, to: from + typed.length, key, found: [], word: typed, joined: false, sure: false, follows }
    word.found = key ? look(key) : [{ word: typed, cost: 0 }]
    word.word = word.found[0].word
    // USA is said letter by letter, unless everything is in capitals.
    if (!shouting && /^[A-Z]{2,5}$/.test(typed) && !isFixed(key) && (!/[AEIOU]/.test(typed) || word.found[0].cost > 13)) {
      word.word = spelt(typed)
      word.extra = [word.word]
      word.sure = true
    }
    const choice = choices[`${before?.key ?? ''} ${key}`] ?? choices[key]
    if (choice) {
      word.word = choice
      word.sure = true
    }
    return word
  }

  /** One sentence's worth of words: joins endings on, then lets neighbours decide between words that sound alike. */
  function settle(words: Word[], choices: Choices) {
    const chosen = (word: Word, before?: Word) => `${before?.key ?? ''} ${word.key}` in choices || word.key in choices
    /** Who the verb at the end says did it. */
    const doer = () => {
      for (let i = words.length - 1; i >= 0; i--) {
        const found = ends(words[i].word)
        if (found) return found.person
      }
    }
    for (let i = 0; i < words.length; i++) {
      const word = words[i]
      const before = i ? words[i - 1] : undefined
      const after = words[i + 1]
      const { key } = word
      const last = before?.word ?? ''
      const join = (ending: string) => {
        word.word = ending
        word.sure = true
        if (!before || !word.follows) return
        word.joined = true
      }
      const alone = (text: string) => {
        word.word = text
        word.sure = true
      }
      const ending = key === 'm' ? 'मा' : endingFor.get(key)
      if (chosen(word, before)) {
        // The choice may still be an ending that belongs on the word before.
        if (before && word.follows && ending === word.word && !LINKS.has(last)) word.joined = true
        continue
      }
      if (key === 'vane' || key === 'bhane') {
        if (last === 'किन') join('भने')
        else if (last === 'मैले') alone('भनें')
        continue
      }
      if (key === 'bhari' || key === 'vari') {
        if (ALL_THROUGH.has(last)) join('भरि')
        continue
      }
      if (key === 'gate' && last && ['को', 'मा', 'बाट'].includes(endingFor.get(after?.key ?? '') ?? '')) {
        if (!/^\d/.test(before!.typed)) alone('गेट')
        continue
      }
      if (!ending || !/^(?:m|ma|maa|ko|ka|kaa|ki|le|lai|laai|laii|bata|baata|dekhi|samma|sanga|sangha|sangai|tira|haru|hru|haruko|haruka|harule|harulai|harulaai|haruma|harusanga|harubata)$/.test(key)) continue
      word.extra = { मा: ['मा', 'म', 'माँ'], को: ['को'], का: ['का', 'कहाँ'], की: ['कि', 'की'] }[ending] ?? [ending]

      if (ending === 'मा') {
        if (!before || !word.follows || LINKS.has(last) || WHEN.has(last) || closed(last) || HAS_ENDING.test(last) || (before.joined && before.word !== 'हरू')) alone(key === 'maa' && before ? 'मा' : 'म')
        else if ((PEOPLE.has(last) || last in BEFORE) && doer() === 1 && !words.some((other) => I.has(other.word))) alone('म')
        else if (last in BEFORE) {
          before.word = BEFORE[last]
          join('मा')
        } else join('मा')
        continue
      }
      if (!before || !word.follows || LINKS.has(last) || closed(last)) {
        alone(ending === 'का' ? 'कहाँ' : ending === 'की' ? 'कि' : ending)
        continue
      }
      const verbNext = after && ends(after.word)
      if (ending === 'को') {
        // Who is it? Or whose?
        if (last === 'को' || after?.key === 'ko' || (verbNext && (last in BEFORE || last === 'म' || last === 'तिमी' || last === 'हामी' || (PEOPLE.has(last) && !words[i + 2] && verbNext.stem === 'हो')))) {
          alone('को')
          continue
        }
      }
      if (ending === 'का' && (PEOPLE.has(last) || WHEN.has(last) || last in BEFORE || last === 'म') && (!after || verbNext)) {
        alone('कहाँ')
        continue
      }
      if (ending === 'की') {
        if (last === 'किन') join('कि')
        else if (after && SHE.has(after.word)) join('की')
        else alone('कि')
        continue
      }
      const whole = WHOLE[`${last} ${ending}`]
      if (whole && !before.sure) {
        before.word = whole
        before.sure = true
        join('')
        continue
      }
      if (last in BEFORE && ending !== 'हरू') before.word = BEFORE[last]
      join(ending)
    }

    // What stands on either side, with its endings on.
    const group = (i: number, step: 1 | -1): string => {
      if (i < 0) return '^'
      if (i >= words.length) return '$'
      if (step < 0) while (words[i].joined && i) i--
      let text = words[i].word
      for (let j = i + 1; j < words.length && words[j].joined; j++) text += words[j].word
      return text
    }
    for (let round = 0; round < 2; round++)
      for (let i = 0; i < words.length; i++) {
        const word = words[i]
        if (word.sure || word.found.length < 2) continue
        const left = group(i - 1, -1)
        const next = words[i + 1]
        const right = next?.joined ? `+${next.word}` : group(i + 1, 1)
        let best = Infinity
        for (const { word: text, cost } of word.found) {
          if (cost > word.found[0].cost + 12) break
          const total = cost - (pairs.get(`${left} ${text}`) ?? 0) - (pairs.get(`${text} ${right}`) ?? 0) - (text === 'पानी' ? water(left, right) : 0)
          if (total < best) {
            best = total
            word.word = text
          }
        }
      }
  }

  /** Splits run-together sentences, matches verbs to who did it, and says which mark each one needs. */
  function close(words: Word[], marked: boolean, marks: boolean): Map<Word, string> {
    const added = new Map<Word, string>()
    const text = (i: number) => words[i].word
    let from = 0
    for (let i = 0; i < words.length - 1; i++) {
      if (words[i + 1].joined || !marks) continue
      const found = ends(text(i))
      if (!found || (found.order && !/(?:ऊ|\u094d)$/.test(text(i))) || /(?:े|ए)$/.test(text(i)) || !STARTS.has(text(i + 1))) continue
      const rest = words.slice(i + 1)
      const clause = words.slice(from, i + 1)
      if (clause.some((word) => LEANS.has(word.word) || word.word === 'थाहा') || THINKS.test(found.stem) || !rest.some((word) => closed(word.word))) continue
      added.set(words[i], finish(clause, true))
      from = i + 1
    }
    const mark = finish(words.slice(from), !marked)
    if (!marked && marks && mark) added.set(words[words.length - 1], mark)
    return added
  }

  function finish(words: Word[], last: boolean): string {
    let end = words.length - 1
    while (end > 0 && (AFTER.has(words[end].word) || words[end].joined) && !ends(words[end].word)) end--
    // The verb may come early in talk: कस्तो छ तिमीलाई?
    if (!verb(words[end].word)) for (let i = end - 1; i > 0 && i >= end - 3 && !LINKS.has(words[end].word); i--) if (!words[i].joined && closed(words[i].word)) {
      end = i
      break
    }
    const spoken = words.map((word) => word.word)
    const asks = spoken.some((word, i) => ASKS.has(word) && !words[i].joined && !(word === 'के' && i === words.length - 1 && i > 1) && spoken[i + 1] !== 'भने' && !(HOW.has(word) && spoken.slice(i + 1, i + 3).some((next) => PRAISE.has(next))))
    const praise = spoken.some((word, i) => HOW.has(word) && spoken.slice(i + 1, i + 3).some((next) => PRAISE.has(next)))

    // Who is doing it?
    let person: Person | undefined
    for (const word of spoken) {
      if (I.has(word)) person = 1
      else if (WE.has(word)) person = 11
      else if (YOU.has(word)) person = 2
      if (person) break
    }
    for (let i = 0; i < words.length; i++) {
      const word = words[i]
      if (word.sure) continue
      const found = verb(word.word)
      if (!found || found.loose || found.person === 22) continue
      const closing = i === end && !(words[i + 1] && /^(?:पनि|भने)$/.test(words[i + 1].word))
      const open = /[ेए]ँ?ं?$/.test(word.word)
      let who = person
      if (open && !closing) who = 3
      else if (!who) {
        // Khana khaye: with nobody else about, the one talking did it.
        const others = spoken.some((other, j) => j < i && (PEOPLE.has(other) || /..(?:ले|हरू|हरूले)$/.test(other)))
        who = /ौं?ला$/.test(word.word) ? 11 : found.person === 11 || found.person === 2 ? 2 : open && found.person <= 3 && !others && !asks && last && words.length <= 4 && !impersonal(found) ? 1 : found.person
        if (found.person === 1) who = 1
      } else if (who !== 1 && /ू$/.test(word.word) && spoken.some((other) => I.has(other))) who = 1
      if (who === 1 && found.person === 2 && !/(?:ऊ|\u0942)$/.test(word.word)) continue
      const changed = agree(word.word, who)
      if (changed !== word.word) {
        word.extra = [changed, word.word]
        word.word = changed
      }
    }

    const final = verb(spoken[end].slice(spoken[end].lastIndexOf(' ') + 1))
    const phrase = spoken.join(' ')
    if (!final) return asks && /ने$/.test(spoken[end]) ? '?' : ''
    if (final.order && !/(?:ऊ|\u094d)$/.test(spoken[end]) && words.length < 2) return ''
    if (praise) return '!'
    if (/(?:^| )थाहा (?:छ|छैन)/.test(phrase)) return /^(?:के|तिमी|तपाईं|हजुर|कस)/.test(phrase) ? '?' : '।'
    if (/^साँच्च[ीै] हो/.test(phrase)) return '?'
    // चिया खाने?
    if (/ने$/.test(spoken[end])) return asks || (!person && last && words.length > 1 && words.length <= 4 && !WHEN.has(spoken[0])) ? '?' : ''
    // म जाऊँ? Asking leave.
    if (person === 1 && /(?:ऊ|\u0942)ँ$/.test(words[end].word)) return '?'
    if (asks || spoken.some((word) => ASKS.has(word.split(' ')[0]) && word.includes(' '))) return '?'
    const tail = spoken[spoken.length - 1]
    if (tail === 'कि' || (tail === 'र' && end === words.length - 2)) return '?'
    // Khana khayau: asked of you, unless it says who.
    if (!final.order && (final.person === 2 || final.person === 22) && !person && words.length <= 3 && !spoken.some((word) => PEOPLE.has(word))) return '?'
    return '।'
  }

  /** Turns everything typed into Nepali, piece by piece. */
  return function write(typed: string, choices: Choices = {}, marks = true): Piece[] {
    const pieces: Piece[] = []
    const shouting = /[A-Z]{2}/.test(typed) && !/[a-z]/.test(typed)
    let words: Word[] = []
    /** Where each word's piece is, so its text can be filled in when the sentence is complete. */
    let places: number[] = []
    let spaced = true

    function end(marked: boolean) {
      if (!words.length) return
      settle(words, choices)
      const added = close(words, marked, marks)
      for (let i = words.length - 1; i >= 0; i--) {
        const word = words[i]
        const at = places[i]
        const small = endingFor.has(word.key) || word.key === 'm'
        const options = [...new Set([word.word, ...(word.extra ?? []), ...word.found.filter(({ cost }) => cost < word.found[0].cost + 11).map((found) => found.word)])].filter(Boolean).slice(0, 6)
        pieces[at] = { from: word.from, to: word.to, text: word.word, options: [...options.filter((option) => option !== word.typed), word.typed], key: small ? `${words[i - 1]?.key ?? ''} ${word.key}` : word.key }
        const mark = added.get(word)
        if (mark) pieces.splice(at + 1, 0, { from: word.to, to: word.to, text: mark, added: true })
        if (word.joined) pieces[at - 1].text = ''
      }
      words = []
      places = []
    }

    for (const match of typed.matchAll(PATTERN)) {
      const from = match.index
      const [text] = match
      const to = from + text.length
      const { raw, initials, number, nth, word, line, space, bar, dots, dot } = match.groups!
      const put = (shown: string) => pieces.push({ from, to, text: shown })
      if (word) {
        places.push(pieces.length)
        words.push(start(text, from, spaced && words.length > 0 && places[places.length - 2] === pieces.length - 2, shouting, choices, words[words.length - 1]))
        put(text)
      } else if (space) put(text)
      else if (line) {
        end(false)
        put(text)
      } else if (dot) {
        const title = words.length && places[places.length - 1] === pieces.length - 1 && TITLES.has(words[words.length - 1].key)
        const inside = /[^\s"')\]]/.test(typed[to] ?? ' ') && !(words.length && closed(look(words[words.length - 1].key)[0].word))
        if (title || inside) put('.')
        else {
          end(true)
          put('।')
        }
      } else if (dots) put(text)
      else if (bar) {
        end(true)
        put(text === '|' ? '।' : '॥')
      } else if (/^[?!।॥;]$/.test(text)) {
        end(true)
        put(text)
      } else if (text === ',') {
        put(text)
      } else if (number) put(nth ? text : nagari(text))
      else if (initials) put(text.replace(/[A-Za-z]/g, (letter) => letters[letter.toLowerCase()]))
      else put(raw ?? text)
      spaced = !!space
    }
    end(false)
    return pieces
  }
}

export const joinPieces = (pieces: Piece[]) => pieces.map((piece) => piece.text).join('')
