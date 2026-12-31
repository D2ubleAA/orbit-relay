'use strict'
// Flight geometry is in logical sky coordinates, independent of screen pixels.
const Rules = (() => {
  const id = 'orbit-relay',
    title = 'Orbit Relay'
  const chapters = [
    [
      'The Lost Frequency',
      'A pulse reaches Nova from a dark little planet. There are thirty silent relays between here and home.',
    ],
    ['The Moving Sea', 'The moons are drifting. Each carries a fragment of a voice from the surface.'],
    ['Binary Suns', 'The gold cores are fading. Strike while they swell and the signal gets stronger.'],
    ['Ghost Belt', 'The pulse doubles back. Nova hears footsteps and the ticking of a clock.'],
    ['The Home Signal', 'Beyond the last relay, a lighthouse sweeps the ocean. Someone is still listening.'],
  ]
  const names = [
    'Ignition',
    'Open Sky',
    'Blue Marble',
    'Gravity Well',
    'Lunar Mail',
    'The Receiver',
    'Slow Drift',
    'Sea of Stars',
    'Wayward Moon',
    'Glacier',
    'Slipstream',
    'Turn the Tide',
    'Heartbeat',
    'Star Forge',
    'Twin Embers',
    'Mantle',
    'Sundown',
    'The Flare',
    'Backspin',
    'Dust Devil',
    'Wavelength',
    'Radio Silence',
    'Vanishing Point',
    'Slingshot',
    'Echo Chamber',
    'Aurora',
    'Afterglow',
    'Red Shift',
    'Final Approach',
    'Signal Home',
  ]
  const skins = [
    'Nova',
    'Tangerine',
    'Ice Comet',
    'Violet Ray',
    'Solar Sail',
    'Blackbird',
    'Polaris',
    'Star Queen',
  ]
  const make = (level, seed = 0) => ({
    level,
    seed,
    goal: 5 + level + Math.floor(level / 6),
    lives: seed ? 1 : 3,
  })
  function world(b, hops, base, from) {
    const rand = random(b.seed * 397 + b.level * 1489 + 100 + hops * 37)
    const v = [
      [200, 319],
      [83, 97],
      [315, 92],
    ].map(([x, y], i) => (i === base ? from : [x + rand(32) - 16, y + rand(26) - 13]))
    const ids = [(base + 1) % 3, (base + 2) % 3]
    if (rand(2)) ids.reverse()
    const targets = ids.map((i, k) => ({
      id: i,
      origin: v[i],
      x: v[i][0],
      y: v[i][1],
      value: k ? 3 : 1,
      r: k ? 26 : 44,
    }))
    return {
      from,
      targets,
      speed: Math.min(3.35, 1.45 + b.level * 0.044 + hops * 0.04),
      reverse: b.level >= 18 && rand(2),
      angle: 0,
    }
  }
  function locate(b, w, time) {
    const [x, y] = w.from
    const [a, c] = w.targets
    for (const t of w.targets) {
      const offset = b.level < 6 ? 0 : Math.sin(time * 1.3 + t.id) * 14
      t.x = t.origin[0] + offset
      t.y = t.origin[1] + offset * 0.63
      t.r = t.value === 1 ? 44 : b.level < 12 ? 26 : 25 + 5 * Math.sin(time * 3)
      t.dx = t.x - x
      t.dy = t.y - y
    }
    const start = Math.atan2(a.dy, a.dx),
      gap = Math.atan2(c.dy, c.dx) - start
    const arc = Math.atan2(Math.sin(gap), Math.cos(gap))
    w.angle = start + arc / 2 + (Math.abs(arc / 2) + 0.32) * Math.sin(time * w.speed) * (w.reverse ? 1 : -1)
    return w
  }
  function shoot(w) {
    const x = Math.cos(w.angle),
      y = Math.sin(w.angle)
    for (const t of w.targets) {
      const d = Math.abs(t.dx * y - t.dy * x)
      if (t.dx * x + t.dy * y > 0 && d <= t.r) {
        return { target: t, core: d < t.r * 0.33, value: t.value + (d < t.r * 0.33 ? 1 : 0) }
      }
    }
    return { target: null, core: false, value: 0 }
  }
  return {
    id,
    title,
    chapters,
    names,
    skins,
    make,
    world,
    locate,
    shoot,
    end: 'A thousand windows flicker on. The lighthouse flashes twice. Nova flashes twice in return. On the beach, a diver and a thief wave at the sky.',
  }
})()
