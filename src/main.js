import './style.css'
import { MUNIS, G, P, D2P, OV, ODEPT, SPECIAL, TYPES } from './data.js'
import { ARTISTS, AU, CV } from './catalog.js'
import HOT from './hot.json'

/* ---------- helpers ---------- */
const $ = id => document.getElementById(id)
const app = $('app')
const fold = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const BASE = import.meta.env.BASE_URL
const photo = (s, size) => `${BASE}fotos/${size === 'm' ? 'm/' : size ? 's/' : ''}${s}.jpg`
const cover = (c, n = 300) => c.startsWith('http') ? c : `${CV}${c}/${n}x${n}bb.jpg`
const fmt = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`
const store = {
  get(k, d) { try { const v = localStorage.getItem('rys.' + k); return v ? JSON.parse(v) : d } catch { return d } },
  set(k, v) { try { localStorage.setItem('rys.' + k, JSON.stringify(v)) } catch { } }
}
const I = {
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="f" d="M7.25 5.5v13l11-6.5z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect class="f" x="6.5" y="5" width="4" height="14" rx="1.2"/><rect class="f" x="13.5" y="5" width="4" height="14" rx="1.2"/></svg>',
  plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  minus: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 12h8"/></svg>',
  x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  chev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
  pin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-6.5-6-6.5-11A6.5 6.5 0 0 1 18.5 10C18.5 15 12 21 12 21z"/><circle cx="12" cy="10" r="2.3"/></svg>',
  wa: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1.3-3.9A8 8 0 1 1 8 19z"/><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.5-2-1-1 .8a4 4 0 0 1-2-2l.8-1-1-2z"/></svg>',
  cal: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5.5" width="16" height="14.5" rx="2.5"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/></svg>',
  search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>'
}

/* ---------- data ---------- */
const BY = {}
const SONGS = {}
ARTISTS.forEach(a => {
  BY[a.s] = a; a.f = fold(a.n)
  a.songs.forEach((x, i) => { SONGS[`${a.s}:${i}`] = { ...x, key: `${a.s}:${i}`, a } })
})
const inGenre = g => ARTISTS.filter(a => a.g.includes(g))
const GENRES = Object.keys(G).filter(g => inGenre(g).length)
const GORDER = GENRES
const ALL = []
Object.entries(MUNIS).forEach(([d, l]) => [...new Set(l.split('|'))].forEach(m => ALL.push({ m, d, f: fold(m) })))

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
const st = { step: 0, big: store.get('big', false), genre: store.get('genre', null), q: '', events: store.get('events', null), cur: store.get('cur', null) }
if (!Array.isArray(st.events)) {
  // migración: la lista vieja pasa a ser el primer evento
  const old = { place: store.get('place', null), type: store.get('type', null), sel: store.get('sel', null), arts: store.get('arts', []) }
  st.events = old.place || old.arts.length ? [{ id: uid(), ...old, date: '' }] : []
}
st.events.forEach(e => { if (e.type && !TYPES[e.type]) { e.type = null; e.sel = null } e.arts = (e.arts || []).filter(s => BY[s]) })
const curEv = () => st.events.find(e => e.id === st.cur)
function useEvent(id) {
  const e = st.events.find(x => x.id === id) || null
  st.cur = e && e.id; st.place = e ? e.place : null; st.type = e ? e.type : null; st.sel = e ? e.sel : null; st.arts = e ? e.arts : []; st.date = e ? e.date || '' : ''
}
useEvent(curEv() ? st.cur : st.events[0] && st.events[0].id)
const save = () => {
  const e = curEv(); if (e) Object.assign(e, { place: st.place, type: st.type, sel: st.sel, arts: st.arts, date: st.date })
  ;['events', 'cur', 'big', 'genre'].forEach(k => store.set(k, st[k]))
}
function newEvent() { const e = { id: uid(), place: null, type: null, sel: null, arts: [], date: '' }; st.events.push(e); useEvent(e.id); save(); return e }
const ensureEvent = () => { if (!curEv()) newEvent() }
const TN = { pueblo: 'Fiestas de', navidad: 'Alumbrado de', feria: 'Festival en', empresa: 'Evento de empresa en', privado: 'Celebración en' }
const evName = (e = curEv()) => !e || !e.place ? 'Evento sin lugar' : e.type ? `${TN[e.type]} ${e.place.m}` : `Evento en ${e.place.m}`
const evDate = (d, long) => d ? new Date(d + 'T12:00').toLocaleDateString('es-CO', long ? { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' } : { day: 'numeric', month: 'short', year: 'numeric' }) : 'Sin fecha'

// los perfiles regionales usan géneros amplios; los llevamos a los géneros que maneja RYS
const MAP = { popular: ['popular'], tropical: ['tropical', 'cumbia', 'salsa', 'merengue'], parrandera: ['parrandera'], vallenato: ['vallenato'], urbano: ['reggaeton'] }
function profile(p) {
  let key = D2P[p.d] || 'antioquia'
  for (const k in OV) if (ODEPT[k].includes(p.m) || (ODEPT[k].includes(p.d) && OV[k].includes(p.m))) key = k
  const raw = { ...P[key][1] }
  const sp = SPECIAL[p.m]
  if (sp) Object.assign(raw, sp[1])
  const w = {}; for (const g in MAP) w[g] = Math.max(15, ...MAP[g].map(x => raw[x] || 0))
  return { w, text: sp ? sp[0] : P[key][0] }
}
function weights() {
  if (!st.place) return Object.fromEntries(GENRES.map(g => [g, 50]))
  const w = { ...profile(st.place).w }, t = st.type ? TYPES[st.type][1] : {}
  for (const g of GENRES) w[g] = Math.max(0, Math.min(100, w[g] + (t[g] || 0)))
  return w
}
const byWeight = w => [...GENRES].sort((a, b) => w[b] - w[a])
function preselect(w) { const o = byWeight(w), s = o.filter(g => w[g] >= 60).slice(0, 3); return s.length >= 2 ? s : o.slice(0, 2) }

const picked = () => st.arts.map(s => BY[s]).filter(Boolean)
const hasArt = s => st.arts.includes(s)
const listSongs = () => picked().flatMap(a => a.songs.map((_, i) => SONGS[`${a.s}:${i}`]))
function toggleArt(s, quiet) {
  if (hasArt(s)) {
    st.arts = st.arts.filter(x => x !== s)
    if (!quiet) toast(`Quitamos a ${BY[s].n}`, () => { toggleArt(s, true); render(true) })
  } else { ensureEvent(); st.arts.push(s); if (!quiet) toast(`${BY[s].n} quedó en su lista`) }
  save(); updateCount()
}

/* ---------- UI bits ---------- */
let toastT
let undoFn = null
function toast(t, undo) {
  const el = $('toast'); undoFn = undo || null
  el.innerHTML = esc(t) + (undo ? '<button id="undo">Deshacer</button>' : '')
  el.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), undo ? 4000 : 1800)
}
$('toast').addEventListener('click', e => { if (e.target.id === 'undo' && undoFn) { undoFn(); undoFn = null; $('toast').classList.remove('on') } })
function updateCount() { const n = st.arts.length, c = $('count'); if (!c) return; c.hidden = !n; c.textContent = n; $('countTxt').textContent = n ? `, ${n} artistas` : '' }
const isNow = k => player.cur && player.cur.key === k
const eq = '<span class="eq" aria-hidden="true"><i></i><i></i><i></i></span>'
function songRow(x, n) {
  const now = isNow(x.key)
  return `<li class="song ${now ? 'now' : ''}" data-row="${x.key}">
    <button class="song-main" data-play="${x.key}" data-q="${x.a.s}" aria-label="Escuchar ${esc(x.t)} de ${esc(x.a.n)}" ${now ? 'aria-current="true"' : ''}>
      <span class="num">${n}</span><span class="art"><img src="${cover(x.c, 160)}" alt="" loading="lazy">${eq}</span>
      <span class="txt"><b>${esc(x.t)}</b><span>${esc(x.a.n)}</span></span><span class="pbtn">${I.play}</span>
    </button>
  </li>`
}
const faces = (list, n = 4) => `<span class="faces">${list.slice(0, n).map(a => `<img src="${photo(a.s, 1)}" alt="" loading="lazy">`).join('')}</span>`
const wantBtn = (a, cls = '') => { const on = hasArt(a.s); return `<button class="want ${on ? 'on' : ''} ${cls}" data-want="${a.s}" aria-pressed="${on}" aria-label="${on ? 'Quitar a ' + esc(a.n) + ' de mi lista' : 'Agregar a ' + esc(a.n) + ' a mi lista'}">${on ? I.check + '<span>En mi lista</span>' : I.plus + '<span>Lo quiero</span>'}</button>` }

/* ---------- views ---------- */
const VIDS = ARTISTS.flatMap(a => a.v.map(([id, t], i) => ({ id, t, a, i })))
const thumb = id => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`
const arrows = id => `<span class="arrows"><button class="arr" data-scroll="${id}" data-dir="-1" aria-label="Anteriores"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button><button class="arr" data-scroll="${id}" data-dir="1" aria-label="Siguientes">${I.chev}</button></span>`
const shelf = (id, eyebrow, title, body, cls = '', more = '') => `<section class="shelf ${cls}">
  <header class="shead"><div>${eyebrow ? `<p class="eyebrow gold-text">${eyebrow}</p>` : ''}<h2>${title}</h2></div>${more}${arrows(id)}</header>
  <ul class="row" id="${id}">${body}</ul></section>`
