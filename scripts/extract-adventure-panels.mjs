import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const PANEL_COUNTS = {
  A: 15,
  B: 14,
  C: 16,
  D: 14,
  E: 14,
  F: 16,
  G: 14,
  H: 15,
  I: 14,
  J: 15,
  K: 14,
  L: 15,
  M: 16,
  N: 15,
  O: 16,
}

function normalizeChartId(chartId) {
  const normalized = chartId.toUpperCase()
  if (!PANEL_COUNTS[normalized]) {
    throw new Error(`Unknown adventure chart: ${chartId}`)
  }
  return normalized
}

function getWorkspaceRoot() {
  const currentFile = fileURLToPath(import.meta.url)
  return path.resolve(path.dirname(currentFile), '..')
}

export function resolveImagePath(chartId) {
  const normalized = normalizeChartId(chartId)
  return path.join(
    os.homedir(),
    'Downloads',
    'DOTLW-VASSAL-Module',
    'images',
    `${normalized} Adventure.png`,
  )
}

export async function extractChartManifest(chartId) {
  const normalized = normalizeChartId(chartId)
  const imagePath = resolveImagePath(normalized)

  if (!fs.existsSync(imagePath)) {
    throw new Error(`Adventure image not found: ${imagePath}`)
  }

  return {
    chartId: normalized,
    imagePath,
    panels: Array.from({ length: PANEL_COUNTS[normalized] }, (_, index) => ({
      number: index + 1,
      cropPath: '',
      ocrPath: '',
    })),
  }
}

async function writeChartArtifacts(chartId) {
  const manifest = await extractChartManifest(chartId)
  const outputDir = path.join(
    getWorkspaceRoot(),
    '.context',
    'adventure-ocr',
    manifest.chartId,
  )

  fs.mkdirSync(outputDir, { recursive: true })

  const manifestPath = path.join(outputDir, 'manifest.json')
  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`)

  return manifestPath
}

async function main(argv) {
  const arg = argv[2]
  if (!arg || arg === '--help') {
    console.log('Usage: node scripts/extract-adventure-panels.mjs <chart-id|--all>')
    return
  }

  if (arg === '--all') {
    for (const chartId of Object.keys(PANEL_COUNTS)) {
      const manifestPath = await writeChartArtifacts(chartId)
      console.log(manifestPath)
    }
    return
  }

  const manifestPath = await writeChartArtifacts(arg)
  console.log(manifestPath)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main(process.argv).catch((error) => {
    console.error(error.message)
    process.exitCode = 1
  })
}
