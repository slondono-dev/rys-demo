import './style.css'
import { MUNIS, G, P, D2P, OV, ODEPT, SPECIAL, TYPES } from './data.js'
import { ARTISTS, AU, CV } from './catalog.js'
import HOT from './hot.json'
import SYNC from './lyr.json'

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
  search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>'
}

/* ---------- data ---------- */
const BY = {}
const SONGS = {}
// PC: desde 960 px hay barra lateral y tabla; desde 1200 px el reproductor y la letra se acoplan a la derecha sin tapar la página
const DESK = matchMedia('(min-width: 960px)'), PC = matchMedia('(min-width: 1200px)')
ARTISTS.forEach(a => {
  BY[a.s] = a; a.f = fold(a.n)
  a.songs.forEach((x, i) => { SONGS[`${a.s}:${i}`] = { ...x, key: `${a.s}:${i}`, a } })
})
const inGenre = g => g === 'todos' ? ARTISTS : ARTISTS.filter(a => a.g.includes(g))
// Un artista puede estar en varios géneros: en cada uno suenan sus canciones de ese género (las marcadas con él o las de
// repertorio común, sin marca). En "Todos", en su ficha y en la lista suenan todas. Una canción marcada "otro" (no es
// de ningún género del artista, p. ej. «La bicicleta» de Carlos Vives) nunca suena al filtrar por género.
const keysIn = (a, g) => { const all = a.songs.map((_, i) => `${a.s}:${i}`), k = all.filter((_, i) => !G[g] || !a.songs[i].g || a.songs[i].g === g); return k.length ? k : all }
const firstIn = (a, g) => SONGS[keysIn(a, g)[0]]
const GENRES = Object.keys(G).filter(g => inGenre(g).length)
// "Todos" solo existe en el catálogo; el armado del evento sigue usando los géneros reales
const TODOS = { n: 'Todos', d: 'Todo el catálogo de RYS' }
const gInfo = k => k === 'todos' ? TODOS : G[k]
const CHIPS = ['todos', ...GENRES]
const GORDER = GENRES
const ALL = []
Object.entries(MUNIS).forEach(([d, l]) => [...new Set(l.split('|'))].forEach(m => ALL.push({ m, d, f: fold(m) })))

// un solo evento. Si quedó guardado en el formato de varios eventos, seguimos con el que estaba activo
const evs = store.get('events', null)
const ev0 = Array.isArray(evs) ? evs.find(e => e.id === store.get('cur', null)) || evs[0] || {} : null
const keep = (k, d) => ev0 ? (ev0[k] ?? d) : store.get(k, d)
const st = {
  place: keep('place', null), type: keep('type', null), sel: keep('sel', null),
  arts: keep('arts', []), step: 0, big: store.get('big', false), genre: store.get('genre', null), q: '', view: store.get('view', 'cards'), sort: 'n'
}
if (st.type && !TYPES[st.type]) { st.type = null; st.sel = null }
st.arts = st.arts.filter(s => BY[s])
const save = () => { ['place', 'type', 'sel', 'arts', 'big', 'genre', 'view'].forEach(k => store.set(k, st[k])); store.set('events', null) }

// los perfiles regionales usan géneros amplios; los llevamos a los géneros que maneja RYS
// trova e imitadores no salen en los perfiles: quedan como opción, sin marcarse solos
const MAP = { popular: ['popular'], tropical: ['tropical', 'cumbia', 'merengue', 'pacifico'], salsa: ['salsa'], parrandera: ['parrandera'], vallenato: ['vallenato'], urbano: ['reggaeton'], trova: [], imitadores: [] }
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
// Marca el + en su sitio: redibujar la vista entera (más de 100 tarjetas con foto en el paso 4) traba el celular
// y cierra lo que estaba abierto. En "Mis eventos" sí se redibuja porque el artista sale de la lista.
function syncWant(s) {
  if (document.body.dataset.page === 'lista') return render(true)
  const t = document.createElement('div')
  document.querySelectorAll(`[data-want="${s}"]`).forEach(b => {
    t.innerHTML = wantBtn(BY[s]); const n = t.firstElementChild
    b.classList.toggle('on', hasArt(s)); b.setAttribute('aria-pressed', hasArt(s)); b.setAttribute('aria-label', n.title); b.title = n.title; b.innerHTML = n.innerHTML
    const li = b.closest('.aitem'); if (li) li.classList.toggle('on', hasArt(s))
  })
  document.querySelectorAll('.gsec').forEach(d => { if (inGenre(d.dataset.gs).some(a => a.s === s)) d.querySelector(':scope > summary > h2').outerHTML = gHead(d.dataset.gs) })
  const f = $('fin'); if (f) f.innerHTML = finBtn()
}
// sin alertas al agregar o quitar: el botón mismo cambia de + a ✓
function toggleArt(s) {
  st.arts = hasArt(s) ? st.arts.filter(x => x !== s) : [...st.arts, s]
  save(); updateCount(); syncAdd()
}

/* ---------- UI bits ---------- */
// aviso discreto: solo para el tamaño de letra y cuando la música no carga
let toastT
function toast(t) {
  const el = $('toast'); el.textContent = t
  el.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), 2200)
}
function updateCount() { const n = st.arts.length, c = $('count'); if (!c) return; c.hidden = !n; c.textContent = n; $('countTxt').textContent = n ? `, ${n} artistas` : '' }
const isNow = k => player.cur && player.cur.key === k
const eq = '<span class="eq" aria-hidden="true"><i></i><i></i><i></i></span>'
function songRow(x, n, q = x.a.s) {
  const now = isNow(x.key)
  return `<li class="song ${now ? 'now' : ''}" data-row="${x.key}">
    <button class="song-main" data-play="${x.key}" data-q="${q}" aria-label="Escuchar ${esc(x.t)} de ${esc(x.a.n)}" ${now ? 'aria-current="true"' : ''}>
      <span class="num">${n}</span><span class="art"><img src="${cover(x.c, 160)}" alt="" loading="lazy">${eq}</span>
      <span class="txt"><b>${esc(x.t)}</b><span>${esc(x.a.n)}</span></span><span class="pbtn">${I.play}</span>
    </button>
  </li>`
}
const faces = (list, n = 4) => `<span class="faces">${list.slice(0, n).map(a => `<img src="${photo(a.s, 1)}" alt="" loading="lazy">`).join('')}</span>`
// agregar a mi lista: solo el ícono (+ o ✓); el texto va en el tooltip y para lectores de pantalla
const wantBtn = (a, cls = '') => { const on = hasArt(a.s), t = on ? `Quitar a ${esc(a.n)} de mi lista` : `Agregar a ${esc(a.n)} a mi lista`; return `<button class="want ${on ? 'on' : ''} ${cls}" data-want="${a.s}" aria-pressed="${on}" aria-label="${t}" title="${t}">${on ? I.check : I.plus}</button>` }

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
// g = la lista que suena al tocar play (por defecto, el género del artista; en "Todos", todo el catálogo)
function acard(a, g = a.g[0]) {
  const x = firstIn(a, g), now = isNow(x.key)
  return `<li class="acard2 ${now ? 'now' : ''}" data-row="${x.key}">
    <div class="abox"><a class="aph" href="#/artista/${a.s}" aria-label="Ver a ${esc(a.n)}"><img src="${photo(a.s, 'm')}" alt="" loading="lazy" class="fade" onload="this.classList.add('ld')"></a>
    <button class="aplay" data-play="${x.key}" data-q="g:${g}" aria-label="Escuchar ${esc(x.t)} de ${esc(a.n)}"><span class="pi">${I.play}</span><span class="pa">${I.pause}</span></button></div>
    <a class="acap" href="#/artista/${a.s}"><b>${esc(a.n)}</b><span>${esc(x.t)}</span></a>
  </li>`
}
const quick = list => `<ul class="quick-grid">${list.map(a => { const x = SONGS[`${a.s}:0`]; return `<li class="qrow ${isNow(x.key) ? 'now' : ''}" data-row="${x.key}"><button data-play="${x.key}" data-q="sig">
  <span class="art"><img src="${photo(a.s, 1)}" alt="" loading="lazy">${eq}</span><span class="txt"><b>${esc(x.t)}</b><span>${esc(a.n)}</span></span><span class="pbtn">${I.play}</span></button></li>` }).join('')}</ul>`
