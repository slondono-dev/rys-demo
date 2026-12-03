// Genera src/hot.json: para cada canción del catálogo, su video de YouTube y el segundo donde empieza la parte más
// repetida. Uso: npm run hot  (se corre de nuevo al agregar artistas o canciones; lo ya resuelto se conserva).
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { search, searchVideos, hotStart } from './youtube.mjs'
import { ARTISTS } from '../src/catalog.js'

const OUT = new URL('../src/hot.json', import.meta.url)
const fold = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim()
const BAD = /(cover|karaoke|letra|lyric|en vivo|live|remix|instrumental|reaccion|tutorial)/
const hot = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : {}
const force = process.argv.includes('--force')
const clock = t => { const m = /^(?:(\d+):)?(\d{1,2}):(\d{2})$/.exec(t || ''); return m ? +(m[1] || 0) * 3600 + +m[2] * 60 + +m[3] : null }
const wait = ms => new Promise(r => setTimeout(r, ms))

async function findVideo(a, song) {
  const t = fold(song.t), n = fold(a.n).split(' ')[0]
  const ok = v => fold(v.title).includes(t) && !BAD.test(fold(v.title))
  let found = []
  try { found = (await search(`${a.n} ${song.t}`)).map(r => ({ id: r.id, title: `${r.artist} ${r.title}`, secs: r.duration })) } catch { }
  if (!found.length) found = await searchVideos(`${a.n} ${song.t}`)
  return found.find(v => ok(v) && fold(v.title).includes(n)) || found.find(ok) || null
}

let done = 0, miss = []
for (const a of ARTISTS) for (const [i, song] of a.songs.entries()) {
  const key = `${a.s}:${i}`
  if (hot[key] && hot[key].length === 3 && !force) continue
  try {
    const v = song.y ? { id: song.y, title: song.t } : await findVideo(a, song) // trova y humor ya trae su video
    if (!v) { miss.push(key); continue }
    // Sin mapa de lo más repetido se arranca hacia el primer tercio, como en RUDY (un video propio, desde el inicio).
    const peak = await hotStart(v.id), secs = v.secs || clock(v.length)
    hot[key] = [v.id, peak ?? (secs ? Math.round(secs * 0.3) : song.y ? 0 : 45), peak === null ? 0 : 1]
    done++; console.log(key, hot[key].join(' @ '), '·', v.title)
  } catch (e) { miss.push(key); console.warn(key, e.message) }
  await wait(400)
}
writeFileSync(OUT, JSON.stringify(hot, null, 0).replace(/\],/g, '],\n') + '\n')
console.log(`listo: ${done} nuevas, ${Object.keys(hot).length} en total${miss.length ? `, sin video: ${miss.join(', ')}` : ''}`)
