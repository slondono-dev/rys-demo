import './style.css'
import { MUNIS, G, P, D2P, OV, ODEPT, SPECIAL, TYPES } from './data.js'
import { ARTISTS, AU, CV } from './catalog.js'

/* ---------- helpers ---------- */
const $ = id => document.getElementById(id)
const app = $('app')
const fold = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const BASE = import.meta.env.BASE_URL
const photo = (s, size) => `${BASE}fotos/${size === 'm' ? 'm/' : size ? 's/' : ''}${s}.jpg`
const cover = (c, n = 300) => `${CV}${c}/${n}x${n}bb.jpg`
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
  search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>'
}

/* ---------- data ---------- */
const BY = {}
const SONGS = {}
ARTISTS.forEach(a => {
  BY[a.s] = a
  a.songs.forEach((x, i) => { SONGS[`${a.s}:${i}`] = { ...x, key: `${a.s}:${i}`, a } })
})
const inGenre = g => ARTISTS.filter(a => a.g.includes(g))
const GENRES = Object.keys(G).filter(g => inGenre(g).length)
const ALL = []
Object.entries(MUNIS).forEach(([d, l]) => [...new Set(l.split('|'))].forEach(m => ALL.push({ m, d, f: fold(m) })))

const st = {
  place: store.get('place', null), type: store.get('type', null), sel: store.get('sel', null),
  added: store.get('added', []), removed: store.get('removed', []), step: 0, big: store.get('big', false), genre: store.get('genre', null)
}
const save = () => { ['place', 'type', 'sel', 'added', 'removed', 'big', 'genre'].forEach(k => store.set(k, st[k])) }

function profile(p) {
  let key = D2P[p.d] || 'antioquia'
  for (const k in OV) if (ODEPT[k].includes(p.d) && OV[k].includes(p.m)) key = k
  const w = { ...P[key][1] }
  const sp = SPECIAL[p.m]
  if (sp) Object.assign(w, sp[1])
  return { w, text: sp ? sp[0] : P[key][0] }
}
function weights() {
  if (!st.place) return Object.fromEntries(GENRES.map(g => [g, 50]))
  const w = { ...profile(st.place).w }, t = st.type ? TYPES[st.type][1] : {}
  for (const g of GENRES) w[g] = Math.max(0, Math.min(100, (w[g] || (g === 'vals' ? 0 : 15)) + (t[g] || 0) + (g === 'tropical' && new Date().getMonth() === 11 ? 20 : 0)))
  return w
}
const byWeight = w => [...GENRES].sort((a, b) => w[b] - w[a])
// géneros que no encajan con el tipo de celebración (no se preseleccionan)
const OFF = { boda: ['parrandera', 'champeta', 'tropical', 'reggaeton', 'carranga', 'vals'], empresa: ['parrandera', 'champeta', 'carranga', 'popular', 'vals'], cumple: ['vals'], pueblo: ['vals'], quince: ['parrandera', 'carranga'] }
// canciones de despecho o picantes que no van en matrimonios ni quinces
const SAD = new Set(['nadie es eterno', 'olvidala', 'obsesion', 'propuesta indecente', 'dulce pecado', 'mala mujer', 'la culpa es tuya', 'el precio de tu error', 'aventurero', 'traicionera', 'adios amor', 'por tu maldito amor', 'la perdi', 'materialista', 'el preso', 'te parece poco', 'volver', 'la cumparsita', 'frio de ausencia', 'mujeriego', 'con la misma piedra', 'dejaria todo', 'destino final', 'si me ven llorando', 'a cuanto me quede', 'lloraras', 'el ausente'])
// artistas fallecidos: se cotiza su repertorio con orquesta
const LEGADO = new Set(['celia-cruz', 'hector-lavoe', 'carlos-gardel', 'astor-piazzolla', 'diomedes-diaz', 'joe-arroyo', 'johnny-ventura', 'vicente-fernandez', 'pedro-infante', 'jorge-negrete', 'lucho-bermudez', 'simon-diaz', 'pastor-lopez', 'martin-elias', 'kaleth-morales', 'dario-gomez', 'julio-sosa', 'guillermo-buitrago', 'rodolfo-aicardi', 'aniceto-molina', 'andres-landero', 'arnulfo-briceno'])
const isSad = k => SAD.has(fold(SONGS[k].t))
// canciones para el primer momento según la celebración
const FIRST = { boda: ['prince-royce:0', 'marc-anthony:2', 'silvestre-dangond:2', 'martin-elias:1', 'carlos-vives:2', 'chayanne:0'], empresa: ['juan-luis-guerra:1', 'garzon-y-collazos:0', 'marc-anthony:0'], pueblo: ['octavio-mesa:0', 'guillermo-buitrago:0', 'gildardo-montoya:0'], cumple: ['peter-manjarres:2', 'feid:1'] }
function preselect(w) {
  const off = [...(OFF[st.type] || []), ...(new Date().getMonth() === 11 || st.type === 'pueblo' ? [] : ['tropical'])]
  const pool = byWeight(w).filter(g => !off.includes(g) || w[g] >= 95)
  const sel = pool.slice(0, 5)
  if (!sel.some(g => G[g].e === 1)) { const calm = pool.find(g => G[g].e === 1); if (calm) sel[sel.length - 1] = calm }
  if (!sel.some(g => G[g].e === 3)) { const d = pool.find(g => G[g].e === 3); if (d) sel[sel.length - 2] = d }
  return sel
}
const MOMENTS = {
  boda: [['Entrada y primer baile', 'Para los novios y la familia'], ['Cena y brindis', 'Mientras comen y celebran'], ['Hora loca', 'Todos a la pista']],
  pueblo: [['Alborada', 'Para abrir la fiesta'], ['Ambiente', 'Para tomarse unos tragos y charlar'], ['Hora loca', 'Que nadie se quede sentado']],
  quince: [['Entrada y vals', 'La quinceañera y su papá'], ['Cena', 'Mientras comen y conversan'], ['A bailar', 'Toda la familia a la pista']],
  cumple: [['Llegada', 'Para recibir a los invitados'], ['Ambiente', 'Mientras comen y conversan'], ['A bailar', 'La parte más esperada']],
  empresa: [['Bienvenida', 'Mientras llegan los invitados'], ['Ambiente', 'Para conversar y compartir'], ['Cierre bailable', 'Para terminar en alto']]
}

