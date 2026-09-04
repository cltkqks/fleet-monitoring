import { expect, type Page } from '@playwright/test'

const APP_ORIGIN = 'http://127.0.0.1:4173'
const MAP_STYLE_URL = 'https://tiles.openfreemap.org/styles/positron'
const CARTO_TILE_ORIGIN = 'https://basemaps.cartocdn.com'
const TRANSPARENT_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64',
)

interface MapDiagnostics {
  getRenderedVehiclePoint(vehicleId: string): { x: number; y: number } | null
  isCameraMoving(): boolean
}

interface MonitorAppPageOptions {
  readonly mapStyle?: 'deterministic' | 'failover'
}

const DETERMINISTIC_MAP_STYLE = {
  version: 8,
  name: 'playwright-background-only',
  sources: {},
  layers: [
    {
      id: 'playwright-background',
      type: 'background',
      paint: { 'background-color': '#d5e0e6' },
    },
  ],
} as const

function isLocalAppUrl(url: string): boolean {
  return url.startsWith(APP_ORIGIN)
}

function isInProcessBrowserUrl(url: string): boolean {
  return url.startsWith('blob:') || url.startsWith('data:')
}

function isKnownSoftwareRendererWarning(type: string, text: string): boolean {
  return (
    type === 'warning' &&
    /GL Driver Message .*GPU stall due to ReadPixels/i.test(text)
  )
}

function isExpectedFailoverConsoleMessage(type: string, text: string): boolean {
  return (
    (type === 'error' || type === 'warning') &&
    (/503|AJAXError/i.test(text) || text.includes(MAP_STYLE_URL))
  )
}

export async function monitorAppPage(
  page: Page,
  options: MonitorAppPageOptions = {},
): Promise<string[]> {
  const issues: string[] = []
  const mapStyle = options.mapStyle ?? 'deterministic'

  if (mapStyle === 'failover') {
    await page.route(`${MAP_STYLE_URL}**`, async (route) => {
      await route.fulfill({
        body: JSON.stringify({ error: 'intentional Playwright style failure' }),
        contentType: 'application/json',
        status: 503,
      })
    })
    await page.route(`${CARTO_TILE_ORIGIN}/**`, async (route) => {
      await route.fulfill({
        body: TRANSPARENT_PNG,
        contentType: 'image/png',
        status: 200,
      })
    })
  } else {
    await page.route(`${MAP_STYLE_URL}**`, async (route) => {
      await route.fulfill({
        body: JSON.stringify(DETERMINISTIC_MAP_STYLE),
        contentType: 'application/json',
        status: 200,
      })
    })
  }

  page.on('console', (message) => {
    if (message.type() === 'error' || message.type() === 'warning') {
      if (isKnownSoftwareRendererWarning(message.type(), message.text())) {
        return
      }
      if (
        mapStyle === 'failover' &&
        isExpectedFailoverConsoleMessage(message.type(), message.text())
      ) {
        return
      }
      issues.push(`${message.type()}: ${message.text()}`)
    }
  })
  page.on('pageerror', (error) => {
    issues.push(`pageerror: ${error.message}`)
  })
  page.on('request', (request) => {
    const url = request.url()
    const expectedExternal =
      url.startsWith(MAP_STYLE_URL) ||
      (mapStyle === 'failover' && url.startsWith(CARTO_TILE_ORIGIN))
    if (!isLocalAppUrl(url) && !isInProcessBrowserUrl(url) && !expectedExternal) {
      issues.push(`unexpected external request: ${url}`)
    }
  })
  page.on('requestfailed', (request) => {
    if (isLocalAppUrl(request.url())) {
      issues.push(`local request failed: ${request.url()} (${request.failure()?.errorText ?? 'unknown'})`)
    }
  })
  page.on('response', (response) => {
    if (isLocalAppUrl(response.url()) && response.status() >= 400) {
      issues.push(`local response ${response.status()}: ${response.url()}`)
    }
  })

  return issues
}

export function expectNoPageIssues(issues: readonly string[]): void {
  expect(issues).toEqual([])
}

export async function clickVehicleMarker(page: Page, vehicleId: string): Promise<void> {
  const readPoint = () =>
    page.evaluate((targetId) => {
      const diagnostics = (
        window as typeof window & { __fleetMapDiagnostics?: MapDiagnostics }
      ).__fleetMapDiagnostics
      if (!diagnostics || diagnostics.isCameraMoving()) {
        return null
      }
      return diagnostics.getRenderedVehiclePoint(targetId)
    }, vehicleId)

  await expect.poll(readPoint, { timeout: 10_000 }).not.toBeNull()
  const point = await readPoint()
  const canvas = page.locator('.maplibregl-canvas')
  const box = await canvas.boundingBox()
  if (!point || !box) {
    throw new Error(`Could not resolve a rendered MapLibre point for ${vehicleId}.`)
  }

  await page.mouse.click(box.x + point.x, box.y + point.y)
}
