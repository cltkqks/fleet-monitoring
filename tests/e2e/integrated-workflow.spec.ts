import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { expectNoPageIssues, monitorAppPage } from './support/appHarness'

interface FleetDiagnostics {
  readonly running: boolean
  readonly listenerCount: number
  readonly intervalMs: number
  readonly maxTrailLength: number
  readonly alertCount: number
  readonly analyticsCount: number
  readonly commandCount: number
}

async function readDiagnostics(page: Page): Promise<FleetDiagnostics> {
  return page.evaluate(() =>
    (window as unknown as { __fleetDiagnostics: FleetDiagnostics }).__fleetDiagnostics,
  )
}

test.describe('integrated fleet workflow and quality', () => {
  test('runs the deterministic Mock incident, analytics, pause, and command flow across routes', async ({
    page,
  }) => {
    const issues = await monitorAppPage(page)
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/fleet')
    await expect(page.getByTestId('fleet-map')).toHaveAttribute('data-map-ready', 'true', {
      timeout: 15_000,
    })
    expect(await readDiagnostics(page)).toMatchObject({ running: true, listenerCount: 1 })

    await page.getByTestId('demo-prepare-normal').click()
    await expect(page.getByTestId('selected-vehicle-panel')).toContainText('vehicle-01')
    await expect(page.getByTestId('vehicle-row-vehicle-01')).toHaveAttribute('data-health', 'normal')
    await page.getByTestId('demo-trigger-warning').click()
    await expect(page.getByTestId('vehicle-row-vehicle-01')).toHaveAttribute('data-health', 'warning')
    await expect(page.getByTestId('live-alert-banner')).toContainText('Warning')
    await page.getByTestId('demo-trigger-critical').click()
    await expect(page.getByTestId('vehicle-row-vehicle-01')).toHaveAttribute('data-health', 'critical')
    await expect(page.getByTestId('live-alert-banner')).toContainText('Critical')

    await page.getByRole('link', { name: '4 Open alerts & charts' }).click()
    await expect(page).toHaveURL(/\/insights$/)
    const latestAlert = page.locator('[data-testid^="alert-history-row-"]').first()
    await expect(latestAlert).toHaveAttribute('data-vehicle-id', 'vehicle-01')
    await expect(latestAlert).toHaveAttribute('data-priority', 'critical')
    await expect(page.getByTestId('fleet-charts')).toHaveAttribute('data-latest-critical', /[2-9]/)

    await page.getByRole('link', { name: 'Operations' }).click()
    await expect(page.getByTestId('operations-detail-vehicle')).toContainText('vehicle-01')
    await expect(page.getByText('Same vehicle as the fleet selection.')).toBeVisible()
    await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Fleet' }).click()
    await expect(page.getByTestId('selected-vehicle-panel')).toContainText('vehicle-01')
    await expect(page.locator('.maplibregl-map')).toHaveCount(1)
    await expect(page.locator('.maplibregl-canvas')).toHaveCount(1)
    expect(await readDiagnostics(page)).toMatchObject({ running: true, listenerCount: 1 })

    await page.getByTestId('stream-toggle').click()
    await expect(page.getByTestId('connection-status')).toHaveAttribute('data-state', 'paused')
    await expect(page.getByTestId('map-transport-state')).toContainText('last received positions')
    await expect(page.getByTestId('command-emergency-stop')).toBeDisabled()
    expect(await readDiagnostics(page)).toMatchObject({ running: false, listenerCount: 1 })
    const updatedBeforePause = await page
      .getByTestId('vehicle-row-vehicle-01')
      .getAttribute('data-last-updated')
    await page.waitForTimeout(1_250)
    expect(
      await page.getByTestId('vehicle-row-vehicle-01').getAttribute('data-last-updated'),
    ).toBe(updatedBeforePause)

    await page.getByRole('link', { name: 'Insights' }).click()
    await expect(page).toHaveURL(/\/insights$/)
    await expect(page.getByTestId('connection-status')).toHaveAttribute('data-state', 'paused')
    await page.getByRole('button', { name: 'Resume live' }).click()
    await expect(page.getByTestId('connection-status')).toHaveAttribute('data-state', 'live')

    await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Fleet' }).click()
    expect(await readDiagnostics(page)).toMatchObject({ running: true, listenerCount: 1 })
    await expect
      .poll(() => page.getByTestId('vehicle-row-vehicle-01').getAttribute('data-last-updated'))
      .not.toBe(updatedBeforePause)

    await page.getByTestId('command-emergency-stop').scrollIntoViewIfNeeded()
    await page.getByTestId('command-emergency-stop').click()
    await page.getByRole('button', { name: 'Execute' }).click()
    await expect(page.getByTestId('command-status')).toHaveAttribute('data-status', 'succeeded', {
      timeout: 5_000,
    })
    await page.getByText('More telemetry').click()
    await expect(page.getByTestId('selected-speed')).toBeVisible()
    await expect(page.getByTestId('selected-speed')).toContainText('0.0 km/h')
    const finalDiagnostics = await readDiagnostics(page)
    expect(finalDiagnostics.listenerCount).toBe(1)
    expect(finalDiagnostics.maxTrailLength).toBeLessThanOrEqual(60)
    expect(finalDiagnostics.alertCount).toBeLessThanOrEqual(100)
    expect(finalDiagnostics.analyticsCount).toBeLessThanOrEqual(120)
    expect(finalDiagnostics.commandCount).toBeLessThanOrEqual(50)
    expectNoPageIssues(issues)
  })

  test('supports keyboard-only selection, visible focus, dialog trap/return, landmarks, and reduced motion', async ({
    page,
  }) => {
    const issues = await monitorAppPage(page)
    await page.setViewportSize({ width: 1280, height: 720 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/fleet')
    await expect(page.getByTestId('fleet-map')).toHaveAttribute('data-map-ready', 'true', {
      timeout: 15_000,
    })

    await expect(page.locator('main')).toHaveCount(1)
    await expect(page.locator('h1')).toHaveCount(1)
    await expect(page.getByRole('navigation', { name: 'Main navigation' })).toBeVisible()
    await expect(page.getByRole('region', { name: 'Global alerts' })).toBeVisible()
    await page.keyboard.press('Tab')
    await expect(page.getByRole('link', { name: 'Skip to main content' })).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.locator('main')).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(page.getByTestId('kpi-health-normal')).toBeFocused()
    const focusStyle = await page.getByTestId('kpi-health-normal').evaluate((element) => {
      const style = getComputedStyle(element)
      return { outlineStyle: style.outlineStyle, outlineWidth: Number.parseFloat(style.outlineWidth) }
    })
    expect(focusStyle.outlineStyle).not.toBe('none')
    expect(focusStyle.outlineWidth).toBeGreaterThanOrEqual(3)

    for (let index = 0; index < 30; index += 1) {
      if (await page.locator('[data-testid^="vehicle-row-"][tabindex="0"]').evaluate((element) => element === document.activeElement)) {
        break
      }
      await page.keyboard.press('Tab')
    }
    await expect(page.locator('[data-testid^="vehicle-row-"][tabindex="0"]')).toBeFocused()
    await page.keyboard.press('Home')
    await expect(page.getByTestId('vehicle-row-vehicle-01')).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.getByTestId('selected-vehicle-panel')).toContainText('vehicle-01')

    for (let index = 0; index < 8; index += 1) {
      if (await page.getByTestId('command-emergency-stop').evaluate((element) => element === document.activeElement)) {
        break
      }
      await page.keyboard.press('Tab')
    }
    await expect(page.getByTestId('command-emergency-stop')).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('button', { name: 'Cancel' })).toBeFocused()
    await page.keyboard.press('Shift+Tab')
    await expect(page.getByRole('button', { name: 'Execute' })).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(page.getByRole('button', { name: 'Cancel' })).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(page.getByTestId('command-emergency-stop')).toBeFocused()

    const transitionDuration = await page
      .getByRole('link', { name: 'Skip to main content' })
      .evaluate((element) => getComputedStyle(element).transitionDuration)
    expect(Number.parseFloat(transitionDuration)).toBeLessThanOrEqual(0.00001)

    const contrastRatios = await page.evaluate(() => {
      const root = getComputedStyle(document.documentElement)
      const pairs = [
        ['--color-text-default', '--color-surface'],
        ['--color-text-muted', '--color-surface'],
        ['--color-status-warning-text', '--color-status-warning-surface'],
        ['--color-status-critical-text', '--color-status-critical-surface'],
      ] as const
      const rgb = (hex: string) => {
        const value = hex.trim().replace('#', '')
        return [0, 2, 4].map((offset) => Number.parseInt(value.slice(offset, offset + 2), 16) / 255)
      }
      const luminance = (hex: string) => {
        const [red = 0, green = 0, blue = 0] = rgb(hex).map((channel) =>
          channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
        )
        return 0.2126 * red + 0.7152 * green + 0.0722 * blue
      }
      return pairs.map(([foreground, background]) => {
        const light = Math.max(
          luminance(root.getPropertyValue(foreground)),
          luminance(root.getPropertyValue(background)),
        )
        const dark = Math.min(
          luminance(root.getPropertyValue(foreground)),
          luminance(root.getPropertyValue(background)),
        )
        return (light + 0.05) / (dark + 0.05)
      })
    })
    expect(contrastRatios.every((ratio) => ratio >= 4.5)).toBe(true)
    expectNoPageIssues(issues)
  })

  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 1280, height: 720 },
    { width: 1024, height: 900 },
  ]) {
    test(`keeps the fleet workspace usable at ${viewport.width}x${viewport.height}`, async ({
      page,
    }, testInfo) => {
      const issues = await monitorAppPage(page)
      await page.setViewportSize(viewport)
      await page.goto('/fleet')
      await expect(page.getByTestId('fleet-map')).toHaveAttribute('data-map-ready', 'true', {
        timeout: 15_000,
      })
      await page.getByTestId('vehicle-row-vehicle-01').click()
      await page.locator('main').evaluate((element) => element.scrollTo({ top: 0 }))
      await page.waitForTimeout(500)
      await page.screenshot({
        path: testInfo.outputPath(`fleet-${viewport.width}x${viewport.height}.png`),
      })

      const layout = await page.evaluate(() => ({
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight,
        documentWidth: document.documentElement.scrollWidth,
        mainScrollHeight: document.querySelector('main')?.scrollHeight ?? 0,
        workspaceBottom: document.querySelector('[data-fleet-workspace]')?.getBoundingClientRect().bottom ?? 0,
        rootScrollY: window.scrollY,
      }))
      expect(layout.documentWidth).toBeLessThanOrEqual(layout.viewportWidth + 1)
      expect(layout.rootScrollY).toBe(0)
      if (viewport.width > 1024) {
        expect(layout.workspaceBottom).toBeLessThanOrEqual(layout.viewportHeight + 1)
      } else {
        expect(layout.mainScrollHeight).toBeLessThanOrEqual(layout.viewportHeight * 2)
      }
      await expect(page.getByTestId('mock-demo-controls')).toBeVisible()
      await expect(page.getByTestId('stream-toggle')).toBeVisible()
      await expect(page.getByRole('button', { name: 'Fit to fleet' })).toBeVisible()
      expectNoPageIssues(issues)
    })
  }
})
