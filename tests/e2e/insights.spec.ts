import { expect, test } from '@playwright/test'
import { expectNoPageIssues, monitorAppPage } from './support/appHarness'

test.describe('alert history and fleet analytics', () => {
  test('filters history, renders chart series, and keeps a live critical event consistent', async ({
    page,
  }) => {
    const issues = await monitorAppPage(page)
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/insights')

    await expect(page.getByRole('heading', { level: 1, name: '알림·분석' })).toBeVisible()
    await expect(page.getByTestId('fleet-charts')).toBeVisible()
    await expect(page.getByTestId('alert-history')).toBeVisible()
    await expect(page.getByTestId('fleet-charts-summary')).toContainText('%')
    await expect(page.getByTestId('fleet-charts-summary')).toContainText('km/h')
    await expect(page.getByText('평균 배터리와 평균 속도 시계열')).toBeVisible()
    await expect(page.getByText('최근 샘플 기준 차량 상태 분포')).toBeVisible()

    const initialCount = await page.getByTestId('alert-filter-count').innerText()
    expect(initialCount).toMatch(/건 중 .+건 표시/)

    await page.getByTestId('alert-priority-filter-critical').click()
    await expect(page.locator('[data-testid^="alert-history-row-"][data-priority="critical"]').first()).toBeVisible()
    await page.getByLabel('알림 검색').fill('없는알림')
    await expect(page.getByTestId('alert-history-empty')).toBeVisible()
    await page.getByRole('button', { name: '필터 초기화' }).click()
    await expect(page.getByLabel('알림 검색')).toBeFocused()
    await expect(page.getByTestId('alert-filter-count')).toHaveText(initialCount)

    await page.goto('/fleet')
    await expect(page.getByTestId('fleet-map')).toHaveAttribute('data-map-ready', 'true', {
      timeout: 15_000,
    })
    await expect(page.getByTestId('live-alert-banner')).toHaveAttribute('data-live-count', '0')

    await page.getByTestId('demo-trigger-critical').click()
    await expect(page.getByTestId('live-alert-banner')).toHaveAttribute('data-live-count', '1')
    await expect(page.getByTestId('live-alert-banner')).toContainText('심각')
    await page.getByTestId('live-alert-banner').getByRole('button', { name: '차량 보기' }).click()
    await expect(page.getByTestId('selected-vehicle-panel')).toContainText('vehicle-01')
    await expect(page.getByTestId('selected-vehicle-panel')).toContainText('심각')
    await expect(page.getByTestId('vehicle-row-vehicle-01')).toHaveAttribute('data-health', 'critical')

    await page.getByRole('link', { name: '알림·분석' }).click()
    const latestRow = page.locator('[data-testid^="alert-history-row-"]').first()
    await expect(latestRow).toHaveAttribute('data-vehicle-id', 'vehicle-01')
    await expect(latestRow).toHaveAttribute('data-priority', 'critical')
    await expect(page.getByTestId('fleet-charts')).toHaveAttribute('data-latest-critical', /[1-9]/)

    await page.keyboard.press('Tab')
    expectNoPageIssues(issues)
  })

  test('keeps insights layout usable at 1280x720', async ({ page }) => {
    const issues = await monitorAppPage(page)
    await page.setViewportSize({ width: 1280, height: 720 })
    await page.goto('/insights')
    await expect(page.getByTestId('fleet-charts')).toBeVisible()
    await expect(page.getByTestId('alert-history')).toBeVisible()
    await expect(page.getByRole('heading', { level: 1, name: '알림·분석' })).toBeVisible()
    expectNoPageIssues(issues)
  })
})
