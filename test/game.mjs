import assert from 'node:assert/strict'

export const url = new URL(process.env.GAME_URL || '../docs/index.html', import.meta.url)

export async function openGame(t, page) {
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  if (url.protocol === 'file:') {
    await page.context().setOffline(true)
    const root = new URL('.', url).href
    page.on('request', (request) => {
      const target = request.url()
      if (/^(https?|file):/.test(target) && !target.startsWith(root)) errors.push(target)
    })
  }
  t.after(() => assert.deepEqual(errors, []))
  await page.goto(url.href)
  assert.equal(page.url(), url.href)
  if (url.protocol === 'file:') assert.equal(await page.evaluate(() => navigator.onLine), false)
}

// Drive the animation at 100 Hz, without waiting for wall time.
export function driveFrames() {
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
}
