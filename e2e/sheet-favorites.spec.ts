import { expect, test, type Page } from '@playwright/test'

type Gallery = 'Characters' | 'NPCs'

async function openGallery(page: Page, name: Gallery) {
  await page.getByRole('button', { name, exact: true }).first().click()
}

async function createSheets(page: Page, gallery: Gallery, names: string[]) {
  await openGallery(page, gallery)
  for (const name of names) {
    // At phone widths the New button is icon-only.
    await page.locator('.empty-state__actions, .page-head__actions').locator(':scope > button').last().click()
    await page.getByLabel('Character Name').fill(name)
    await page.getByRole('button', { name: 'Create', exact: true }).click()
    await expect(page.locator('.sheet-page__content')).toBeVisible()
    await openGallery(page, gallery)
    await expect(page.locator('.card-name', { hasText: name })).toBeVisible()
  }
}

test('favorites pin within each gallery and follow the selected sort after reload', async ({ page }) => {
  await page.goto('./')
  await createSheets(page, 'Characters', ['Bram', 'Zara', 'Ada'])
  const names = page.locator('.card-name, .character-list__name')
  const zara = page.getByRole('button', { name: 'Favorite Zara' })
  await page.mouse.move(0, 0)
  await expect(zara).toHaveCSS('opacity', '0')
  await page.locator('.card', { hasText: 'Zara' }).hover()
  await expect(zara).toHaveCSS('opacity', '1')
  await zara.click()
  await expect(names).toHaveText(['Zara', 'Ada', 'Bram'])

  await page.getByRole('tab', { name: 'List view' }).click()
  await expect(zara).toHaveCSS('opacity', '1')
  const bram = page.getByRole('button', { name: 'Favorite Bram' })
  await page.locator('.character-list__main', { hasText: 'Bram' }).focus()
  await page.keyboard.press('Tab')
  await expect(bram).toBeFocused()
  await expect(bram).toHaveCSS('opacity', '1')
  await page.keyboard.press('Space')
  await expect(names).toHaveText(['Bram', 'Zara', 'Ada'])
  await page.getByRole('button', { name: 'Sort characters' }).click()
  await page.getByRole('button', { name: 'Date created' }).click()
  await page.keyboard.press('Escape')
  await expect(names).toHaveText(['Zara', 'Bram', 'Ada'])

  await createSheets(page, 'NPCs', ['Ada', 'Zara'])
  await expect(zara).toHaveAttribute('aria-pressed', 'false')
  await page.locator('.card', { hasText: 'Zara' }).hover()
  await zara.click()
  await expect(names).toHaveText(['Zara', 'Ada'])

  await page.reload()
  await openGallery(page, 'Characters')
  await expect(names).toHaveText(['Zara', 'Bram', 'Ada'])
  await expect(zara).toHaveAttribute('aria-pressed', 'true')
  await zara.click()
  await expect(names).toHaveText(['Bram', 'Ada', 'Zara'])
  await openGallery(page, 'NPCs')
  await expect(names).toHaveText(['Zara', 'Ada'])
  await expect(zara).toHaveAttribute('aria-pressed', 'true')
})

test.describe('touch screens', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 430, height: 900 } })

  test('tap the visible star in grid and list views without opening the NPC', async ({ page }) => {
    await page.goto('./')
    await createSheets(page, 'NPCs', ['Ada', 'Zara'])
    const star = page.getByRole('button', { name: 'Favorite Zara' })
    await expect(star).toHaveCSS('opacity', '1')
    await expect(star).toHaveCSS('width', '44px')
    await star.tap()
    await expect(page.locator('.card-name')).toHaveText(['Zara', 'Ada'])
    await page.getByRole('tab', { name: 'List view' }).tap()
    await page.setViewportSize({ width: 360, height: 780 })
    await star.tap()
    await expect(page.locator('.character-list__name')).toHaveText(['Ada', 'Zara'])
    await expect(star).toHaveAttribute('aria-pressed', 'false')
    await expect(page.locator('body')).toHaveJSProperty('scrollWidth', 360)

    // A tablet is wider than the phone breakpoint but still has no hover.
    await page.setViewportSize({ width: 820, height: 1180 })
    await expect(page.getByRole('button', { name: 'Favorite Ada' })).toHaveCSS('opacity', '1')
    await star.tap()
    await expect(page.locator('.character-list__name')).toHaveText(['Zara', 'Ada'])
  })
})