const vcard = v => `<li class="vcard"><button data-video="${v.id}" aria-label="Ver video: ${esc(v.t)} de ${esc(v.a.n)}">
  <span class="vthumb"><img src="${thumb(v.id)}" alt="" loading="lazy"><span class="vplay">${I.play}</span></span>
  <b>${esc(v.t)}</b><span>${esc(v.a.n)} · Video</span></button></li>`
function acard(a) {
  const x = SONGS[`${a.s}:0`], now = isNow(x.key)
  return `<li class="acard2 ${now ? 'now' : ''}" data-row="${x.key}">
    <div class="abox"><a class="aph" href="#/artista/${a.s}" aria-label="Ver a ${esc(a.n)}"><img src="${photo(a.s, 'm')}" alt="" loading="lazy" class="fade" onload="this.classList.add('ld')"></a>
    <button class="aplay" data-play="${x.key}" data-q="g:${a.g[0]}" aria-label="Escuchar ${esc(x.t)} de ${esc(a.n)}"><span class="pi">${I.play}</span><span class="pa">${I.pause}</span></button></div>
    <a class="acap" href="#/artista/${a.s}"><b>${esc(a.n)}</b><span>${esc(x.t)}</span></a>
  </li>`
}
const quick = list => `<ul class="quick-grid">${list.map(a => { const x = SONGS[`${a.s}:0`]; return `<li class="qrow ${isNow(x.key) ? 'now' : ''}" data-row="${x.key}"><button data-play="${x.key}" data-q="sig">
  <span class="art"><img src="${photo(a.s, 1)}" alt="" loading="lazy">${eq}</span><span class="txt"><b>${esc(x.t)}</b><span>${esc(a.n)}</span></span><span class="pbtn">${I.play}</span></button></li>` }).join('')}</ul>`
function catHits() {
  const q = fold(st.q.trim())
  return q ? ARTISTS.filter(a => a.f.includes(q) || a.songs.some(x => fold(x.t).includes(q))) : null
}
function vFeed() {
  const hits = catHits(), g = st.genre
  if (hits) {
    if (!hits.length) return `<div class="nores glass"><h2>Sin resultados</h2><p>No encontramos "${esc(st.q)}". Pruebe con otro nombre o toque un género.</p></div>`
    return `<div class="ghead"><h2>Resultados</h2><span class="gcount">${hits.length} ${hits.length === 1 ? 'artista' : 'artistas'}</span></div><ul class="agrid2">${hits.map(acard).join('')}</ul>`
  }
  const l = inGenre(g)
  return `<div class="ghead"><div><h2>${G[g].n}</h2><p class="gdesc">${esc(G[g].d)} · ${l.length} ${l.length === 1 ? 'artista' : 'artistas'}</p></div>
      <button class="btn ghost slim fit" data-playgenre="${g}">${I.play}Escuchar todo</button></div>
    <ul class="agrid2">${l.map(acard).join('')}</ul>`
}
function vCatalog(g) {
  g = G[g] ? g : (G[st.genre] ? st.genre : GENRES[0]); st.genre = g; save()
  return `<section class="catalog home2">
    <header class="hhead"><p class="eyebrow gold-text">Artistas en eventos RYS</p><h1 class="h xl">¿A quién tenemos?</h1></header>
    <div class="search glass top-search">${I.search}<input id="aq" type="search" autocomplete="off" enterkeyhint="search" placeholder="Buscar artista o canción" aria-label="Buscar artista o canción" value="${esc(st.q)}"></div>
    <nav class="gbar2" aria-label="Géneros"><div class="gchips">${GENRES.map(k => { const on = k === g && !st.q; return `<a href="#/g/${k}" class="gchip ${on ? 'on' : ''}" ${on ? 'aria-current="true"' : ''}>${G[k].n}</a>` }).join('')}</div></nav>
    <div id="roster">${vFeed()}</div>
  </section>`
}