function autoList() {
  if (!st.place || !st.type) return []
  const w = weights(), out = [], sel = st.sel || preselect(w)
  ;[...sel].sort((a, b) => w[b] - w[a]).forEach(g => {
    const n = w[g] >= 95 ? 7 : w[g] >= 85 ? 4 : w[g] >= 65 ? 3 : 2, arts = inGenre(g)
    const formal = st.type === 'boda' || st.type === 'quince' || st.type === 'empresa'
    const nn = G[g].e === 3 ? n + 2 : n, keys = []
    for (let j = 0; j < 3 && keys.length < nn; j++) for (const a of arts) { const k = `${a.s}:${j}`; if (keys.length < nn && SONGS[k] && !(formal && isSad(k))) keys.push(k) }
    keys.forEach(k => { if (!out.some(x => x.k === k || fold(SONGS[x.k].t) === fold(SONGS[k].t))) out.push({ k, g }) })
  })
  const first = (FIRST[st.type] || []).filter(k => SONGS[k] && !out.some(x => x.k === k) && (st.type === 'boda' || st.type === 'empresa' || sel.includes(SONGS[k].a.g[0]))).map(k => ({ k, g: SONGS[k].a.g[0], m: 1 }))
  if (first.length) { out.forEach(x => { if (G[x.g].e === 1) x.m = 2 }); out.unshift(...first) }
  // proporción: pocos para recibir, más para la pista
  const cap = { 1: 5, 2: 7 }, cnt = { 1: 0, 2: 0 }, per = {}, keep = new Set()
  out.forEach(x => { per[x.g] = (per[x.g] || 0) + 1; if (per[x.g] <= 2) keep.add(x) })
  return out.filter(x => { const m = x.m || G[x.g].e; if (!cap[m] || keep.has(x)) return true; return ++cnt[m] <= cap[m] }).filter(x => !st.removed.includes(x.k))
}
function eventList() {
  const auto = autoList()
  const moments = (MOMENTS[st.type] || MOMENTS.cumple)
    .map(([n, d], i) => ({ n, d, items: auto.filter(x => (x.m || G[x.g].e) === i + 1).map(x => SONGS[x.k]) }))
    .filter(m => m.items.length)
  const extra = st.added.filter(k => SONGS[k] && !auto.some(x => x.k === k)).map(k => SONGS[k])
  if (extra.length) moments.push({ n: 'Escogidas por usted', d: 'Las que agregó desde Artistas', items: extra })
  return moments
}
const flatList = () => eventList().flatMap(m => m.items)
const inList = k => flatList().some(x => x.key === k)
function toggleSong(k, quiet) {
  const auto = autoList().some(x => x.k === k)
  if (inList(k)) {
    if (auto) st.removed.push(k)
    st.added = st.added.filter(x => x !== k)
    if (!quiet) toast('Canción quitada', () => { toggleSong(k, true); render(true); syncAdd() })
  } else {
    st.removed = st.removed.filter(x => x !== k)
    if (!autoList().some(x => x.k === k)) st.added.push(k)
    if (!quiet) toast('Agregada a Mi lista')
  }
  save(); updateCount()
  if (player.src === 'list' && player.cur) { player.queue = flatList(); const i = player.queue.findIndex(x => x.key === player.cur.key); player.idx = i < 0 ? Math.max(0, player.idx - 1) : i; $('npQ').textContent = `Canción ${player.idx + 1} de ${player.queue.length}` }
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
function updateCount() { const n = flatList().length, c = $('count'); c.hidden = !n; c.textContent = n; $('countTxt').textContent = n ? `, ${n} canciones` : '' }
const isNow = k => player.cur && player.cur.key === k
function songRow(x, opts = {}) {
  const on = inList(x.key), now = isNow(x.key)
  return `<li class="song ${now ? 'now' : ''}" data-row="${x.key}">
    <button class="song-main" data-play="${x.key}" data-q="${opts.q || 'list'}" aria-label="${now ? 'Pausar o seguir' : 'Escuchar'} ${esc(x.t)} de ${esc(x.a.n)}" ${now ? 'aria-current="true"' : ''}>
      <span class="art ${opts.noArtist ? '' : 'round'}"><img src="${opts.noArtist ? cover(x.c, 160) : photo(x.a.s, 1)}" alt="" loading="lazy"><span class="eq" aria-hidden="true"><i></i><i></i><i></i></span></span>
      <span class="txt"><b>${esc(x.t)}</b><span>${opts.noArtist ? (x.y ? x.y : '') : esc(x.a.n)}</span></span>
    </button>
    ${opts.rm ? `<button class="add rm" data-toggle="${x.key}" aria-label="Quitar ${esc(x.t)} de mi lista">${I.minus}</button>`
    : `<button class="add ${on ? 'on' : ''}" data-toggle="${x.key}" aria-pressed="${on}" aria-label="${on ? 'Quitar ' + esc(x.t) + ' de mi lista' : 'Agregar ' + esc(x.t) + ' a mi lista'}">${on ? I.check + 'En lista' : I.plus + 'Agregar'}</button>`}
  </li>`
}
const pic = s => `<img src="${photo(s, 'm')}" alt="" loading="lazy" class="fade" onload="this.classList.add('ld')">`
const faces = (list, n = 4) => `<span class="faces">${list.slice(0, n).map(a => `<img src="${photo(a.s, 1)}" alt="" loading="lazy">`).join('')}</span>`

/* ---------- views ---------- */
const GORDER = ['salsa', 'vallenato', 'popular', 'merengue', 'reggaeton', 'bachata', 'ranchera', 'tropical', 'cumbia', 'parrandera', 'champeta', 'pacifico', 'llanera', 'carranga', 'andina', 'tango', 'vals'].filter(g => GENRES.includes(g))
function vCatalog(g) {
  g = G[g] ? g : (G[st.genre] ? st.genre : GORDER[0]); st.genre = g; save()
  const l = inGenre(g)
  return `<section class="catalog">
    <header class="cat-head">
      <p class="eyebrow gold-text">RYS · Catálogo de artistas</p>
      <h1 class="h xl">¿A quién tenemos?</h1>
      <p class="lead small">Escoja un género. Toque <span class="inline-play">${I.play}</span> y escuche la canción que identifica a cada artista.</p>
    </header>
    <nav class="gbar" aria-label="Géneros"><div class="gscroll">${GORDER.map(x => `<a href="#/g/${x}" class="gchip ${x === g ? 'on' : ''}" ${x === g ? 'aria-current="true"' : ''}>${G[x].n}</a>`).join('')}</div></nav>
    <div class="gtitle"><h2>${G[g].n}</h2><span>${l.length} ${l.length === 1 ? 'artista' : 'artistas'}</span></div>
    <ul class="roster">${l.map((a, i) => { const x = SONGS[`${a.s}:0`], now = isNow(x.key); return `<li class="rcard ${now ? 'now' : ''}" data-row="${x.key}">
      <a class="rphoto" href="#/artista/${a.s}" aria-label="Ver a ${esc(a.n)}"><img src="${photo(a.s)}" alt="" ${i > 1 ? 'loading="lazy"' : ''} class="fade" onload="this.classList.add('ld')"></a>
      <div class="rinfo">
        <h3><a href="#/artista/${a.s}">${esc(a.n)}</a></h3>
        <p class="rsong"><small>La canción que lo identifica</small><b>${esc(x.t)}</b></p>
      </div>
      <button class="rplay" data-play="${x.key}" data-q="genre" aria-label="Escuchar ${esc(x.t)} de ${esc(a.n)}"><span class="pi">${I.play}</span><span class="pa">${I.pause}</span><span class="eq" aria-hidden="true"><i></i><i></i><i></i></span></button>
    </li>` }).join('')}</ul>
    <a class="btn ghost" href="#/evento">Armar la música de un evento</a>
  </section>`
}
function vHome() {
  const pick = ['karol-g', 'jessi-uribe', 'alejandro-fernandez', 'oscar-d-leon', 'pipe-bueno', 'feid'].map(s => BY[s]).filter(Boolean)
  return `<section class="home">
    <div class="mosaic" aria-hidden="true">${pick.map((a, i) => i ? `<img data-src="${photo(a.s)}" alt="">` : `<img src="${photo(a.s)}" alt="" class="on" fetchpriority="high">`).join('')}<figcaption>${esc(pick[0].n)}</figcaption></div>
    <div class="hero-txt">
      <p class="eyebrow">Eventos en toda Colombia</p>
      <h1>La música<br>de su evento</h1>
      <p class="lead">Díganos dónde es la fiesta y le armamos la lista con los artistas que más gustan allá.</p>
    </div>
    <p class="stat">Más de <b>${Math.floor(ARTISTS.length / 10) * 10}</b> artistas · <b>${GENRES.length}</b> géneros · todo el país</p>
    <div class="cta">
      <a class="btn primary" href="#/evento">Armar la música de mi evento</a>
      <a class="btn ghost" href="#/artistas">Ver nuestros artistas</a>
    </div>
  </section>`
}

const STEPS = ['Lugar', 'Evento', 'Géneros']
function stepper() {
  return `<ol class="stepper" aria-label="Paso ${st.step + 1} de 3">${STEPS.map((s, i) => `<li class="${i < st.step ? 'done' : i === st.step ? 'cur' : ''}" ${i === st.step ? 'aria-current="step"' : ''}>${i < st.step ? `<button data-step="${i}">${i + 1}. ${s}</button>` : `${i + 1}. ${s}`}</li>`).join('')}</ol>`
}
function vEvent() {
  if (st.step === 0) return `${stepper()}<h1 class="h">¿En qué municipio es el evento?</h1>
    <div class="search">${I.search}<input id="q" type="search" inputmode="search" autocomplete="off" enterkeyhint="search" placeholder="Escriba el municipio" aria-label="Municipio" value="${st.place ? esc(st.place.m) : ''}"></div>
    <ul class="results" id="res"></ul><p class="vh" id="resN" role="status"></p>
    <p class="label">Los más buscados</p>
    <div class="quick">${[['Medellín', 'Antioquia'], ['Rionegro', 'Antioquia'], ['Cali', 'Valle del Cauca'], ['Barranquilla', 'Atlántico'], ['Valledupar', 'Cesar'], ['Bogotá', 'Bogotá D.C.']]
      .map(([m, d]) => `<button class="pill" data-m="${m}" data-d="${d}">${m}<small>${d === 'Bogotá D.C.' ? 'D.C.' : d}</small></button>`).join('')}</div>`
  if (st.step === 1) {
    const pr = profile(st.place)
    return `${stepper()}<div class="placecard">${I.pin}<div><b>${esc(st.place.m)}</b><span>${esc(st.place.d)}</span></div><button class="link" data-step="0">Cambiar</button></div>
    <h1 class="h">¿Qué van a celebrar?</h1>
    <div class="options">${Object.entries(TYPES).map(([k, [n]]) => `<button class="option ${st.type === k ? 'on' : ''}" data-type="${k}"><b>${n}</b>${I.chev}</button>`).join('')}</div>
    <p class="insight">${esc(pr.text)}</p>`
  }
  const w = weights()
  if (!st.sel) { st.sel = preselect(w); save(); updateCount() }
  return `${stepper()}<h1 class="h">Los géneros para ${esc(st.place.m)}</h1>
    <p class="lead small">Ya marcamos los que más gustan allá. Toque un género para quitarlo o agregarlo.</p>
    <ul class="genres">${(ps => [...ps, ...byWeight(w).filter(g => !ps.includes(g))])(preselect(w)).map(g => { const on = st.sel.includes(g); return `<li><button class="genre ${on ? 'on' : ''}" data-g="${g}" aria-pressed="${on}">
      ${faces(inGenre(g), 3)}<span class="gtxt"><b>${G[g].n}</b><span>${w[g] >= 80 && on ? 'Favorito allá' : G[g].d}</span></span><span class="tick">${on ? I.check : ''}</span></button></li>` }).join('')}</ul>
    <div class="sticky"><button class="btn primary" data-finish="1" ${st.sel.length ? '' : 'disabled'}>${st.sel.length ? `Ver mi lista · ${st.sel.length} ${st.sel.length === 1 ? 'género' : 'géneros'}` : 'Escoja al menos un género'}</button></div>`
}

function vArtists() {
  return `<h1 class="h xl">¿A quiénes tenemos?</h1>
  <p class="lead small">Escoja un género y conozca a nuestros artistas.</p>
  <ul class="glist">${GENRES.map(g => { const l = inGenre(g); return `<li><a class="gcard" href="#/artistas/${g}">
    ${faces(l, 4)}<span class="gtxt"><b>${G[g].n}</b><span>${l.length} artistas</span></span>${I.chev}</a></li>` }).join('')}</ul>`
}
function vGenre(g) {
  const l = inGenre(g)
  return `<p class="eyebrow">${l.length} artistas</p><h1 class="h xl">${G[g].n}</h1><p class="lead small">${G[g].d}</p>
  <button class="btn primary slim" data-playgenre="${g}">${I.play}Escuchar ${G[g].n.toLowerCase()}</button>
  <ul class="agrid">${l.map(a => `<li><a class="acard" href="#/artista/${a.s}">${pic(a.s)}<span><b>${esc(a.n)}</b><small>${esc(a.songs[0].t)}</small></span></a></li>`).join('')}</ul>`
}
function vArtist(s) {
  const a = BY[s]; if (!a) return vArtists()
  return `<section class="artist">
    <figure class="ahero"><img src="${photo(a.s)}" alt="Foto de ${esc(a.n)}"><figcaption><p class="eyebrow">${a.g.map(g => G[g].n).join(' · ')}</p><h1>${esc(a.n)}</h1></figcaption></figure>
    <button class="btn primary slim" data-play="${a.s}:0" data-q="artist">${I.play}<span class="lg">Escuchar a ${esc(a.n)}</span><span class="sm">Escuchar</span></button>
    <a class="btn ghost slim" href="${waArtist(a)}" target="_blank" rel="noopener">${I.wa}${LEGADO.has(a.s) ? 'Cotizar su música en vivo' : 'Cotizar a ' + esc(a.n)}</a>
    <h2 class="sub">Sus canciones más conocidas</h2>
    <ul class="songs">${a.songs.map((x, i) => songRow(SONGS[`${a.s}:${i}`], { q: 'artist', noArtist: true })).join('')}</ul>
    <h2 class="sub">Más artistas de ${G[a.g[0]].n.toLowerCase()}</h2>
    <ul class="rail">${inGenre(a.g[0]).filter(x => x !== a).map(x => `<li><a href="#/artista/${x.s}"><img src="${photo(x.s, 1)}" alt="" loading="lazy"><span>${esc(x.n)}</span></a></li>`).join('')}</ul>
  </section>`
}
const RYS_WA = '' // número de WhatsApp de RYS, ej: 573001234567
function waLink(ms) {
  const lines = ms.flatMap(m => [`*${m.n}*`, ...m.items.map(x => `• ${x.t} – ${x.a.n}`)])
  const txt = `Hola RYS, quiero cotizar ${st.type ? 'un ' + TYPES[st.type][0].toLowerCase() : 'un evento'}${st.place ? ' en ' + st.place.m + ' (' + st.place.d + ')' : ''}.\n\nEsta es la música que me gustaría:\n${lines.join('\n')}`
  return `https://wa.me/${RYS_WA}?text=${encodeURIComponent(txt)}`
}
function waArtist(a) {
  const txt = `Hola RYS, quiero cotizar ${LEGADO.has(a.s) ? 'una orquesta con la música de ' : 'a '}${a.n} para ${st.type ? 'un ' + TYPES[st.type][0].toLowerCase() : 'un evento'}${st.place ? ' en ' + st.place.m : ''}.`
  return `https://wa.me/${RYS_WA}?text=${encodeURIComponent(txt)}`
}
function vList() {
  const ms = eventList(), n = ms.reduce((s, m) => s + m.items.length, 0)
  if (!n) return `<h1 class="h xl">Mi lista</h1><div class="empty"><svg class="note" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/></svg><p>Su lista está esperando. En tres pasos le armamos la música de su fiesta.</p>
    <a class="btn primary" href="#/evento">Armar la música de mi evento</a><a class="btn ghost" href="#/artistas">Escoger por artista</a></div>`
  return `<p class="eyebrow">${st.place ? esc(st.place.m) : 'Su evento'}${st.type ? ' · ' + TYPES[st.type][0] : ''}</p>
  <h1 class="h xl">Mi lista</h1>
  <p class="saved">${I.check}Queda guardada en este teléfono</p>
  <p class="lead small">${n} canciones escogidas${st.type ? ' para su ' + TYPES[st.type][0].toLowerCase() : ''}. Toque una para escucharla.</p>
  <button class="btn primary slim" data-playall="1">${I.play}Escuchar todo</button>
  ${ms.map(m => `<h2 class="sub">${m.n}<small>${m.d}</small></h2><ul class="songs">${m.items.map(x => songRow(x, { rm: 1 })).join('')}</ul>`).join('')}
  <div class="endnote">
    <a class="btn wa" href="${waLink(ms)}" target="_blank" rel="noopener">${I.wa}Cotizar por WhatsApp</a>
    <button class="btn ghost" data-edit="1">Cambiar géneros</button>
  </div>`
}

/* ---------- router ---------- */
let route = ''
function render(keepScroll) {
  const h = location.hash.replace(/^#\/?/, '')
  const [p, a] = h.split('/')
  if (p === 'evento') { st.step = Math.min(+(a || 0) || 0, st.place ? (st.type ? 2 : 1) : 0); if (+(a || 0) !== st.step) history.replaceState(null, '', '#/evento/' + st.step) }
  if ((p === 'artista' && !BY[a]) || ((p === 'artistas' || p === 'g') && a && !G[a])) { history.replaceState(null, '', '#/'); return render() }
  const tab = p === 'lista' ? 'lista' : p === 'evento' ? 'evento' : 'home'
  document.querySelectorAll('#tabs a').forEach(x => x.toggleAttribute('aria-current', x.dataset.tab === tab))
  const html = p === 'evento' ? vEvent() : p === 'artista' ? vArtist(a) : p === 'lista' ? vList() : vCatalog(p === 'g' || p === 'artistas' ? a : null)
  app.innerHTML = `<div class="view ${p || 'home'} ${h !== route ? 'enter' : ''}">${html}</div>`
  const sub = p === 'artista' || (p === 'evento' && st.step > 0)
  const isNew = h !== route
  $('back').hidden = !sub
  document.body.dataset.page = p || 'home'
  if (isNew) {
    if (!keepScroll) window.scrollTo(0, 0); route = h
    const h1 = app.querySelector('h1'); if (h1) { h1.tabIndex = -1; if (navs > 0) h1.focus({ preventScroll: true }); document.title = h1.textContent.replace(/\s+/g, ' ').trim() + ' · RYS Eventos' } ; centerChip()
  }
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
  if (location.hash.startsWith('#/evento') && st.step > 0) { goStep(st.step - 1); return }
  location.hash = location.hash.startsWith('#/artista/') ? '#/g/' + (BY[location.hash.split('/')[2]]?.g[0] || '') : '#/'
}

/* ---------- player ---------- */
const audio = $('audio')
const player = { queue: [], idx: 0, cur: null }
function setPP(playing) {
  $('pp').innerHTML = playing ? I.pause : I.play; $('miniPP').innerHTML = playing ? I.pause : I.play
  $('pp').setAttribute('aria-label', playing ? 'Pausar' : 'Reproducir'); $('miniPP').setAttribute('aria-label', playing ? 'Pausar' : 'Reproducir')
  document.body.classList.toggle('is-playing', playing)
}
function load(x) {
  player.cur = x
  audio.src = AU + x.p
  audio.play().catch(() => setPP(false))
  $('miniCover').src = photo(x.a.s, 1); $('miniT').textContent = x.t; $('miniA').textContent = x.a.n
  $('npPhoto').src = photo(x.a.s); $('npCover').src = cover(x.c, 400)
  $('npBg').style.backgroundImage = `url(${cover(x.c, 300)})`
  $('npT').textContent = x.t; $('npA').textContent = x.a.n; $('npA').href = `#/artista/${x.a.s}`
  $('npY').textContent = ''
  $('npQ').textContent = player.queue.length > 1 ? `Canción ${player.idx + 1} de ${player.queue.length}` : 'Reproduciendo'
  syncAdd()
  $('mini').hidden = false; document.body.classList.add('has-mini')
  document.querySelectorAll('[data-row]').forEach(r => r.classList.toggle('now', r.dataset.row === x.key))
  if ('mediaSession' in navigator) {
    navigator.mediaSession.metadata = new MediaMetadata({ title: x.t, artist: x.a.n, album: 'RYS Eventos', artwork: [{ src: cover(x.c, 600), sizes: '600x600', type: 'image/jpeg' }] })
  }
}
function syncAdd() { if (!player.cur) return; const on = inList(player.cur.key); $('npAdd').innerHTML = (on ? I.minus + 'Quitar de mi lista' : I.plus + 'Agregar a mi lista'); $('npAdd').classList.toggle('on', on) }
function play(queue, idx, src) { player.queue = queue; player.idx = idx; player.src = src; player.done = false; load(queue[idx]) }
function step(d) { if (!player.queue.length) return; player.idx = (player.idx + d + player.queue.length) % player.queue.length; load(player.queue[player.idx]) }
function toggle() { if (!player.cur) return; if (player.done) { player.done = false; return play(player.queue, 0, player.src) } audio.paused ? audio.play() : audio.pause() }
audio.addEventListener('play', () => setPP(true))
;['waiting', 'loadstart'].forEach(ev => audio.addEventListener(ev, () => document.body.classList.add('buffering')))
;['playing', 'pause', 'error'].forEach(ev => audio.addEventListener(ev, () => document.body.classList.remove('buffering')))
audio.addEventListener('pause', () => setPP(false))
audio.addEventListener('ended', () => {
  if (player.idx < player.queue.length - 1) return step(1)
  setPP(false); player.done = true
  if (player.queue.length > 1) { $('npQ').textContent = 'Terminó la lista'; toast('Terminó la lista. Toque ▶ para oírla de nuevo.') }
})
let fails = 0
audio.addEventListener('playing', () => { fails = 0 })
audio.addEventListener('error', () => {
  if (!player.cur || !audio.src) return
  fails++
  if (player.queue.length < 2) { toast('Esta canción no está disponible'); return }
  if (fails >= 2) { toast('No pudimos cargar la música. Revise su conexión.'); fails = 0; return }
  toast('Esta canción no cargó. Pasamos a la siguiente.'); setTimeout(() => step(1), 1200)
})
audio.addEventListener('timeupdate', () => {
  const d = audio.duration || 30, p = Math.min(100, audio.currentTime / d * 100)
  $('miniProg').style.width = p + '%'; $('npProg').style.width = p + '%'
  $('npCur').textContent = fmt(audio.currentTime); $('npDur').textContent = '−' + fmt(Math.max(0, d - audio.currentTime))
  const sk = $('seek'); sk.max = d; if (!seeking) sk.value = audio.currentTime; sk.setAttribute('aria-valuetext', `${fmt(audio.currentTime)} de ${fmt(d)}`)
  if ('mediaSession' in navigator && navigator.mediaSession.setPositionState && audio.duration) try { navigator.mediaSession.setPositionState({ duration: audio.duration, position: audio.currentTime, playbackRate: 1 }) } catch { }
})
$('pp').onclick = toggle; $('miniPP').onclick = toggle
$('prev').onclick = () => audio.currentTime > 3 ? (audio.currentTime = 0) : step(-1)
$('next').onclick = () => step(1)
$('npAdd').onclick = () => { toggleSong(player.cur.key); syncAdd(); render(true) }
let opener = null
const bg = () => [document.querySelector('.shell'), $('tabs'), $('mini')]
function openNP() {
  opener = document.activeElement; $('np').hidden = false; bg().forEach(e => e.inert = true)
  requestAnimationFrame(() => { $('np').classList.add('open'); $('pp').focus({ preventScroll: true }) }); document.body.classList.add('np-open')
}
function closeNP() {
  $('np').classList.remove('open'); document.body.classList.remove('np-open'); bg().forEach(e => e.inert = false)
  setTimeout(() => { $('np').hidden = true }, 320)
  if (opener && document.contains(opener)) opener.focus({ preventScroll: true }); else $('miniOpen').focus({ preventScroll: true })
}
let seeking = false
$('seek').addEventListener('input', e => { seeking = true; audio.currentTime = +e.target.value })
$('seek').addEventListener('change', () => { seeking = false })
let sy = null
$('np').addEventListener('touchstart', e => { sy = $('np').scrollTop <= 0 && !e.target.closest('input') ? e.touches[0].clientY : null }, { passive: true })
$('np').addEventListener('touchend', e => { if (sy !== null && e.changedTouches[0].clientY - sy > 110) closeNP(); sy = null })
$('miniOpen').onclick = openNP; $('npClose').onclick = closeNP
$('miniX').onclick = () => { audio.pause(); $('mini').hidden = true; document.body.classList.remove('has-mini') }
$('npA').onclick = () => closeNP()
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('np').hidden) closeNP() })
if ('mediaSession' in navigator) {
  navigator.mediaSession.setActionHandler('previoustrack', () => step(-1))
  navigator.mediaSession.setActionHandler('nexttrack', () => step(1))
  try { navigator.mediaSession.setActionHandler('play', () => audio.play()); navigator.mediaSession.setActionHandler('pause', () => audio.pause()); navigator.mediaSession.setActionHandler('seekto', e => { audio.currentTime = e.seekTime }) } catch { }
}