// la X aparece sola cuando hay texto (CSS :placeholder-shown)
const clearBtn = `<button class="sclear" type="button" aria-label="Borrar lo escrito">${I.x}</button>`
function catHits() {
  const q = fold(st.q.trim())
  return q ? ARTISTS.filter(a => a.f.includes(q) || a.songs.some(x => fold(x.t).includes(q))) : null
}
function vFeed() {
  const hits = catHits(), g = st.genre
  if (hits) {
    if (!hits.length) return `<div class="nores glass"><h2>Sin resultados</h2><p>No encontramos "${esc(st.q)}". Pruebe con otro nombre o toque un género.</p></div>`
    return `<div class="ghead"><h2>Resultados</h2><span class="gcount">${hits.length} ${hits.length === 1 ? 'artista' : 'artistas'}</span></div><ul class="agrid2">${hits.map(a => acard(a, 'todos')).join('')}</ul>`
  }
  // el desplegable ya dice el género: el título queda solo para lectores de pantalla
  const l = inGenre(g)
  return `<div class="ghead"><h2 class="vh">${gInfo(g).n}</h2>
      <button class="btn ghost slim fit" data-playgenre="${g}">${I.play}Escuchar todo</button></div>
    <ul class="agrid2">${l.map(a => acard(a, g)).join('')}</ul>`
}
// Desplegable de género propio (listbox accesible): solo los nombres
function gPick(g) {
  const opt = k => `<li role="option" id="go-${k}" data-gk="${k}" aria-selected="${k === g}" class="gopt${k === g ? ' on act' : ''}"><b>${gInfo(k).n}</b></li>`
  return `<div class="gdd" id="gdd">
    <button type="button" class="gbtn" id="gbtn" aria-haspopup="listbox" aria-expanded="false" aria-controls="glist">
      <span class="gtx"><small>Género</small><b>${gInfo(g).n}</b></span><span class="gch">${I.chev}</span></button>
    <ul class="glist" id="glist" role="listbox" tabindex="-1" aria-label="Elegir género" aria-activedescendant="go-${g}" hidden>${CHIPS.map(opt).join('')}</ul></div>`
}
function vCatalog(g) {
  g = gInfo(g) ? g : (gInfo(st.genre) ? st.genre : GENRES[0]); st.genre = g; save()
  const tbl = st.view === 'tabla' && DESK.matches
  return `<section class="catalog home2">
    <header class="hhead"><p class="eyebrow gold-text">Artistas en eventos RYS</p><h1 class="h xl">¿A quién tenemos?</h1></header>
    <div class="search glass top-search">${I.search}<input id="aq" type="search" autocomplete="off" enterkeyhint="search" placeholder="Buscar artista o canción" aria-label="Buscar artista o canción" value="${esc(st.q)}">${clearBtn}</div>
    <div class="gtools">${gPick(g)}
    <div class="vtog" role="group" aria-label="Ver como"><button data-view="cards" aria-pressed="${!tbl}">Tarjetas</button><button data-view="tabla" aria-pressed="${tbl}">Tabla</button></div></div>
    <div id="roster">${tbl ? vTable() : vFeed()}</div>
  </section>`
}
// Tabla para operar desde el PC: filtro de texto y de género en el encabezado, orden por artista o género
function tblList() {
  const q = fold(st.q.trim()), g = st.genre
  const l = q ? ARTISTS.filter(a => (g === 'todos' || a.g.includes(g)) && (a.f.includes(q) || a.songs.some(x => fold(x.t).includes(q)))) : inGenre(g)
  return [...l].sort(st.sort === 'g' ? (a, b) => G[a.g[0]].n.localeCompare(G[b.g[0]].n, 'es') || a.n.localeCompare(b.n, 'es') : (a, b) => a.n.localeCompare(b.n, 'es'))
}
const tcount = n => `${n} ${n === 1 ? 'artista' : 'artistas'}`
function trows(l) {
  if (!l.length) return `<tr><td colspan="5" class="tnone">No encontramos "${esc(st.q)}" en este género.</td></tr>`
  return l.map(a => { const x = firstIn(a, st.genre); return `<tr class="${isNow(x.key) ? 'now' : ''}" data-row="${x.key}">
    <td class="c-play"><button class="tplay" data-play="${x.key}" data-q="tabla" aria-label="${x.p ? 'Escuchar' : 'Ver'} ${esc(x.t)} de ${esc(a.n)}"><span class="pi">${I.play}</span><span class="pa">${I.pause}</span></button></td>
    <td><a class="tart" href="#/artista/${a.s}"><img src="${photo(a.s, 1)}" alt="" loading="lazy"><b>${esc(a.n)}</b></a></td>
    <td class="c-gen">${a.g.map(k => G[k].n).join(', ')}</td>
    <td class="c-song">${esc(x.t)}${SYNC[x.key] ? '<em class="ttag" title="La letra sigue la canción">Letra</em>' : ''}</td>
    <td class="c-want">${wantBtn(a, 'sm')}</td></tr>` }).join('')
}
function vTable() {
  const l = tblList(), srt = k => st.sort === k ? 'ascending' : 'none'
  // mismo encabezado que en tarjetas: el buscador y el género de arriba filtran la tabla, así cambiar de vista no mueve nada
  return `<div class="ghead"><h2 class="vh">${gInfo(st.genre).n}</h2><button class="btn ghost slim fit" data-playtbl="1">${I.play}Escuchar todo</button><span class="gcount" id="tcount">${tcount(l.length)}</span></div>
  <table class="tbl"><thead><tr>
    <th class="c-play"><span class="vh">Escuchar</span></th>
    <th aria-sort="${srt('n')}"><button class="tsort" data-sort="n">Artista</button></th>
    <th aria-sort="${srt('g')}"><button class="tsort" data-sort="g">Género</button></th>
    <th>Canción más conocida</th><th class="c-want"><span class="vh">Agregar a mi lista</span></th>
  </tr></thead><tbody id="tbody">${trows(l)}</tbody></table>`
}
function tblUpd() { const l = tblList(); $('tbody').innerHTML = trows(l); $('tcount').textContent = tcount(l.length) }
function gOpen() {
  const b = $('gbtn'), l = $('glist'); if (!b || !l.hidden) return
  l.hidden = false; b.setAttribute('aria-expanded', 'true')
  // que la lista quepa en lo visible: en el celular sube la página hasta el botón y no se mete bajo la barra de abajo
  const tabs = $('tabs').getBoundingClientRect(), end = (tabs.top > innerHeight / 2 ? tabs.top : innerHeight) - 12
  l.style.maxHeight = ''
  const over = l.getBoundingClientRect().bottom - end
  if (over > 0) window.scrollBy(0, Math.min(over, b.getBoundingClientRect().top - 76))
  l.style.maxHeight = Math.max(260, end - l.getBoundingClientRect().top) + 'px'
  gActive(l.querySelector('[aria-selected="true"]') || l.firstElementChild); l.focus({ preventScroll: true })
}
function gClose(back) { const b = $('gbtn'), l = $('glist'); if (!b || l.hidden) return; l.hidden = true; b.setAttribute('aria-expanded', 'false'); if (back) b.focus() }
function gActive(li) {
  const l = $('glist'); l.querySelectorAll('.act').forEach(x => x.classList.remove('act'))
  li.classList.add('act'); l.setAttribute('aria-activedescendant', li.id); li.scrollIntoView({ block: 'nearest' })
}
// elegir un género borra la búsqueda (aunque sea el mismo género, que no cambia el hash)
function gChoose(k) { gClose(false); const h = '#/g/' + k; st.q = ''; if (location.hash !== h) { location.hash = h; return } render(true); $('gbtn').focus() }
document.addEventListener('click', e => {
  const t = e.target instanceof Element ? e.target : null; if (!t || !$('gdd')) return
  if (t.closest('#gbtn')) return $('glist').hidden ? gOpen() : gClose(true)
  const o = t.closest('#glist [role="option"]'); if (o) return gChoose(o.dataset.gk)
  if (!t.closest('#gdd')) gClose(false)
})
// en captura: las flechas, Espacio y Esc de la lista no deben llegar a los atajos del reproductor
document.addEventListener('keydown', e => {
  const t = e.target
  if (t.id === 'gbtn' && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); e.stopPropagation(); return gOpen() }
  if (t.id !== 'glist') return
  const opts = [...t.querySelectorAll('[role="option"]')], i = opts.indexOf(t.querySelector('.act')), go = j => gActive(opts[Math.max(0, Math.min(opts.length - 1, j))])
  const k = e.key
  if (k === 'Tab') return gClose(false)
  if (k === 'ArrowDown') go(i + 1); else if (k === 'ArrowUp') go(i - 1); else if (k === 'Home') go(0); else if (k === 'End') go(opts.length - 1)
  else if (k === 'Enter' || k === ' ') gChoose(opts[i].dataset.gk)
  else if (k === 'Escape') gClose(true)
  else if (k.length === 1) { const f = fold(k), n = [...opts.slice(i + 1), ...opts.slice(0, i + 1)].find(o => fold(o.querySelector('b').textContent).startsWith(f)); if (n) gActive(n) } // salta por la primera letra
  else return
  e.preventDefault(); e.stopPropagation()
}, true)
DESK.addEventListener('change', () => { if (st.view === 'tabla' && !location.hash.startsWith('#/artista')) render(true) })

