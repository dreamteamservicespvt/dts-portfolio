// Copies assets-raw/{shots,logos} into public/ and writes src/data/assets.json (files present at build time).
import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs'
const pairs = [['assets-raw/shots', 'public/shots'], ['assets-raw/logos', 'public/logos']]
for (const [from, to] of pairs) {
  if (!existsSync(from)) continue
  mkdirSync(to, { recursive: true })
  for (const f of readdirSync(from)) if (!f.startsWith('anand-travels')) cpSync(`${from}/${f}`, `${to}/${f}`)
}
if (existsSync('assets-raw/school-software.jpg')) cpSync('assets-raw/school-software.jpg', 'public/shots/school-software.jpg')
if (existsSync('assets-raw/gym-software.jpg')) cpSync('assets-raw/gym-software.jpg', 'public/shots/gym-software.jpg')
const files = []
for (const dir of ['shots', 'logos', 'brand']) {
  if (!existsSync(`public/${dir}`)) continue
  for (const f of readdirSync(`public/${dir}`)) files.push(`/${dir}/${f}`)
}
writeFileSync('src/data/assets.json', JSON.stringify({ files: files.sort() }, null, 1) + '\n')
console.log(`assets.json: ${files.length} files`)
