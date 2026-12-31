'use strict'
const $ = (s) => document.querySelector(s)
const text = (s, t) => {
  $(s).textContent = t
}
const svg = (body, view = '0 0 64 64') => '<svg aria-hidden="true" viewBox="' + view + '">' + body + '</svg>'
const icon = (name) =>
  svg(
    '<path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="' +
      {
        map: 'M3 5l6-3 6 3 6-3v17l-6 3-6-3-6 3zM9 2v17M15 5v17',
        daily: 'M4 5h16v16H4zM8 3v4m8-4v4M4 10h16M9 15l2 2 4-4',
        skins: 'M8 3L2 7l3 5 2-1v10h10V11l2 1 3-5-6-4a4 4 0 0 1-8 0Z',
        help: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM9 9a3 3 0 1 1 5 2l-2 2v1M12 17v.2',
        mute: 'M3 9h4l5-5v16l-5-5H3zM16 10l5 5m0-5-5 5',
        sound: 'M3 9h4l5-5v16l-5-5H3zM16 9q3 3 0 6M19 6q6 6 0 12',
        story: 'M12 6Q7 2 2 5v14q5-3 10 1 5-4 10-1V5q-5-3-10 1v14',
        undo: 'M3 9h12a6 6 0 0 1 0 12H9M9 3 3 9l6 6',
        restart: 'M4 11a8.5 8.5 0 1 1 2 7M4 4v7h7',
        hint: 'M9 17c0-4-4-4-4-9a7 7 0 1 1 14 0c0 5-4 5-4 9ZM10 21h4',
        play: 'M6 3v18l14-9z',
        pause: 'M8 5v14M16 5v14',
        lock: 'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3M12 14v3',
      }[name] +
      '"/>',
    '0 0 24 24',
  )
const repeat = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('')
const stars = (n) => '★'.repeat(n) + '☆'.repeat(3 - n)
const today = () => new Date().toISOString().slice(0, 10)
const dialog = $('dialog'),
  content = $('#content')
const tones = ['#ff9956', '#ff7047', '#46eac7', '#b495ff', '#ffdb62', '#586fa0', '#e9faff', '#ff79b4']
const unlock = [0, 3, 8, 15, 24, 36, 54, 75]
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const quiet = () => reduced.matches || data.still
const storageKey = Rules.id + '-v1'
let data = {
  stars: Array(30).fill(0),
  best: Array(30).fill(0),
  skin: 0,
  volume: false,
  still: false,
  slow: false,
  last: 0,
  day: '',
  daily: 0,
  record: 0,
}
let memoryOnly = false
try {
  const saved = JSON.parse(localStorage.getItem(storageKey))
  if (saved) {
    for (const k of ['stars', 'best'])
      if (Array.isArray(saved[k]))
        data[k] = data[k].map((_, i) => Math.min(k === 'stars' ? 3 : 1e6, Math.max(0, saved[k][i] | 0)))
    for (const k of ['volume', 'still', 'slow']) data[k] = saved[k] === true
    for (const k of ['skin', 'record', 'last', 'daily']) data[k] = Math.max(0, saved[k] | 0)
    if (typeof saved.day === 'string') data.day = saved.day
  }
} catch {
  memoryOnly = true
}
const persist = () => {
  try {
    localStorage.setItem(storageKey, JSON.stringify(data))
  } catch {
    memoryOnly = true
  }
}
const total = () => data.stars.reduce((s, n) => s + n, 0)
const frontier = () => (data.stars.indexOf(0) === -1 ? 29 : data.stars.indexOf(0))
if (!(total() >= unlock[data.skin])) data.skin = 0
let game,
  level,
  seed,
  mode,
  board,
  chapter,
  ended = false,
  ctx