const STEPS = ['Lugar', 'Evento', 'Géneros', 'Artistas']
function stepper() {
  return `<ol class="stepper" aria-label="Paso ${st.step + 1} de ${STEPS.length}">${STEPS.map((s, i) => `<li class="${i < st.step ? 'done' : i === st.step ? 'cur' : ''}" ${i === st.step ? 'aria-current="step"' : ''}>${i < st.step ? `<button data-step="${i}">${i + 1}. ${s}</button>` : `${i + 1}. ${s}`}</li>`).join('')}</ol>`
}
const QUICK = ['Segovia', 'Heliconia', 'Buriticá', 'Cañasgordas', 'Toledo', 'Girardota', 'Cisneros', 'Entrerríos']
function vEvent() {
  if (st.step === 0) return `${stepper()}<h1 class="h">¿En qué municipio es el evento?</h1>
    <div class="search glass">${I.search}<input id="q" type="search" inputmode="search" autocomplete="off" enterkeyhint="search" placeholder="Escriba el municipio" aria-label="Municipio"></div>
    <ul class="results" id="res"></ul><p class="vh" id="resN" role="status"></p>
    ${st.place ? `<button class="pill last" data-m="${esc(st.place.m)}" data-d="${esc(st.place.d)}">${I.pin}<span>Seguir con <b>${esc(st.place.m)}</b></span></button>` : ''}
    <p class="label">Donde RYS ha hecho fiesta</p>
    <div class="quick">${QUICK.map(m => `<button class="pill" data-m="${m}" data-d="Antioquia">${m}<small>Antioquia</small></button>`).join('')}</div>`
  if (st.step === 1) {
    return `${stepper()}<div class="placecard glass">${I.pin}<div><b>${esc(st.place.m)}</b><span>${esc(st.place.d)}</span></div><button class="link" data-step="0">Cambiar</button></div>
    <label class="datef glass">${I.cal}<span>Fecha del evento</span><input type="date" id="evdate" value="${esc(st.date || '')}"></label>
    <h1 class="h">¿Qué van a celebrar?</h1>
    <div class="options">${Object.entries(TYPES).map(([k, [n]]) => `<button class="option ${st.type === k ? 'on' : ''}" data-type="${k}"><b>${n}</b>${I.chev}</button>`).join('')}</div>`
  }
  const w = weights()
  if (!st.sel) { st.sel = preselect(w); save() }
  if (st.step === 2) return `${stepper()}<h1 class="h">Los géneros para ${esc(st.place.m)}</h1>
    <p class="lead small">Ya marcamos los que más gustan allá. Toque un género para quitarlo o agregarlo.</p>
    <ul class="genres">${byWeight(w).map(g => { const on = st.sel.includes(g); return `<li><button class="genre ${on ? 'on' : ''}" data-g="${g}" aria-pressed="${on}">
      ${faces(inGenre(g), 3)}<span class="gtxt"><b>${G[g].n}</b><span>${w[g] >= 75 ? 'Favorito allá · ' : ''}${inGenre(g).length} ${inGenre(g).length === 1 ? 'artista' : 'artistas'}</span></span><span class="tick">${on ? I.check : ''}</span></button></li>` }).join('')}</ul>
    <div class="sticky"><button class="btn primary" data-step="3" ${st.sel.length ? '' : 'disabled'}>${st.sel.length ? 'Siguiente: ver los artistas' : 'Escoja al menos un género'}</button></div>`
  const gs = byWeight(w).filter(g => st.sel.includes(g)), n = st.arts.length
  return `${stepper()}<h1 class="h">Los artistas para ${esc(st.place.m)}</h1>
    ${gs.map((g, gi) => { const l = inGenre(g), k = l.filter(a => hasArt(a.s)).length; return `<details class="gfold glass" name="gf" ${gi === 0 ? 'open' : ''}>
      <summary>${faces(l, 3)}<span class="gtxt"><b>${G[g].n}</b><span>${l.length} ${l.length === 1 ? 'artista' : 'artistas'}${k ? ` · <em>${k} en su lista</em>` : ''}</span></span><i class="chev" aria-hidden="true">${I.chev}</i></summary>
      <ul class="alist2">${l.map(a => `<li class="aitem2 ${hasArt(a.s) ? 'on' : ''}"><button class="aopen" data-sheet="${a.s}" aria-label="Ver a ${esc(a.n)}"><img src="${photo(a.s, 1)}" alt="" loading="lazy"><span class="atxt"><b>${esc(a.n)}</b><em>Ver canciones</em></span></button>${wantBtn(a, 'sm')}</li>`).join('')}</ul>
    </details>` }).join('')}
    <div class="sticky"><button class="btn primary" data-finish="1" ${n ? '' : 'disabled'}>${n ? `Ver mi lista · ${n} ${n === 1 ? 'artista' : 'artistas'}` : 'Marque al menos un artista'}</button></div>`
}

