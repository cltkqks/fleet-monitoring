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
  await expect(page.getByRole('heading', { level: 1, name: '함대 관제 개요' })).toBeVisible()

  await navigateWithoutRuntimeIssues(page, '/insights', issues)
  await expect(page.getByRole('heading', { level: 1, name: '알림·분석' })).toBeVisible()

  await navigateWithoutRuntimeIssues(page, '/operations', issues)
  await expect(page.getByRole('heading', { level: 1, name: '운영' })).toBeVisible()
})

test('renders a 404 page without browser errors', async ({ page }) => {
  const issues = await monitorAppPage(page)
  await navigateWithoutRuntimeIssues(page, '/unknown-path', issues)

  await expect(
    page.getByRole('heading', { level: 1, name: '요청한 화면을 찾을 수 없습니다.' }),
  ).toBeVisible()
  await expect(page.getByRole('link', { name: '관제로 돌아가기' })).toBeVisible()
})
