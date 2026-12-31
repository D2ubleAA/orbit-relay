'use strict'
const Flight = (() => {
  let w,
    base,
    from,
    hops,
    cores,
    lives,
    points,
    phase,
    time,
    raf,
    prev,
    shot,
    elapsed,
    sky,
    prompt,
    arm,
    ship,
    targets,
    trail
  const actor = (i) => '<g transform="rotate(42 32 32)">' + rocket(i) + '</g>'
  const rocket = (i) =>
    '<path d="M25 42Q21 52 32 63Q43 52 39 42" fill="#ffae4d"/><path d="M29 43L32 57 36 42" fill="#fffada"/><g stroke="#151944" stroke-width="2.4" stroke-linejoin="round"><path d="' +
    (i % 2 ? 'M26 18L6 47 32 40 58 47 38 18Z' : 'M25 21Q9 30 10 51L32 40 54 51Q55 30 39 21Z') +
    '" fill="' +
    tones[i] +
    '"/><path d="M32 2Q49 17 42 43Q32 47 22 43Q15 17 32 2Z" fill="' +
    (i === 5 ? '#919ada' : '#edf8ff') +
    '"/><path d="M23 15Q26 8 32 2Q38 8 41 15Z" fill="' +
    tones[i] +
    '"/><circle cx="32" cy="27" r="6.5" fill="#67e9ff"/><path d="M22 39Q32 43 42 39" stroke="' +
    tones[i] +
    '" stroke-width="4"/></g>' +
    (i >= 4 ? '<circle cx="32" cy="27" r="3" fill="#fff7a4"/>' : '')
  function starfield(n, width, height) {
    const r = random(173)
    return repeat(n, (i) => {
      const x = r(width),
        y = r(height)
      return i % 9
        ? '<circle cx="' +
            x +
            '" cy="' +
            y +
            '" r="' +
            (0.4 + r(10) / 10) +
            '" opacity=".' +
            (r(6) + 2) +
            '" fill="white"/>'
        : '<path d="M' + x + ' ' + y + 'l1-5 1 5 4 1-4 1-1 5-1-5-4-1Z" fill="#92d7ff" opacity=".8"/>'
    })
  }
  const scenery = () =>
    svg(
      starfield(220, 1400, 900) +
        '<ellipse cx="1450" cy="560" rx="300" ry="300" fill="#9388ff" opacity=".16"/><g transform="rotate(-32 1450 560)" stroke="#caafff" opacity=".4" fill="none"><ellipse cx="1450" cy="560" rx="570" ry="84" stroke-width="14"/><ellipse cx="1450" cy="560" rx="610" ry="90" stroke-width="4"/></g>',
      '0 0 1400 900',
    )
  const grad = (id, c1, c2, c3) =>
    '<radialGradient id="' +
    id +
    '" cx=".29" cy=".21" r=".82"><stop stop-color="' +
    c1 +
    '"/><stop offset=".58" stop-color="' +
    c2 +
    '"/><stop offset="1" stop-color="' +
    c3 +
    '"/></radialGradient>'
  const planet = (name, num) =>
    '<g class="planet"><circle r="50" fill="none" stroke="#fff" opacity=".4" stroke-width="1"/><circle r="45" fill="url(#' +
    name +
    ')"/><path d="M-39-21Q0-1 35-27M-41 12Q-15 32 41 13" stroke="white" opacity=".2" stroke-width="6" fill="none"/><circle cx="20" cy="21" r="8" fill="#311757" opacity=".16"/>' +
    (num
      ? '<circle r="14.8" fill="#fff" opacity=".52"/><text y="7" font-size="' +
        (num === 3 ? 28 : 20) +
        '" font-weight="850" fill="#17143b" text-anchor="middle">+' +
        num +
        '</text>'
      : '') +
    '</g>'
  function start() {
    phase = 'ready'
    base = 0
    from = [200, 319]
    hops = cores = points = 0
    lives = board.lives
    if (mode === 'endless') {
      text('#name', 'Free flight')
      text('#objective', 'One ship. No safety net. Chain as many jumps as you can.')
    } else if (mode === 'daily')
      text('#objective', 'One ship. Score as many points as possible on today’s route.')
    else
      text(
        '#objective',
        'Score ' +
          board.goal +
          ' points. Jump when the dotted line crosses a planet. Hit its center for +1 extra.',
      )
    $('#stage').innerHTML =
      '<button id="sky" aria-label="Start flying">' +
      svg(
        '<defs>' +
          grad('mint', '#e4ffff', '#67e3ff', '#5476ed') +
          grad('candy', '#fff7a9', '#ffb04a', '#f05a62') +
          grad('ice', '#f9d4ff', '#bb95ff', '#5e3abe') +
          '</defs>' +
          starfield(120, 400, 400) +
          '<path d="M-20 305Q160 143 488 143M-20 312Q160 150 488 150M-20 320Q160 158 488 158" stroke="#d7aaff" opacity=".16" fill="none"/>' +
          '<path id="trail" fill="none" stroke="#aaa5ff" stroke-width="4" stroke-linecap="round" stroke-dasharray="1 9" opacity=".5"/>' +
          planet('mint', 1) +
          planet('candy', 3) +
          planet('ice', 0) +
          '<g id="arm"><path d="M50 0H415" fill="none" stroke="#fff9cd" stroke-width="2.6" stroke-dasharray="2 7" stroke-linecap="round"/><g id="ship"></g></g>',
        '0 0 400 400',
      ) +
      '</button><div class="prompt">Tap to launch</div>'
    sky = $('#sky')
    prompt = $('.prompt')
    arm = $('#arm')
    ship = $('#ship')
    targets = [...document.querySelectorAll('.planet')]
    trail = $('#trail')
    sky.onclick = fire
    actions(['pause', 'Pause', pause], ['restart', 'Reset', again], ['play', 'Launch', fire, true])
    say(
      [
        'Blue +1 · Gold +3 · Center +1 extra',
        'The moons are drifting. Lead your shot.',
        'Gold planets pulse. Aim on the swell.',
        'Watch for a change in direction.',
        'Bring the signal home.',
      ][chapter],
    )
    setup()
    hud()
  }
  function hud() {
    const endless = mode !== 'story'
    stats(
      [
        ['Points', points, endless ? 0 : board.goal],
        ['Jumps', hops],
        [
          endless ? 'Best' : 'Hulls',
          endless
            ? Math.max(
                points,
                mode === 'daily' && data.day === today() ? data.daily : mode === 'endless' ? data.record : 0,
              )
            : lives,
        ],
      ],
      endless ? hops % 10 : points,
      endless ? 10 : board.goal,
      !endless && lives === 1,
    )
    const label = { ready: 'Launch', aim: 'Jump', flying: 'In flight', paused: 'Resume', done: 'Replay' }[
      phase
    ]
    text('#play span', label)
    sky.setAttribute('aria-label', label)
    $('#pause').disabled = phase !== 'aim'
    prompt.hidden = phase === 'aim' || phase === 'flying'
    prompt.textContent =
      { ready: 'Tap to launch', paused: 'Tap to resume', done: 'Tap to replay' }[phase] || ''
  }
  function repaint() {
    ship.innerHTML =
      '<g transform="translate(-22 -22) scale(.69) rotate(90 32 32)">' + rocket(data.skin) + '</g>'
    trail.setAttribute('stroke', tones[data.skin])
  }
  function setup() {
    if (mode !== 'story') board.level = Math.min(29, level + Math.floor(hops / 3))
    time = 0
    w = Rules.world(board, hops, base, from)
    arm.firstElementChild.setAttribute('opacity', '1')
    ship.setAttribute('transform', 'translate(40 0)')
    targets[2].setAttribute('transform', 'translate(' + from.join(' ') + ') scale(.58)')
    repaint()
    aim()
  }
  function aim() {
    Rules.locate(board, w, time)
    w.targets.forEach((t, i) =>
      targets[i].setAttribute('transform', 'translate(' + t.x + ' ' + t.y + ') scale(' + t.r / 45 + ')'),
    )
    arm.setAttribute(
      'transform',
      'translate(' + from.join(' ') + ') rotate(' + (w.angle * 180) / Math.PI + ')',
    )
  }
  function settle() {
    phase = 'aim'
    if (shot.target) {
      const t = shot.target
      hops++
      points += shot.value
      cores += Number(shot.core)
      trail.setAttribute('d', 'M' + from.join(' ') + 'L' + t.x + ' ' + t.y)
      base = t.id
      from = [t.x, t.y]
      burst(t.x / 4, t.y / 4)
      cue('pick')
      say((shot.core ? 'Bullseye! ' : 'Landed! ') + '+' + shot.value + ' points · ' + cores + ' clean hits')
      setup()
    } else {
      lives--
      cue('miss')
      say('Missed! ' + lives + (lives === 1 ? ' hull left.' : ' hulls left.'))
      setup()
    }
    const won = mode === 'story' && points >= board.goal
    if (won || lives === 0) {
      phase = 'done'
      const rating = won
        ? 1 + Number(lives === 3) + Number(lives === 3 && cores > 0)
        : mode === 'story'
          ? 0
          : Number(points > 0)
      finish(
        rating,
        points,
        won ? 'Relay online!' : mode === 'story' ? 'Signal lost' : 'Flight complete',
        points + ' points · ' + hops + ' jumps',
        won
          ? rating === 3
            ? 'Perfect transmission.'
            : 'For three stars, never miss and hit at least one center.'
          : mode === 'story'
            ? 'Try a blue target first. Slow aim is available under Help.'
            : cores + ' center hits. Try a gold planet for three points.',
      )
    }
    hud()
  }
  function tick(now) {
    const dt = prev ? Math.min(0.055, Math.max(0, now - prev) / 1000) : 0
    prev = now
    if (phase === 'aim') {
      time += dt * (data.slow ? 0.55 : quiet() ? 0.7 : 1)
      aim()
    } else if (phase === 'flying') {
      elapsed += dt
      const u = Math.min(1, elapsed / 0.23)
      const t = shot.target
      const distance = t ? Math.hypot(t.dx, t.dy) : 460
      const offset = t ? Math.atan2(t.dy, t.dx) - w.angle : 0
      const a = Math.atan2(Math.sin(offset), Math.cos(offset))
      ship.setAttribute(
        'transform',
        'rotate(' + (a * u * u * 180) / Math.PI + ') translate(' + (40 + u * (distance - 40)) + ' 0)',
      )
      if (u === 1) settle()
    }
    if (phase === 'aim' || phase === 'flying') raf = requestAnimationFrame(tick)
  }
  function fire() {
    if (phase === 'done') {
      again()
      return
    }
    if (phase === 'flying' || document.hidden) return
    if (phase !== 'aim') {
      phase = 'aim'
      prev = 0
      hud()
      cue()
      raf = requestAnimationFrame(tick)
      return
    }
    // Judge the last painted line, so a dropped frame cannot change a tap.
    shot = Rules.shoot(w)
    elapsed = 0
    phase = 'flying'
    cue('jet')
    arm.firstElementChild.setAttribute('opacity', '.18')
    if (quiet()) settle()
    else hud()
  }
  function stop() {
    cancelAnimationFrame(raf)
    raf = 0
    prev = 0
  }
  function pause() {
    if (phase !== 'flying' && phase !== 'aim') return
    stop()
    if (phase === 'flying') settle()
    if (phase === 'aim') {
      phase = 'paused'
      hud()
      say('Paused. Resume when you’re ready.')
    }
  }
  function key(e) {
    if (e.code === 'Space' && (e.target === document.body || e.target === sky || e.target === $('#play'))) {
      e.preventDefault()
      fire()
    }
    if (e.key === 'Escape' || e.key.toLowerCase() === 'p') {
      if (phase === 'paused') fire()
      else pause()
    }
  }
  return {
    start,
    pause,
    stop,
    actor,
    repaint,
    key,
    arcade: true,
    scenery,
    daily: 'flight',
    keys: 'Space to jump · P pause · R restart · M sound',
    help: '<p>Launch, then tap anywhere on the sky as the dotted line touches a planet. Blue scores one, gold three. The bright center adds a point.</p><p>Meet the target to light the relay. Finish without a miss for two stars. Add a center hit for three.</p><p>Daily and endless flights end at the first miss. The meter counts groups of ten jumps.</p>',
    lore: [
      'Nova finds a note taped to the cockpit. If you see a light, follow it.',
      'Under the static, someone is counting waves.',
      'The pulse is stronger now. Nova thinks she can hear gulls.',
      'A small voice asks the same question twice. Can you see us?',
      'Nova leans into the radio. I can see you.',
    ],
  }
})()
boot(Flight)
