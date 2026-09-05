import { expect, test } from '@playwright/test'
import { expectNoPageIssues, monitorAppPage } from './support/appHarness'

test.describe('alert history and fleet analytics', () => {
  test('filters history, renders chart series, and keeps a live critical event consistent', async ({
    page,
  }) => {
    const issues = await monitorAppPage(page)
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/insights')

    await expect(page.getByRole('heading', { level: 1, name: 'Alerts & analytics' })).toBeVisible()
    await expect(page.getByTestId('fleet-charts')).toBeVisible()
    await expect(page.getByTestId('alert-history')).toBeVisible()
    await expect(page.getByTestId('fleet-charts-summary')).toContainText('%')
    await expect(page.getByTestId('fleet-charts-summary')).toContainText('km/h')
    await expect(page.getByText('Average battery and average speed time series')).toBeVisible()
    await expect(page.getByText('Battery by vehicle from the latest sample')).toBeVisible()
    await expect(page.getByText('Vehicle status distribution from the latest sample')).toBeVisible()
    await expect(page.getByTestId('fleet-charts')).toHaveAttribute('data-window', '2m')
    await page.getByTestId('chart-window-30s').click()
    await expect(page.getByTestId('fleet-charts')).toHaveAttribute('data-window', '30s')

    const initialCount = await page.getByTestId('alert-filter-count').innerText()
    expect(initialCount).toMatch(/Showing .+ of .+/)

    await page.getByTestId('alert-priority-filter-critical').click()
    await expect(page.locator('[data-testid^="alert-history-row-"][data-priority="critical"]').first()).toBeVisible()
    await page.getByLabel('Alert search').fill('no-such-alert')
    await expect(page.getByTestId('alert-history-empty')).toBeVisible()
    await page.getByRole('button', { name: 'Reset filters' }).click()
    await expect(page.getByLabel('Alert search')).toBeFocused()
    await expect(page.getByTestId('alert-filter-count')).toHaveText(initialCount)

    await page.goto('/fleet')
    await expect(page.getByTestId('fleet-map')).toHaveAttribute('data-map-ready', 'true', {
      timeout: 15_000,
    })
    await expect(page.getByTestId('live-alert-banner')).toHaveAttribute('data-live-count', '0')

    await page.getByTestId('demo-trigger-critical').click()
    await expect(page.getByTestId('live-alert-banner')).toHaveAttribute('data-live-count', '1')
    await expect(page.getByTestId('live-alert-banner')).toContainText('Critical')
    await page.getByTestId('live-alert-banner').getByRole('button', { name: 'View vehicle' }).click()
    await expect(page.getByTestId('selected-vehicle-panel')).toContainText('vehicle-01')
    await expect(page.getByTestId('selected-vehicle-panel')).toContainText('Critical')
    await expect(page.getByTestId('vehicle-row-vehicle-01')).toHaveAttribute('data-health', 'critical')

    await page.getByRole('link', { name: 'Insights' }).click()
    const latestRow = page.locator('[data-testid^="alert-history-row-"]').first()
    await expect(latestRow).toHaveAttribute('data-vehicle-id', 'vehicle-01')
    await expect(latestRow).toHaveAttribute('data-priority', 'critical')
    await expect(page.getByTestId('fleet-charts')).toHaveAttribute('data-latest-critical', /[1-9]/)
    await expect(page.getByTestId('fleet-charts')).toHaveAttribute('data-selected-vehicle', 'vehicle-01')
    await expect(page.getByText('Average battery and speed vs Haedam 01')).toBeVisible()

    const acknowledgeButton = latestRow.getByRole('button', { name: 'Acknowledge' })
    await acknowledgeButton.click()
    await expect(latestRow.getByText('Acknowledged')).toBeVisible()
    await expect(page.getByTestId('live-alert-banner')).toHaveAttribute('data-live-count', '0')

    await page.keyboard.press('Tab')
    expectNoPageIssues(issues)
  })

  test('keeps insights layout usable at 1280x720', async ({ page }) => {
    const issues = await monitorAppPage(page)
    await page.setViewportSize({ width: 1280, height: 720 })
    await page.goto('/insights')
    await expect(page.getByTestId('fleet-charts')).toBeVisible()
    await expect(page.getByTestId('alert-history')).toBeVisible()
    await expect(page.getByRole('heading', { level: 1, name: 'Alerts & analytics' })).toBeVisible()
    expectNoPageIssues(issues)
  })
})
