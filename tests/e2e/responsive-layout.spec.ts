import { expect, test } from '@playwright/test'
import { expectNoPageIssues, monitorAppPage } from './support/appHarness'

test('keeps fleet selection and operational actions readable at phone width', async ({ page }) => {
  const issues = await monitorAppPage(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/fleet')

  await expect(page.getByTestId('kpi-health-normal')).toBeHidden()
  await page.getByRole('button', { name: 'Show all metrics' }).click()
  await expect(page.getByTestId('kpi-health-normal')).toBeVisible()
  await expect(page.getByTestId('demo-prepare-normal')).toBeHidden()
  await page.getByRole('button', { name: 'Show demo controls' }).click()
  await expect(page.getByTestId('demo-prepare-normal')).toBeVisible()

  await expect(page.getByTestId('vehicle-list')).toBeHidden()
  await page.getByText('Vehicles', { exact: true }).click()
  await expect(page.getByTestId('vehicle-list')).toBeVisible()
  await expect(page.getByTestId('fleet-map')).toBeHidden()
  await page.getByTestId('vehicle-row-vehicle-01').click()
  await expect(page.getByTestId('vehicle-row-vehicle-01')).toHaveAttribute('data-selected', 'true')
  await expect(page.getByTestId('selected-vehicle-panel')).toBeInViewport()
  await expect(page.getByRole('navigation', { name: 'Main navigation' })).toBeInViewport()
  await page.getByText('Map', { exact: true }).click()
  await expect(page.getByTestId('fleet-map')).toBeVisible()
  await expect(page.getByTestId('vehicle-list')).toBeHidden()
  await page.getByText('Vehicles', { exact: true }).click()
  await expect(page.getByTestId('vehicle-row-vehicle-01')).toHaveAttribute('data-selected', 'true')
  await expect(page.getByTestId('selected-vehicle-panel')).toBeVisible()

  await page.goto('/operations')
  const firstOperation = page.locator('[data-testid^="operation-row-"]').first()
  await firstOperation.scrollIntoViewIfNeeded()
  await expect(firstOperation.locator('[data-label="Status"]')).toBeVisible()
  await expect(firstOperation.locator('[data-label="Work"]')).toContainText('LiDAR')
  await expect(firstOperation).toBeInViewport({ ratio: 0.1 })
  const horizontalOverflow = await page.evaluate(() => {
    const main = document.querySelector('main')
    return main ? main.scrollWidth > main.clientWidth : true
  })
  expect(horizontalOverflow).toBe(false)

  expectNoPageIssues(issues)
})

test('keeps alert actions accessible in mobile cards', async ({ page }) => {
  const issues = await monitorAppPage(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/insights')

  await page.getByText('More filters', { exact: true }).click()
  await expect(page.getByTestId('alert-category-filter-all')).toBeVisible()
  const firstAlert = page.locator('[data-testid^="alert-history-row-"]').first()
  await firstAlert.scrollIntoViewIfNeeded()
  await expect(firstAlert.getByRole('button', { name: 'Acknowledge' })).toBeVisible()
  const horizontalOverflow = await page.evaluate(() => {
    const main = document.querySelector('main')
    return main ? main.scrollWidth > main.clientWidth : true
  })
  expect(horizontalOverflow).toBe(false)

  expectNoPageIssues(issues)
})
