// Lista las canciones con audio del catálogo para scripts/lyrsync.py (imprime JSON).
// Imitadores y tributos cantan la letra del artista original.
import { ARTISTS, AU } from '../src/catalog.js'
const jobs = ARTISTS.flatMap(a => a.songs.map((x, i) => x.p && {
  key: `${a.s}:${i}`, artist: a.n.replace(/^(yo me llamo|tributo a)\s+/i, ''), title: x.t, url: x.p.startsWith('http') ? x.p : AU + x.p
})).filter(Boolean)
console.log(JSON.stringify(jobs))