function jsonp(u) {
  return new Promise((res, rej) => {
    const cb = 'dz' + Math.random().toString(36).slice(2), s = document.createElement('script')
    const done = () => { clearTimeout(t); delete window[cb]; s.remove() }
    const t = setTimeout(() => { done(); rej(new Error('timeout')) }, 8000)
    window[cb] = d => { done(); res(d) }
    s.onerror = () => { done(); rej(new Error('net')) }
    s.src = `${u}${u.includes('?') ? '&' : '?'}output=jsonp&callback=${cb}`; document.head.appendChild(s)
  })
}
const TOP = {}
async function loadTop(a) {
  if (TOP[a.s] || !a.dz) return
  try {
    const d = await jsonp(`https://api.deezer.com/artist/${a.dz}/top?limit=10`)
    const seen = new Set()
    TOP[a.s] = (d.data || []).filter(x => x.preview && !seen.has(fold(x.title_short)) && seen.add(fold(x.title_short))).map((x, i) => {
      const k = `${a.s}:d${i}`
      const sc = t => /[a-záéíóúñ]/.test(t) && t === t.replace(/\b\p{Ll}/gu, c => c.toUpperCase()) ? t.charAt(0) + t.slice(1).toLowerCase() : t
      SONGS[k] = { key: k, t: sc(x.title_short), p: x.preview, c: x.album.cover_big, al: fold(x.album.title) === fold(x.title_short) ? '' : x.album.title, dur: x.duration, a }
      return SONGS[k]
    })
  } catch { TOP[a.s] = null }
  if (location.hash === '#/artista/' + a.s) { const el = $('toplist'); if (el) el.innerHTML = topRows(a) }
}
const mmss = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
function topRows(a) {
  const l = TOP[a.s] || a.songs.map((_, i) => SONGS[`${a.s}:${i}`])
  return l.map((x, i) => `<li class="song trow ${isNow(x.key) ? 'now' : ''}" data-row="${x.key}"><button class="song-main" data-play="${x.key}" data-q="top:${a.s}" aria-label="Escuchar ${esc(x.t)}">
    <span class="num">${i + 1}</span><span class="art"><img src="${cover(x.c, 160)}" alt="" loading="lazy">${eq}</span>
    <span class="txt"><b>${esc(x.t)}</b><span>${esc(x.al || a.n)}${x.dur ? ' · ' + mmss(x.dur) : ''}</span></span><span class="pbtn">${I.play}</span></button></li>`).join('')
    + (TOP[a.s] === undefined && a.dz ? '<li class="loading">Cargando más canciones…</li>' : '')
}
function vArtist(s) {
  const a = BY[s]; if (!a) return vCatalog()
  const others = inGenre(a.g[0]).filter(x => x !== a)
  return `<section class="artist2">
    <div class="banner"><img src="${photo(a.s)}" alt="" class="bg"><div class="bfade"></div>
      <div class="binfo"><img src="${photo(a.s, 'm')}" alt="Foto de ${esc(a.n)}" class="bpic">
        <div><p class="eyebrow">${a.g.map(g => G[g].n).join(' · ')}</p><h1>${esc(a.n)}</h1><p class="adesc big">${esc(a.d)}</p>
        <div class="acts"><button class="btn primary slim" data-play="${a.s}:0" data-q="top:${a.s}">${I.play}<span>Escuchar</span></button><a class="btn wa-line slim" href="${waArtist(a)}" target="_blank" rel="noopener">${I.wa}Cotizar por WhatsApp</a></div></div></div></div>
    <section class="block"><h2 class="sub">Canciones populares</h2><ol class="songs top3" id="toplist">${topRows(a)}</ol></section>
    ${others.length ? shelf('a-o', '', 'Más de ' + G[a.g[0]].n.toLowerCase(), others.map(acard).join(''), 'artists') : ''}
  </section>`
}
/* ---------- video ---------- */
let vmOpener = null
function openVideo(id) {
  const v = VIDS.find(x => x.id === id); if (!v) return
  if (!audio.paused) audio.pause()
  vmOpener = document.activeElement
  $('vmF').src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1&modestbranding=1`
  $('vmT').textContent = v.t; $('vmA').textContent = v.a.n; $('vmA').href = `#/artista/${v.a.s}`
  $('vmY').href = `https://www.youtube.com/watch?v=${id}`
  $('vmM').innerHTML = VIDS.filter(x => x.a === v.a && x.id !== id).concat(VIDS.filter(x => x.a !== v.a && x.a.g[0] === v.a.g[0] && x.i === 0)).slice(0, 6).map(vcard).join('')
  $('vm').hidden = false; document.body.classList.add('vm-open'); [document.querySelector('.shell'), $('tabs'), $('mini')].forEach(e => e.inert = true)
  requestAnimationFrame(() => { $('vm').classList.add('open'); $('vmX').focus({ preventScroll: true }) })
}
function closeVideo() {
  $('vm').classList.remove('open'); document.body.classList.remove('vm-open'); [document.querySelector('.shell'), $('tabs'), $('mini')].forEach(e => e.inert = false)
  setTimeout(() => { $('vm').hidden = true; $('vmF').src = 'about:blank' }, 250)
  if (vmOpener && document.contains(vmOpener)) vmOpener.focus({ preventScroll: true })
}
const RYS_WA = '573117410242' // WhatsApp público de Grupo RYS (Facebook)
const evTxt = () => `${st.type ? TYPES[st.type][0].toLowerCase() : 'un evento'}${st.place ? ' en ' + st.place.m + ' (' + st.place.d + ')' : ''}${st.date ? ', el ' + evDate(st.date, 1) : ''}`
function waLink() {
  const txt = `Hola RYS, quiero cotizar artistas para ${evTxt()}.\n\nMe gustaría:\n${picked().map(a => `• ${a.n} (${G[a.g[0]].n})`).join('\n')}`
  return `https://wa.me/${RYS_WA}?text=${encodeURIComponent(txt)}`
}
const waArtist = a => `https://wa.me/${RYS_WA}?text=${encodeURIComponent(`Hola RYS, quiero cotizar a ${a.n} para un evento.`)}`
const evChips = () => st.events.length > 1 ? `<nav class="evchips" aria-label="Sus eventos">${st.events.map(e => `<button class="gchip ${e.id === st.cur ? 'on' : ''}" data-useev="${e.id}" ${e.id === st.cur ? 'aria-current="true"' : ''}>${esc(evName(e))}</button>`).join('')}</nav>` : ''
function vList() {
  const l = picked(), e = curEv(), title = e && e.place ? 'Lista de ' + evName(e) : 'Mi lista'
  if (!l.length) return `${evChips()}<h1 class="h xl">${esc(title)}</h1><div class="empty glass"><svg class="note" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/></svg><p>Aquí quedan los artistas que quiera cotizar. Márquelos con <b>Lo quiero</b>.</p>
    <a class="btn primary" href="#/eventos">Ver mis eventos</a><a class="btn ghost" href="#/">Ver los artistas</a></div>`
  return `${evChips()}${e && e.date ? `<p class="eyebrow">${esc(evDate(e.date, 1))}</p>` : ''}
  <h1 class="h xl">${esc(title)}</h1>
  <button class="btn primary slim fit" data-playall="1">${I.play}Escuchar todo</button>
  <ul class="plist">${l.map(a => `<li class="pcard glass"><details>
    <summary class="phead"><img src="${photo(a.s, 1)}" alt=""><span><b>${esc(a.n)}</b><small>${esc(G[a.g[0]].n)}</small></span><i class="chev" aria-hidden="true">${I.chev}</i></summary>
    <ol class="songs top3">${a.songs.map((_, i) => songRow(SONGS[`${a.s}:${i}`], i + 1)).join('')}</ol>
    <a class="more" href="#/artista/${a.s}">Ver a ${esc(a.n)}${I.chev}</a></details>
    <button class="rm" data-want="${a.s}" aria-label="Quitar a ${esc(a.n)}">${I.x}</button>
  </li>`).join('')}</ul>
  <div class="endnote">
    <a class="btn wa" href="${waLink()}" target="_blank" rel="noopener">${I.wa}Cotizar por WhatsApp</a>
    <button class="btn ghost" data-edit="1">Agregar más artistas</button>
  </div>`
}
function vEvents() {
  const l = st.events
  const day = e => e.date ? `<span class="evday"><b>${new Date(e.date + 'T12:00').getDate()}</b><small>${new Date(e.date + 'T12:00').toLocaleDateString('es-CO', { month: 'short' }).replace('.', '')}</small></span>` : `<span class="evday none">${I.cal}</span>`
  return `<header class="evhead"><h1 class="h xl">Mis eventos</h1>${l.length ? `<button class="btn primary slim fit" data-newev="1">${I.plus}Nuevo evento</button>` : ''}</header>
  ${l.length ? `<ul class="evlist">${l.map(e => { const n = e.arts.length; return `<li class="evcard glass ${e.id === st.cur ? 'on' : ''}">
    <button class="evmain" data-openev="${e.id}">${day(e)}<span class="evtxt"><b>${esc(evName(e))}</b><span>${esc(evDate(e.date))} · ${n} ${n === 1 ? 'artista' : 'artistas'}</span></span>${n ? faces(e.arts.map(s => BY[s]), 3) : ''}</button>
    <div class="evacts"><button data-editev="${e.id}">Editar</button><button data-delev="${e.id}">Borrar</button></div>
  </li>` }).join('')}</ul>` : `<div class="empty glass">${I.cal}<p>Registre cada evento con su lugar, su fecha y sus artistas.</p><button class="btn primary" data-newev="1">Crear mi primer evento</button></div>`}`
}
/* ---------- ficha de artista ---------- */
let asOpener = null
function sheetHtml(a) {
  return `<button class="vm-x" id="asX">${I.x}Cerrar</button>
    <div class="as-head"><img src="${photo(a.s, 'm')}" alt="Foto de ${esc(a.n)}"><div><p class="eyebrow">${a.g.map(g => G[g].n).join(' · ')}</p><h2 id="asT">${esc(a.n)}</h2></div></div>
    <p class="adesc">${esc(a.d)}</p>
    <ol class="songs top3">${a.songs.map((_, i) => songRow(SONGS[`${a.s}:${i}`], i + 1)).join('')}</ol>
    <div class="as-acts">${wantBtn(a, 'btn primary')}<a class="btn ghost" href="#/artista/${a.s}" data-closeas="1">Ver más de ${esc(a.n)}</a></div>`
}
function openSheet(s) {
  const a = BY[s]; if (!a) return
  asOpener = document.activeElement; $('as').dataset.s = s; $('asIn').innerHTML = sheetHtml(a)
  warmView($('asIn'), 3); $('as').hidden = false; document.body.classList.add('vm-open'); bg().forEach(e => e.inert = true)
  requestAnimationFrame(() => { $('as').classList.add('open'); $('asX').focus({ preventScroll: true }) })
}
function closeSheet() {
  $('as').classList.remove('open'); document.body.classList.remove('vm-open'); bg().forEach(e => e.inert = false)
  setTimeout(() => { $('as').hidden = true }, 250)
  if (asOpener && document.contains(asOpener)) asOpener.focus({ preventScroll: true })
}

