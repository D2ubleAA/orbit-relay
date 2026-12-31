import test from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
const url = process.env.GAME_URL || new URL('../docs/index.html', import.meta.url).href
async function start(t) {
  const browser = await chromium.launch()
  t.after(() => browser.close())
  const page = await browser.newPage({
    viewport: { width: 375, height: 667 },
    isMobile: true,
    hasTouch: true,
    reducedMotion: 'reduce',
  })
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  t.after(() => assert.deepEqual(errors, []))
  page.setDefaultTimeout(6000)
  await page.goto(url)
  const tap = (selector) => page.locator(selector).tap()
  const read = (selector) => page.locator(selector).textContent()
  const values = () => page.locator('#readouts strong').allTextContents()
  const steps = async (indexes) => {
    for (const i of indexes) await page.locator('.cell').nth(i).tap()
  }
  return { page, tap, read, values, steps }
}
test('guest links respect campaign progress and all controls fit after rotating', async (t) => {
  const { page, read, tap } = await start(t)
  await page.evaluate(() => (location.hash = 'level=28'))
  await page.getByText('Guest challenge · Level 28').waitFor()
  for (const [width, height] of [
    [320, 568],
    [375, 667],
    [568, 320],
    [667, 375],
    [844, 390],
    [1024, 768],
  ]) {
    await page.setViewportSize({ width, height })
    await page.waitForFunction(([w, h]) => innerWidth === w && innerHeight === h, [width, height])
    const clipped = await page.evaluate(() => {
      const fits = (el) => {
        const r = el.getBoundingClientRect()
        return (
          r.left >= -1 &&
          r.top >= -1 &&
          r.right <= innerWidth + 1 &&
          r.bottom <= innerHeight + 1 &&
          r.height > 0
        )
      }
      return [...document.querySelectorAll('#stage,#message,#actions button,nav button')]
        .filter((el) => !fits(el))
        .map((el) => el.id)
    })
    assert.deepEqual(clipped, [], width + ' by ' + height)
  }
  await tap('#map')
  assert.equal(await page.locator('.levels button:enabled').count(), 1)
  await tap('.levels button:enabled')
  assert.match(await read('#chapter'), /^Level 1 /)
})
test('a save from the previous release keeps its stars, skin and current level', async (t) => {
  const { page, read, tap } = await start(t)
  await page.evaluate(
    (slug) =>
      localStorage.setItem(
        slug + '-v1',
        JSON.stringify({
          stars: [3],
          best: [8],
          skin: 1,
          last: 1,
          still: true,
          saved: { level: 1, moves: [999, 12] },
        }),
      ),
    'orbit-relay',
  )
  await page.reload()
  assert.match(await read('#chapter'), /^Level 2 /)
  await tap('#skins')
  assert.match(await read('#content'), /3 of 90/)
  assert.match(await page.locator('.locker button').nth(1).textContent(), /Equipped/)
})
test('contact fires once even on a long press, then a loss offers an immediate replay', async (t) => {
  const { page, values, read, tap } = await start(t)
  // Keep the aim between the planets while testing real pointer events.
  await page.clock.install()
  await page.clock.pauseAt(new Date(Date.now() + 1500))
  await page.evaluate(() => document.querySelector('#sky').click())
  const r = await page.locator('#sky').boundingBox()
  await page.mouse.move(r.x + 80, r.y + 80)
  await page.mouse.down()
  assert.deepEqual(await values(), ['0', '0', '2'])
  await page.clock.fastForward(250)
  await page.mouse.up()
  assert.deepEqual(await values(), ['0', '0', '2'])
  await page.mouse.click(r.x + 80, r.y + 80)
  await page.mouse.click(r.x + 80, r.y + 80)
  assert.equal(await read('#dialog-title'), 'Signal lost')
  assert.equal(await page.locator('#content button').filter({ hasText: 'Replay' }).count(), 1)
  await page.keyboard.press('Enter')
  assert.equal(await read('#play span'), 'Jump')
  assert.equal((await values())[2], '3')
  await page.keyboard.press('p')
  assert.equal(await read('#play span'), 'Resume')
})
test('the painted center signal agrees with scoring and a gold-only flight earns a medal', async (t) => {
  const { page, read, tap } = await start(t)
  await tap('#sky')
  await page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const gold = document.querySelectorAll('.planet')[1],
          sky = document.querySelector('#sky')
        const started = performance.now()
        function play() {
          if (performance.now() - started > 15000) return reject(new Error('No gold window'))
          if (gold.dataset.lock === 'core') sky.click()
          if (document.querySelector('dialog').open) resolve()
          else requestAnimationFrame(play)
        }
        play()
      }),
  )
  assert.match(await read('.record'), /Golden orbit/)
  await tap('.unlock')
  await tap('#close')
  await tap('#endbar .primary')
  assert.match(await read('#chapter'), /^Level 2 /)
})