const STEPS = ['Lugar', 'Evento', 'Géneros', 'Artistas']
// géneros que la persona plegó en el paso 4 (se conservan al marcar el +, que vuelve a dibujar la vista)
const gClosed = new Set()
document.addEventListener('toggle', e => { const g = e.target.dataset && e.target.dataset.gs; if (g) e.target.open ? gClosed.delete(g) : gClosed.add(g) }, true)
function stepper() {
  return `<ol class="stepper" aria-label="Paso ${st.step + 1} de ${STEPS.length}">${STEPS.map((s, i) => `<li class="${i < st.step ? 'done' : i === st.step ? 'cur' : ''}" ${i === st.step ? 'aria-current="step"' : ''}>${i < st.step ? `<button data-step="${i}">${i + 1}. ${s}</button>` : `${i + 1}. ${s}`}</li>`).join('')}</ol>`
}
const QUICK = ['Segovia', 'Heliconia', 'Buriticá', 'Cañasgordas', 'Toledo', 'Girardota', 'Cisneros', 'Entrerríos']
function vEvent() {
  if (st.step === 0) return `${stepper()}<h1 class="h">¿En qué municipio es el evento?</h1>
    <div class="search glass">${I.search}<input id="q" type="search" inputmode="search" autocomplete="off" enterkeyhint="search" placeholder="Escriba el municipio" aria-label="Municipio">${clearBtn}</div>
    <ul class="results" id="res"></ul><p class="vh" id="resN" role="status"></p>
    ${st.place ? `<button class="pill last" data-m="${esc(st.place.m)}" data-d="${esc(st.place.d)}">${I.pin}<span>Seguir con <b>${esc(st.place.m)}</b></span></button>` : ''}
    <p class="label">Donde RYS ha hecho fiesta</p>
    <div class="quick">${QUICK.map(m => `<button class="pill" data-m="${m}" data-d="Antioquia">${m}<small>Antioquia</small></button>`).join('')}</div>`
  if (st.step === 1) {
    return `${stepper()}<div class="placecard glass">${I.pin}<div><b>${esc(st.place.m)}</b><span>${esc(st.place.d)}</span></div><button class="link" data-step="0">Cambiar</button></div>
    <h1 class="h">¿Qué van a celebrar?</h1>
    <div class="options">${Object.entries(TYPES).map(([k, [n]]) => `<button class="option ${st.type === k ? 'on' : ''}" data-type="${k}"><b>${n}</b>${I.chev}</button>`).join('')}</div>`
  }
  const w = weights()
  if (!st.sel) { st.sel = preselect(w); save() }
  if (st.step === 2) return `${stepper()}<h1 class="h">Los géneros para ${esc(st.place.m)}</h1>
    <p class="lead small">Ya marcamos los que más gustan allá. Toque un género para quitarlo o agregarlo.</p>
    <ul class="genres">${byWeight(w).map(g => { const on = st.sel.includes(g); return `<li><button class="genre ${on ? 'on' : ''}" data-g="${g}" aria-pressed="${on}">
      ${faces(inGenre(g), 3)}<span class="gtxt"><b>${G[g].n}</b><span>${w[g] >= 75 ? 'Favorito allá · ' : ''}${inGenre(g).length} ${inGenre(g).length === 1 ? 'artista' : 'artistas'}</span></span><span class="tick">${on ? I.check : ''}</span></button></li>` }).join('')}</ul>
    <div class="sticky">${st.sel.length ? '<button class="btn primary" data-step="3">Siguiente: ver los artistas</button>' : ''}</div>`
  const gs = byWeight(w).filter(g => st.sel.includes(g))
  return `${stepper()}<h1 class="h">Los artistas para ${esc(st.place.m)}</h1>
    ${gs.map(g => { const l = inGenre(g); return `<details class="gsec" data-gs="${g}" ${gClosed.has(g) ? '' : 'open'}>
    <summary>${gHead(g)}<i class="chev" aria-hidden="true">${I.chev}</i></summary>
    <ul class="alist">${l.map(a => `<li class="aitem ${hasArt(a.s) ? 'on' : ''}">
      <details>
        <summary><img src="${photo(a.s, 1)}" alt="" loading="lazy"><span class="atxt"><i class="wsp" aria-hidden="true"></i><b>${esc(a.n)}</b><span>${esc(firstIn(a, g).t)}</span><em class="open">${firstIn(a, g).p ? 'Ver canciones' : 'Ver videos'}<i class="chev" aria-hidden="true">${I.chev}</i></em></span></summary>
        <p class="adesc">${esc(a.d)}</p>
        <ol class="songs top3">${keysIn(a, g).map((k, i) => songRow(SONGS[k], i + 1, `${a.s}|${g}`)).join('')}</ol>
        <a class="more" href="#/artista/${a.s}">Ver a ${esc(a.n)}${I.chev}</a>
      </details>
      ${wantBtn(a, 'sm')}
    </li>`).join('')}</ul></details>` }).join('')}
    <div class="sticky" id="fin">${finBtn()}</div>`
}
// título de cada género del paso 4 (con cuántos van en la lista) y botón de abajo: se redibujan solos al marcar el +
function gHead(g) {
  const on = inGenre(g).filter(a => hasArt(a.s)).length
  return `<h2 class="sub">${G[g].n}${on ? `<small><b>${on} en su lista</b></small>` : ''}</h2>`
}
// sin nada marcado no se muestra (antes era una barra apagada que tapaba la lista)
const finBtn = (n = st.arts.length) => n ? `<button class="btn primary" data-finish="1">Ver mi lista · ${n} ${n === 1 ? 'artista' : 'artistas'}</button>` : ''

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
// se ven las 3 principales; el resto se despliega con el botón
let topOpen = ''
function topRows(a, reveal) {
  const l = TOP[a.s] || a.songs.map((_, i) => SONGS[`${a.s}:${i}`]), open = topOpen === a.s, extra = l.length - 3
  return l.map((x, i) => `<li class="song trow ${isNow(x.key) ? 'now' : ''} ${i >= 3 ? (open ? (reveal ? 'xin' : '') : 'xtra') : ''}" data-row="${x.key}" ${i >= 3 && reveal ? `style="animation-delay:${(i - 3) * 40}ms"` : ''}><button class="song-main" data-play="${x.key}" data-q="top:${a.s}" aria-label="Escuchar ${esc(x.t)}">
    <span class="num">${i + 1}</span><span class="art"><img src="${cover(x.c, 160)}" alt="" loading="lazy">${eq}</span>
    <span class="txt"><b>${esc(x.t)}</b><span>${esc(x.al || a.n)}${x.dur ? ' · ' + mmss(x.dur) : ''}</span></span><span class="pbtn">${I.play}</span></button></li>`).join('')
    + (TOP[a.s] === undefined && a.dz ? '<li class="loading">Cargando más canciones…</li>' : '')
    + (extra > 0 ? `<li class="tmore"><button data-topmore="${a.s}" aria-expanded="${open}">${open ? 'Ver menos' : `Ver ${extra} ${extra === 1 ? 'canción más' : 'canciones más'}`}<i class="chev" aria-hidden="true">${I.chev}</i></button></li>` : '')
}
function vArtist(s) {
  const a = BY[s]; if (!a) return vCatalog()
  const others = inGenre(a.g[0]).filter(x => x !== a)
  return `<section class="artist2">
    <div class="banner">
      <div class="binfo"><img src="${photo(a.s, 'm')}" alt="Foto de ${esc(a.n)}" class="bpic">
        <div><p class="eyebrow">${a.g.map(g => `<a class="glink" href="#/g/${g}">${G[g].n}</a>`).join(' · ')}</p><h1>${esc(a.n)}</h1><p class="adesc big">${esc(a.d)}</p>
        <div class="acts"><button class="btn primary slim" data-play="${a.s}:0" data-q="top:${a.s}">${I.play}<span>${a.songs[0].p ? 'Escuchar' : 'Ver'}</span></button>${wantBtn(a, 'btn ghost slim')}</div></div></div></div>
    <section class="block"><h2 class="sub">${a.songs[0].p ? 'Canciones populares' : 'En video'}</h2><ol class="songs top3" id="toplist">${topRows(a)}</ol></section>
    ${a.g.length > 1 && a.songs.some(x => x.g) ? a.g.map(g => `<section class="block"><h2 class="sub">En ${G[g].n.toLowerCase()}</h2><ol class="songs top3">${keysIn(a, g).map((k, i) => songRow(SONGS[k], i + 1, `${a.s}|${g}`)).join('')}</ol></section>`).join('') : ''}
    ${others.length ? shelf('a-o', '', 'Más de ' + G[a.g[0]].n.toLowerCase(), others.map(x => acard(x, a.g[0])).join(''), 'artists') : ''}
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
// Eventos reales de RYS, tal como los dice el catálogo («Se presentó con RYS en…»): [evento, lugar, año, artistas].
// Sin suposiciones: cada artista va solo en el evento que nombra su descripción; el lugar y el año, solo si ella los dice.
const PAST = [
  ['Concierto de Alborada', 'Sincelejo', 0, 'carlos-vives peter-manjarres luifer-cuello farid-ortiz rafa-perez maelo-ruiz alfredo-de-la-fe los-corraleros-de-majagual henry-fiol'],
  ['Fiestas de Girardota', '', 0, 'paola-jara pasabordo jean-carlos-centeno fernando-gonzalez-y-el-combo-que-nota herencia-de-timbiqui los-milagrosos-de-san-pedro'],
  ['Fiestas del Paisaje', 'Entrerríos', 0, 'alejo-urrea los-relicarios grupo-gale golpe-a-golpe los-golden-boys chelo-ramirez'],
  ['Fiestas Patronales de San Joaquín', '', 0, 'son-de-orilla elvis-magno mayito-rivera camilo-y-julian'],
  ['Fiestas del Río Pocuné', 'Segovia', 0, 'alex-manga junior-santiago rancho-aparte blessed-man'],
  ['Fiestas de Unión Panamericana', 'Chocó', 0, 'andy-montanez willy-garcia hansel-camacho'],
  ['Fiestas de Reyes', 'Buriticá', 0, 'luis-miguel-fuentes los-caballeros-de-la-cantina los-hermanos-aicardi'],
  ['Fiestas de la Papa', 'La Unión', 0, 'jorge-celedon francy el-combo-de-las-estrellas'],
  ['Fiestas Patronales de Las Ánimas', 'Chocó', 0, 'alex-martinez javier-vasquez alex-pichi'],
  ['Fiestas del Yarumo', '', 2025, 'jenny-lopez las-alondras grupo-bananas'],
  ['30 años de El Tropicombo', 'Teatro Metropolitano', 0, 'juan-carlos-coronel charlie-cardona'],
  ['Fiestas del Yarumo', '', 2026, 'yelsid luis-alberto-posada'],
  ['Fiestas de Segovia', '', 0, 'sergio-vargas'],
  ['Fiestas de Buriticá', '', 0, 'luis-mateus'],
  ['Fiestas de Reyes', '', 2026, 'los-despechados'],
  ['Fiesta del Campesino', 'Toledo', 0, 'uriel-henao'],
  ['Homenaje al Campesino', 'Guadalupe', 0, 'yeison-jimenez'],
  ['Fiestas del Retorno', 'Heliconia', 0, 'camilo-y-julian']
].map(([n, p, y, s]) => ({ n, p, y, arts: s.split(' ').filter(x => BY[x]) }))
// cada card: hasta 5 fotos del cartel en franjas, el año (si se sabe), lugar, evento y todos sus artistas (cada uno lleva a su página); el play suena el cartel
const revCard = (e, i) => `<li class="rev">
  <div class="rev-art">${e.arts.slice(0, 5).map(s => `<img src="${photo(s, 'm')}" alt="" loading="lazy">`).join('')}
    ${e.y ? `<span class="rev-date"><b>${e.y}</b></span>` : ''}
    <button class="rev-play" data-playev="${i}" aria-label="Escuchar el cartel de ${esc(e.n)}">${I.play}</button></div>
  <div class="rev-body">${e.p ? `<p class="eyebrow gold-text">${esc(e.p)}</p>` : ''}<h3>${esc(e.n)}</h3>
    <ul class="rev-arts">${e.arts.map(s => `<li><a href="#/artista/${s}">${esc(BY[s].n)}</a></li>`).join('')}</ul></div>
</li>`
// Mis eventos: arriba el de la persona (su lista; cada artista arranca plegado y la flecha muestra sus canciones), abajo los de RYS
const listOpen = new Set()
function vList() {
  const l = picked()
  const mine = !l.length ? `<div class="empty glass"><svg class="note" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/></svg><p>Aquí quedan los artistas que quiera cotizar.</p>
    <a class="btn primary" href="#/evento">Armar mi evento</a><a class="btn ghost" href="#/">Ver los artistas</a></div>`
    : `<button class="btn primary slim" data-playall="1">${I.play}Escuchar todo</button>
  <ul class="plist">${l.map(a => { const open = listOpen.has(a.s); return `<li class="pcard glass ${open ? 'open' : ''}">
    <div class="phead"><a class="pname" href="#/artista/${a.s}"><img src="${photo(a.s, 1)}" alt=""><span><b>${esc(a.n)}</b><small>${esc(G[a.g[0]].n)}</small></span></a>
      <button class="rm" data-want="${a.s}" aria-label="Quitar a ${esc(a.n)}">${I.x}</button>
      <button class="ptog" data-ptog="${a.s}" aria-expanded="${open}" aria-controls="pl-${a.s}" aria-label="Canciones de ${esc(a.n)}">${I.chev}</button></div>
    <div class="pbody" id="pl-${a.s}"><div><ol class="songs top3">${a.songs.map((_, i) => songRow(SONGS[`${a.s}:${i}`], i + 1)).join('')}</ol></div></div>
  </li>` }).join('')}</ul>
  <div class="endnote">
    <button class="btn ghost" data-edit="1">Agregar más artistas</button>
  </div>`
  return `<h1 class="h xl">Mis eventos</h1>
  <h2 class="sub">Su evento${st.place ? `<small>${esc(st.place.m)}${st.type ? ' · ' + TYPES[st.type][0] : ''}</small>` : ''}</h2>
  ${mine}
  <h2 class="sub">Eventos que RYS ya hizo</h2>
  <ul class="revs">${PAST.map(revCard).join('')}</ul>`
}

/* ---------- router ---------- */
let route = '', lastTi = 0, lastTop = false
function render(keepScroll) {
  const h = location.hash.replace(/^#\/?/, '')
  const [p, a] = h.split('/')
  if (p === 'eventos') { history.replaceState(null, '', '#/evento'); return render() }
  if (p === 'evento') { st.step = Math.min(+(a || 0) || 0, st.place ? (st.type ? (st.sel && st.sel.length ? 3 : 2) : 1) : 0); if (+(a || 0) !== st.step) history.replaceState(null, '', '#/evento/' + st.step) }
  if ((p === 'artista' && !BY[a]) || ((p === 'artistas' || p === 'g') && a && !gInfo(a))) { history.replaceState(null, '', '#/'); return render() }
  const tab = p === 'lista' ? 'lista' : p === 'evento' ? 'evento' : 'home'
  const ti = { home: 0, evento: 1, lista: 2 }[tab], top = !p || p === 'g' || p === 'evento' || p === 'lista'
  const slide = artDir ? (artDir > 0 ? 'from-r' : 'from-l') : top && lastTop && ti !== lastTi ? (ti > lastTi ? 'from-r' : 'from-l') : ''
  artDir = 0
  lastTi = ti; lastTop = top
  document.querySelectorAll('#tabs a').forEach(x => x.toggleAttribute('aria-current', x.dataset.tab === tab))
  document.querySelector('#tabs [data-tab="evento"]').href = tabHash(1) // vuelve al paso en que iba
  if (p === 'g' && a) st.q = ''
  const html = p === 'evento' ? vEvent() : p === 'artista' ? vArtist(a) : p === 'lista' ? vList() : vCatalog(p === 'g' || p === 'artistas' ? a : null)
  app.innerHTML = `<div class="view ${p || 'home'} ${h !== route ? (slide || 'enter') : ''}">${html}</div>`
  const sub = p === 'artista' || (p === 'evento' && st.step > 0)
  const isNew = h !== route
  $('back').hidden = !sub
  if (p === 'artista') ambient(player.cur && player.cur.a.s === a ? cover(player.cur.c, 300) : photo(a, 'm'))
  document.body.dataset.page = p || 'home'; document.body.classList.toggle('is-sub', sub)
  if (isNew) {
    if (!keepScroll) window.scrollTo(0, 0); route = h
    const h1 = app.querySelector('h1'); if (h1) { h1.tabIndex = -1; if (navs > 0) h1.focus({ preventScroll: true }); document.title = h1.textContent.replace(/\s+/g, ' ').trim() + ' · RYS Eventos' }
  }
  const aq = $('aq'); if (aq) aq.addEventListener('input', () => { st.q = aq.value; $('tbody') ? tblUpd() : ($('roster').innerHTML = vFeed()) })
  if (p === 'artista') loadTop(BY[a])
  if (p === 'evento' && st.step === 0) { const q = $('q'); q.addEventListener('input', search); q.addEventListener('keydown', e => { if (e.key === 'Enter') { const b = $('res').querySelector('button'); if (b) b.click() } }) }
}
// ficha del artista como en YouTube Music: los colores de su foto (o de la portada que suena) pintan toda la parte de arriba,
// también detrás de "Volver". Solo se toman colores (arriba a la izquierda, arriba a la derecha y el promedio) y se pintan como
// óvalos difusos: estirar la imagen, aunque sea reducida, dejaba formas cuadradas detrás de la foto
let ambU = ''
function ambient(u) {
  ambU = u
  const img = new Image(); img.crossOrigin = 'anonymous'
  img.onload = () => {
    if (ambU !== u) return // llegó tarde: ya se pidió otra imagen
    try {
      const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 2
      x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, 2, 2)
      const d = x.getImageData(0, 0, 2, 2).data, rgb = i => `rgb(${d[i]},${d[i + 1]},${d[i + 2]})` // 0 arriba izq., 4 arriba der.
      const avg = `rgb(${[0, 1, 2].map(k => Math.round((d[k] + d[4 + k] + d[8 + k] + d[12 + k]) / 4))})`
      $('amb').style.backgroundImage = `radial-gradient(75% 95% at 0% 0%, ${rgb(0)}, transparent 75%), radial-gradient(75% 95% at 100% 0%, ${rgb(4)}, transparent 75%), linear-gradient(${avg}, ${avg})`
    } catch { } // sin permiso para leer la imagen: se queda el fondo anterior
  }
  img.src = u
}
addEventListener('scroll', () => document.body.classList.toggle('scrolled', scrollY > 8), { passive: true })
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
const goStep = n => { location.hash = `#/evento/${n}` }
$('back').onclick = () => {
  if (stack.length > 1) { history.back(); return }
  if (location.hash.startsWith('#/evento') && st.step > 0) { goStep(st.step - 1); return }
  location.hash = location.hash.startsWith('#/artista/') ? '#/g/' + (BY[location.hash.split('/')[2]]?.g[0] || '') : '#/'
}

/* ---------- deslizar entre pestañas y entre artistas ---------- */
// Artistas ⇄ Mi evento ⇄ Mis eventos: la vista sigue el dedo y, al soltar, pasa a la pestaña vecina.
// En la ficha de un artista pasa al artista vecino de la lista desde donde se abrió (en PC, con ← →)
const TABS = ['#/', '#/evento', '#/lista']
function tabHash(n) { return n === 1 ? '#/evento/' + st.step : TABS[n] }
// artistas que se estaban viendo al abrir uno: los de la misma lista, tabla, fila o cartel del enlace tocado
let artList = [], artDir = 0
document.addEventListener('click', e => {
  const a = e.target instanceof Element && e.target.closest('a[href^="#/artista/"]'); if (!a) return
  const box = a.closest('ul, ol, tbody')
  artList = box ? [...new Set([...box.querySelectorAll('a[href^="#/artista/"]')].map(x => x.getAttribute('href').split('/')[2]))] : []
}, true)
// d = 1 siguiente, -1 anterior; si se entró directo a la ficha, los vecinos son los de su género
function swipeTo(d) {
  if (document.body.dataset.page !== 'artista') { const n = lastTi + d; return n >= 0 && n < TABS.length ? tabHash(n) : '' }
  const s = location.hash.split('/')[2], l = artList.includes(s) ? artList : inGenre(BY[s].g[0]).map(a => a.s), x = l[l.indexOf(s) + d]
  return x ? '#/artista/' + x : ''
}
// entre artistas no se apilan pasos en el historial: "Volver" regresa a la lista de donde salió
function go(to, d) { if (document.body.dataset.page === 'artista') { artDir = d; location.replace(to) } else location.hash = to }
let sw = null
const swipeable = t => ['home', 'g', 'evento', 'lista', 'artista'].includes(document.body.dataset.page) && !t.closest('.row, .gchips, .rail, .gscroll, input, select, textarea')
app.addEventListener('touchstart', e => {
  sw = null
  if (e.touches.length !== 1 || !swipeable(e.target)) return
  const t = e.touches[0]; sw = { x: t.clientX, y: t.clientY, t: performance.now(), dx: 0, lock: '', v: app.querySelector('.view') }
}, { passive: true })
app.addEventListener('touchmove', e => {
  if (!sw || !sw.v) return
  const t = e.touches[0], dx = t.clientX - sw.x, dy = t.clientY - sw.y
  if (!sw.lock && Math.hypot(dx, dy) > 10) sw.lock = Math.abs(dx) > Math.abs(dy) * 1.2 ? 'x' : 'y'
  if (sw.lock !== 'x') return
  sw.dx = swipeTo(dx < 0 ? 1 : -1) ? dx : dx * .2 // al final no hay más: solo cede un poco
  sw.v.style.transition = 'none'; sw.v.style.animation = 'none'
  sw.v.style.transform = `translate3d(${sw.dx}px,0,0)`; sw.v.style.opacity = 1 - Math.min(.45, Math.abs(sw.dx) / innerWidth)
}, { passive: true })
function swipeEnd() {
  const s = sw; sw = null
  if (!s || s.lock !== 'x' || !s.v) return
  const { dx, v } = s, d = dx < 0 ? 1 : -1, to = swipeTo(d), fast = Math.abs(dx) > 40 && performance.now() - s.t < 260
  const ok = to && (Math.abs(dx) > Math.min(110, innerWidth * .25) || fast)
  v.style.transition = 'transform .22s cubic-bezier(.2,.8,.2,1), opacity .22s'
  if (ok) { v.style.transform = `translate3d(${dx < 0 ? -45 : 45}vw,0,0)`; v.style.opacity = '0'; setTimeout(() => go(to, d), 150) }
  else { v.style.transform = ''; v.style.opacity = '' }
}
app.addEventListener('touchend', swipeEnd)
app.addEventListener('touchcancel', swipeEnd)

/* ---------- player ---------- */
let audio = $('audio')
// música lista antes de tocarla: precargamos en elementos de audio aparte y los cambiamos al reproducir
const POOL = new Map()
const srcOf = x => x.p.startsWith('http') ? x.p : AU + x.p
function warm(x) {
  if (!x || !x.p) return
  const u = srcOf(x); if (POOL.has(u) || audio.src === u) return
  const el = new Audio(); el.preload = 'auto'; el.src = u; wire(el); POOL.set(u, el)
  if (POOL.size > 6) { const k = POOL.keys().next().value, old = POOL.get(k); POOL.delete(k); old.removeAttribute('src'); old.load() }
}
const warmKey = k => warm(SONGS[k])
const player = { queue: [], idx: 0, cur: null }
// la foto anterior nunca se queda mientras baja la nueva (en 4G tarda): se oculta y aparece al cargar
function pic(el, u) { if (el.getAttribute('src') !== u) { el.classList.remove('ld'); el.src = u } }
;['npPhoto', 'miniCover'].forEach(id => { $(id).classList.add('fade'); $(id).onload = () => $(id).classList.add('ld') })
function setPP(playing) {
  $('pp').innerHTML = playing ? I.pause : I.play; $('miniPP').innerHTML = playing ? I.pause : I.play
  $('pp').setAttribute('aria-label', playing ? 'Pausar' : 'Reproducir'); $('miniPP').setAttribute('aria-label', playing ? 'Pausar' : 'Reproducir')
  document.body.classList.toggle('is-playing', playing)
}
function load(x) {
  player.cur = x
  if (x.p) {
    const u = srcOf(x), pre = POOL.get(u)
    if (audio.src !== u) { audio.pause(); if (pre) { POOL.delete(u); audio = pre } else audio.src = u }
    try { audio.currentTime = 0 } catch { }
  }
  if (npMode === 'vid' || !x.p) audio.pause() // en modo video suena el video, no el audio (trova y humor solo tiene video)
  else audio.play().catch(() => setPP(false))
  setTimeout(() => { const n = player.queue[player.idx + 1]; warm(n); if (n) new Image().src = photo(n.a.s) }, 600)
  pic($('miniCover'), photo(x.a.s, 1)); $('miniT').textContent = x.t; $('miniA').textContent = x.a.n
  pic($('npPhoto'), photo(x.a.s)); $('npCover').src = cover(x.c, 400)
  $('npLyr').hidden = !x.p; if (x.p) lyrics(x); if (!$('lyr').hidden) x.p ? fillLyr() : closeLyr()
  $('npBg').style.backgroundImage = `url(${cover(x.c, 300)})`
  if (location.hash === '#/artista/' + x.a.s) ambient(cover(x.c, 300))
  $('npT').textContent = x.t; $('npA').textContent = x.a.n; $('npA').href = `#/artista/${x.a.s}`
  $('npY').textContent = ''
  const qs = encodeURIComponent(`${x.a.n} ${x.t}`)
  $('lkY').href = `https://www.youtube.com/results?search_query=${qs}`; $('lkS').href = `https://open.spotify.com/search/${qs}`; $('lkD').href = `https://www.deezer.com/search/${qs}`
  const v = vidFor(x); $('mVid').disabled = !v; $('mSong').disabled = !x.p; $('miniVid').disabled = !v; $('miniLyr').disabled = !x.p
  // el video de YouTube (lo más pesado de la app) solo se carga al tocar "Video"; mientras tanto se suelta el anterior y se ve su portada
  if (npMode !== 'vid') { if (vidKey) { vidKey = ''; $('npVf').src = 'about:blank'; $('npVid').classList.remove('ready') } if (v) $('npPoster').src = thumb(v.id) }
  if (!x.p && npMode !== 'vid') { if ($('np').hidden) openNP(); setMode('vid') }
  else if (npMode === 'vid') { if (v) prepVid(v, true); else setMode('song') }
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
  if (x.y) return { id: x.y, s: 0 }
  const vs = VIDS.filter(v => v.a === x.a), t = fold(x.t), v = vs.find(v => fold(v.t).includes(t) || t.includes(fold(v.t))) || vs[0]
  return v && { id: v.id, s: 0 }
}
// El video se deja cargado (en pausa) mientras se oye la canción: al tocar "Video" arranca de una.
// Le hablamos al reproductor de YouTube por mensajes (enablejsapi) para darle play o pausa.
let npMode = 'song', vidKey = '', vidReady = false, vidWant = false, vidPing = 0, vidT = 0, vidPlaying = false
const ytSend = o => { const w = $('npVf').contentWindow; if (w && vidKey) w.postMessage(JSON.stringify(o), '*') }
const ytCmd = (func, args = []) => ytSend({ event: 'command', func, args })
function prepVid(v, play) {
  const key = v.id + ':' + (v.s || 0)
  vidWant = !!play
  if (key === vidKey) { if (play && vidReady) ytCmd('playVideo'); return }
  vidKey = key; vidReady = false; vidPlaying = false; clearInterval(vidPing); clearTimeout(vidT)
  $('npVid').classList.remove('ready'); $('npPoster').src = thumb(v.id)
  $('npVf').src = `https://www.youtube-nocookie.com/embed/${v.id}?enablejsapi=1&autoplay=${play ? 1 : 0}&rel=0&playsinline=1&modestbranding=1&start=${v.s || 0}&origin=${encodeURIComponent(location.origin)}`
}
function vidIsReady() {
  if (vidReady) return
  vidReady = true; clearInterval(vidPing); $('npVid').classList.add('ready')
  if (vidWant && npMode === 'vid') ytCmd('playVideo')
}
$('npVf').addEventListener('load', () => {
  if (!vidKey) return
  let n = 0; clearInterval(vidPing)
  vidPing = setInterval(() => { if (vidReady || ++n > 50) return clearInterval(vidPing); ytSend({ event: 'listening', id: 'np', channel: 'widget' }) }, 100)
  clearTimeout(vidT); vidT = setTimeout(() => $('npVid').classList.add('ready'), 3000) // si YouTube no contesta, igual se muestra
})
window.addEventListener('message', e => {
  if (e.source !== $('npVf').contentWindow) return
  let d; try { d = typeof e.data === 'string' ? JSON.parse(e.data) : e.data } catch { return }
  if (!d || !d.event) return
  // estado del video (1 reproduciendo, 3 cargando, 2 pausa, 0 terminó) para que el botón de play/pausa lo refleje
  const ps = d.event === 'onStateChange' ? d.info : d.info && d.info.playerState
  if (typeof ps === 'number') {
    vidPlaying = ps === 1 || ps === 3; if (npMode === 'vid') setPP(vidPlaying)
    if (ps === 0 && npMode === 'vid' && player.queue.length > 1 && player.idx < player.queue.length - 1) step(1) // terminó: sigue el próximo video
  }
  if (d.event === 'onReady') vidIsReady()
  else if (d.event === 'initialDelivery' || d.event === 'infoDelivery') setTimeout(vidIsReady, 250)
})
function setMode(m) {
  if (m === npMode) return
  npMode = m; $('np').classList.toggle('vid', m === 'vid'); $('miniVid').classList.toggle('on', m === 'vid'); if (m === 'vid') closeLyr()
  $('mSong').setAttribute('aria-pressed', m === 'song'); $('mVid').setAttribute('aria-pressed', m === 'vid')
  if (m === 'vid') { audio.pause(); const v = player.cur && vidFor(player.cur); if (v) { prepVid(v, true); vidPlaying = true; setPP(true) } }
  else { vidWant = false; vidPlaying = false; ytCmd('pauseVideo'); setPP(!audio.paused) }
}
$('mSong').onclick = () => { setMode('song'); if (player.cur && audio.paused) audio.play().catch(() => { }) }
$('mVid').onclick = () => setMode('vid')
/* ---------- letra (hoja que sube desde abajo; se cierra deslizando hacia abajo) ---------- */
// LRCLIB: gratis, sin clave. Imitadores y tributos cantan las del original.
// Solo se resalta la línea que suena si src/lyr.json trae el desfase validado contra el audio (scripts/lyrsync.py);
// si no, se muestra la letra completa sin seguimiento: nunca una letra corrida.
const LYR = {} // promesa por canción: se pide al empezar a sonar, así al abrir ya está
let lyrNow = null // la letra que está en pantalla
const lrc = s => (s || '').split('\n').map(l => /^\[(\d+):(\d+(?:\.\d+)?)\]\s*(.*)$/.exec(l.trim())).filter(Boolean).map(m => [+m[1] * 60 + +m[2], m[3]])
function lyrics(x) {
  if (!LYR[x.key]) LYR[x.key] = getLyrics(x).then(L => { if (L === null) delete LYR[x.key]; return L }) // sin red: se reintenta luego
  return LYR[x.key]
}
async function getLyrics(x) {
  const v = SYNC[x.key]
  let L
  try {
    if (v) {
      const d = await (await fetch(`https://lrclib.net/api/get/${v[0]}`)).json()
      // v = [id, desfase] usa los tiempos de LRCLIB; v = [id, null, [[segundo, línea]]] trae la alineación hecha contra el audio
      // (mismas líneas que arma scripts/lyrsync.py: texto plano sin renglones vacíos)
      const s = v[1] != null ? lrc(d.syncedLyrics)
        : (d.plainLyrics || lrc(d.syncedLyrics).map(x => x[1]).join('\n')).split('\n').map(t => t.trim()).filter(Boolean).map(t => [0, t])
      L = !s.length ? { p: d.plainLyrics || '' } : v[1] != null ? { s, off: v[1] } : { s, m: v[2] }
    } else {
      const q = `artist_name=${encodeURIComponent(x.a.n.replace(/^(yo me llamo|tributo a)\s+/i, ''))}&track_name=${encodeURIComponent(x.t)}`
      const r = await fetch(`https://lrclib.net/api/get?${q}`)
      let p = r.ok ? (await r.json()).plainLyrics : ''
      if (!p) p = ((await (await fetch(`https://lrclib.net/api/search?${q}`)).json()).find(y => y.plainLyrics) || {}).plainLyrics
      L = { p: p || '' }
    }
  } catch { return null }
  return L
}
let lyrCur = -1
async function fillLyr() {
  const x = player.cur, b = $('lyrB'); if (!x) return
  $('lyrT').textContent = x.t; $('lyrA').textContent = x.a.n; $('lyrN').textContent = ''; lyrCur = -1; lyrNow = null
  $('lyr').classList.remove('sync'); b.scrollTop = 0
  b.innerHTML = '<p class="lyr-msg">Buscando la letra…</p>'
  const L = await lyrics(x)
  if (player.cur !== x) return // cambió de canción mientras buscaba
  lyrNow = L
  if (L === null) b.innerHTML = '<p class="lyr-msg">No pudimos traer la letra. Revise su conexión.</p>'
  else if (L.s) {
    $('lyr').classList.add('sync')
    b.innerHTML = L.s.map(([, t]) => `<p class="lyr-l">${esc(t) || '♪'}</p>`).join('')
    syncLyr(true)
  } else if (L.p) {
    b.innerHTML = `<p class="lyr-plain">${esc(L.p)}</p>`
    $('lyrN').textContent = 'Este fragmento no trae seguimiento: aquí está la letra completa.'
  } else b.innerHTML = '<p class="lyr-msg">No encontramos la letra de esta canción.</p>'
}
// jump: al abrir, aparece de una vez en la línea que suena; después cada cambio de línea se desliza suave
function syncLyr(jump) {
  const L = lyrNow
  if ($('lyr').hidden || !L || !L.s) return
  let i = -1
  if (L.m) { for (const [t, k] of L.m) if (t <= audio.currentTime) i = k }
  else { const t = audio.currentTime + L.off; while (i + 1 < L.s.length && L.s[i + 1][0] <= t) i++ }
  if (i === lyrCur) return
  lyrCur = i
  $('lyrB').querySelectorAll('.lyr-l').forEach((p, k) => { p.classList.toggle('on', k === i); p.classList.toggle('past', k < i) })
  const b = $('lyrB'), el = b.children[Math.max(0, i)]
  if (el) b.scrollTo({ top: el.offsetTop - (b.clientHeight - el.offsetHeight) / 2, behavior: jump ? 'instant' : 'smooth' })
}
function openLyr() {
  const s = $('lyr'); s.style.transition = s.style.transform = ''
  s.hidden = false; requestAnimationFrame(() => { s.classList.add('open'); dockSync() }); fillLyr(); $('lyrX').focus({ preventScroll: true }); $('miniLyr').classList.add('on')
}
function closeLyr() {
  const s = $('lyr'); if (s.hidden) return
  s.style.transition = s.style.transform = ''
  s.classList.remove('open'); setTimeout(() => { if (!s.classList.contains('open')) s.hidden = true }, 340); dockSync(); $('miniLyr').classList.remove('on')
  if (!$('np').hidden) $('npLyr').focus({ preventScroll: true })
}
$('npLyr').onclick = openLyr; $('lyrX').onclick = closeLyr
// deslizar hacia abajo cierra: desde la barra de arriba siempre; desde la letra cuando sigue la canción (no se desplaza a mano)
// o cuando la letra completa ya está arriba del todo
let ld = null
$('lyr').addEventListener('touchstart', e => {
  const t = e.touches[0], b = $('lyrB')
  ld = e.touches.length === 1 && (e.target.closest('.lyr-h') || $('lyr').classList.contains('sync') || b.scrollTop <= 0) ? { y: t.clientY, x: t.clientX, t: performance.now(), dy: 0, lock: '' } : null
}, { passive: true })
$('lyr').addEventListener('touchmove', e => {
  if (!ld) return
  const t = e.touches[0], dy = t.clientY - ld.y, dx = t.clientX - ld.x
  if (!ld.lock && Math.hypot(dx, dy) > 8) ld.lock = dy > 0 && dy > Math.abs(dx) ? 'y' : 'none'
  if (ld.lock !== 'y') return
  ld.dy = Math.max(0, dy); const s = $('lyr'); s.style.transition = 'none'; s.style.transform = `translate3d(0,${ld.dy}px,0)`
}, { passive: true })
function lyrEnd() {
  const g = ld; ld = null
  if (!g || g.lock !== 'y') return
  if (g.dy > 110 || (performance.now() - g.t < 260 && g.dy > 40)) closeLyr()
  else { const s = $('lyr'); s.style.transition = s.style.transform = '' }
}
$('lyr').addEventListener('touchend', lyrEnd)
$('lyr').addEventListener('touchcancel', lyrEnd)
function syncAdd() {
  if (!player.cur) return
  const a = player.cur.a, on = hasArt(a.s), b = $('npAdd'), mb = $('miniAdd')
  const t = on ? `Quitar a ${a.n} de mi lista` : `Agregar a ${a.n} a mi lista`
  ;[mb, b].forEach(x => { x.innerHTML = on ? I.check : I.plus; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); x.setAttribute('aria-label', t); x.title = t })
}
function play(queue, idx, src) { player.queue = queue; player.idx = idx; player.src = src; player.done = false; load(queue[idx]) }
function step(d) { if (!player.queue.length) return; player.idx = (player.idx + d + player.queue.length) % player.queue.length; load(player.queue[player.idx]) }
function toggle() {
  if (!player.cur) return
  if (npMode === 'vid') { // en modo video el botón pausa o reanuda el video
    vidPlaying = !vidPlaying; setPP(vidPlaying)
    if (vidReady) ytCmd(vidPlaying ? 'playVideo' : 'pauseVideo'); else vidWant = vidPlaying
    return
  }
  if (!player.cur.p) { openNP(); setMode('vid'); return } // solo video: se retoma en el reproductor
  if (player.done) { player.done = false; return play(player.queue, 0, player.src) } audio.paused ? audio.play() : audio.pause() }
