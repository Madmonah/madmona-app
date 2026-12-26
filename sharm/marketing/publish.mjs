// Publishes one day's post from calendar.json to the channels switched on in channels.json.
// Run it ONLY after Mohamed has approved that day's caption and picture.
//   node sharm/marketing/publish.mjs 2026-12-27            every channel that is on
//   node sharm/marketing/publish.mjs 2026-12-27 telegram   only the channels named
// Telegram goes through the bot (token in .secrets.json, never in git). The other channels go through the signed-in
// automation Chrome (port 9223, profile scripts/reels/playwright/chrome-social-profile) using the existing poster script.
// Every result is appended to log.json, and a channel that already has today's post is not posted to again.
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { execFileSync, spawn } from 'node:child_process'
const DIR = 'E:/madmona-app/sharm/marketing/', OLD = 'E:/madmona-app/scripts/reels/playwright/'
const date = process.argv[2]
const only = process.argv[3] ? process.argv[3].split(',') : null
const post = JSON.parse(readFileSync(DIR + 'calendar.json', 'utf8')).posts.find((p) => p.date === date)
if (!post) { console.log('NO POST FOR', date); process.exit(1) }
const channels = JSON.parse(readFileSync(DIR + 'channels.json', 'utf8')).channels
const secrets = existsSync(DIR + '.secrets.json') ? JSON.parse(readFileSync(DIR + '.secrets.json', 'utf8')) : {}
const logFile = DIR + 'log.json'
const log = existsSync(logFile) ? JSON.parse(readFileSync(logFile, 'utf8')) : {}
log[date] ||= {}
const img = `${DIR}out/${date}.png`
if (!existsSync(img)) execFileSync('node', [DIR + 'make_post.mjs', date], { stdio: 'inherit' })
const want = (k) => channels[k]?.on && (!only || only.includes(k)) && !log[date][k]?.ok
const save = () => writeFileSync(logFile, JSON.stringify(log, null, 2))

if (want('telegram')) {
  try {
    if (!secrets.telegram_bot_token) throw new Error('no telegram token in .secrets.json')
    const fd = new FormData()
    fd.append('chat_id', channels.telegram.chat)
    fd.append('caption', post.caption.slice(0, 1024))
    fd.append('photo', new Blob([readFileSync(img)], { type: 'image/png' }), `${date}.png`)
    const j = await (await fetch(`https://api.telegram.org/bot${secrets.telegram_bot_token}/sendPhoto`, { method: 'POST', body: fd })).json()
    if (!j.ok) throw new Error(j.description || 'telegram refused')
    log[date].telegram = { ok: true, url: `https://t.me/${String(channels.telegram.chat).replace('@', '')}/${j.result.message_id}`, at: new Date().toISOString() }
  } catch (e) { log[date].telegram = { ok: false, error: String(e.message).slice(0, 200), at: new Date().toISOString() } }
  save(); console.log('telegram', JSON.stringify(log[date].telegram))
}

const browserKeys = ['instagram', 'threads', 'linkedin', 'pinterest', 'twitter', 'bluesky'].filter(want)
if (browserKeys.length) {
  const up = async () => { try { return (await fetch('http://localhost:9223/json/version', { signal: AbortSignal.timeout(3000) })).ok } catch { return false } }
  if (!(await up())) {
    spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--remote-debugging-port=9223', `--user-data-dir=${OLD}chrome-social-profile`, '--window-size=1400,900', '--no-first-run'], { detached: true, stdio: 'ignore' }).unref()
    for (let i = 0; i < 15 && !(await up()); i++) await new Promise((r) => setTimeout(r, 2000))
  }
  // X and Bluesky take the short text, the rest take the full caption
  for (const [keys, text] of [[browserKeys.filter((k) => !['twitter', 'bluesky'].includes(k)), post.caption], [browserKeys.filter((k) => ['twitter', 'bluesky'].includes(k)), post.short]]) {
    if (!keys.length) continue
    let out = ''
    try {
      out = execFileSync('node', ['madmona-photo-post.js'], { cwd: OLD, encoding: 'utf8', timeout: 25 * 60 * 1000, maxBuffer: 64 * 1024 * 1024,
        env: { ...process.env, IMG_PATH: img.replace(/\//g, '\\'), CAPTION: text, ONLY: keys.join(','), ONE_SHOT: '1', TELEGRAM_BOT_TOKEN: '' } })
    } catch (e) { out = String(e.stdout || '') + '\n' + String(e.message).slice(0, 300) }
    for (const k of keys) {
      const okLine = out.split('\n').find((l) => l.startsWith('[' + k + ']') && /https?:\/\/|\bok\b/.test(l) && !/skip|تخطي/.test(l))
      const failLine = out.split('\n').reverse().find((l) => l.includes(k) && /timed out|Error|error|no file input|not confirmed|Failed|closed/.test(l))
      log[date][k] = okLine && !failLine ? { ok: true, url: (okLine.match(/https?:\/\/\S+/) || [''])[0], at: new Date().toISOString() }
        : { ok: false, error: (failLine || 'no confirmation in the poster output').trim().slice(0, 200), at: new Date().toISOString() }
      console.log(k, JSON.stringify(log[date][k]))
    }
    save()
  }
}
const off = Object.entries(channels).filter(([, v]) => !v.on).map(([k, v]) => `${k} (${v.why || 'off'})`)
console.log('\nSUMMARY ' + date + ': ' + Object.entries(log[date]).map(([k, v]) => `${k}=${v.ok ? 'posted' : 'FAILED'}`).join(', ') + (off.length ? ' | not posting to: ' + off.join(', ') : ''))
