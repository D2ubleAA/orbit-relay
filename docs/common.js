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
const tones = ['#ff9956', '#ffe254', '#46eac7', '#b495ff', '#ffdb62', '#586fa0', '#e9faff', '#ff79b4']
const unlock = [0, 3, 8, 15, 24, 36, 54, 75]
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const quiet = () => reduced.matches || data.still
const storageKey = Rules.id + '-v1'
const pendingPrefix = storageKey + ':pending:'
const preferences = ['skin', 'volume', 'still', 'slow']
const sumStars = (stars) => stars.reduce((s, n) => s + n, 0)
const total = () => sumStars(data.stars)
const frontier = () => (data.stars.indexOf(0) === -1 ? 29 : data.stars.indexOf(0))
let memoryOnly = false
function decode(saved) {
  const score = (n) => Math.max(0, n | 0)
  const levels = (values, fn) => {
    const list = Array.isArray(values) ? values : []
    return Array.from({ length: 30 }, (_, i) => fn(list[i], i))
  }
  const stars = levels(saved?.stars, (n) => Math.min(3, score(n)))
  const last = Math.min(29, score(saved?.last))
  const checkpoint = saved?.saved
  const valid =
    checkpoint?.level === last &&
    Array.isArray(checkpoint.moves) &&
    checkpoint.moves.length <= 24 &&
    checkpoint.moves.every(Number.isInteger)
  const skin = score(saved?.skin)
  return {
    stars,
    best: levels(saved?.best, (n) => Math.min(1e6, score(n))),
    medals: levels(saved?.medals, (earned, i) => earned === true && stars[i] === 3),
    skin: sumStars(stars) >= unlock[skin] ? skin : 0,
    volume: saved?.volume === true,
    still: saved?.still === true,
    slow: saved?.slow === true,
    last,
    saved: valid ? checkpoint : null,
    day: /^\d{4}-\d{2}-\d{2}$/.test(saved?.day) ? saved.day : '',
    daily: score(saved?.daily),
    record: score(saved?.record),
  }
}

// Only an explicit campaign action can replace the level and its checkpoint.
// Finishing a run can improve scores even when another tab has already won.
function merge(target, change) {
  for (const key of preferences) if (Object.hasOwn(change, key)) target[key] = change[key]
  // A tab still playing an earlier level must leave the new one resumable.
  if (Object.hasOwn(change, 'last') && (change.from === undefined || target.last === change.from)) {
    target.last = change.last
    target.saved = change.saved
  }
  const i = change.level
  if (Number.isInteger(i) && i >= 0 && i < 30) {
    target.stars[i] = Math.max(target.stars[i], change.stars | 0)
    target.best[i] = Math.max(target.best[i], change.best | 0)
    target.medals[i] ||= change.medal === true
  }
  if (change.day && change.day >= target.day) {
    target.daily = change.day === target.day ? Math.max(target.daily, change.daily) : change.daily
    target.day = change.day
  }
  if (change.record) target.record = Math.max(target.record, change.record)
}

function read(key) {
  try {
    return JSON.parse(localStorage.getItem(key))
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error
  }
}

// Stage changes synchronously so an immediate reload cannot cancel a queued save.
// A unique key per change lets the lock holder remove just the entries it read.
let sequence = 0
const writer = crypto.getRandomValues(new Uint32Array(2)).join('-')
function pendingKeys() {
  return Object.keys(localStorage)
    .filter((key) => key.startsWith(pendingPrefix))
    .sort()
}
function snapshot(keys) {
  // A concurrent flush writes the base before removing the entries.
  const changes = keys.map(read)
  const current = decode(read(storageKey))
  for (const change of changes) if (change) merge(current, change)
  return changes.length ? decode(current) : current
}
let scheduled = false
let locks
try {
  locks = navigator.locks
} catch {
  // A restricted origin may allow storage but deny access to the lock manager.
}
async function scheduleSave() {
  if (scheduled) return
  scheduled = true
  try {
    await locks.request(storageKey, () => {
      scheduled = false
      const keys = pendingKeys()
      if (!keys.length) return
      localStorage.setItem(storageKey, JSON.stringify(snapshot(keys)))
      for (const key of keys) localStorage.removeItem(key)
    })
  } catch {
    scheduled = false
    locks = null
  }
}
function load(fallback) {
  try {
    const keys = pendingKeys()
    const current = snapshot(keys)
    if (keys.length && locks) scheduleSave()
    return current
  } catch {
    memoryOnly = true
    return fallback
  }
}
let data = load(decode(null))

