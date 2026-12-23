import { randomUUID } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { useTestContext } from '@nuxt/test-utils/e2e'
import type { Page } from 'playwright-core'

const coverageDir = process.env.NODE_V8_COVERAGE

export async function startBrowserCoverage(page: Page) {
  if (coverageDir) await page.coverage.startJSCoverage()
}

/** Save the coverage of the page next to the one of the Node processes, in the format Node uses, so that c8 reports them together. */
export async function saveBrowserCoverage(page: Page) {
  if (!coverageDir) return
  const publicDir = join(useTestContext().nuxt!.options.nitro.output!.dir!, 'public')
  const result = []
  const sourceMaps: Record<string, unknown> = {}
  for (const { source, ...entry } of await page.coverage.stopJSCoverage()) {
    const { pathname } = new URL(entry.url)
    if (!source || !pathname.endsWith('.js')) continue
    const file = join(publicDir, pathname)
    const url = pathToFileURL(file).href
    result.push({ ...entry, url })
    sourceMaps[url] = {
      lineLengths: source.split('\n').map(line => line.length),
      data: JSON.parse(await readFile(`${file}.map`, 'utf8')),
      url: `${url}.map`
    }
  }
  await writeFile(join(coverageDir, `coverage-browser-${randomUUID()}.json`), JSON.stringify({ result, 'source-map-cache': sourceMaps }))
}
