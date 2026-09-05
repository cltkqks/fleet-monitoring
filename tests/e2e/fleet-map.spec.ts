import { expect, test } from '@playwright/test'
import {
  clickVehicleMarker,
  expectNoPageIssues,
  monitorAppPage,
} from './support/appHarness'

const viewports = [
  { width: 1440, height: 900 },
  { width: 1280, height: 720 },
] as const

test.describe('fleet live map', () => {
  for (const viewport of viewports) {
    test(`shows map markers, selection, and trail at ${viewport.width}x${viewport.height}`, async ({
      page,
    }) => {
      const issues = await monitorAppPage(page)
      await page.setViewportSize(viewport)
      await page.goto('/fleet')

      const map = page.getByTestId('fleet-map')
      await expect(page.getByRole('heading', { level: 1, name: 'Fleet overview' })).toBeVisible()
      await expect(map).toBeVisible()
      await expect(map).toHaveAttribute('data-map-ready', 'true', { timeout: 15_000 })
      await expect(map).toHaveAttribute('data-vehicle-count', '12')
      await expect(page.locator('.maplibregl-ctrl-attrib')).toBeVisible()
      await expect(page.getByTestId('vehicle-list').locator('tbody tr')).toHaveCount(12)

      await clickVehicleMarker(page, 'vehicle-02')
      await expect(page.getByTestId('selected-vehicle-panel')).toContainText('vehicle-02')
      await expect(page.getByTestId('vehicle-row-vehicle-02')).toHaveAttribute('data-selected', 'true')
      await expect(page.locator('.maplibregl-popup')).toContainText('Haedam 02')

      await page.getByTestId('vehicle-row-vehicle-05').scrollIntoViewIfNeeded()
      await page.getByTestId('vehicle-row-vehicle-05').click()
      const panel = page.getByTestId('selected-vehicle-panel')
      await expect(panel).toContainText('vehicle-05')
      await expect(panel).toContainText('Critical')
      await expect(panel).toContainText('Last update')
      await expect(page.locator('.maplibregl-popup')).toBeVisible()

      const latitudeBefore = await page.getByTestId('vehicle-row-vehicle-01').getAttribute('data-latitude')
      await page.getByTestId('vehicle-row-vehicle-01').scrollIntoViewIfNeeded()
      await page.getByTestId('vehicle-row-vehicle-01').click()
      await expect(page.getByTestId('selected-vehicle-panel')).toContainText('vehicle-01')
      await expect
        .poll(async () => page.getByTestId('vehicle-row-vehicle-01').getAttribute('data-latitude'), {
          timeout: 8_000,
        })
        .not.toBe(latitudeBefore)
      await expect
        .poll(async () => Number(await map.getAttribute('data-trail-length')), { timeout: 8_000 })
        .toBeGreaterThan(1)

      await page.getByRole('button', { name: 'Fit to fleet' }).click()
      await page.getByRole('button', { name: 'View selected vehicle' }).click()
      expectNoPageIssues(issues)
    })
  }

  test('keeps vehicle markers interactive when the primary style fails', async ({ page }) => {
    const issues = await monitorAppPage(page, { mapStyle: 'failover' })
    await page.setViewportSize({ width: 1280, height: 720 })
    await page.goto('/fleet')

    const map = page.getByTestId('fleet-map')
    await expect(map).toHaveAttribute('data-map-ready', 'true', { timeout: 15_000 })
    await expect(map).toHaveAttribute('data-basemap-state', 'fallback')
    await expect(map).toHaveAttribute('data-vehicle-count', '12')
    await expect(page.getByTestId('map-error')).toContainText('Vehicle positions are still shown')

    await clickVehicleMarker(page, 'vehicle-02')
    await expect(page.getByTestId('selected-vehicle-panel')).toContainText('vehicle-02')
    await expect(page.locator('.maplibregl-popup')).toContainText('Haedam 02')
    expectNoPageIssues(issues)
  })
})
