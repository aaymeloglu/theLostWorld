import { createHash } from 'node:crypto'
import { homedir } from 'node:os'
import { readFileSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
export const art = readdirSync('public/assets', {
  recursive: true,
  encoding: 'utf8',
})
  .filter((name) => name.endsWith('.webp'))
  .sort()
  .map((name) => {
    const file = 'public/assets/' + name
    const hash = createHash('sha256').update(readFileSync(file)).digest('hex')
    return { file, key: '/assets/' + name, asset: 'value.' + hash + '.webp' }
  })
export const fonts = [
  ['body', 'crimsontext/CrimsonText-Regular.ttf'],
  ['semibold', 'crimsontext/CrimsonText-SemiBold.ttf'],
  ['bold', 'crimsontext/CrimsonText-Bold.ttf'],
  ['italic', 'crimsontext/CrimsonText-Italic.ttf'],
  ['heading', 'imfellenglish/IMFeENrm28P.ttf'],
  ['heading-italic', 'imfellenglish/IMFeENit28P.ttf'],
].map(([variable, name]) => {
  const file = 'spawn/fonts/' + name
  const hash = createHash('sha256').update(readFileSync(file)).digest('hex')
  return { file, variable, asset: 'value.' + hash + '.ttf' }
})
async function upload(world) {
  if (!/^[a-f0-9-]{36}$/.test(world)) throw Error('Provide the world UUID')
  const file =
    process.env.SPAWN_TOKEN_FILE || resolve(homedir(), '.spawn/token')
  const token = readFileSync(file, 'utf8').trim()
  const queue = [
    ...new Map([...art, ...fonts].map((a) => [a.asset, a])).values(),
  ]
  const count = queue.length
  let done = 0
  async function worker() {
    while (queue.length) {
      const item = queue.shift()
      const url =
        'https://www.spawn.co/api/sdk/v1/' + world + '/assets/' + item.asset
      for (let i = 0; i < 5; i++) {
        const res = await fetch(url, {
          method: 'PUT',
          redirect: 'error',
          headers: {
            Authorization: 'Bearer ' + token,
            'Content-Type': item.file.endsWith('.ttf')
              ? 'font/ttf'
              : 'image/webp',
          },
          body: readFileSync(item.file),
        })
        if (res.ok) {
          const result = await res.json()
          if (!result.url?.endsWith('/' + item.asset))
            throw Error('Unexpected CDN path for ' + item.file)
          break
        }
        if ((res.status !== 429 && res.status < 500) || i === 4)
          throw Error(item.file + ' HTTP ' + res.status)
        await new Promise((r) =>
          setTimeout(
            r,
            1000 *
              Math.max(2 ** i, Number(res.headers.get('Retry-After')) || 0),
          ),
        )
      }
      if (++done % 50 === 0 || done === count)
        console.log('Uploaded', done, 'of', count)
    }
  }
  await Promise.all(Array.from({ length: 4 }, worker))
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
)
  await upload(process.argv[2] || '')
