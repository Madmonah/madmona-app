// Scans the new project files for text that was corrupted by a wrong console encoding
// (UTF-8 bytes read as code page 437 show up as box-drawing characters).
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

const ROOTS = ['E:/madmona-app/src/app', 'E:/madmona-app/src/components/sharm', 'E:/madmona-app/src/lib/sharm.ts', 'E:/madmona-app/sharm', 'E:/madmona-app/public/sw.js', 'E:/madmona-app/public/sharm-map.html', 'E:/madmona-app/public/soft-opening.html']
const SKIP = /off_pool\.json$|\.log$|_export\.json$|_preview\.json$|[\\/]_[^\\/]*\.sql$/
const BAD = /[\u2500-\u257F]/
const walk = (p) => (statSync(p).isDirectory() ? readdirSync(p).flatMap((f) => walk(join(p, f))) : [p])

let hits = 0
for (const root of ROOTS) {
  let files = []
  try { files = walk(root) } catch { continue }
  for (const f of files) {
    if (SKIP.test(f) || !/\.(ts|tsx|js|mjs|sql|html|css|json)$/.test(f)) continue
    readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
      if (BAD.test(line)) { hits++; console.log(`${f.replace('E:/madmona-app/', '').replace(/\\/g, '/')}:${i + 1}: ${line.trim().slice(0, 70)}`) }
    })
  }
}
console.log('corrupted lines:', hits)
