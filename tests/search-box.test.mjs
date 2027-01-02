// The search box brain (src/lib/search.ts): filters from words, spelling fixes, suggestions. node --test tests/search-box.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const out = join(mkdtempSync(join(tmpdir(), 'dts-search-')), 'search.mjs')
const r = await build({ entryPoints: ['src/lib/search.ts'], bundle: true, format: 'esm', platform: 'neutral', write: false, loader: { '.json': 'json' }, external: ['react', 'react/jsx-runtime'], mainFields: ['module', 'main'] })
writeFileSync(out, r.outputFiles[0].text)
const S = await import(pathToFileURL(out).href)
const cat = new Map([['Jewellery', 61], ['Food & Restaurant', 234], ['Real Estate & Construction', 163], ['Clothing & Textiles', 149], ['Retail, Gifts & Crackers', 99]])
const v = S.buildVocab({ cat, fest: new Map([['New Year', 41]]), lang: new Map([['Telugu', 2000], ['Hindi', 40], ['Tamil', 5]]) }, [['Bhimavaram', 30], ['Sri Devi Jewellers', 2], ['gold', 40]])

test('words that name a language, festival, price or type become filters', () => {
  const i = S.parseQuery('telugu jewellery bhimavaram 499', v)
  assert.equal(i.lang, 'Telugu'); assert.equal(i.price, 499); assert.deepEqual(i.cats, ['Jewellery']); assert.equal(i.rest, 'bhimavaram')
  assert.equal(S.parseQuery('new year wishes hindi', v).fest, 'New Year')
  assert.equal(S.parseQuery('new year wishes hindi', v).lang, 'Hindi')
  assert.deepEqual(S.parseQuery('real estate plots', v).cats, ['Real Estate & Construction'])
  assert.equal(S.parseQuery('తెలుగు నగలు', v).lang, 'Telugu')
  assert.deepEqual(S.parseQuery('తెలుగు నగలు', v).cats, ['Jewellery'])
})

test('a wrong spelling still finds it; a real other word is left alone', () => {
  assert.deepEqual(S.parseQuery('jewlery', v).cats, ['Jewellery'])
  assert.deepEqual(S.parseQuery('resturant', v).cats, ['Food & Restaurant'])
  assert.equal(S.parseQuery('hindhi', v).lang, 'Hindi')
  const b = S.parseQuery('bhimavram', v)
  assert.equal(b.rest, 'bhimavaram'); assert.equal(b.corrected, true)
  assert.equal(S.parseQuery('bhimavram', v, true).rest, 'bhimavram', 'search exactly what was typed')
  assert.deepEqual(S.parseQuery('rental', v).cats, [], '"rental" is not "retail"')
  assert.equal(S.parseQuery('Chittibabu', v).rest, 'chittibabu', 'an unknown name stays as typed')
})

test('suggestions complete the last word, also when it is misspelt', () => {
  const s = S.suggest('jew', v).map((x) => x.q)
  assert.ok(s.includes('Jewellery'), s.join())
  assert.ok(S.suggest('telugu jew', v).some((x) => x.q === 'telugu Jewellery'))
  assert.ok(S.suggest('jewl', v).some((x) => x.value === 'Jewellery'))
  assert.ok(S.suggest('bhima', v).some((x) => x.q === 'Bhimavaram'))
  assert.ok(S.suggest('new', v).some((x) => x.kind === 'fest'))
  assert.ok(S.suggest('hin', v).some((x) => x.kind === 'lang' && x.value === 'Hindi'))
  assert.equal(S.suggest('', v).length, 0)
})
