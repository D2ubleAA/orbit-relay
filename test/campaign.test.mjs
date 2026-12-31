import test from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { openGame, driveFrames } from './game.mjs'

test('earn all 90 stars through the live board, then reload the unlocked wardrobe', async (t) => {
  const browser = await chromium.launch()
  t.after(() => browser.close())
  const page = await browser.newPage({ viewport: { width: 375, height: 812 }, reducedMotion: 'reduce' })
  await page.addInitScript(driveFrames)
  await openGame(t, page)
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
})
