import { expect, test } from '@playwright/test'
import { expectNoPageIssues, monitorAppPage } from './support/appHarness'

test.describe('vehicle command workflow', () => {
  test('requires confirmation for high-risk commands and reflects outcomes', async ({ page }) => {
    const issues = await monitorAppPage(page)
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/fleet')
    await expect(page.getByTestId('fleet-map')).toHaveAttribute('data-map-ready', 'true', {
      timeout: 15_000,
    })

    await page.getByTestId('vehicle-row-vehicle-01').click()
    await expect(page.getByTestId('vehicle-command-panel')).toBeVisible()
    await expect(page.getByTestId('command-emergency-stop')).toContainText('Simulation')

    await page.getByTestId('command-emergency-stop').click()
    await expect(page.getByTestId('command-confirm-dialog')).toBeVisible()
    await expect(page.getByTestId('command-confirm-vehicle')).toContainText('vehicle-01')
    await expect(page.getByTestId('command-status-empty')).toBeVisible()

    await page.keyboard.press('Escape')
    await expect(page.getByTestId('command-confirm-dialog')).toHaveCount(0)
    await expect(page.getByTestId('command-emergency-stop')).toBeFocused()

    await page.getByTestId('command-emergency-stop').click()
    await page.getByRole('button', { name: 'Cancel' }).click()
    await expect(page.getByTestId('command-confirm-dialog')).toHaveCount(0)
    await expect(page.getByTestId('command-status-empty')).toBeVisible()

    await page.getByTestId('command-emergency-stop').click()
    await page.getByRole('button', { name: 'Execute' }).click()
    await expect(page.getByTestId('command-status')).toHaveAttribute('data-status', 'queued')
    await expect(page.getByTestId('command-emergency-stop')).toBeDisabled()
    await expect(page.getByTestId('command-status')).toHaveAttribute('data-status', 'succeeded', {
      timeout: 5_000,
    })
    await expect(page.getByTestId('command-history')).toBeVisible()
    await page.getByText('More telemetry').click()
    await expect(page.getByTestId('selected-speed')).toBeVisible()
    await expect(page.getByTestId('selected-speed')).toContainText('0.0 km/h')
    await expect(page.getByTestId('live-alert-banner')).toContainText('Command')

    await page.getByTestId('vehicle-row-vehicle-07').click()
    await page.getByTestId('command-reroute').click()
    await expect(page.getByTestId('command-confirm-dialog')).toHaveCount(0)
    await expect(page.getByTestId('command-status')).toHaveAttribute('data-status', 'failed', {
      timeout: 5_000,
    })
    await expect(page.getByTestId('command-retry-hint')).toBeVisible()
    await expect(page.getByTestId('command-reroute')).toBeEnabled()

    expectNoPageIssues(issues)
  })
})