// Without Web Locks keep the independent changes instead of racing on one save.
// Discard an older entry only if this change includes all of its progress.
function supersedes(next, old) {
  if (!old) return true
  if (old.last !== undefined && next.last === undefined) return false
  if (old.level !== undefined)
    return (
      next.level === old.level &&
      next.stars >= old.stars &&
      next.best >= old.best &&
      (!old.medal || next.medal)
    )
  if (old.last !== undefined) return true
  if (old.day) return next.day > old.day || (next.day === old.day && next.daily >= old.daily)
  if (old.record !== undefined) return next.record >= old.record
  return Object.keys(old).every((key) => Object.hasOwn(next, key))
}
function persist(change) {
  merge(data, change)
  if (memoryOnly) return
  try {
    const keys = pendingKeys()
    // Resolve the level guard before pruning the entries that led to that level.
    if (!locks && change.from !== undefined) {
      if (snapshot(keys).last !== change.from) {
        if (change.level === undefined) return
        delete change.last
        delete change.saved
      }
      delete change.from
    }
    const latest = Number(keys.at(-1)?.slice(pendingPrefix.length).split('-')[0]) || 0
    sequence = Math.max(sequence, latest) + 1
    const key = pendingPrefix + String(sequence).padStart(16, '0') + '-' + writer
    localStorage.setItem(key, JSON.stringify(change))
    if (locks) scheduleSave()
    else {
      for (const previous of keys) {
        if (supersedes(change, read(previous))) localStorage.removeItem(previous)
      }
    }
  } catch {
    memoryOnly = true
  }
}

function syncProgress() {
  if (memoryOnly) return
  const skin = data.skin
  data = load(data)
  soundButton()
  document.body.classList.toggle('still', data.still)
  if (data.skin !== skin) game.repaint()
}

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
// Only replace artwork that changed. Adjacent steps animate from the previous tile.
function paint(c, art) {
  if (c.lastArt !== art) {
    c.innerHTML = svg(art)
    c.lastArt = art
  }
}
function travel(cells, from, to, cols) {
  if (quiet() || from === undefined || from === to || !cells[to]?.animate) return
  const dx = (from % cols) - (to % cols),
    dy = Math.floor(from / cols) - Math.floor(to / cols)
  if (Math.abs(dx) + Math.abs(dy) !== 1) return
  cells[to]
    .querySelector('svg')
    .animate(
      [
        { transform: 'translate(' + dx * 105 + '%,' + dy * 105 + '%) scale(.91)' },
        { transform: 'translate(0,0) scale(1)' },
      ],
      { duration: 138, easing: 'cubic-bezier(.15,.75,.32,1)' },
    )
}
function flash(x, y, label) {
  if (quiet()) return
  const el = document.createElement('span')
  el.className = 'float-score'
  el.textContent = label
  el.style.left = Math.max(14, Math.min(x, 86)) + '%'
  el.style.top = Math.max(18, Math.min(y, 92)) + '%'
  el.setAttribute('aria-hidden', 'true')
  $('#stage').append(el)
  setTimeout(() => el.remove(), 720)
}
function liveRating(n) {
  if (mode !== 'story') return
  const node = $('#stars')
  node.textContent = stars(n)
  node.title = 'On this attempt · ' + n + ' / 3'
  node.setAttribute('aria-label', node.title)
}
let assisted = false,
  outcome = null
