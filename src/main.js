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
  BY[a.s] = a; a.f = fold(a.n)
  a.songs.forEach((x, i) => { SONGS[`${a.s}:${i}`] = { ...x, key: `${a.s}:${i}`, a } })
})
const inGenre = g => ARTISTS.filter(a => a.g.includes(g))
const GENRES = Object.keys(G).filter(g => inGenre(g).length)
const GORDER = GENRES
const ALL = []
Object.entries(MUNIS).forEach(([d, l]) => [...new Set(l.split('|'))].forEach(m => ALL.push({ m, d, f: fold(m) })))

const st = {
  place: store.get('place', null), type: store.get('type', null), sel: store.get('sel', null),
  arts: store.get('arts', []), step: 0, big: store.get('big', false), genre: store.get('genre', null), q: ''
}
if (st.type && !TYPES[st.type]) { st.type = null; st.sel = null }
st.arts = st.arts.filter(s => BY[s])
const save = () => { ['place', 'type', 'sel', 'arts', 'big', 'genre'].forEach(k => store.set(k, st[k])) }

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
  } else { st.arts.push(s); if (!quiet) toast(`${BY[s].n} está en su lista`) }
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
function updateCount() { const n = st.arts.length, c = $('count'); c.hidden = !n; c.textContent = n; $('countTxt').textContent = n ? `, ${n} artistas` : '' }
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
function rcard(a, i) {
  const x = SONGS[`${a.s}:0`], now = isNow(x.key)
  return `<li class="rcard ${now ? 'now' : ''}" data-row="${x.key}">
    <a class="rphoto" href="#/artista/${a.s}" aria-label="Ver a ${esc(a.n)}"><img src="${photo(a.s)}" alt="" ${i > 1 ? 'loading="lazy"' : ''} class="fade" onload="this.classList.add('ld')"></a>
    <span class="rtag">${esc(G[a.g[0]].n)}</span>
    <div class="rinfo">
      <h3><a href="#/artista/${a.s}">${esc(a.n)}</a></h3>
      <p class="rsong"><small>La canción que lo identifica</small><b>${esc(x.t)}</b></p>
    </div>
    <button class="rplay" data-play="${x.key}" data-q="genre" aria-label="Escuchar ${esc(x.t)} de ${esc(a.n)}"><span class="pi">${I.play}</span><span class="pa">${I.pause}</span>${eq}</button>
  </li>`
}
function catHits() {
  const q = fold(st.q.trim())
  return q ? ARTISTS.filter(a => a.f.includes(q) || a.songs.some(x => fold(x.t).includes(q))) : null
}
function vRoster() {
  const hits = catHits(), g = st.genre, l = hits || inGenre(g)
  if (hits && !hits.length) return `<div class="gtitle"><h2>Sin resultados</h2></div><p class="lead small">No encontramos a "${esc(st.q)}". Pruebe con otro nombre o escoja un género.</p>`
  return `<div class="gtitle"><h2>${hits ? 'Resultados' : G[g].n}</h2><span>${l.length} ${l.length === 1 ? 'artista' : 'artistas'}</span></div>
    ${hits ? '' : `<p class="gdesc">${esc(G[g].d)}</p>`}
    <ul class="roster ${hits ? 'mixed' : ''}">${l.map(rcard).join('')}</ul>`
}
function vCatalog(g) {
  g = G[g] ? g : (G[st.genre] ? st.genre : GORDER[0]); st.genre = g; save()
  return `<section class="catalog">
    <header class="cat-head">
      <p class="eyebrow gold-text">Artistas en eventos RYS</p>
      <h1 class="h xl">¿A quién tenemos?</h1>
      <p class="lead small">Los artistas que RYS ha llevado a las fiestas de Antioquia. Toque <span class="inline-play">${I.play}</span> y escuche la canción que identifica a cada uno.</p>
      <div class="search glass">${I.search}<input id="aq" type="search" autocomplete="off" enterkeyhint="search" placeholder="Buscar artista o canción" aria-label="Buscar artista o canción" value="${esc(st.q)}"></div>
    </header>
    <nav class="gbar" aria-label="Géneros"><div class="gchips">${GORDER.map(x => `<a href="#/g/${x}" class="gchip ${x === g && !st.q ? 'on' : ''}" ${x === g && !st.q ? 'aria-current="true"' : ''}><b>${G[x].n}</b><small>${inGenre(x).length}</small></a>`).join('')}</div></nav>
    <div id="roster">${vRoster()}</div>
    <a class="btn ghost" href="#/evento">Armar la música de un evento</a>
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
    const pr = profile(st.place)
    return `${stepper()}<div class="placecard glass">${I.pin}<div><b>${esc(st.place.m)}</b><span>${esc(st.place.d)}</span></div><button class="link" data-step="0">Cambiar</button></div>
    <h1 class="h">¿Qué van a celebrar?</h1>
    <div class="options">${Object.entries(TYPES).map(([k, [n]]) => `<button class="option ${st.type === k ? 'on' : ''}" data-type="${k}"><b>${n}</b>${I.chev}</button>`).join('')}</div>
    <p class="insight">${esc(pr.text)}</p>`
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
    <p class="lead small">Toque un artista para oír sus 3 canciones más conocidas. Marque <b>Lo quiero</b> en los que le gustaría cotizar.</p>
    ${gs.map(g => `<h2 class="sub">${G[g].n}<small>${G[g].d}</small></h2>
    <ul class="alist">${inGenre(g).map(a => `<li class="aitem ${hasArt(a.s) ? 'on' : ''}">
      <details>
        <summary><img src="${photo(a.s, 1)}" alt="" loading="lazy"><span class="atxt"><b>${esc(a.n)}</b><span>${esc(a.songs[0].t)}</span><em class="open">Ver canciones<i class="chev" aria-hidden="true">${I.chev}</i></em></span></summary>
        <p class="adesc">${esc(a.d)}</p>
        <ol class="songs top3">${a.songs.map((_, i) => songRow(SONGS[`${a.s}:${i}`], i + 1)).join('')}</ol>
        <a class="more" href="#/artista/${a.s}">Ver a ${esc(a.n)}${I.chev}</a>
      </details>
      ${wantBtn(a, 'sm')}
    </li>`).join('')}</ul>`).join('')}
    <div class="sticky"><button class="btn primary" data-finish="1" ${n ? '' : 'disabled'}>${n ? `Ver mi lista · ${n} ${n === 1 ? 'artista' : 'artistas'}` : 'Marque al menos un artista'}</button></div>`
}

