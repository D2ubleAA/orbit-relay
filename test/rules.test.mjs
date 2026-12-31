import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'
import { runInNewContext } from 'node:vm'
import { url } from './game.mjs'

const docs = url.protocol === 'file:' ? new URL('.', url) : new URL('../docs/', import.meta.url)
const read = (f) => readFile(new URL(f, docs), 'utf8')
const Rules = runInNewContext((await read('math.js')) + '\n' + (await read('rules.js')) + '\nRules')
test('each triple pays once and grazes and misses break a streak', () => {
  let count = 0,
    total = 0
  for (const core of [true, true, false, true, true, true, true, true, true, true]) {
    const { chain, extra } = Rules.bonus(count, { core })
    total += extra
    count = chain
  }
  assert.equal(total, 6)
  assert.equal(count, 1)
  assert.equal(Rules.bonus(2, { target: null, core: false }).chain, 0)
})
test('relays change formation without shifting the base during endless play', () => {
  const layouts = new Set()
  for (let i = 0; i < 30; i++) {
    const b = Rules.make(i)
    const before = JSON.stringify(Rules.formation(b))
    layouts.add(before)
    b.level = 29
    assert.equal(JSON.stringify(Rules.formation(b)), before)
  }
  assert.ok(layouts.size >= 5)
})
test('the offline payload stays below 50 KiB over gzip', async () => {
  let size = 0
  for (const name of await readdir(docs)) {
    const content = await read(name)
    size += gzipSync(content).length
    assert.doesNotMatch(content, /<(?:script|img|link) [^>]*(?:src|href)="https?:/i)
  }
  assert.ok(size < 50 * 1024, 'gzip total ' + size)
})
test('30 distinct missions, five chapters, eight skins and a stable daily seed', () => {
  assert.equal(new Set(Rules.skins).size, 8)
  assert.equal(new Set(Rules.names).size, 30)
  assert.equal(Rules.chapters.length, 5)
  for (let i = 0; i < 30; i++)
    assert.equal(JSON.stringify(Rules.make(i, 20261231)), JSON.stringify(Rules.make(i, 20261231)))
})
test('a hit, a center and a near miss resolve against the painted disk', () => {
  const w = { angle: 0, targets: [{ dx: 140, dy: 10, r: 11, value: 3 }] }
  assert.equal(Rules.shoot(w).value, 3)
  w.targets[0].dy = 0
  assert.equal(Rules.shoot(w).value, 4)
  w.targets[0].dy = 11.01
  assert.equal(Rules.shoot(w).value, 0)
  w.targets[0].dx = -140
  w.targets[0].dy = 0
  assert.equal(Rules.shoot(w).target, null)
})
for (let i = 0; i < 30; i++) {
  test('every relay has two reachable targets through 20 successive jumps at level ' + (i + 1), () => {
    for (const seed of [0, 20261231, 872362]) {
      const b = Rules.make(i, seed)
      let base = 0,
        from = Rules.formation(b)[0],
        points = 0
      for (let hop = 0; hop < 20; hop++) {
        const w = Rules.world(b, hop, base, from)
        const hits = new Map()
        for (let f = 0; f <= 240; f++) {
          Rules.locate(b, w, f / 60)
          const s = Rules.shoot(w)
          if (s.core) hits.set(s.target.value, { ...s.target })
          if (hits.size === 2) break
        }
        assert.equal(hits.size, 2)
        const dest = hits.get(3)
        base = dest.id
        from = [dest.x, dest.y]
        points += 4
      }
      assert.ok(points >= b.goal)
    }
  })
}