function wire(el) {
  const on = (ev, f) => el.addEventListener(ev, e => { if (el === audio) f(e) })
on('play', () => { if (npMode !== 'vid') setPP(true) })
;['waiting', 'loadstart'].forEach(ev => on(ev, () => document.body.classList.add('buffering')))
;['playing', 'pause', 'error'].forEach(ev => on(ev, () => document.body.classList.remove('buffering')))
on('pause', () => { if (npMode !== 'vid') setPP(false) })
on('ended', () => {
  if (player.idx < player.queue.length - 1) return step(1)
  setPP(false); player.done = true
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
  syncLyr()
  const d = audio.duration || 30, p = Math.min(100, audio.currentTime / d * 100)
  $('miniProg').style.width = p + '%'; $('npProg').style.width = p + '%'
  $('npCur').textContent = fmt(audio.currentTime); $('npDur').textContent = '−' + fmt(Math.max(0, d - audio.currentTime)); $('miniTime').textContent = `${fmt(audio.currentTime)} / ${fmt(d)}`
  const sk = $('seek'); sk.max = d; if (!seeking) sk.value = audio.currentTime; sk.setAttribute('aria-valuetext', `${fmt(audio.currentTime)} de ${fmt(d)}`)
  if ('mediaSession' in navigator && navigator.mediaSession.setPositionState && audio.duration) try { navigator.mediaSession.setPositionState({ duration: audio.duration, position: audio.currentTime, playbackRate: 1 }) } catch { }
})
}
let fails = 0
wire(audio)
$('pp').onclick = toggle; $('miniPP').onclick = toggle
$('prev').onclick = () => player.cur?.p && audio.currentTime > 3 ? (audio.currentTime = 0) : step(-1)
$('next').onclick = () => step(1)
let opener = null, npT = 0
const bg = () => [document.querySelector('.shell'), $('tabs'), $('mini')]
const dockSync = () => document.body.classList.toggle('dock', PC.matches && ($('np').classList.contains('open') || $('lyr').classList.contains('open')))
function openNP() {
  const np = $('np'), sc = $('npScrim'), dock = PC.matches
  opener = document.activeElement; clearTimeout(npT)
  np.hidden = false; np.scrollTop = 0; np.setAttribute('aria-modal', !dock)
  if (!dock) { sc.hidden = false; bg().forEach(e => e.inert = true) }
  np.style.transition = np.style.transform = sc.style.transition = sc.style.opacity = ''
  void np.offsetHeight // el navegador registra el punto de partida (abajo) y así anima la subida completa
  np.classList.add('open'); dockSync()
  if (!dock) { sc.classList.add('on'); document.body.classList.add('np-open'); $('pp').focus({ preventScroll: true }) }
}
function closeNP() {
  closeLyr()
  const np = $('np'), sc = $('npScrim')
  if (npMode === 'vid') setMode('song')
  np.style.transition = np.style.transform = sc.style.transition = sc.style.opacity = ''
  np.classList.remove('open'); sc.classList.remove('on'); document.body.classList.remove('np-open'); bg().forEach(e => e.inert = false)
  clearTimeout(npT); npT = setTimeout(() => { if (!np.classList.contains('open')) { np.hidden = true; sc.hidden = true } }, 520); dockSync()
  if (opener && document.contains(opener)) opener.focus({ preventScroll: true }); else $('miniOpen').focus({ preventScroll: true })
}
let seeking = false
$('seek').addEventListener('input', e => { seeking = true; audio.currentTime = +e.target.value })
$('seek').addEventListener('change', () => { seeking = false })
// gestos en el reproductor: a los lados cambia de canción (la foto sigue el dedo); hacia abajo se cierra
let nd = null
$('np').addEventListener('touchstart', e => {
  nd = null
  if (e.touches.length !== 1 || e.target.closest('input, iframe')) return
  const t = e.touches[0]; nd = { x: t.clientX, y: t.clientY, t: performance.now(), lock: '', top: $('np').scrollTop <= 0, dx: 0, dy: 0 }
}, { passive: true })
$('np').addEventListener('touchmove', e => {
  if (!nd) return
  const t = e.touches[0], dx = t.clientX - nd.x, dy = t.clientY - nd.y
  if (!nd.lock && Math.hypot(dx, dy) > 10) nd.lock = Math.abs(dx) > Math.abs(dy) * 1.2 ? (npMode === 'song' ? 'x' : 'none') : dy > 0 && nd.top ? 'y' : 'none'
  if (nd.lock === 'x') {
    nd.dx = player.queue.length > 1 ? dx : dx * .2; const f = $('npFig')
    f.style.transition = 'none'; f.style.transform = `translate3d(${nd.dx}px,0,0) rotate(${nd.dx / 45}deg)`; f.style.opacity = 1 - Math.min(.5, Math.abs(nd.dx) / 500)
  } else if (nd.lock === 'y') {
    nd.dy = Math.max(0, dy); const np = $('np'), sc = $('npScrim')
    np.style.transition = 'none'; np.style.transform = `translate3d(0,${nd.dy}px,0)`
    sc.style.transition = 'none'; sc.style.opacity = 1 - Math.min(1, nd.dy / innerHeight)
  }
}, { passive: true })
function npEnd() {
  const s = nd; nd = null
  if (!s) return
  const fast = performance.now() - s.t < 260
  if (s.lock === 'x') {
    if (player.queue.length > 1 && (Math.abs(s.dx) > 80 || (fast && Math.abs(s.dx) > 35))) swipeSong(s.dx < 0 ? 1 : -1)
    else { const f = $('npFig'); f.style.transition = 'transform .3s cubic-bezier(.2,.8,.2,1), opacity .3s'; f.style.transform = f.style.opacity = '' }
  } else if (s.lock === 'y') {
    if (s.dy > 130 || (fast && s.dy > 45)) closeNP()
    else { const np = $('np'), sc = $('npScrim'); np.style.transition = np.style.transform = sc.style.transition = sc.style.opacity = '' }
  }
}
$('np').addEventListener('touchend', npEnd)
$('np').addEventListener('touchcancel', npEnd)
function swipeSong(d) {
  const f = $('npFig'), w = f.offsetWidth + 80
  f.style.transition = 'transform .2s ease-in, opacity .2s'; f.style.transform = `translate3d(${d > 0 ? -w : w}px,0,0) rotate(${d > 0 ? -5 : 5}deg)`; f.style.opacity = '0'
  setTimeout(() => {
    step(d)
    f.style.transition = 'none'; f.style.transform = `translate3d(${d > 0 ? w * .5 : -w * .5}px,0,0)`; void f.offsetWidth
    f.style.transition = 'transform .4s cubic-bezier(.2,.8,.2,1), opacity .3s'; f.style.transform = f.style.opacity = ''
  }, 190)
}
$('miniOpen').onclick = () => PC.matches && $('np').classList.contains('open') ? closeNP() : openNP(); $('npClose').onclick = closeNP; $('npScrim').onclick = closeNP
$('npAdd').onclick = () => { if (!player.cur) return; toggleArt(player.cur.a.s); syncWant(player.cur.a.s) }
$('miniX').onclick = () => { audio.pause(); closeLyr(); if ($('np').classList.contains('open')) closeNP(); $('mini').hidden = true; document.body.classList.remove('has-mini') }
$('npA').onclick = () => closeNP()
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('vm').hidden) return closeVideo(); if (e.key === 'Escape' && !$('lyr').hidden) return closeLyr(); if (e.key === 'Escape' && !$('np').hidden) closeNP() })
$('vmX').onclick = closeVideo; $('vm').addEventListener('click', e => { if (e.target.id === 'vm') closeVideo() }); $('vmA').onclick = () => closeVideo()
if ('mediaSession' in navigator) {
  navigator.mediaSession.setActionHandler('previoustrack', () => step(-1))
  navigator.mediaSession.setActionHandler('nexttrack', () => step(1))
  try { navigator.mediaSession.setActionHandler('play', () => audio.play()); navigator.mediaSession.setActionHandler('pause', () => audio.pause()); navigator.mediaSession.setActionHandler('seekto', e => { audio.currentTime = e.seekTime }) } catch { }
}