/* ---------- router ---------- */
let route = '', lastTi = 0, lastTop = false
function render(keepScroll) {
  const h = location.hash.replace(/^#\/?/, '')
  const [p, a] = h.split('/')
  if (p === 'evento' || p === 'eventos' || p === 'lista') { history.replaceState(null, '', '#/'); return render() }
  if (p === 'evento') { st.step = Math.min(+(a || 0) || 0, st.place ? (st.type ? (st.sel && st.sel.length ? 3 : 2) : 1) : 0); if (+(a || 0) !== st.step) history.replaceState(null, '', '#/evento/' + st.step) }
  if ((p === 'artista' && !BY[a]) || ((p === 'artistas' || p === 'g') && a && !G[a])) { history.replaceState(null, '', '#/'); return render() }
  const tab = p === 'lista' ? 'lista' : p === 'evento' || p === 'eventos' ? 'evento' : 'home'
  const ti = { home: 0, evento: 1, lista: 2 }[tab], top = !p || p === 'g' || p === 'eventos' || p === 'lista'
  const slide = top && lastTop && ti !== lastTi ? (ti > lastTi ? 'from-r' : 'from-l') : ''
  lastTi = ti; lastTop = top
  document.querySelectorAll('#tabs a').forEach(x => x.toggleAttribute('aria-current', x.dataset.tab === tab))
  if (p === 'g' && a) st.q = ''
  const html = p === 'eventos' ? vEvents() : p === 'evento' ? vEvent() : p === 'artista' ? vArtist(a) : p === 'lista' ? vList() : vCatalog(p === 'g' || p === 'artistas' ? a : null)
  app.innerHTML = `<div class="view ${p || 'home'} ${h !== route ? (slide || 'enter') : ''}">${html}</div>`
  const sub = p === 'artista' || (p === 'evento' && st.step > 0)
  const isNew = h !== route
  $('back').hidden = !sub
  document.body.dataset.page = p || 'home'; document.body.classList.toggle('is-sub', sub)
  if (isNew) {
    if (!keepScroll) window.scrollTo(0, 0); route = h
    const h1 = app.querySelector('h1'); if (h1) { h1.tabIndex = -1; if (navs > 0) h1.focus({ preventScroll: true }); document.title = h1.textContent.replace(/\s+/g, ' ').trim() + ' · RYS Eventos' } ; centerChip()
  }
  const aq = $('aq'); if (aq) aq.addEventListener('input', () => { st.q = aq.value; $('roster').innerHTML = vFeed(); document.querySelectorAll('.gchip').forEach(c => { const on = !st.q && c.getAttribute('href') === '#/g/' + st.genre; c.classList.toggle('on', on); c.toggleAttribute('aria-current', on) }) })
  if (p === 'artista') loadTop(BY[a])
  setTimeout(() => warmView(app, 4), 300)
  const dt = $('evdate'); if (dt) dt.addEventListener('change', () => { st.date = dt.value; save() })
  if (p === 'evento' && st.step === 0) { const q = $('q'); q.addEventListener('input', search); q.addEventListener('keydown', e => { if (e.key === 'Enter') { const b = $('res').querySelector('button'); if (b) b.click() } }) }
}
function search() {
  const q = fold($('q').value.trim()), r = $('res')
  if (q.length < 2) { r.innerHTML = ''; $('resN').textContent = ''; return }
  const hits = ALL.filter(x => x.f === q).concat(ALL.filter(x => x.f !== q && x.f.startsWith(q)), ALL.filter(x => !x.f.startsWith(q) && x.f.includes(q))).slice(0, 6)
  $('resN').textContent = hits.length ? `${hits.length} resultados` : 'Sin resultados'
  r.innerHTML = hits.length ? hits.map(x => `<li><button data-m="${esc(x.m)}" data-d="${esc(x.d)}">${I.pin}<span><b>${esc(x.m)}</b><span>${esc(x.d)}</span></span></button></li>`).join('')
    : `<li class="none">No lo encontramos. Revise cómo está escrito.</li>`
}
let navs = 0
const stack = [location.hash || '#/']
window.addEventListener('hashchange', () => {
  const gchg = /^#\/g\//.test(location.hash) && /^g\//.test(route)
  navs++; const h = location.hash || '#/'
  if (stack.length > 1 && stack[stack.length - 2] === h) stack.pop(); else stack.push(h)
  render(gchg); if (gchg) { const b = document.querySelector('.gtitle'); if (b && window.scrollY > b.offsetTop - 120) window.scrollTo({ top: b.offsetTop - 130 }) }
})
function centerChip() { const on = document.querySelector('.gchip.on'), sc = on && on.parentElement; if (sc) sc.scrollLeft = on.offsetLeft - (sc.clientWidth - on.offsetWidth) / 2 }
const goStep = n => { location.hash = `#/evento/${n}` }
$('back').onclick = () => {
  if (stack.length > 1) { history.back(); return }
  if (location.hash.startsWith('#/evento/') && st.step > 0) { goStep(st.step - 1); return }
  if (location.hash.startsWith('#/evento')) { location.hash = '#/eventos'; return }
  location.hash = location.hash.startsWith('#/artista/') ? '#/g/' + (BY[location.hash.split('/')[2]]?.g[0] || '') : '#/'
}

/* ---------- deslizar entre pestañas ---------- */
const TABS = ['#/', '#/eventos', '#/lista']
let tx = null, ty = 0
app.addEventListener('touchstart', e => {
  const pg = document.body.dataset.page
  tx = false && !e.target.closest('.row, .gchips, .evchips, input, .songs') && e.touches.length === 1 ? e.touches[0].clientX : null; ty = e.touches[0].clientY
}, { passive: true })
app.addEventListener('touchend', e => {
  if (tx === null) return
  const dx = e.changedTouches[0].clientX - tx, dy = e.changedTouches[0].clientY - ty; tx = null
  if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return
  const n = lastTi + (dx < 0 ? 1 : -1); if (n >= 0 && n < TABS.length) location.hash = TABS[n]
})

/* ---------- player ---------- */
let audio = $('audio')
// música lista antes de tocarla: precargamos en elementos de audio aparte y los cambiamos al reproducir
const POOL = new Map()
const srcOf = x => x.p.startsWith('http') ? x.p : AU + x.p
function warm(x) {
  if (!x || !x.p) return
  const u = srcOf(x); if (POOL.has(u) || audio.src === u) return
  const el = new Audio(); el.preload = 'auto'; el.src = u; wire(el); POOL.set(u, el)
  if (POOL.size > 14) { const k = POOL.keys().next().value, old = POOL.get(k); POOL.delete(k); old.removeAttribute('src'); old.load() }
}
const warmKey = k => warm(SONGS[k])
const player = { queue: [], idx: 0, cur: null }
function setPP(playing) {
  $('pp').innerHTML = playing ? I.pause : I.play; $('miniPP').innerHTML = playing ? I.pause : I.play
  $('pp').setAttribute('aria-label', playing ? 'Pausar' : 'Reproducir'); $('miniPP').setAttribute('aria-label', playing ? 'Pausar' : 'Reproducir')
  document.body.classList.toggle('is-playing', playing)
}
function load(x) {
  player.cur = x
  const u = srcOf(x), pre = POOL.get(u)
  if (audio.src !== u) { audio.pause(); if (pre) { POOL.delete(u); audio = pre } else audio.src = u }
  try { audio.currentTime = 0 } catch { }
  audio.play().catch(() => setPP(false))
  setTimeout(() => warm(player.queue[player.idx + 1]), 600)
  $('miniCover').src = photo(x.a.s, 1); $('miniT').textContent = x.t; $('miniA').textContent = x.a.n
  $('npPhoto').src = photo(x.a.s); $('npCover').src = cover(x.c, 400)
  $('npBg').style.backgroundImage = `url(${cover(x.c, 300)})`
  $('npT').textContent = x.t; $('npA').textContent = x.a.n; $('npA').href = `#/artista/${x.a.s}`
  $('npY').textContent = ''
  const qs = encodeURIComponent(`${x.a.n} ${x.t}`)
  $('lkY').href = `https://www.youtube.com/results?search_query=${qs}`; $('lkS').href = `https://open.spotify.com/search/${qs}`; $('lkD').href = `https://www.deezer.com/search/${qs}`
  const v = vidFor(x); $('mVid').disabled = !v; if (npMode === 'vid') { if (v) showVid(v); else setMode('song') }
  $('npQ').textContent = player.queue.length > 1 ? `Canción ${player.idx + 1} de ${player.queue.length}` : 'Reproduciendo'
  syncAdd()
  $('mini').hidden = false; document.body.classList.add('has-mini')
  document.querySelectorAll('[data-row]').forEach(r => r.classList.toggle('now', r.dataset.row === x.key))
  if ('mediaSession' in navigator) {
    navigator.mediaSession.metadata = new MediaMetadata({ title: x.t, artist: x.a.n, album: 'RYS Eventos', artwork: [{ src: cover(x.c, 600), sizes: '600x600', type: 'image/jpeg' }] })
  }
}
// El video de la canción y desde qué segundo verlo (la parte más repetida; ver scripts/hot.mjs)
function vidFor(x) {
  const own = HOT[x.key] || x.a.songs.map((y, i) => fold(y.t) === fold(x.t) && HOT[`${x.a.s}:${i}`]).find(Boolean)
  if (own) return { id: own[0], s: own[1] }
  const vs = VIDS.filter(v => v.a === x.a), t = fold(x.t), v = vs.find(v => fold(v.t).includes(t) || t.includes(fold(v.t))) || vs[0]
  return v && { id: v.id, s: 0 }
}
let npMode = 'song'
function showVid(v) { const f = $('npVf'); const src = `https://www.youtube-nocookie.com/embed/${v.id}?autoplay=1&rel=0&playsinline=1&modestbranding=1&start=${v.s || 0}`; if (f.src !== src) f.src = src }
function setMode(m) {
  npMode = m; $('np').classList.toggle('vid', m === 'vid')
  $('mSong').setAttribute('aria-pressed', m === 'song'); $('mVid').setAttribute('aria-pressed', m === 'vid')
  if (m === 'vid') { audio.pause(); const v = player.cur && vidFor(player.cur); if (v) showVid(v) } else $('npVf').src = 'about:blank'
}
$('mSong').onclick = () => { setMode('song'); if (player.cur && audio.paused) audio.play().catch(() => { }) }
$('mVid').onclick = () => setMode('vid')
function syncAdd() { if (!player.cur) return; const a = player.cur.a; $('npAdd').href = waArtist(a); $('npAdd').innerHTML = I.wa + 'Cotizar a ' + esc(a.n) }
function play(queue, idx, src) { player.queue = queue; player.idx = idx; player.src = src; player.done = false; load(queue[idx]) }
function step(d) { if (!player.queue.length) return; player.idx = (player.idx + d + player.queue.length) % player.queue.length; load(player.queue[player.idx]) }
function toggle() { if (!player.cur) return; if (player.done) { player.done = false; return play(player.queue, 0, player.src) } audio.paused ? audio.play() : audio.pause() }
function wire(el) {
  const on = (ev, f) => el.addEventListener(ev, e => { if (el === audio) f(e) })
on('play', () => setPP(true))
;['waiting', 'loadstart'].forEach(ev => on(ev, () => document.body.classList.add('buffering')))
;['playing', 'pause', 'error'].forEach(ev => on(ev, () => document.body.classList.remove('buffering')))
on('pause', () => setPP(false))
on('ended', () => {
  if (player.idx < player.queue.length - 1) return step(1)
  setPP(false); player.done = true
  if (player.queue.length > 1) { $('npQ').textContent = 'Terminó la lista'; toast('Terminó la lista. Toque ▶ para oírla de nuevo.') }
})
on('playing', () => { fails = 0 })
on('error', () => {
  if (!player.cur || !audio.src) return
  fails++
  if (player.queue.length < 2) { toast('Esta canción no está disponible'); return }
  if (fails >= 2) { toast('No pudimos cargar la música. Revise su conexión.'); fails = 0; return }
  toast('Esta canción no cargó. Pasamos a la siguiente.'); setTimeout(() => step(1), 1200)
})
on('timeupdate', () => {
  const d = audio.duration || 30, p = Math.min(100, audio.currentTime / d * 100)
  $('miniProg').style.width = p + '%'; $('npProg').style.width = p + '%'
  $('npCur').textContent = fmt(audio.currentTime); $('npDur').textContent = '−' + fmt(Math.max(0, d - audio.currentTime))
  const sk = $('seek'); sk.max = d; if (!seeking) sk.value = audio.currentTime; sk.setAttribute('aria-valuetext', `${fmt(audio.currentTime)} de ${fmt(d)}`)
  if ('mediaSession' in navigator && navigator.mediaSession.setPositionState && audio.duration) try { navigator.mediaSession.setPositionState({ duration: audio.duration, position: audio.currentTime, playbackRate: 1 }) } catch { }
})
}
let fails = 0
wire(audio)
$('pp').onclick = toggle; $('miniPP').onclick = toggle
$('prev').onclick = () => audio.currentTime > 3 ? (audio.currentTime = 0) : step(-1)
$('next').onclick = () => step(1)
let opener = null
const bg = () => [document.querySelector('.shell'), $('tabs'), $('mini')]
function openNP() {
  opener = document.activeElement; $('np').hidden = false; bg().forEach(e => e.inert = true)
  requestAnimationFrame(() => { $('np').classList.add('open'); $('pp').focus({ preventScroll: true }) }); document.body.classList.add('np-open')
}
function closeNP() {
  if (npMode === 'vid') setMode('song')
  $('np').classList.remove('open'); document.body.classList.remove('np-open'); bg().forEach(e => e.inert = false)
  setTimeout(() => { $('np').hidden = true }, 320)
  if (opener && document.contains(opener)) opener.focus({ preventScroll: true }); else $('miniOpen').focus({ preventScroll: true })
}
let seeking = false
$('seek').addEventListener('input', e => { seeking = true; audio.currentTime = +e.target.value })
$('seek').addEventListener('change', () => { seeking = false })
let sy = null
let sx = null
$('np').addEventListener('touchstart', e => { const t = e.touches[0]; sx = !e.target.closest('input, iframe') ? t.clientX : null; sy = $('np').scrollTop <= 0 && !e.target.closest('input') ? t.clientY : null }, { passive: true })
$('np').addEventListener('touchend', e => {
  const t = e.changedTouches[0], dx = sx === null ? 0 : t.clientX - sx, dy = sy === null ? 0 : t.clientY - sy
  if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.3) swipeSong(dx < 0 ? 1 : -1)
  else if (dy > 110) closeNP()
  sx = sy = null
})
function swipeSong(d) {
  if (player.queue.length < 2) return
  const ph = $('npArt'); ph.classList.remove('sw-l', 'sw-r'); void ph.offsetWidth; ph.classList.add(d > 0 ? 'sw-l' : 'sw-r')
  step(d)
}
$('miniOpen').onclick = openNP; $('npClose').onclick = closeNP
$('miniX').onclick = () => { audio.pause(); $('mini').hidden = true; document.body.classList.remove('has-mini') }
$('npA').onclick = () => closeNP()
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('as').hidden) return closeSheet(); if (e.key === 'Escape' && !$('vm').hidden) return closeVideo(); if (e.key === 'Escape' && !$('np').hidden) closeNP() })
$('as').addEventListener('click', e => { if (e.target.id === 'as' || e.target.closest('#asX')) closeSheet() })
$('vmX').onclick = closeVideo; $('vm').addEventListener('click', e => { if (e.target.id === 'vm') closeVideo() }); $('vmA').onclick = () => closeVideo()
if ('mediaSession' in navigator) {
  navigator.mediaSession.setActionHandler('previoustrack', () => step(-1))
  navigator.mediaSession.setActionHandler('nexttrack', () => step(1))
  try { navigator.mediaSession.setActionHandler('play', () => audio.play()); navigator.mediaSession.setActionHandler('pause', () => audio.pause()); navigator.mediaSession.setActionHandler('seekto', e => { audio.currentTime = e.seekTime }) } catch { }
}