function cue(type = 'move') {
  if (!data.volume || !window.AudioContext) return
  try {
    ctx ??= new AudioContext()
    if (ctx.state === 'suspended') ctx.resume().catch(() => {})
    const o = ctx.createOscillator(),
      gain = ctx.createGain(),
      t = ctx.currentTime
    const [a, b, d] = {
      move: [250, 155, 0.055],
      pick: [490, 1030, 0.11],
      win: [310, 1290, 0.24],
      miss: [205, 62, 0.17],
      jet: [80, 415, 0.15],
    }[type]
    o.type = type === 'miss' ? 'triangle' : 'sine'
    o.frequency.setValueAtTime(a, t)
    o.frequency.exponentialRampToValueAtTime(b, t + d)
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(0.072, t + 0.009)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + d)
    o.connect(gain)
    gain.connect(ctx.destination)
    o.start()
    o.stop(t + d)
  } catch {
    data.volume = false
    soundButton()
  }
}
function burst(x, y) {
  if (quiet()) return
  const layer = document.createElement('div')
  layer.className = 'fx'
  layer.setAttribute('aria-hidden', 'true')
  layer.innerHTML = repeat(
    14,
    (i) =>
      '<i style="left:' +
      x +
      '%;top:' +
      y +
      '%;--x:' +
      Math.round(Math.cos(i * 2.4) * (30 + i * 3)) +
      'px;--y:' +
      Math.round(Math.sin(i * 2.4) * (30 + i * 3) - 14) +
      'px"></i>',
  )
  $('#stage').append(layer)
  setTimeout(() => layer.remove(), 570)
}
function button(label, fn, primary = false) {
  const b = document.createElement('button')
  b.textContent = label
  b.onclick = fn
  if (primary) b.className = 'primary'
  return b
}
function row(...buttons) {
  const el = document.createElement('div')
  el.className = 'row'
  el.append(...buttons)
  content.append(el)
}
function actions(...items) {
  $('#actions').replaceChildren(
    ...items.map(([id, label, fn, primary]) => {
      const b = button(label, fn, primary)
      b.id = id
      b.innerHTML = icon(id) + '<span>' + label + '</span>'
      return b
    }),
  )
}
function stats(items, n, max, danger = false) {
  $('#readouts').innerHTML = items
    .map(
      ([name, value, cap]) =>
        '<div><span>' +
        name +
        '</span><strong>' +
        value +
        '</strong>' +
        (cap ? ' <small>/ ' + cap + '</small>' : '') +
        '</div>',
    )
    .join('')
  $('#meter').innerHTML = repeat(max, (i) => '<i class="' + (i < n ? 'full' : '') + '"></i>')
  $('#meter').classList.toggle('danger', danger)
}
function say(s) {
  text('#message', s)
}
function modal(title, html = '') {
  game.pause?.()
  text('#dialog-title', title)
  content.innerHTML = html
  if (!dialog.open) dialog.showModal()
  dialog.scrollTop = 0
  $('#close').focus({ preventScroll: true })
}
const hide = () => dialog.close()
function soundButton() {
  $('#sound').innerHTML = icon(data.volume ? 'sound' : 'mute')
  $('#sound').setAttribute('aria-pressed', String(data.volume))
}
function sound() {
  data.volume = !data.volume
  persist()
  soundButton()
  cue('pick')
}
function chapterText() {
  return (
    '<div class="kicker">' + Rules.chapters[chapter][0] + '</div><p>' + Rules.chapters[chapter][1] + '</p>'
  )
}
function help() {
  modal(
    'How to play',
    chapterText() +
      game.help +
      '<p>' +
      game.keys +
      '</p><p>Stars unlock skins. Progress stays in this browser.' +
      (memoryOnly ? ' Storage is blocked here. This session is temporary.' : '') +
      '</p>',
  )
  for (const [key, label] of [['still', 'Reduce motion'], ...(game.arcade ? [['slow', 'Slow aim']] : [])]) {
    const l = document.createElement('label'),
      input = document.createElement('input')
    input.type = 'checkbox'
    input.checked = data[key]
    input.onchange = () => {
      data[key] = input.checked
      document.body.classList.toggle('still', data.still)
      persist()
    }
    l.append(input, label)
    content.append(l)
  }
  row(button('Got it', hide, true), button('Levels', map))
}
function story() {
  modal(
    Rules.chapters[chapter][0],
    '<div class="kicker">Chapter ' +
      (chapter + 1) +
      ' · ' +
      Rules.title +
      '</div><p>' +
      Rules.chapters[chapter][1] +
      '</p><p>' +
      game.lore[chapter] +
      '</p>' +
      (data.stars[29] ? '<p>' + Rules.end + '</p>' : ''),
  )
  row(button('Play', hide, true), button('How to play', help))
}
function locker() {
  modal(
    'Skins',
    '<p>' + total() + ' of 90 stars collected. Pick a look for your next move.</p><div class="locker"></div>',
  )
  Rules.skins.forEach((s, i) => {
    const b = button(s, () => {
      data.skin = i
      persist()
      hide()
      game.repaint()
    })
    b.disabled = total() < unlock[i]
    if (data.skin === i) b.className = 'current'
    b.innerHTML =
      svg(game.actor(i)) +
      s +
      '<small>' +
      (b.disabled ? unlock[i] + ' ★ to unlock' : data.skin === i ? 'Equipped' : 'Equip') +
      '</small>'
    $('.locker').append(b)
  })
}
function map() {
  modal(
    'Choose a level',
    '<p>' + total() + ' / 90 stars · ' + data.stars.filter(Boolean).length + ' of 30 cleared</p>',
  )
  row(button('Daily', daily), button(game.arcade ? 'Endless' : 'Random', extra))
  Rules.chapters.forEach(([s], k) => {
    const h = document.createElement('h3')
    h.textContent = k + 1 + ' · ' + s
    const el = document.createElement('div')
    el.className = 'levels'
    for (let i = k * 6; i < k * 6 + 6; i++) {
      const b = button(String(i + 1), () => start(i))
      b.disabled = i > frontier()
      b.setAttribute(
        'aria-label',
        i + 1 + ' ' + Rules.names[i] + ', ' + data.stars[i] + ' stars' + (b.disabled ? ', locked' : ''),
      )
      b.innerHTML += b.disabled ? icon('lock') : '<span>' + stars(data.stars[i]) + '</span>'
      if (i === level && mode === 'story') b.className = 'current'
      el.append(b)
    }
    content.append(h, el)
  })
  if (data.stars[29])
    row(
      button('Read the ending', () => {
        modal('The last light', '<p>' + Rules.end + '</p>')
      }),
    )
}
function daily() {
  const date = today(),
    n = Number(date.replaceAll('-', ''))
  modal(
    'Daily challenge',
    '<p>' +
      date +
      ' · UTC</p><p>Everyone gets the same ' +
      game.daily +
      '. Replay as often as you like. Your campaign stays put.</p><p>Today’s best · ' +
      (data.day === date ? data.daily : 0) +
      '</p>',
  )
  row(
    button('Play daily', () => start((n * 13) % 30, 'daily', n), true),
    button('Campaign', map),
  )
}
function extra() {
  const n = Math.floor(Math.random() * 899999) + 100000
  start(game.arcade ? 0 : n % 30, game.arcade ? 'endless' : 'random', n)
}
function start(i, m = 'story', n = 0) {
  hide()
  game.stop?.()
  level = i
  mode = m
  seed = n
  chapter = Math.floor(i / 6)
  ended = false
  board = Rules.make(i, n)
  if (mode === 'story') {
    data.last = i
    persist()
  }
  const hash = m === 'story' ? '' : m === 'daily' ? '#daily=' + n : m === 'random' ? '#run=' + n : '#endless'
  try {
    history.replaceState(null, '', location.pathname + location.search + hash)
  } catch {}
  document.body.dataset.chapter = chapter
  text(
    '#chapter',
    m === 'story'
      ? 'Level ' + (i + 1) + ' / 30 · ' + Rules.chapters[chapter][0]
      : m === 'daily'
        ? 'Daily · ' + String(n).replace(/(....)(..)(..)/, '$1-$2-$3')
        : m === 'random'
          ? 'Run ' + n
          : 'Endless · Best ' + data.record,
  )
  text('#name', Rules.names[i])
  text('#stars', m === 'story' ? stars(data.stars[i]) : '')
  $('#story').innerHTML = icon('story') + Rules.chapters[chapter][1]
  game.start()
}
function again() {
  start(level, mode, seed)
}
async function share(summary) {
  const url = 'https://d2ubleaa.github.io/' + Rules.id + '/' + (location.hash || '')
  const s =
    Rules.title +
    ' · ' +
    (mode === 'story'
      ? 'Level ' + (level + 1)
      : mode === 'daily'
        ? 'Daily ' + seed
        : mode === 'random'
          ? 'Run ' + seed
          : 'Endless') +
    ' · ' +
    summary +
    ' ' +
    url
  try {
    await navigator.clipboard.writeText(s)
    text('#share', 'Copied!')
  } catch {
    let t = $('textarea')
    if (!t) {
      t = document.createElement('textarea')
      t.setAttribute('aria-label', 'Share result')
      content.append(t)
    }
    t.value = s
    t.select()
  }
}
function finish(count, value, title, summary, note = '') {
  if (ended) return
  ended = true
  const before = total()
  if (mode === 'story' && count) {
    data.stars[level] = Math.max(data.stars[level], count)
    data.best[level] = Math.max(data.best[level], value)
    text('#stars', stars(data.stars[level]))
    if (level < 29) data.last = level + 1
  }
  if (mode === 'daily' && count) {
    if (data.day !== today()) {
      data.daily = 0
      data.day = today()
    }
    if (String(seed) === today().replaceAll('-', '')) data.daily = Math.max(data.daily, value)
  }
  if (mode === 'endless') data.record = Math.max(data.record, value)
  persist()
  cue(count ? 'win' : 'miss')
  const reward = unlock.findIndex((n) => before < n && n <= total())
  const ending = mode === 'story' && level === 29 && count
  const gold = count === 3
  modal(
    title,
    (mode === 'story' ? '<div class="rating">' + stars(count) + '</div>' : '') +
      '<div class="summary">' +
      summary +
      '</div><p>' +
      (ending ? Rules.end : note) +
      '</p>' +
      (reward >= 0 ? '<p class="kicker">New skin · ' + Rules.skins[reward] + '</p>' : ''),
  )
  const next = mode === 'story' && count && !ending
  const replay = button('Replay', again, !next)
  row(
    ...(next ? [button('Next level', () => start(level + 1), true)] : []),
    replay,
    ...(mode === 'random' ? [button('New run', extra)] : []),
  )
  const copy = button('Share', () => share(summary + (mode === 'story' ? ' ' + stars(count) : '')))
  copy.id = 'share'
  row(button('Levels', map), copy, ...(reward >= 0 ? [button('Skins', locker)] : []))
  if (gold && !quiet()) burst(50, 42)
  say(title + ' · ' + summary)
}
function boot(api) {
  game = api
  document.body.classList.toggle('still', data.still)
  for (const [id, label, fn] of [
    ['map', 'Levels', map],
    ['daily', 'Daily', daily],
    ['skins', 'Skins', locker],
    ['help', '', help],
  ]) {
    const b = $('#' + id)
    b.innerHTML = icon(id) + (label ? '<span>' + label + '</span>' : '')
    b.onclick = fn
  }
  soundButton()
  $('#sound').onclick = sound
  $('#close').onclick = hide
  $('#story').onclick = story
  $('#title-art').onclick = story
  $('#journal').onclick = story
  text('#keys', game.keys)
  $('#landscape').innerHTML = game.scenery()
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) {
      const r = dialog.getBoundingClientRect()
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) hide()
    }
  })
  document.addEventListener('keydown', (e) => {
    if (dialog.open || e.altKey || e.ctrlKey || e.metaKey || e.repeat) return
    if (e.key === '?') help()
    else if (e.key.toLowerCase() === 'r') again()
    else if (e.key.toLowerCase() === 'm') sound()
    else game.key(e)
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) game.pause?.()
  })
  window.addEventListener('blur', () => game.pause?.())
  window.addEventListener('pagehide', () => game.pause?.())
  const d = location.hash.match(/^#daily=(\d{8})$/),
    r = location.hash.match(/^#run=(\d{6})$/)
  if (d && Number(d[1]) >= 10000000) start((Number(d[1]) * 13) % 30, 'daily', Number(d[1]))
  else if (r && !game.arcade) start(Number(r[1]) % 30, 'random', Number(r[1]))
  else if (location.hash === '#endless' && game.arcade) start(0, 'endless', 1)
  else start(Math.min(data.last, frontier()))
}