function saveMoves() {
  if (mode !== 'story' || !game.snapshot || ended) return
  const moves = game.snapshot()
  persist({ from: level, last: level, saved: moves ? { level, moves, assisted } : null })
}
function clearResult() {
  ended = false
  outcome = null
  $('#endbar')?.remove()
  $('#actions').hidden = false
}
function resumeMoves() {
  if (ended && mode === 'story') persist({ last: level, saved: null })
  clearResult()
  assisted = true
}
function restoreMoves() {
  if (mode !== 'story' || !game.restore || data.saved?.level !== level) return
  if (game.restore(data.saved.moves)) {
    assisted = !!data.saved.assisted
  } else {
    persist({ last: level, saved: null })
  }
}
function bindSwipe(step) {
  const stage = $('#stage')
  let down = null,
    suppress = false
  stage.addEventListener(
    'pointerdown',
    (e) => {
      suppress = false
      down = e.isPrimary && e.pointerType !== 'mouse' ? { x: e.clientX, y: e.clientY, id: e.pointerId } : null
    },
    true,
  )
  stage.addEventListener(
    'pointercancel',
    () => {
      down = null
    },
    true,
  )
  stage.addEventListener(
    'pointerup',
    (e) => {
      const tile = e.target.closest('.cell:disabled')
      if (
        !ended &&
        tile &&
        e.isPrimary &&
        e.button === 0 &&
        (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) < 25)
      ) {
        game.explain?.(tile)
      }
      if (!down || down.id !== e.pointerId) return
      const x = e.clientX - down.x,
        y = e.clientY - down.y
      down = null
      if (Math.max(Math.abs(x), Math.abs(y)) < 25) return
      suppress = true
      if (Math.abs(x) > 1.3 * Math.abs(y)) step(Math.sign(x), 0)
      else if (Math.abs(y) > 1.3 * Math.abs(x)) step(0, Math.sign(y))
    },
    true,
  )
  stage.addEventListener(
    'click',
    (e) => {
      if (suppress && e.detail) {
        e.preventDefault()
        e.stopPropagation()
      }
      suppress = false
    },
    true,
  )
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
  persist({ volume: !data.volume })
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
      '<p>◆ ' +
      game.medal +
      ' · ' +
      game.medalTip +
      '</p>' +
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
      persist({ [key]: input.checked })
      document.body.classList.toggle('still', data.still)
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
      persist({ skin: i })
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
  if (data.saved && game.restore && data.saved.level <= frontier())
    row(button('Resume level ' + (data.saved.level + 1), () => start(data.saved.level), true))
  const tip = document.createElement('p')
  tip.className = 'medals'
  tip.textContent = '◆ ' + game.medal + ' · ' + data.medals.filter(Boolean).length + ' / 30'
  tip.title = game.medalTip
  content.append(tip)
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
      if (data.medals[i]) {
        b.classList.add('mastered')
        b.setAttribute('aria-label', b.getAttribute('aria-label') + ', ' + game.medal)
      }
      if (i === level && mode === 'story') b.classList.add('current')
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
function start(i, m = 'story', n = 0, reset = false) {
  hide()
  game.stop?.()
  level = i
  mode = m
  seed = n
  chapter = Math.floor(i / 6)
  clearResult()
  assisted = false
  board = Rules.make(i, n)
  if (mode === 'story' && (reset || data.last !== i)) persist({ last: i, saved: null })
  const hash =
    m === 'story'
      ? ''
      : m === 'daily'
        ? '#daily=' + n
        : m === 'random'
          ? '#run=' + n
          : m === 'challenge'
            ? '#level=' + (i + 1)
            : '#endless=' + n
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
          : m === 'challenge'
            ? 'Guest challenge · Level ' + (i + 1)
            : 'Endless · Best ' + data.record,
  )
  text('#name', Rules.names[i])
  text('#stars', '')
  $('#stars').removeAttribute('aria-label')
  $('#stars').removeAttribute('title')
  if (m === 'story') liveRating(0)
  $('#story').innerHTML = icon('story') + Rules.chapters[chapter][1]
  game.start()
  if (!reset) restoreMoves()
}
function again() {
  start(level, mode, seed, true)
}
async function share(summary) {
  const url =
    'https://d2ubleaa.github.io/' +
    Rules.id +
    '/' +
    (mode === 'story' ? '#level=' + (level + 1) : location.hash || '')
  const s =
    Rules.title +
    ' · ' +
    (mode === 'story' || mode === 'challenge'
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
    if ($('#share')) text('#share', 'Copied!')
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
function resultCard() {
  const { count, title, summary, note, reward, record, medal } = outcome
  const storyMode = mode === 'story'
  const ending = storyMode && level === 29 && count
  const next = storyMode && count && !ending
  const retry = game.recover && count < 3
  const nextSkin = unlock.findIndex((n) => n > total())
  const feedback = medal ? '◆ ' + game.medal : record ? 'New personal best' : ''
  modal(
    title,
    (storyMode ? '<div class="rating">' + stars(count) + '</div>' : '') +
      '<div class="summary">' +
      summary +
      '</div>' +
      (feedback ? '<div class="kicker record">' + feedback + '</div>' : '') +
      '<p>' +
      (ending ? Rules.end : note) +
      '</p>',
  )
  const forward = () => start(level + 1)
  const recover = () => {
    hide()
    game.recover()
  }
  const repeat = () => {
    again()
    game.launch?.()
  }
  const main = next
    ? button('Next level', forward, true)
    : !count && retry
      ? button('Undo move', recover, true)
      : ending
        ? button('Level map', map, true)
        : button('Replay', repeat, true)
  let alt
  if (next && retry) alt = button(game.retryLabel, recover)
  else if (mode === 'random') alt = button('New run', extra)
  else if (mode === 'endless') alt = button('New flight', extra)
  else if (!storyMode) alt = button('Campaign', () => start(Math.min(data.last, frontier())))
  else if (!count && game.arcade)
    alt = button(data.slow ? 'Normal aim' : 'Slow aim', () => {
      persist({ slow: !data.slow })
      repeat()
    })
  else alt = button('Replay', repeat)
  row(main, alt)
  if (reward >= 0) {
    const equip = button('', () => {
      persist({ skin: reward })
      game.repaint()
      cue('pick')
      equip.querySelector('span').textContent = 'Equipped · ' + Rules.skins[reward]
      equip.disabled = true
      main.focus({ preventScroll: true })
    })
    equip.className = 'unlock'
    equip.innerHTML =
      svg(game.actor(reward)) +
      '<span>' +
      (data.skin === reward ? 'Equipped' : 'Equip new skin') +
      ' · ' +
      Rules.skins[reward] +
      '</span>'
    equip.disabled = data.skin === reward
    content.append(equip)
  } else if (storyMode && count && nextSkin > 0) {
    const remaining = unlock[nextSkin] - total()
    const label = document.createElement('div')
    label.className = 'toward'
    label.innerHTML =
      svg(game.actor(nextSkin)) +
      '<span>' +
      remaining +
      ' more ' +
      (remaining === 1 ? 'star' : 'stars') +
      ' for ' +
      Rules.skins[nextSkin] +
      '</span>'
    content.append(label)
  }
  const copy = button('Share', () => share(summary + (storyMode ? ' ' + stars(count) : '')))
  copy.id = 'share'
  const options = []
  if (!ending) options.push(button('Levels', map))
  if (game.arcade && storyMode) options.push(button('Endless', extra))
  if (!game.arcade && next && retry) options.push(button('Replay', repeat))
  if (count || !storyMode) options.push(copy)
  row(...options)
  main.focus({ preventScroll: true })
  const bar = $('#endbar') || document.createElement('div')
  bar.id = 'endbar'
  bar.className = 'row'
  bar.replaceChildren(
    button('Results', resultCard),
    button(
      next ? 'Continue' : retry ? game.retryLabel : 'Play again',
      next ? forward : retry ? recover : repeat,
      true,
    ),
  )
  $('#actions').hidden = true
  $('#actions').after(bar)
}
function finish(count, value, title, summary, note = '') {
  if (ended) return
  ended = true
  const before = total()
  let medal = false,
    record = false
  if (mode === 'story') {
    if (count) {
      record = value > data.best[level] && data.best[level] > 0
      medal = count === 3 && !assisted && (!game.expert || game.expert())
      if (!medal && count === 3 && !data.medals[level]) note = 'Try for ◆ ' + game.medal + '. ' + game.medalTip
      persist({
        level,
        stars: count,
        best: value,
        medal,
        from: level,
        last: Math.min(29, level + 1),
        saved: null,
      })
    } else persist({ from: level, last: level, saved: null })
    liveRating(count)
  }
  if (mode === 'daily' && count && String(seed) === today().replaceAll('-', '')) {
    record = value > (data.day === today() ? data.daily : 0)
    persist({ day: today(), daily: value })
  }
  if (mode === 'endless') {
    record = value > data.record
    persist({ record: value })
  }
  cue(count ? 'win' : 'miss')
  const reward = unlock.findIndex((n) => before < n && n <= total())
  outcome = { count, title, summary, note, reward, record, medal }
  resultCard()
  say(title + ' · ' + summary)
}
function boot(api) {
  game = api
  if (api.swipe) bindSwipe(api.swipe)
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
    if (e.altKey || e.ctrlKey || e.metaKey || e.repeat) return
    if (dialog.open) {
      if (
        ended &&
        game.recover &&
        $('#content .summary') &&
        !e.target.closest('textarea') &&
        (e.key.toLowerCase() === 'z' || e.key === 'Backspace')
      ) {
        hide()
        game.key(e)
      }
      return
    }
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
  if (game.pause && window.IntersectionObserver) {
    const observer = new IntersectionObserver((entries) => {
      if (!entries.at(-1).isIntersecting) game.pause()
    })
    observer.observe($('#stage'))
  }
  window.addEventListener('storage', (event) => {
    if (event.key === storageKey || (!locks && event.key?.startsWith(pendingPrefix))) syncProgress()
  })
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) syncProgress()
  })
  window.addEventListener('hashchange', openLink)
  openLink()
}
function openLink() {
  const guest = location.hash.match(/^#level=([1-9]|[12]\d|30)$/)
  const endless = location.hash.match(/^#endless(?:=(\d{1,6}))?$/)
  const d = location.hash.match(/^#daily=(\d{8})$/),
    r = location.hash.match(/^#run=(\d{6})$/)
  if (guest) start(Number(guest[1]) - 1, 'challenge')
  else if (d && Number(d[1]) >= 10000000) start((Number(d[1]) * 13) % 30, 'daily', Number(d[1]))
  else if (r && !game.arcade) start(Number(r[1]) % 30, 'random', Number(r[1]))
  else if (endless && game.arcade) start(0, 'endless', Number(endless[1]) || 1)
  else start(Math.min(data.last, frontier()))
}
