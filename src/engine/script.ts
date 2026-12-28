/** Two clusters have sounds of their own, so while words are being matched each stands as one letter. */
const PAIRS: Array<[written: string, unit: string]> = [
  ['क्ष', '\ue001'],
  ['ज्ञ', '\ue002'],
]
/** Consonants, vowel signs and vowels, as they stand in Unicode. */
export const CONSONANT = /[क-ह\ue001\ue002]/
export const SIGN = /[ा-ौ]/
export const VOWEL = /[अ-औ]/
export const VIRAMA = '्'

/** The last "a" is silent in names of things (गीत, "git") but said in small words, verbs and words in य (तर, गरेर, समय). */
const SAID = /(?:(?:े|ए)(?:र|न)|(?:े|ए|ि|इ|ै)छ|दैन|य|(?:े|ए|ो)स|(?:े|ै)ल)$|^(?:तर|अब|अझ|किन|होइन|हैन|छैन|तिर|बाहिर|सँग|.+सँग|बाट|मसँग|हुन|जान|खान|दिन|लिन|आउन|बरु|जब|तब|उति|यस|जस|कस|उस|मह|तह|.*ग्रह|सल्लाह)$/
const SILENT_AFTER_ALL = /^(?:दिन|यस|जस|कस|उस|.*[ट-ढ].{0,2}(?:े|ए)(?:र|न)|.{1,3}ेल|.{1,3}ेस)$/

/**
 * Spells a word out as sounds. A consonant with nothing after it has an "a" nobody writes, so that gets a mark of its own:
 * 0 is a clear one (मन), 1 may be dropped (सरकार, "sarkar"), 2 ends a word and is usually silent (राम), 5 ends a word and is usually said (तर),
 * 3 ends a word after a cluster (मन्त्र), 4 is a whole word (छ).
 */
export function spell(word: string, said = SAID.test(word) && !SILENT_AFTER_ALL.test(word)): string {
  for (const [written, unit] of PAIRS) word = word.replaceAll(written, unit)
  let out = ''
  for (let i = 0; i < word.length; i++) {
    const at = word[i]
    out += at
    if (!CONSONANT.test(at)) continue
    const next = word[i + 1] ?? ''
    if (SIGN.test(next) || next === VIRAMA) continue
    if (i === word.length - 1) out += word.length === 1 ? '4' : word[i - 1] === VIRAMA || /[\ue001\ue002]/.test(at) ? '3' : said ? '5' : '2'
    else if (/[ँंः]/.test(next)) out += '0'
    else if (i > 0 && word[i - 1] !== VIRAMA && CONSONANT.test(next) && SIGN.test(word[i + 2] ?? '')) out += '1'
    else out += '0'
  }
  return out
}
export function unspell(sounds: string) {
  let word = sounds.replace(/[0-9]/g, '')
  for (const [written, unit] of PAIRS) word = word.replaceAll(unit, written)
  return word
}