/* ---------- events ---------- */
function applySize() { document.documentElement.classList.toggle('big', st.big); $('size').setAttribute('aria-pressed', st.big) }
$('size').onclick = () => { st.big = !st.big; save(); applySize(); toast(st.big ? 'Letra más grande' : 'Letra normal') }
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.disabled || !app.contains(b)) return
  const d = b.dataset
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
  if (d.edit) { goStep(st.place && st.type ? 2 : 0); return }
  if (d.finish) { save(); updateCount(); location.hash = '#/lista'; return }
  if (d.toggle) { toggleSong(d.toggle); render(true); syncAdd(); return }
  if (d.playall) { const l = flatList(); if (l.length) { play(l, 0, 'list'); openNP() } return }
  if (d.playgenre) { const l = inGenre(d.playgenre).map(a => SONGS[`${a.s}:0`]); play(l, 0); openNP(); return }
  if (d.play) {
    const x = SONGS[d.play]
    if (isNow(d.play)) { toggle(); return }
    const q = d.q === 'artist' ? x.a.songs.map((_, i) => SONGS[`${x.a.s}:${i}`]) : d.q === 'genre' ? inGenre(st.genre).map(a => SONGS[`${a.s}:0`]) : flatList()
    const i = Math.max(0, q.findIndex(y => y.key === d.play)); play(q, i, d.q === 'list' ? 'list' : d.q); return
  }
})
let heroI = 0
const pick6 = ['karol-g', 'jessi-uribe', 'alejandro-fernandez', 'oscar-d-leon', 'pipe-bueno', 'feid'].map(s => BY[s].n)
const calm = matchMedia('(prefers-reduced-motion: reduce)')
setInterval(() => {
  const imgs = document.querySelectorAll('.mosaic img'); if (!imgs.length || document.hidden || calm.matches || !$('np').hidden) return
  const nx = imgs[(heroI + 1) % imgs.length], after = imgs[(heroI + 2) % imgs.length]
  if (after.dataset.src) { after.src = after.dataset.src; delete after.dataset.src }
  if (nx.dataset.src) { nx.src = nx.dataset.src; delete nx.dataset.src; return }
  imgs[heroI % imgs.length].classList.remove('on'); heroI++; nx.classList.add('on'); const fc = document.querySelector('.mosaic figcaption'); if (fc) fc.textContent = pick6[heroI % imgs.length]
}, 5000)
applySize(); setPP(false); updateCount(); render()
