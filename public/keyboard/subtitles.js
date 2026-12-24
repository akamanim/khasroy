// Output is subtitle text. Render it with textContent, never innerHTML.
export async function readSubtitleFile(file) {
  const bytes = new Uint8Array(await file.arrayBuffer())
  const bom = bytes[0] * 256 + bytes[1]
  const encoding = bom === 0xfffe ? 'utf-16le' : bom === 0xfeff ? 'utf-16be' : 'utf-8'
  return new TextDecoder(encoding).decode(bytes)
}

function seconds(stamp) {
  const m = /^(?:(\d{1,5}):)?([0-5]?\d):([0-5]\d)(?:[.,](\d{1,3}))?$/.exec(stamp)
  return m ? Number(m[1] || 0) * 3600 + m[2] * 60 + Number(m[3] + '.' + (m[4] || '0')) : NaN
}

const entities = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…',
  rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', mdash: '—', ndash: '–', lrm: '', rlm: ''
}

function decodeEntity(original, key) {
  if (key[0] !== '#') return Object.hasOwn(entities, key) ? entities[key] : original
  const n = Number(key.slice(1).replace(/^x/i, '0x'))
  return n > 0 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff) ? String.fromCodePoint(n) : ''
}

function dialogue(line, translation = false) {
  const text = line.normalize('NFC')
    .replace(/&(#(?:x[\da-f]{1,6}|\d{1,8})|[a-z]{2,10});/gi, decodeEntity)
    .replace(/<(script|style)\b[^<>]*>[\s\S]*?(?:<\/\1\s*>|$)/gi, '')
    .replace(/\\h/gi, ' ')
    .replace(/<[^<>]*>|\{[^{}]*\}|\[[^\[\]]*\]|\([^()]*\)|[<>\p{Cf}]/gu, '')
    .replace(/\s+/g, ' ').trim()
    .replace(/^[-–—]+\s*/, '')
    .replace(/^(?:[\p{Lu}\d .'’\-]{1,40}|\p{Lu}[\p{L}.'’\-]+(?: \p{Lu}[\p{L}.'’\-]+){0,2}):\s*/u, '')
    .trim()
  if (translation) return /[а-яё]/i.test(text) && !/[a-z]/i.test(text) && !/[♪♫♬]/.test(text) ? text : ''
  // Filter per line so an English line survives in bilingual subtitles.
  if (/[♪♫♬]/.test(text) || !/[a-z]/i.test(text) ||
      /\p{L}/u.test(text.replace(/\p{Script=Latin}/gu, ''))) return ''
  if (/^(?:music(?: playing)?|applause|laughter|inaudible|silence|speaking \w+)[.!]?$/i.test(text)) return ''
  // A conservative heuristic for common Latin-script translations.
  if (/^[¿¡]|^(?:hola|gracias|buenos días|bonjour|merci|au revoir|danke|guten tag|ciao|obrigad[oa]|merhaba)\b/i.test(text) ||
      /\b(?:je suis|c'est|qu'est-ce|tu es|yo soy|por favor|dónde está|ich bin|das ist|non lo so|eu sou)\b/i.test(text)) return ''
  return text
}

export function parseSubtitles(raw, duration = Infinity) {
  if (typeof raw !== 'string' || !(duration > 0)) return []
  const cues = [], seen = new Set()
  let current, skipBlock = false
  function finish() {
    if (!current) return
    const { start, end, lines, translations } = current
    current = null
    const en = lines.join(' ')
    const key = [start, end, en].join('|')
    if (en && !seen.has(key)) {
      seen.add(key)
      const ru = translations.join(' ')
      cues.push(ru ? { start, end, en, ru } : { start, end, en })
    }
  }
  for (const rawLine of raw.split(/\r\n?|\n/)) {
    const line = rawLine.trim()
    if (!line) { finish(); skipBlock = false; continue }
    if (skipBlock) continue
    if (!current && /^(NOTE|STYLE|REGION)(?:\s|$)/.test(line)) { skipBlock = true; continue }
    if (line.includes('-->')) {
      finish()
      const timing = /^(\S+?)\s*-->\s*(\S+)(?:\s|$)/.exec(line)
      if (!timing) continue
      const start = seconds(timing[1]), end = Math.min(seconds(timing[2]), duration)
      if (start < end) current = { start, end, lines: [], translations: [] }
    } else if (current) {
      // Bilingual captions often use a literal ASS newline or an HTML break.
      // Don't split English-only lines such as "one / two" at punctuation.
      for (const part of line.split(/<br\s*\/?\s*>|\\[Nn]/gi)) {
        const pieces = /[а-яё]/i.test(part) && /[a-z]/i.test(part)
          ? part.split(/\s[-–—/]\s|\|/) : [part]
        for (const piece of pieces) {
          const en = dialogue(piece)
          const text = en || (/[а-яё]/i.test(piece) ? dialogue(piece, true) : '')
          const target = en ? current.lines : current.translations
          if (text && text !== target.at(-1)) target.push(text)
        }
      }
    }
  }
  finish()
  return cues.sort((a, b) => a.start - b.start || a.end - b.end)
}
