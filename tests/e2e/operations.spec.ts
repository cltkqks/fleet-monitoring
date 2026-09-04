import { expect, test } from '@playwright/test'
import { expectNoPageIssues, monitorAppPage } from './support/appHarness'

test.describe('operations maintenance schedule', () => {
  test('filters the schedule, changes status, and keeps the vehicle reference', async ({
    page,
  }) => {
    const issues = await monitorAppPage(page)

    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/operations')
    await expect(page.getByRole('heading', { level: 1, name: '운영' })).toBeVisible()
    await expect(page.getByTestId('operations-schedule')).toBeVisible()
    await expect(page.getByTestId('operation-filter-count')).toContainText('12건 중')

    await page.getByTestId('operation-status-filter-blocked').click()
    await expect(page.locator('[data-testid^="operation-row-"][data-status="blocked"]').first()).toBeVisible()
    await page.getByLabel('정비 검색').fill('없는일정')
    await expect(page.getByTestId('operations-empty')).toBeVisible()
    await page.getByRole('button', { name: '필터 초기화' }).click()
    await expect(page.getByLabel('정비 검색')).toBeFocused()

    await page.getByTestId('operation-status-filter-scheduled').click()
    const scheduledRow = page.locator('[data-testid^="operation-row-"][data-status="scheduled"]').first()
    await scheduledRow.click()
    const vehicleId = await page.getByTestId('operations-detail-vehicle').innerText()
    expect(vehicleId).toMatch(/vehicle-\d+/)

    await page.getByTestId('operation-transition-in-progress').click()
    await expect(page.getByTestId('operations-detail-status')).toHaveText('진행 중')

    await page.getByTestId('operations-open-vehicle').click()
    await expect(page).toHaveURL(/\/fleet/)
    await expect(page.getByTestId('selected-vehicle-panel')).toContainText(
      vehicleId.match(/vehicle-\d+/)?.[0] ?? 'vehicle-',
    )

    expectNoPageIssues(issues)
  })
})
