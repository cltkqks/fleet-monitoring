import { expect, test } from '@playwright/test'
import { expectNoPageIssues, monitorAppPage } from './support/appHarness'

test.describe('fleet monitoring dashboard', () => {
  test('shows KPI totals, combined filters, and list-map selection at 1440x900', async ({
    page,
  }) => {
    const issues = await monitorAppPage(page)
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/fleet')
    await expect(page.getByTestId('fleet-map')).toHaveAttribute('data-map-ready', 'true', {
      timeout: 15_000,
    })

    const total = Number(await page.getByTestId('kpi-total').innerText())
    const normal = Number(await page.getByTestId('kpi-count-normal').innerText())
    const warning = Number(await page.getByTestId('kpi-count-warning').innerText())
    const critical = Number(await page.getByTestId('kpi-count-critical').innerText())
    const offline = Number(await page.getByTestId('kpi-count-offline').innerText())
    const moving = Number(await page.getByTestId('kpi-motion-moving').innerText())
    const idle = Number(await page.getByTestId('kpi-motion-idle').innerText())
    expect(total).toBe(12)
    expect(normal + warning + critical + offline).toBe(total)
    expect(moving + idle).toBe(total)

    await expect(page.getByTestId('selected-vehicle-panel')).toContainText('vehicle-05')
    await expect(page.getByTestId('selected-vehicle-panel')).toContainText('Critical')
    await page.getByTestId('vehicle-list').press('Escape')
    await expect(page.getByText(/Select a map marker or list row/)).toBeVisible()

    await page.getByTestId('kpi-health-warning').click()
    await expect(page.getByTestId('vehicle-filter-count')).toContainText(
      'Showing 2 of 12 on list and map',
    )
    await expect(page.getByTestId('vehicle-list').locator('tbody tr')).toHaveCount(2)
    await expect(page.getByTestId('fleet-map')).toHaveAttribute('data-vehicle-count', '2')

    await page.getByLabel('Vehicle search').fill('Haedam 09')
    await expect(page.getByTestId('vehicle-row-vehicle-09')).toBeVisible()
    await expect(page.getByTestId('vehicle-row-vehicle-03')).toHaveCount(0)
    await expect(page.getByTestId('fleet-map')).toHaveAttribute('data-vehicle-count', '1')

    await page.getByLabel('Vehicle search').fill('no-such-vehicle')
    await expect(page.getByTestId('vehicle-list-empty')).toBeVisible()
    await page.getByRole('button', { name: 'Reset filters' }).click()
    await expect(page.getByLabel('Vehicle search')).toBeFocused()
    await expect(page.getByTestId('vehicle-list').locator('tbody tr')).toHaveCount(12)

    await page.getByTestId('vehicle-row-vehicle-05').scrollIntoViewIfNeeded()
    await page.getByTestId('vehicle-row-vehicle-05').click()
    const panel = page.getByTestId('selected-vehicle-panel')
    await expect(panel).toContainText('vehicle-05')
    await expect(panel.getByText('LiDAR', { exact: true })).toBeHidden()
    await panel.getByText('More telemetry').click()
    await expect(panel.getByText('LiDAR', { exact: true })).toBeVisible()
    await expect(page.getByTestId('vehicle-row-vehicle-05')).toHaveAttribute('data-health', 'critical')
    await expect(page.locator('.maplibregl-popup')).toContainText('Haedam 05')

    await page.getByTestId('vehicle-list').press('ArrowDown')
    await expect(page.getByTestId('selected-vehicle-panel')).toContainText('vehicle-06')

    const updatedBefore = await page.getByTestId('vehicle-row-vehicle-01').getAttribute('data-last-updated')
    await expect
      .poll(async () => page.getByTestId('vehicle-row-vehicle-01').getAttribute('data-last-updated'), {
        timeout: 8_000,
      })
      .not.toBe(updatedBefore)

    expectNoPageIssues(issues)
  })

  test('keeps layout and hidden-selection behavior inside 1280x720', async ({ page }) => {
    const issues = await monitorAppPage(page)
    await page.setViewportSize({ width: 1280, height: 720 })
    await page.goto('/fleet')
    await expect(page.getByTestId('fleet-map')).toHaveAttribute('data-map-ready', 'true', {
      timeout: 15_000,
    })

    await page.getByTestId('vehicle-row-vehicle-01').click()
    await page.getByTestId('health-filter-critical').click()
    await expect(page.getByTestId('selected-hidden-notice')).toBeVisible()
    await expect(page.getByTestId('selected-vehicle-panel')).toContainText('vehicle-01')
    await expect(page.getByTestId('fleet-map')).toHaveAttribute('data-vehicle-count', '2')
    await expect(page.getByText(/selected kept on map/i)).toBeVisible()

    const overflow = await page.evaluate(() => ({
      document: document.documentElement.scrollHeight,
      viewport: window.innerHeight,
      workspace: document.querySelector('[data-fleet-workspace]')?.getBoundingClientRect().bottom,
      mapHeight: document.querySelector('[data-testid="fleet-map"]')?.getBoundingClientRect().height ?? 0,
      overviewHeight: document.querySelector('[data-fleet-overview]')?.getBoundingClientRect().height ?? 0,
    }))
    expect(overflow.workspace ?? 0).toBeLessThanOrEqual(overflow.viewport + 1)
    expect(overflow.mapHeight).toBeGreaterThan(overflow.overviewHeight)
    expect(overflow.mapHeight).toBeGreaterThanOrEqual(280)

    expectNoPageIssues(issues)
  })
})
