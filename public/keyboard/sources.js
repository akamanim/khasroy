import {parseSubtitles} from './subtitles.js'

const youtubeHosts = /^(?:(?:www|m|music|gaming)\.)?youtube\.com$/
const shortHost = /^(?:www\.)?youtu\.be$/
const embedHost = /^(?:www\.)?youtube-nocookie\.com$/
const videoId = /^[\w-]{11}$/
const videoFile = /\.(?:mp4|m4v|mov|webm|og[gv]|m3u8)$/i

// Validate locally before setting a media source. Page URLs and iframe HTML
// are never fetched, converted to direct links or used as arbitrary embeds.
export function parseSource(urlString) {
  const invalid = 'Вставьте ссылку на ролик YouTube или прямую HTTPS-ссылку на видео.'
  let raw = String(urlString ?? '').trim()
  if (!raw || /[\\\u0000-\u001f\u007f]/.test(raw)) throw new Error(invalid)
  if (!/^[a-z][\w+.-]*:/i.test(raw)) raw = 'https://' + raw.replace(/^\/\//, '')
  let link
  try { link = new URL(raw) } catch { throw new Error(invalid) }
  const host = link.hostname.replace(/\.$/, '')
  if (!/^https?:\/\/[^/]/i.test(raw) || link.username || link.password || /^https?:\/\/[^/?#]*@/i.test(raw)) {
    throw new Error(invalid)
  }
  if (youtubeHosts.test(host) || shortHost.test(host) || embedHost.test(host)) {
    const path = link.pathname.replace(/\/$/, '')
    const id = shortHost.test(host) ? path.slice(1)
      : path === '/watch' && youtubeHosts.test(host) ? link.searchParams.get('v')
      : path.match(/^\/(?:shorts|embed|live|v)\/([\w-]+)$/)?.[1]
    if (link.port || !id || !videoId.test(id)) {
      throw new Error('Нужна ссылка на отдельное видео YouTube. Откройте ролик и скопируйте ссылку через «Поделиться».')
    }
    return {type:'youtube', id}
  }
  // URL normalizes decimal, octal, hexadecimal and shortened IP addresses.
  if (link.protocol !== 'https:' || !host.includes('.') || host.startsWith('[') ||
      !/\.[a-z][a-z0-9-]*$/i.test(host) || host.split('.').some(label => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label)) ||
      /\.(?:localhost|local|internal|intranet|lan|localdomain|home|arpa|onion)$/i.test(host)) {
    throw new Error('Нужна прямая HTTPS-ссылка на видео с общедоступного сайта.')
  }
  if (!videoFile.test(link.pathname) || /(?:^|\.)(?:hdrezka|rezka)\./i.test(host)) {
    throw new Error('Это ссылка на страницу сайта. Нужна прямая ссылка на видео MP4 или WebM. Можно выбрать файл на устройстве.')
  }
  if (/\.m3u8$/i.test(link.pathname)) {
    const video = globalThis.document?.createElement('video')
    if (!video?.canPlayType('application/vnd.apple.mpegurl') && !video?.canPlayType('application/x-mpegURL')) {
      throw new Error('Этот браузер не воспроизводит HLS. Откройте ссылку в Safari или выберите MP4.')
    }
  }
  link.hash = ''
  return {type:'video', url:link.href}
}

export function parseTime(str) {
  const m = /^(?:(\d{1,4}):)?(\d{1,3}):([0-5]\d)(?:[.,](\d{1,3}))?$/.exec(String(str ?? '').trim())
  if (!m || (m[1] && (+m[2] > 59 || m[2].length > 2))) return NaN
  return Number(m[1] || 0) * 3600 + Number(m[2]) * 60 + Number(m[3] + '.' + (m[4] || 0))
}

function stamp(seconds) {
  const ms = Math.round(seconds * 1000)
  const pad = n => String(n).padStart(2, '0')
  return Math.floor(ms/3600000) + ':' + pad(Math.floor(ms/60000)%60) + ':' +
    pad(Math.floor(ms/1000)%60) + '.' + String(ms%1000).padStart(3,'0')
}

// The transcript panel may put a timestamp on its own line, or directly
// before a sentence. Keep noise-only timestamps as boundaries for the prior cue.
function timestamped(raw) {
  const rows = []
  let row
  for (const line of raw.split(/\r\n?|\n/)) {
    const m = /^\s*[[(]?((?:\d{1,4}:)?\d{1,3}:\d\d(?:[.,]\d{1,3})?)[\])]?\s*(?:[-–—|:]\s*)?(.*)$/.exec(line)
    if (m) {
      const start = parseTime(m[1])
      if (!Number.isFinite(start)) { row = null; continue }
      if (start !== row?.start) {
        row = {start, lines:[]}
        rows.push(row)
      }
      if (m[2]) row.lines.push(m[2])
    } else if (/^\s*[[(]?\d{1,4}:\d/.test(line)) {
      // A malformed timestamp must not become part of the previous sentence.
      row = null
    } else if (row && line.trim()) {
      row.lines.push(line.trim())
    }
  }
  rows.sort((a,b) => a.start - b.start)
  return rows.map(({start,lines}, i) => {
    const length = lines.join(' ').length
    const estimate = Math.min(25, Math.max(4, length/11 + 1))
    const next = rows[i+1]?.start
    const end = next && next - start <= Math.max(12,estimate) ? next : start + estimate
    return stamp(start) + ' --> ' + stamp(end) + '\n' + lines.join('\n')
  }).join('\n\n')
}

function words(text) {
  return text.toLowerCase().split(/\s+/).map(w => w.replace(/[^\p{L}\d]/gu,''))
}

// Collapse progressively expanded captions and remove the repeated tail of
// rolling captions. Repeated short replies separated by a pause stay distinct.
function collapse(cues) {
  const result = []
  for (const cue of cues) {
    const {start,end,en} = cue
    const prev = result.at(-1)
    let sentence = en
    if (prev && start <= prev.end + .12 && prev.en.length < 1200 && en.length < 1200) {
      const a = words(prev.en), b = words(en)
      const prefix = a.length <= b.length && a.every((w,i) => w === b[i])
      if (prefix && b.length === a.length && start >= prev.end && end-start >= .15 && prev.end-prev.start >= .15) {
        result.push(cue)
        continue
      }
      if (prefix) {
        prev.en = en
        if (cue.ru) prev.ru = cue.ru
        else if (b.length > a.length) delete prev.ru
        prev.end = Math.max(prev.end,end)
        continue
      }
      for (let n = Math.min(a.length,b.length); n >= 2; n--) {
        if (a.slice(-n).every((w,i) => w === b[i])) {
          sentence = en.split(/\s+/).slice(n).join(' ')
          break
        }
      }
    }
    if (sentence && /[a-z]/i.test(sentence)) result.push({...cue,en:sentence})
  }
  return result
}

// Without word timestamps, estimate breaks by the amount of speech per line.
function splitCue(cue) {
  const {start,end,en} = cue
  if (en.length <= 104 || end - start < 2) return [cue]
  const tokens = en.split(' ')
  const parts = []
  let current = ''
  for (const token of tokens) {
    if (current && (current.length + token.length > 90 ||
      (current.length > 32 && /[.!?…]["'”’]?$/.test(current)))) {
      parts.push(current)
      current = ''
    }
    current += (current ? ' ' : '') + token
  }
  if (current) parts.push(current)
  let pos = 0
  const time = n => start + (end-start)*n/en.length
  return parts.map((text,i) => {
    const from = time(pos)
    pos += text.length + 1
    return {...cue, start:from, end:i===parts.length-1 ? end : time(pos), en:text}
  })
}

export function parseTranscript(raw, duration=Infinity) {
  if (typeof raw !== 'string' || !raw.trim() || !(duration > 0)) return []
  if (raw.length > 12*1024*1024) throw new Error('Текст слишком большой. Выберите субтитры до 12 МБ.')
  const clean = raw.replace(/[\u200b-\u200f\ufeff]/g,'').replace(/^\s*>>\s*/gm,'')
  const content = /\d\s*-->\s*\d/.test(clean) ? clean : timestamped(clean)
  return collapse(parseSubtitles(content,duration)).flatMap(splitCue)
}
