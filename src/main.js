import './style.css'
import { MUNIS, G, A, P, D2P, OV, ODEPT, SPECIAL, TYPES } from './data.js'

const $ = id => document.getElementById(id)
const app = $('app')
const fold = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const slug = s => fold(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const BASE = import.meta.env.BASE_URL

const ALL = []
Object.entries(MUNIS).forEach(([d, l]) => l.split('|').forEach(m => ALL.push({ m, d, f: fold(m) })))
const SONGS = []
A.forEach(([g, artist, songs]) => songs.forEach(([t, id, s], i) => SONGS.push({ g, artist, t, id, s, i })))

const TYPE_ICON = { pueblo: '✦', boda: '♡', cumple: '✧', empresa: '◆' }
const STEPS = ['Lugar', 'Evento', 'Modo', 'Música', 'Lista']
const st = { step: 0, place: null, prof: null, type: null, mode: null, sel: null, genre: null, mine: [] }

function profile(p) {
  let key = D2P[p.d] || 'antioquia'
  for (const k in OV) if (ODEPT[k].includes(p.d) && OV[k].split(' ').length && OV[k].includes(p.m)) key = k
  const w = { ...P[key][1] }
  const sp = SPECIAL[p.m]
  if (sp && !(p.m === 'Caldas')) Object.assign(w, sp[1])
  return { w, text: sp ? sp[0] : P[key][0] }
}
function weights() {
  const w = { ...st.prof.w }, t = st.type ? TYPES[st.type][1] : {}
  for (const g in G) w[g] = Math.max(0, Math.min(100, (w[g] || 15) + (t[g] || 0)))
  return w
}
const byWeight = w => Object.keys(G).sort((a, b) => w[b] - w[a])
const initials = n => n.split(' ').filter(p => p.length > 2 && !/^(los|las|del|sus)$/i.test(p)).slice(0, 2).map(p => p[0]).join('')
const ava = (name, cls = '') => `<div class="ava ${cls}" aria-hidden="true">${esc(initials(name))}<img src="${BASE}fotos/${slug(name)}.jpg" alt="" loading="lazy" onerror="this.remove()"></div>`

/* ---------- steps ---------- */
function nav() {
  const max = st.mode === 'manual' ? 4 : 4
  $('steps').innerHTML = STEPS.slice(0, max + 1).map((s, i) =>
    `<div class="dot ${i <= st.step ? 'on' : ''}"><i></i>${s}</div>`).join('')
}
function go(n) { st.step = n; render(); window.scrollTo({ top: 0, behavior: 'smooth' }) }
const back = n => `<button class="btn" data-go="${n}">← Atrás</button>`
const placeLine = () => `<div class="place"><span class="town">${esc(st.place.m)}</span><span style="color:var(--mute)">${esc(st.place.d)}</span><button class="change" data-go="0">Cambiar</button></div>`

function vPlace() {
  return `<h1>¿Dónde es el evento?</h1>
  <p class="lead">Escriba el municipio.</p>
  <div class="search">
    <input id="q" type="text" autocomplete="off" placeholder="Ej: Rionegro" aria-label="Municipio">
    <ul class="res" id="res" aria-live="polite"></ul>
  </div>
  <div class="quick">${[['Medellín', 'Antioquia'], ['Rionegro', 'Antioquia'], ['Cali', 'Valle del Cauca'], ['Barranquilla', 'Atlántico'], ['Valledupar', 'Cesar'], ['Bogotá', 'Bogotá D.C.']]
    .map(([m, d]) => `<button data-m="${m}" data-d="${d}">${m}</button>`).join('')}</div>`
}
function vType() {
  return `${placeLine()}<h1>¿Qué celebran?</h1><p class="lead">${esc(st.prof.text)}</p>
  <div class="cards">${Object.entries(TYPES).map(([k, [n]]) =>
    `<button class="card big" data-type="${k}"><span class="ic">${TYPE_ICON[k]}</span><b>${n}</b></button>`).join('')}</div>
  <div class="bar">${back(0)}</div>`
}
function vMode() {
  return `${placeLine()}<h1>¿Cómo la armamos?</h1><p class="lead">Elija una opción.</p>
  <div class="cards">
    <button class="card big" data-mode="auto"><span class="ic">✦</span><b>Lista automática</b><span>Según los gustos del municipio</span></button>
    <button class="card big" data-mode="manual"><span class="ic">♪</span><b>Yo escojo</b><span>Por género y artista</span></button>
  </div><div class="bar">${back(1)}</div>`
}
function vGenresAuto() {
  const w = weights()
  if (!st.sel) st.sel = byWeight(w).slice(0, 5)
  return `${placeLine()}<h1>Los géneros</h1><p class="lead">Ya marcamos los que más gustan aquí.</p>
  <div class="chips">${byWeight(w).map(g => { const on = st.sel.includes(g); return `<button class="chip" data-g="${g}" aria-pressed="${on}"><i>${on ? '✓' : '+'}</i>${G[g].n}</button>` }).join('')}</div>
  <div class="bar">${back(2)}<button class="btn gold" data-go="4" ${st.sel.length ? '' : 'disabled'}>Ver mi lista →</button></div>`
}
function vGenresManual() {
  const w = weights()
  if (st.genre) {
    const arts = A.filter(a => a[0] === st.genre)
    return `${placeLine()}<h1>${G[st.genre].n}</h1><p class="lead">Toque ▶ para escuchar.</p>
    <div class="artists">${arts.map(([, name, songs]) => `<div class="artist">${ava(name, 'xl')}<h3>${esc(name)}</h3>
      ${songs.map(([t, id]) => { const on = st.mine.includes(id); return `<div class="hit">${esc(t)}</div><div class="row"><button class="playb" data-play="${id}" data-q="genre" aria-label="Escuchar ${esc(t)}">▶</button><button class="small ${on ? 'on' : ''}" data-add="${id}">${on ? '✓ En mi lista' : '+ Agregar'}</button></div>` }).join('')}
    </div>`).join('')}</div>
    <div class="bar"><button class="btn" data-genre="">← Géneros</button>${st.mine.length ? `<button class="btn gold" data-go="4">Mi lista (${st.mine.length}) →</button>` : ''}</div>`
  }
  return `${placeLine()}<h1>Escoja un género</h1><p class="lead">Primero, los favoritos de ${esc(st.place.m)}.</p>
  <div class="cards">${byWeight(w).map(g => `<button class="card" data-genre="${g}">${w[g] >= 75 ? '<span class="hot">Favorito aquí</span>' : ''}<b>${G[g].n}</b><span>${G[g].d}</span></button>`).join('')}</div>
  <div class="bar">${back(2)}${st.mine.length ? `<button class="btn gold" data-go="4">Mi lista (${st.mine.length}) →</button>` : ''}</div>`
}
function autoPicks() {
  const w = weights(), picks = []
  ;[...st.sel].sort((a, b) => w[b] - w[a]).forEach(g => {
    const n = w[g] >= 85 ? 4 : w[g] >= 65 ? 3 : 2
    SONGS.filter(x => x.g === g && x.i === 0).slice(0, n).forEach(x => picks.push(x))
  })
  return [1, 2, 3].flatMap(e => picks.filter(x => G[x.g].e === e))
}
function songRow(x, extra = '') {
  return `<div class="song ${player.cur && player.cur.id === x.id ? 'now' : ''}" data-row="${x.id}">${ava(x.artist)}
    <div><div class="t">${esc(x.t)}</div><div class="a">${esc(x.artist)} · ${G[x.g].n}</div></div>
    <div class="acts">${extra}<button class="playb" data-play="${x.id}" data-q="list" aria-label="Escuchar ${esc(x.t)}">▶</button></div></div>`
}
function currentList() {
  return st.mode === 'auto' ? autoPicks() : st.mine.map(id => SONGS.find(x => x.id === id))
}
function vList() {
  const l = currentList(), mins = Math.round(l.length * 3.8)
  let body = ''
  if (st.mode === 'auto') {
    [['Llegada', 1], ['Ambiente', 2], ['Hora loca', 3]].forEach(([n, e]) => {
      const part = l.filter(x => G[x.g].e === e)
      if (part.length) body += `<div class="moment">${n}</div>` + part.map(x => songRow(x)).join('')
    })
  } else body = l.map(x => songRow(x, `<button class="small" data-del="${x.id}">Quitar</button>`)).join('')
  return `${placeLine()}<h1>Su música</h1><p class="lead">${TYPES[st.type][0]} · ${l.length} canciones · ${mins >= 60 ? Math.floor(mins / 60) + ' h ' : ''}${mins % 60} min</p>
  <div class="list"><div class="lhead"><h2>${esc(st.place.m)}</h2><button class="btn gold" data-playall="1" ${l.length ? '' : 'disabled'}>▶ Escuchar todo</button></div>
  ${body || '<div class="empty">Aún no hay canciones.</div>'}</div>
  <div class="bar">${back(3)}<button class="btn" data-go="0">Nuevo evento</button></div>`
}

function render() {
  nav()
  const v = [vPlace, vType, vMode, () => st.mode === 'auto' ? vGenresAuto() : vGenresManual(), vList][st.step]
  app.innerHTML = `<section class="view">${v()}</section>`
  if (st.step === 0) { const q = $('q'); q.addEventListener('input', search); q.addEventListener('keydown', e => { if (e.key === 'Enter') { const b = $('res').querySelector('button'); if (b) b.click() } }); q.focus() }
}
function search() {
  const q = fold($('q').value.trim()), r = $('res')
  if (q.length < 2) { r.innerHTML = ''; return }
  const hits = ALL.filter(x => x.f.startsWith(q)).concat(ALL.filter(x => !x.f.startsWith(q) && x.f.includes(q))).slice(0, 6)
  r.innerHTML = hits.length ? hits.map(x => `<li><button data-m="${esc(x.m)}" data-d="${esc(x.d)}">${esc(x.m)}<small>${esc(x.d)}</small></button></li>`).join('')
    : `<li style="color:var(--mute)">No encontrado. Revise la escritura.</li>`
}

/* ---------- player ---------- */
const player = { yt: null, ready: false, queue: [], idx: 0, cur: null, pending: null }
window.onYouTubeIframeAPIReady = () => {
  player.yt = new YT.Player('yt', {
    width: '100%', height: '100%',
    playerVars: { playsinline: 1, rel: 0, modestbranding: 1, autoplay: 1 },
    events: {
      onReady: () => { player.ready = true; if (player.pending) { load(player.pending); player.pending = null } },
      onStateChange: e => {
        $('pp').textContent = e.data === 1 ? '❚❚' : '▶'
        $('pp').setAttribute('aria-label', e.data === 1 ? 'Pausar' : 'Reproducir')
        if (e.data === 0) step(1)
      }
    }
  })
}
function loadApi() {
  if (window.YT || document.getElementById('ytapi')) return
  const s = document.createElement('script'); s.id = 'ytapi'; s.src = 'https://www.youtube.com/iframe_api'; document.head.appendChild(s)
}
function load(x) {
  player.cur = x
  $('nt').textContent = x.t; $('na').textContent = x.artist
  document.querySelectorAll('.song').forEach(r => r.classList.toggle('now', r.dataset.row === x.id))
  if (!player.ready) { player.pending = x; return }
  player.yt.loadVideoById({ videoId: x.id, startSeconds: x.s })
}
function play(queue, idx) {
  player.queue = queue; player.idx = idx
  $('player').hidden = false; document.body.classList.add('playing')
  loadApi(); load(queue[idx])
}
function step(d) {
  if (!player.queue.length) return
  player.idx = (player.idx + d + player.queue.length) % player.queue.length
  load(player.queue[player.idx])
}
$('prev').onclick = () => step(-1)
$('next').onclick = () => step(1)
$('pp').onclick = () => { if (!player.ready) return; player.yt.getPlayerState() === 1 ? player.yt.pauseVideo() : player.yt.playVideo() }
$('close').onclick = () => { if (player.ready) player.yt.stopVideo(); $('player').hidden = true; document.body.classList.remove('playing') }

/* ---------- events ---------- */
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.disabled) return
  const d = b.dataset
  if (d.size !== undefined) { document.documentElement.className = d.size; document.querySelectorAll('[data-size]').forEach(x => x.setAttribute('aria-pressed', x === b)); return }
  if (d.m) { st.place = { m: d.m, d: d.d }; st.prof = profile(st.place); st.sel = null; st.genre = null; st.mine = []; go(1); return }
  if (d.go) { go(+d.go); return }
  if (d.type) { st.type = d.type; st.sel = null; go(2); return }
  if (d.mode) { st.mode = d.mode; st.genre = null; go(3); return }
  if (d.g) { st.sel = st.sel.includes(d.g) ? st.sel.filter(x => x !== d.g) : [...st.sel, d.g]; render(); return }
  if (d.genre !== undefined) { st.genre = d.genre || null; render(); window.scrollTo({ top: 0, behavior: 'smooth' }); return }
  if (d.add) { st.mine = st.mine.includes(d.add) ? st.mine.filter(x => x !== d.add) : [...st.mine, d.add]; render(); return }
  if (d.del) { st.mine = st.mine.filter(x => x !== d.del); render(); return }
  if (d.playall) { const l = currentList(); if (l.length) play(l, 0); return }
  if (d.play) {
    const q = d.q === 'genre' ? SONGS.filter(x => x.g === st.genre) : currentList()
    const i = Math.max(0, q.findIndex(x => x.id === d.play)); play(q, i); return
  }
})
render()
