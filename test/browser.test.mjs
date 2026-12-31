import test from 'node:test'
import assert from 'node:assert/strict'
import { chromium, firefox, webkit } from 'playwright'
const url = process.env.GAME_URL || new URL('../docs/index.html', import.meta.url).href
for (const engine of [chromium, firefox, webkit]) {
  test(engine.name() + ' plays on a small touch screen and with a keyboard and mouse', async (t) => {
    const browser = await engine.launch()
    t.after(() => browser.close())
    for (const touch of [true, false]) {
      const page = await browser.newPage({
        viewport: touch ? { width: 320, height: 568 } : { width: 1024, height: 768 },
        hasTouch: touch,
      })
      page.setDefaultTimeout(7500)
      const errors = []
      page.on('pageerror', (e) => errors.push(e.message))
      await page.goto(url)
      const get = (s) => page.locator(s)
      const press = (key) => page.keyboard.press(key)
      const hit = async (l) => (touch ? l.tap() : l.click())
      const tap = (s) => hit(get(s))
      const read = (s) => get(s).textContent()
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
      await tap('#title-art')
      assert.equal(await get('dialog').isVisible(), true)
      await tap('#close')
      await tap('#map')
      assert.equal(await get('.levels button').count(), 30)
      assert.equal(await get('.levels button:enabled').count(), 1)
      await tap('#close')
      await tap('#help')
      await get('#content input').first().check()
      await tap('#close')
      await tap('#sound')
      await tap('#sound')
      if (touch) await tap('#sky')
      else {
        await get('#sky').focus()
        await press('Space')
      }
      await tap('#pause')
      assert.equal(await read('#play span'), 'Resume')
      await tap('#play')
      for (let j = 0; j < 2; j++) {
        await page.evaluate(
          () =>
            new Promise((resolve, reject) => {
              const start = performance.now()
              function check() {
                const m = document.querySelector('#arm').getCTM()
                const t = document.querySelectorAll('.planet')[1].getCTM()
                const x = t.e - m.e,
                  y = t.f - m.f
                if (Math.abs(x * m.b - y * m.a) < 13 * t.a * Math.hypot(m.a, m.b) && x * m.a + y * m.b > 0) {
                  document.querySelector('#sky').click()
                  resolve()
                } else if (performance.now() - start > 12000) reject(Error('Gold orbit not reached'))
                else requestAnimationFrame(check)
              }
              check()
            }),
        )
      }
      assert.equal(await read('#dialog-title'), 'Relay online!')
      assert.equal(await read('.rating'), '★★★')
      await hit(page.getByRole('button', { name: 'Next level' }))
      assert.match(await read('#chapter'), /^Level 2 /)
      await tap('#skins')
      assert.equal(await get('.locker button').count(), 8)
      await hit(get('.locker button').nth(1))
      await page.reload()
      if (
        await page.evaluate(() => {
          try {
            return !!localStorage.length
          } catch {
            return false
          }
        })
      ) {
        await tap('#skins')
        assert.equal(await get('.locker button.current').count(), 1)
        assert.match(await get('.locker button').nth(1).textContent(), /Equipped/)
        await tap('#close')
      }
      await tap('#daily')
      await hit(page.getByRole('button', { name: 'Play daily' }))
      assert.match(await read('#chapter'), /^Daily/)
      await tap('#restart')
      assert.match(await read('#chapter'), /^Daily/)
      assert.deepEqual(errors, [])
      await page.close()
    }
  })
}
