import test from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
test('earn all 90 stars through the live board, then reload the unlocked wardrobe', async (t) => {
  const browser = await chromium.launch()
  t.after(() => browser.close())
  const page = await browser.newPage({ viewport: { width: 375, height: 812 }, reducedMotion: 'reduce' })
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  // Drive the animation at 100 Hz, without waiting for wall time.
  await page.addInitScript(() => {
    let now = 0,
      id = 0
    const frames = new Map()
    window.requestAnimationFrame = (fn) => {
      frames.set(++id, fn)
      return id
    }
    window.cancelAnimationFrame = (key) => frames.delete(key)
    window.nextFrame = () => {
      const work = [...frames.values()]
      frames.clear()
      now += 10
      work.forEach((fn) => fn(now))
    }
  })
  await page.goto(new URL('../docs/index.html', import.meta.url).href)
  const result = await page.evaluate(() => {
    const root = (s) => document.querySelector(s)
    let steps = 0
    for (let i = 0; i < 30; i++) {
      if (!root('#chapter').textContent.startsWith('Level ' + (i + 1) + ' /'))
        throw Error('Missing mission ' + i)
      if (document.documentElement.scrollWidth > innerWidth) throw Error('Mobile overflow at ' + i)
      root('#sky').click()
      for (let f = 0; f < 5000 && !root('dialog').open; f++) {
        window.nextFrame()
        const m = root('#arm').getCTM()
        const t = document.querySelectorAll('.planet')[1].getCTM()
        const x = t.e - m.e,
          y = t.f - m.f
        if (Math.abs(x * m.b - y * m.a) < 12 * t.a * Math.hypot(m.a, m.b) && x * m.a + y * m.b > 0) {
          root('#sky').click()
          steps++
        }
      }
      if (root('.rating')?.textContent !== '★★★')
        throw Error('Mission ' + i + ' failed: ' + root('#message').textContent)
      if (i < 29) root('#content .primary').click()
    }
    return steps
  })
  assert.ok(result >= 30)
  await page.reload()
  await page.locator('#skins').click()
  assert.equal(await page.locator('.locker button:enabled').count(), 8)
  assert.match(await page.locator('#content').textContent(), /90 of 90/)
  assert.deepEqual(errors, [])
})