/* ---------- events ---------- */
function applySize() { document.documentElement.classList.toggle('big', st.big); $('size').setAttribute('aria-pressed', st.big); $('size2').setAttribute('aria-pressed', st.big) }
$('size').onclick = $('size2').onclick = () => { st.big = !st.big; save(); applySize(); toast(st.big ? 'Letra más grande' : 'Letra normal') }
const intent = e => { const b = e.target.closest && e.target.closest('[data-play]'); if (b) warmKey(b.dataset.play) }
document.addEventListener('pointerdown', intent, { passive: true }); document.addEventListener('mouseover', intent, { passive: true })
function warmView(root, n) { [...root.querySelectorAll('[data-play]')].slice(0, n).forEach(b => warmKey(b.dataset.play)) }
document.addEventListener('click', e => {
  const v = e.target.closest('[data-video]'); if (v) { openVideo(v.dataset.video); return }
  const sc = e.target.closest('[data-scroll]'); if (sc) { const r = $(sc.dataset.scroll); if (r) r.scrollBy({ left: +sc.dataset.dir * r.clientWidth * .85, behavior: 'smooth' }); return }
  const sh = e.target.closest('[data-sheet]'); if (sh) { openSheet(sh.dataset.sheet); return }
  if (e.target.closest('[data-closeas]')) { closeSheet(); return }
  const b = e.target.closest('button'); if (!b || b.disabled || !(app.contains(b) || $('as').contains(b))) return
  const d = b.dataset
  if (d.newev) { newEvent(); goStep(0); return }
  if (d.openev) { useEvent(d.openev); save(); updateCount(); location.hash = '#/lista'; return }
  if (d.editev) { useEvent(d.editev); save(); updateCount(); goStep(st.place ? 1 : 0); return }
  if (d.useev) { useEvent(d.useev); save(); updateCount(); render(true); return }
  if (d.delev) {
    const i = st.events.findIndex(x => x.id === d.delev), ev = st.events[i], wasCur = st.cur === ev.id
    st.events.splice(i, 1); if (wasCur) useEvent(st.events[0] && st.events[0].id); save(); updateCount(); render(true)
    toast(`Borramos ${evName(ev)}`, () => { st.events.splice(i, 0, ev); if (wasCur) useEvent(ev.id); save(); updateCount(); render(true) }); return
  }
  if (d.m) {
    const changed = !st.place || st.place.m !== d.m || st.place.d !== d.d
    const prev = { place: st.place, sel: st.sel, removed: st.removed }
    st.place = { m: d.m, d: d.d }
    if (changed) { st.sel = null; st.removed = []; if (prev.place && prev.sel) toast(`Cambió a ${d.m}`, () => { Object.assign(st, prev); save(); updateCount(); render() }) }
    save(); updateCount(); goStep(1); return
  }
  if (d.step) { goStep(+d.step); return }
  if (d.type) { if (st.type !== d.type) st.sel = null; st.type = d.type; save(); goStep(2); return }
  if (d.g) { st.sel = st.sel.includes(d.g) ? st.sel.filter(x => x !== d.g) : [...st.sel, d.g]; save(); render(true); return }
  if (d.edit) { goStep(st.place && st.type ? 3 : 0); return }
  if (d.finish) { save(); updateCount(); location.hash = '#/lista'; return }
  if (d.want) { toggleArt(d.want); render(true); syncAdd(); if (!$('as').hidden) { $('asIn').innerHTML = sheetHtml(BY[$('as').dataset.s]); $('asIn').querySelector('[data-want]').focus({ preventScroll: true }) } return }
  if (d.playall) { const l = listSongs(); if (l.length) { play(l, 0, 'list'); openNP() } return }
  if (d.playgenre) { const l = inGenre(d.playgenre).map(a => SONGS[`${a.s}:0`]); play(l, 0, 'g:' + d.playgenre); openNP(); return }
  if (d.play) {
    const x = SONGS[d.play]
    if (isNow(d.play)) { toggle(); return }
    const sig = l => l.map(a => SONGS[`${a.s}:0`]), qq = d.q || ''
    const q = qq.startsWith('g:') ? sig(catHits() || inGenre(qq.slice(2))) : qq === 'sig' ? sig(ARTISTS) : qq.startsWith('top:') ? (TOP[qq.slice(4)] || BY[qq.slice(4)].songs.map((_, i) => SONGS[`${qq.slice(4)}:${i}`])) : BY[qq] ? BY[qq].songs.map((_, i) => SONGS[`${qq}:${i}`]) : listSongs()
    const i = Math.max(0, q.findIndex(y => y.key === d.play)); play(q, i, d.q); return
  }
})
applySize(); setPP(false); updateCount(); render()
