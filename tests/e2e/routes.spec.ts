import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { expectNoPageIssues, monitorAppPage } from './support/appHarness'

async function navigateWithoutRuntimeIssues(page: Page, path: string, issues: readonly string[]) {
  await page.goto(path)
  await expect(page.locator('main')).toBeVisible()
  expectNoPageIssues(issues)
}

test('renders the three application routes without browser errors', async ({ page }) => {
  const issues = await monitorAppPage(page)
  await navigateWithoutRuntimeIssues(page, '/fleet', issues)
  await expect(page.getByRole('heading', { level: 1, name: 'Fleet overview' })).toBeVisible()

  await navigateWithoutRuntimeIssues(page, '/insights', issues)
  await expect(page.getByRole('heading', { level: 1, name: 'Alerts & analytics' })).toBeVisible()

  await navigateWithoutRuntimeIssues(page, '/operations', issues)
  await expect(page.getByRole('heading', { level: 1, name: 'Operations' })).toBeVisible()
})

test('renders a 404 page without browser errors', async ({ page }) => {
  const issues = await monitorAppPage(page)
  await navigateWithoutRuntimeIssues(page, '/unknown-path', issues)

  await expect(
    page.getByRole('heading', { level: 1, name: 'That screen could not be found.' }),
  ).toBeVisible()
  await expect(page.getByRole('link', { name: 'Back to fleet' })).toBeVisible()
})