function vArtist(s) {
  const a = BY[s]; if (!a) return vCatalog()
  return `<section class="artist">
    <figure class="ahero"><img src="${photo(a.s)}" alt="Foto de ${esc(a.n)}"><figcaption><p class="eyebrow">${a.g.map(g => G[g].n).join(' · ')}</p><h1>${esc(a.n)}</h1></figcaption></figure>
    <div class="aside">
      <p class="adesc big">${esc(a.d)}</p>
      <div class="acts">
        <button class="btn primary slim" data-play="${a.s}:0" data-q="${a.s}">${I.play}<span>Escuchar</span></button>
        ${wantBtn(a, 'btn ghost slim')}
      </div>
      <a class="btn wa-line slim" href="${waArtist(a)}" target="_blank" rel="noopener">${I.wa}Cotizar a ${esc(a.n)} por WhatsApp</a>
      <h2 class="sub">Sus 3 canciones más conocidas</h2>
      <ol class="songs top3">${a.songs.map((_, i) => songRow(SONGS[`${a.s}:${i}`], i + 1)).join('')}</ol>
    </div>
    <div class="more-arts">
      <h2 class="sub">Más artistas de ${G[a.g[0]].n.toLowerCase()}</h2>
      <ul class="rail">${inGenre(a.g[0]).filter(x => x !== a).map(x => `<li><a href="#/artista/${x.s}"><img src="${photo(x.s, 1)}" alt="" loading="lazy"><span>${esc(x.n)}</span></a></li>`).join('')}</ul>
    </div>
  </section>`
}
const RYS_WA = '573117410242' // WhatsApp público de Grupo RYS (Facebook)
const evTxt = () => `${st.type ? TYPES[st.type][0].toLowerCase() : 'un evento'}${st.place ? ' en ' + st.place.m + ' (' + st.place.d + ')' : ''}`
function waLink() {
  const txt = `Hola RYS, quiero cotizar artistas para ${evTxt()}.\n\nMe gustaría:\n${picked().map(a => `• ${a.n} (${G[a.g[0]].n})`).join('\n')}`
  return `https://wa.me/${RYS_WA}?text=${encodeURIComponent(txt)}`
}
const waArtist = a => `https://wa.me/${RYS_WA}?text=${encodeURIComponent(`Hola RYS, quiero cotizar a ${a.n} para ${evTxt()}.`)}`
function vList() {
  const l = picked()
  if (!l.length) return `<h1 class="h xl">Mi lista</h1><div class="empty glass"><svg class="note" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/></svg><p>Aquí quedan los artistas que quiera cotizar. Márquelos con <b>Lo quiero</b>.</p>
    <a class="btn primary" href="#/evento">Armar mi evento</a><a class="btn ghost" href="#/">Ver los artistas</a></div>`
  return `<p class="eyebrow">${st.place ? esc(st.place.m) : 'Su evento'}${st.type ? ' · ' + TYPES[st.type][0] : ''}</p>
  <h1 class="h xl">Mi lista</h1>
  <p class="saved">${I.check}Queda guardada en este dispositivo</p>
  <p class="lead small">${l.length} ${l.length === 1 ? 'artista escogido' : 'artistas escogidos'}. Toque una canción para escucharla.</p>
  <button class="btn primary slim" data-playall="1">${I.play}Escuchar todo</button>
  <ul class="plist">${l.map(a => `<li class="pcard glass">
    <a class="phead" href="#/artista/${a.s}"><img src="${photo(a.s, 1)}" alt=""><span><b>${esc(a.n)}</b><small>${esc(G[a.g[0]].n)}</small></span></a>
    <button class="rm" data-want="${a.s}" aria-label="Quitar a ${esc(a.n)}">${I.x}</button>
    <ol class="songs top3">${a.songs.map((_, i) => songRow(SONGS[`${a.s}:${i}`], i + 1)).join('')}</ol>
  </li>`).join('')}</ul>
  <div class="endnote">
    <a class="btn wa" href="${waLink()}" target="_blank" rel="noopener">${I.wa}Cotizar por WhatsApp</a>
    <button class="btn ghost" data-edit="1">Agregar más artistas</button>
  </div>`
}

