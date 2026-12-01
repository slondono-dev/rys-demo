// Adaptado de RUDY (server/api/services/YoutubeMusicService.js): buscador de YouTube Music y mapa de "lo más repetido".
// No son APIs oficiales: pueden cambiar sin aviso. Se usan solo al generar el catálogo, nunca desde el navegador.
const SEARCH = 'https://music.youtube.com/youtubei/v1/search?prettyPrint=false'
const SONGS_ONLY = 'EgWKAQIIAWoMEA4QChADEAQQCRAF'
const WEB_CLIENT = { clientName: 'WEB_REMIX', clientVersion: '1.20250101.01.00', hl: 'es', gl: 'CO' }
const WATCH = 'https://www.youtube.com/youtubei/v1/next?prettyPrint=false'
const WATCH_CLIENT = { clientName: 'WEB', clientVersion: '2.20250101.00.00', hl: 'es', gl: 'CO' }
const VIDEO_ID = /^[\w-]{6,20}$/
const LEAD_IN = 3
const text = n => ((n && n.runs) || []).map(r => r.text).join('')
const post = async (url, body, origin) => {
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: origin }, body: JSON.stringify(body), signal: AbortSignal.timeout(8000) })
  if (!r.ok) throw new Error(`${url} ${r.status}`)
  return r.json()
}
function fromSearchRow(row) {
  const cols = (row.flexColumns || []).map(c => text((c.musicResponsiveListItemFlexColumnRenderer || {}).text))
  const id = row.playlistItemData && row.playlistItemData.videoId
  const parts = String(cols[1] || '').split(' • ')
  if (!VIDEO_ID.test(String(id || '')) || !cols[0]) return null
  const clock = /^(?:(\d+):)?(\d{1,2}):(\d{2})$/.exec(parts[parts.length - 1] || '')
  return { id, title: cols[0], artist: parts[0], duration: clock ? +(clock[1] || 0) * 3600 + +clock[2] * 60 + +clock[3] : null }
}
function searchRows(n, found = []) {
  if (!n || typeof n !== 'object') return found
  if (n.musicResponsiveListItemRenderer) { found.push(n.musicResponsiveListItemRenderer); return found }
  Object.keys(n).forEach(k => searchRows(n[k], found)); return found
}
export async function search(q) {
  const data = await post(SEARCH, { context: { client: WEB_CLIENT }, query: q, params: SONGS_ONLY }, 'https://music.youtube.com')
  return searchRows(data).map(fromSearchRow).filter(Boolean)
}
function heatMarkers(n, found = new Map()) {
  if (!n || typeof n !== 'object') return [...found.values()]
  const list = Array.isArray(n.heatMarkers) ? n.heatMarkers.map(i => i.heatMarkerRenderer || i)
    : n.markerType === 'MARKER_TYPE_HEATMAP' && Array.isArray(n.markers) ? n.markers : []
  list.forEach(i => {
    const m = { start: +(i.timeRangeStartMillis ?? i.startMillis), length: +(i.markerDurationMillis ?? i.durationMillis), score: +(i.heatMarkerIntensityScoreNormalized ?? i.intensityScoreNormalized) }
    if ([m.start, m.length, m.score].every(Number.isFinite)) found.set(m.start, m)
  })
  Object.keys(n).forEach(k => heatMarkers(n[k], found)); return [...found.values()]
}
export function peakStart(markers) {
  const s = [...markers].sort((a, b) => a.start - b.start)
  if (s.length < 10) return null
  const last = s[s.length - 1], total = last.start + last.length
  const body = s.filter(m => m.start >= total * 0.15 && m.start <= total * 0.85)
  const best = body.reduce((t, m) => (m.score > t.score ? m : t), body[0])
  if (!best || best === body[0]) return null
  return Math.max(0, Math.round(best.start / 1000) - LEAD_IN)
}
export async function hotStart(id) {
  if (!VIDEO_ID.test(String(id || ''))) return null
  return peakStart(heatMarkers(await post(WATCH, { context: { client: WATCH_CLIENT }, videoId: id }, 'https://www.youtube.com')))
}

// Respaldo: el buscador normal de YouTube (YouTube Music no responde desde algunas redes).
function videoRows(n, found = []) {
  if (!n || typeof n !== 'object') return found
  if (n.videoRenderer) { const v = n.videoRenderer; found.push({ id: v.videoId, title: text(v.title), length: (v.lengthText || {}).simpleText || '' }); return found }
  Object.keys(n).forEach(k => videoRows(n[k], found)); return found
}
export async function searchVideos(q) {
  const data = await post('https://www.youtube.com/youtubei/v1/search?prettyPrint=false', { context: { client: WATCH_CLIENT }, query: q }, 'https://www.youtube.com')
  return videoRows(data).filter(v => VIDEO_ID.test(String(v.id || '')))
}
