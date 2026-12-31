'use strict'
function random(seed) {
  let n = seed >>> 0
  return (limit) => {
    n = (Math.imul(1664525, n) + 1013904223) >>> 0
    return Math.floor((n / 4294967296) * limit)
  }
}
function shuffle(a, rand) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = rand(i + 1)
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