/* ---------- router ---------- */
let route = ''
function render(keepScroll) {
  const h = location.hash.replace(/^#\/?/, '')
  const [p, a] = h.split('/')
  if (p === 'evento') { st.step = Math.min(+(a || 0) || 0, st.place ? (st.type ? (st.sel && st.sel.length ? 3 : 2) : 1) : 0); if (+(a || 0) !== st.step) history.replaceState(null, '', '#/evento/' + st.step) }
  if ((p === 'artista' && !BY[a]) || ((p === 'artistas' || p === 'g') && a && !G[a])) { history.replaceState(null, '', '#/'); return render() }
  const tab = p === 'lista' ? 'lista' : p === 'evento' ? 'evento' : 'home'
  document.querySelectorAll('#tabs a').forEach(x => x.toggleAttribute('aria-current', x.dataset.tab === tab))
  if (p === 'g' && a) st.q = ''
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
  const aq = $('aq'); if (aq) aq.addEventListener('input', () => { st.q = aq.value; $('roster').innerHTML = vRoster(); document.querySelectorAll('.gchip').forEach(c => { const on = !st.q && c.getAttribute('href') === '#/g/' + st.genre; c.classList.toggle('on', on); c.toggleAttribute('aria-current', on) }) })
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
function syncAdd() { if (!player.cur) return; const a = player.cur.a, on = hasArt(a.s); $('npAdd').innerHTML = (on ? I.check + a.n + ' está en mi lista' : I.plus + 'Quiero a ' + a.n); $('npAdd').classList.toggle('on', on) }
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
$('npAdd').onclick = () => { toggleArt(player.cur.a.s); syncAdd(); render(true) }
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
  if (d.edit) { goStep(st.place && st.type ? 3 : 0); return }
  if (d.finish) { save(); updateCount(); location.hash = '#/lista'; return }
  if (d.want) { toggleArt(d.want); render(true); syncAdd(); return }
  if (d.playall) { const l = listSongs(); if (l.length) { play(l, 0, 'list'); openNP() } return }
  if (d.play) {
    const x = SONGS[d.play]
    if (isNow(d.play)) { toggle(); return }
    const q = d.q === 'genre' ? (catHits() || inGenre(st.genre)).map(a => SONGS[`${a.s}:0`]) : BY[d.q] ? BY[d.q].songs.map((_, i) => SONGS[`${d.q}:${i}`]) : listSongs()
    const i = Math.max(0, q.findIndex(y => y.key === d.play)); play(q, i, d.q); return
  }
})
applySize(); setPP(false); updateCount(); render()