/* ---------- PC: barra completa y atajos de teclado ---------- */
const toggleLyr = () => { if (player.cur && player.cur.p) $('lyr').hidden ? openLyr() : closeLyr() }
function toggleVid() {
  if (!player.cur || !vidFor(player.cur)) return
  if (npMode === 'vid' && $('np').classList.contains('open')) return setMode('song')
  if (!$('np').classList.contains('open')) openNP()
  setMode('vid')
}
$('miniPrev').onclick = () => $('prev').onclick(); $('miniNext').onclick = () => step(1)
$('miniLyr').onclick = toggleLyr; $('miniVid').onclick = toggleVid; $('miniAdd').onclick = () => $('npAdd').onclick()
// la línea de progreso de la barra sirve para adelantar o regresar
document.querySelector('.mini-bar').addEventListener('click', e => {
  if (!player.cur || !player.cur.p || !audio.duration) return
  const r = e.currentTarget.getBoundingClientRect(); audio.currentTime = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * audio.duration
})
PC.addEventListener('change', () => { closeLyr(); if ($('np').classList.contains('open')) closeNP() })
function focusSearch() { const i = $('aq'); if (i && i.offsetParent) { i.focus(); i.select() } }
document.addEventListener('keydown', e => {
  const tg = e.target instanceof Element ? e.target : document.body
  if (e.ctrlKey || e.metaKey || e.altKey || tg.closest('input, textarea, select, [contenteditable="true"]')) return
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key
  if (k === '/') { e.preventDefault(); if ($('aq')) focusSearch(); else { location.hash = '#/'; setTimeout(focusSearch, 80) } return }
  // en la ficha, las flechas pasan entre artistas (las canciones siguen en la barra del reproductor)
  if ((k === 'ArrowRight' || k === 'ArrowLeft') && document.body.dataset.page === 'artista') { e.preventDefault(); const d = k === 'ArrowRight' ? 1 : -1, to = swipeTo(d); if (to) go(to, d); return }
  if (!player.cur) return
  if (k === ' ' && !tg.closest('button, a, summary')) { e.preventDefault(); toggle() }
  else if (k === 'ArrowRight') { e.preventDefault(); step(1) }
  else if (k === 'ArrowLeft') { e.preventDefault(); $('prev').onclick() }
  else if (k === 'l') toggleLyr()
  else if (k === 'v') toggleVid()
})

