// @vitest-environment node
import { existsSync, readFileSync, statSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { CREATURES } from '../engine/creatures'
import { getCreaturePortraitUrl } from '../canvas/creatureImages'
import { RULES_TOPICS } from '../components/rulesContent'

const root = resolve(__dirname, '../..')
const publicFile = (url: string) => resolve(root, 'public', url.replace(/^\//, ''))

describe('Creature art (V-44)', () => {
  it.each(Object.keys(CREATURES))('%s ships a small WebP icon and portrait', (id) => {
    const icon = publicFile(`/assets/dinosaurs/${id}-icon.webp`)
    const portrait = publicFile(getCreaturePortraitUrl(id as keyof typeof CREATURES))
    expect(portrait).toMatch(/\.webp$/)
    expect(statSync(icon).size).toBeLessThan(20_000)
    expect(statSync(portrait).size).toBeLessThan(60_000)
  })

  it('keeps the full-size originals out of public/', () => {
    expect(existsSync(publicFile('/assets/dinosaurs/stegosaurus-portrait.png'))).toBe(false)
    expect(existsSync(resolve(root, 'art-source/dinosaurs/stegosaurus-portrait.png'))).toBe(true)
  })
})

describe('Caching (V-45)', () => {
  it('caches the hashed build output forever and revalidates the art', () => {
    const config = JSON.parse(readFileSync(resolve(root, 'vercel.json'), 'utf8')) as {
      headers: Array<{ source: string; headers: Array<{ key: string; value: string }> }>
    }
    const cacheFor = (source: string) =>
      config.headers.find((rule) => rule.source === source)?.headers.find((h) => h.key === 'Cache-Control')?.value
    expect(cacheFor('/static/(.*)')).toBe('public, max-age=31536000, immutable')
    expect(cacheFor('/assets/(.*)')).toContain('stale-while-revalidate')
    // The immutable rule is only safe because Vite's hashed output lives in /static.
    expect(readFileSync(resolve(root, 'vite.config.ts'), 'utf8')).toContain("assetsDir: 'static'")
  })
})

describe('Page metadata and credits (V-47, V-48)', () => {
  it('points share cards and the touch icon at files that exist', () => {
    const html = readFileSync(resolve(root, 'index.html'), 'utf8')
    expect(html).toContain('<meta name="description"')
    const ogImage = html.match(/property="og:image" content="https:\/\/[^/]+(\/[^"]+)"/)?.[1]
    expect(ogImage && existsSync(publicFile(ogImage))).toBe(true)
    const touchIcon = html.match(/rel="apple-touch-icon" href="([^"]+)"/)?.[1]
    expect(touchIcon && existsSync(publicFile(touchIcon))).toBe(true)
  })

  it('names the package for release', () => {
    const pkg = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'))
    expect(pkg).toMatchObject({ name: 'the-lost-world', version: '1.0.0' })
  })

  it('credits the original game and says it is unofficial', () => {
    expect(RULES_TOPICS.map((topic) => topic.title)).toContain('About this adaptation')
  })
})