/* ---------- events ---------- */
function applySize() { document.documentElement.classList.toggle('big', st.big); $('size').setAttribute('aria-pressed', st.big); $('size2').setAttribute('aria-pressed', st.big) }
$('size').onclick = $('size2').onclick = () => { st.big = !st.big; save(); applySize(); toast(st.big ? 'Letra más grande' : 'Letra normal') }
const intent = e => { const b = e.target.closest && e.target.closest('[data-play]'); if (b) warmKey(b.dataset.play) }
document.addEventListener('pointerdown', intent, { passive: true }); document.addEventListener('mouseover', intent, { passive: true })
document.addEventListener('click', e => {
  const v = e.target.closest('[data-video]'); if (v) { openVideo(v.dataset.video); return }
  const sc = e.target.closest('[data-scroll]'); if (sc) { const r = $(sc.dataset.scroll); if (r) r.scrollBy({ left: +sc.dataset.dir * r.clientWidth * .85, behavior: 'smooth' }); return }
  const cl = e.target.closest('.sclear'); if (cl) { const i = cl.parentElement.querySelector('input'); i.value = ''; i.dispatchEvent(new Event('input')); i.focus(); return }
  const b = e.target.closest('button'); if (!b || b.disabled || !app.contains(b)) return
  const d = b.dataset
  if (d.ptog) {
    const li = b.closest('.pcard'), open = !listOpen.has(d.ptog)
    open ? listOpen.add(d.ptog) : listOpen.delete(d.ptog)
    li.classList.toggle('open', open); b.setAttribute('aria-expanded', open)
    return
  }
  if (d.topmore) {
    const a = BY[d.topmore], wasOpen = topOpen === a.s; topOpen = wasOpen ? '' : a.s
    $('toplist').innerHTML = topRows(a, !wasOpen)
    if (wasOpen) { const h = $('toplist').getBoundingClientRect(); if (h.top < 70) window.scrollBy({ top: h.top - 90, behavior: 'smooth' }) }
    return
  }
  if (d.m) {
    const changed = !st.place || st.place.m !== d.m || st.place.d !== d.d
    st.place = { m: d.m, d: d.d }
    if (changed) st.sel = null
    save(); updateCount(); goStep(1); return
  }
  if (d.step) { goStep(+d.step); return }
  if (d.type) { if (st.type !== d.type) st.sel = null; st.type = d.type; save(); goStep(2); return }
  if (d.g) { st.sel = st.sel.includes(d.g) ? st.sel.filter(x => x !== d.g) : [...st.sel, d.g]; save(); render(true); return }
  if (d.edit) { goStep(st.place && st.type ? 3 : 0); return }
  if (d.finish) { save(); updateCount(); location.hash = '#/lista'; return }
  if (d.want) { toggleArt(d.want); syncWant(d.want); return }
  if (d.view) { st.view = d.view; save(); render(true); return }
  if (d.sort) { st.sort = d.sort; $('roster').innerHTML = vTable(); return }
  if (d.playtbl) { const l = tblList().map(a => firstIn(a, st.genre)); if (l.length) { play(l, 0, 'tabla'); openNP() } return }
  if (d.playall) { const l = listSongs(); if (l.length) { play(l, 0, 'list'); openNP() } return }
  if (d.playev) { play(PAST[+d.playev].arts.map(s => SONGS[`${s}:0`]), 0, 'ev'); openNP(); return }
  if (d.playgenre) { const l = inGenre(d.playgenre).map(a => firstIn(a, d.playgenre)); play(l, 0, 'g:' + d.playgenre); openNP(); return }
  if (d.play) {
    const x = SONGS[d.play]
    if (isNow(d.play)) { toggle(); return }
    const sig = (l, g) => l.map(a => firstIn(a, g)), qq = d.q || '', [qa, qg] = qq.split('|')
    const q = qq.startsWith('g:') ? sig(catHits() || inGenre(qq.slice(2)), qq.slice(2)) : qq === 'sig' ? sig(ARTISTS) : qq === 'tabla' ? sig(tblList(), st.genre) : qg && BY[qa] ? keysIn(BY[qa], qg).map(k => SONGS[k]) : qq.startsWith('top:') ? (TOP[qq.slice(4)] || BY[qq.slice(4)].songs.map((_, i) => SONGS[`${qq.slice(4)}:${i}`])) : BY[qq] ? BY[qq].songs.map((_, i) => SONGS[`${qq}:${i}`]) : listSongs()
    const i = Math.max(0, q.findIndex(y => y.key === d.play)); play(q, i, d.q); return
  }
})
applySize(); setPP(false); updateCount(); render()
