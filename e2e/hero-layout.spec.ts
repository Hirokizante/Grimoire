/**
 * Player hero geometry: attribute and resource hierarchy, compact turn actions,
 * and phone-width overflow. Runs against the production preview.
 */

import { readFileSync } from 'node:fs'
import { expect, test, type Locator, type Page } from '@playwright/test'

async function createPlayer(page: Page) {
  await page.goto('./')
  await page.getByRole('button', { name: 'Characters' }).first().click()
  await page
    .getByRole('button', { name: /Create New Character|^New$/ })
    .first()
    .click()
  await page.getByLabel('Character Name').fill('Supercalifragilisticexpialidocious Hero')
  await page.getByRole('button', { name: 'Create', exact: true }).click()
  await expect(page.locator('.hero-section')).toBeVisible()
}

async function rect(locator: Locator) {
  const box = await locator.boundingBox()
  if (!box) throw new Error('expected a visible hero element')
  return box
}

function resource(page: Page, label: string) {
  return page.locator('.hero-section .resource-bar').filter({
    has: page.locator('.resource-bar__label', { hasText: new RegExp(`^${label}$`) }),
  })
}

async function expectViewportOverlay(page: Page, content: Locator) {
  await expect(content).toBeVisible()
  const overlay = page.locator('.modal-overlay')
  const box = await rect(overlay)
  const viewport = page.viewportSize()!
  expect(Math.abs(box.x)).toBeLessThan(1)
  expect(Math.abs(box.y)).toBeLessThan(1)
  expect(Math.abs(box.width - viewport.width)).toBeLessThan(1)
  expect(Math.abs(box.height - viewport.height)).toBeLessThan(1)
}

async function expectAttributeReadoutFits(attribute: Locator) {
  const box = await rect(attribute)
  const value = attribute.locator('.attr-box__value')
  const badge = value.locator('.attribute-value__delta')
  await expect(badge).toBeVisible()
  // Measure the actual effective-value text as well as its modifier badge:
  // a constrained wrapper can fit while its text spills into the next card.
  const textBox = await value.evaluate((element) => {
    const text = [...element.childNodes].find(
      (node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim(),
    )
    if (!text) throw new Error('expected an effective attribute value')
    const range = document.createRange()
    range.selectNodeContents(text)
    const bounds = range.getBoundingClientRect()
    return { x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height }
  })
  for (const readout of [textBox, await rect(badge)]) {
    expect(readout.x).toBeGreaterThanOrEqual(box.x + 1)
    expect(readout.x + readout.width).toBeLessThanOrEqual(box.x + box.width - 1)
    expect(readout.y).toBeGreaterThanOrEqual(box.y + 1)
    expect(readout.y + readout.height).toBeLessThanOrEqual(box.y + box.height - 1)
  }
}

async function expectHierarchy(page: Page) {
  const hero = page.locator('.hero-section')
  const mode = await rect(page.getByRole('tablist', { name: 'Sheet mode', exact: true }))
  const actions = hero.locator('.hero-section__actions button:visible')
  for (let index = 0; index < await actions.count(); index++) {
    const action = await rect(actions.nth(index))
    expect(
      action.x + action.width <= mode.x + 0.5 ||
      mode.x + mode.width <= action.x + 0.5 ||
      action.y + action.height <= mode.y + 0.5 ||
      mode.y + mode.height <= action.y + 0.5,
    ).toBe(true)
  }
  const attributes = hero.locator('.hero-section__identity .attr-box')
  await expect(attributes).toHaveCount(5)
  const stats = hero.locator('.stat-token')
  await expect(stats).toHaveCount(6)
  // Check all four sides, including the first token of the second row on phones.
  const frames = await attributes.or(stats).evaluateAll((elements) =>
    elements.map((element) => {
      const style = getComputedStyle(element)
      return ['top', 'right', 'bottom', 'left'].every((side) =>
        parseFloat(style.getPropertyValue(`border-${side}-width`)) > 0,
      )
    }),
  )
  expect(frames).not.toContain(false)
  const statColors = await stats.evaluateAll((elements) =>
    elements.map((element) => getComputedStyle(element).borderTopColor),
  )
  expect(new Set(statColors).size).toBeGreaterThan(1)
  const boxes = await Promise.all(
    Array.from({ length: 5 }, (_, index) => rect(attributes.nth(index))),
  )
  const tokens = await rect(hero.locator('.stat-tokens'))
  for (const [index, box] of boxes.entries()) {
    // All five attributes stay in one equal-width strip, including on phones.
    expect(Math.abs(box.y - boxes[0].y)).toBeLessThan(1)
    expect(Math.abs(box.width - boxes[0].width)).toBeLessThan(1)
    expect(box.y + box.height).toBeLessThanOrEqual(tokens.y)
    if (index > 0) {
      expect(box.x).toBeGreaterThan(boxes[index - 1].x + boxes[index - 1].width)
    }
  }

  const hp = await rect(resource(page, 'HP'))
  const endurance = await rect(resource(page, 'Endurance'))
  const ap = await rect(resource(page, 'Action Points'))
  const fp = await rect(resource(page, 'Fate Points'))
  expect(endurance.y).toBeGreaterThanOrEqual(hp.y + hp.height)
  expect(Math.abs(endurance.width - hp.width)).toBeLessThan(1)
  expect(ap.y).toBeGreaterThanOrEqual(endurance.y + endurance.height)
  const wide = page.viewportSize()!.width >= 1024
  if (wide) {
    expect(Math.abs(ap.y - fp.y)).toBeLessThan(1)
    expect(fp.x).toBeGreaterThanOrEqual(ap.x + ap.width)
    const portrait = await rect(hero.locator('.hero-section__portrait'))
    expect(boxes[0].x).toBeGreaterThanOrEqual(portrait.x + portrait.width)
  } else {
    expect(fp.y).toBeGreaterThanOrEqual(ap.y + ap.height)
    expect(Math.abs(fp.width - ap.width)).toBeLessThan(1)
  }
  const tokensPerRow = wide ? 6 : 3
  for (let index = 0; index < 6; index++) {
    const token = await rect(stats.nth(index))
    if (index < tokensPerRow) expect(token.y).toBeCloseTo(tokens.y)
    else expect(token.y).toBeGreaterThan(tokens.y)
  }

  // Labels and read-outs stay separate, whether side by side or stacked.
  for (const label of ['HP', 'Endurance', 'Action Points', 'Fate Points']) {
    const bar = resource(page, label)
    const barBox = await rect(bar)
    const labelBox = await rect(bar.locator('.resource-bar__label'))
    const valueBox = await rect(bar.locator('.resource-bar__value'))
    if (await bar.locator('.resource-bar__btn').count()) {
      const minus = await rect(bar.getByRole('button', { name: 'Spend ' + label }))
      const plus = await rect(bar.getByRole('button', { name: 'Restore ' + label }))
      expect(minus.x + minus.width).toBeLessThanOrEqual(valueBox.x)
      expect(plus.x).toBeGreaterThanOrEqual(valueBox.x + valueBox.width)
      expect(plus.x - (minus.x + minus.width)).toBeLessThan(valueBox.width + 12)
    }
    expect(
      labelBox.x + labelBox.width <= valueBox.x + 0.5 ||
      labelBox.y + labelBox.height <= valueBox.y + 0.5,
    ).toBe(true)
    for (const box of [labelBox, valueBox]) {
      expect(box.x).toBeGreaterThanOrEqual(barBox.x)
      expect(box.x + box.width).toBeLessThanOrEqual(barBox.x + barBox.width)
    }
  }

  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    page.viewportSize()!.width,
  )
  const heroBox = await rect(hero)
  for (const selector of ['.attr-box', '.resource-bar', '.recover-action__btn', '.mw-head button']) {
    const elements = hero.locator(selector)
    for (let index = 0; index < await elements.count(); index++) {
      const box = await rect(elements.nth(index))
      expect(box.x).toBeGreaterThanOrEqual(heroBox.x)
      expect(box.x + box.width).toBeLessThanOrEqual(heroBox.x + heroBox.width)
    }
  }
}

for (const width of [1280, 768, 430, 360, 320]) {
  test(`the hero stays organized at ${width}px in view and edit mode`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 1000 })
    await createPlayer(page)
    await page.getByRole('tab', { name: 'View', exact: true }).click()
    await expectHierarchy(page)

    const hero = page.locator('.hero-section')
    const toolbar = hero.locator('.mw-toolbar')
    const count = await rect(toolbar.locator('.mw-head__count'))
    const add = toolbar.getByRole('button', { name: /Add Mortal Wound/ })
    const addBox = await rect(add)
    expect(await add.textContent()).toBe('')
    expect(addBox.x).toBeGreaterThanOrEqual(count.x + count.width)
    expect(addBox.x - (count.x + count.width)).toBeLessThan(12)
    expect(Math.abs(addBox.y + addBox.height / 2 - (count.y + count.height / 2))).toBeLessThan(1)
    expect(Math.abs(addBox.width - addBox.height)).toBeLessThan(1)

    // A padding-free icon button must center the icon, not merely its box.
    const iconBox = await rect(add.locator('svg'))
    expect(Math.abs(iconBox.x + iconBox.width / 2 - (addBox.x + addBox.width / 2))).toBeLessThan(1)
    expect(Math.abs(iconBox.y + iconBox.height / 2 - (addBox.y + addBox.height / 2))).toBeLessThan(1)

    if (width >= 768) {
      const wounds = await rect(toolbar.locator('.mw-head'))
      const recover = await rect(toolbar.getByRole('button', { name: 'Recover', exact: true }))
      const endTurn = await rect(toolbar.getByRole('button', { name: /^End Turn/ }))
      const toolbarBox = await rect(toolbar)
      expect(Math.abs(wounds.y + wounds.height / 2 - (recover.y + recover.height / 2))).toBeLessThan(1)
      expect(Math.abs(recover.y - endTurn.y)).toBeLessThan(1)
      expect(recover.width + endTurn.width).toBeLessThan(toolbarBox.width / 2)
    }
    await hero.screenshot({ path: testInfo.outputPath('hero-view.png') })

    // Editing the strip's largest and smallest supported values keeps its fit.
    await page.getByRole('tab', { name: 'Edit', exact: true }).click()
    await hero.locator('.attr-box__input').first().fill('8')
    await hero.locator('.attr-box__input').last().fill('-1')
    await expectHierarchy(page)
    await expect(hero.locator('.recover-action')).toHaveCount(0)
    await expect(hero.getByRole('button', { name: /Add Mortal Wound/ })).toHaveCount(0)
    await hero.screenshot({ path: testInfo.outputPath('hero-edit.png') })
  })
}

for (const width of [360, 320]) {
  test(`active attribute modifiers stay inside their cards at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 1000 })
    await createPlayer(page)
    await page.getByRole('tab', { name: 'Edit', exact: true }).click()
    const hero = page.locator('.hero-section')
    await hero.locator('.attr-box__input').first().fill('8')
    await hero.locator('.attr-box__input').last().fill('-1')

    // Author and switch on a real slotted ability, including a two-digit
    // effective value and a negative modifier on the strip's opposite edge.
    await page.locator('.sheet-section--slotted').getByRole('button', { name: '+ Add Ability' }).click()
    const editor = page.getByRole('dialog', { name: 'New Ability' })
    await editor.getByLabel('Name', { exact: true }).fill('Momentum')
    await editor.getByRole('checkbox', { name: 'Modifies combat stats / attributes' }).check()
    await editor.getByRole('button', { name: 'Modifier 1 target: Evasion', exact: true }).click()
    await editor.getByRole('button', { name: 'Martial (MAR)', exact: true }).click()
    await editor.getByLabel('MAR amount', { exact: true }).fill('2')
    await editor.getByRole('button', { name: 'Add stat or attribute modifier', exact: true }).click()
    await editor.getByRole('button', { name: 'Grit (GRT)', exact: true }).click()
    await editor.getByLabel('GRT amount', { exact: true }).fill('2')
    await editor.getByRole('group', { name: 'GRT: add or subtract' }).getByRole('button', { name: '−', exact: true }).click()
    await editor.getByRole('button', { name: 'Save', exact: true }).click()
    await expect(editor).toHaveCount(0)
    await page.getByRole('tab', { name: 'View', exact: true }).click()
    const toggle = page.getByRole('switch', { name: 'Apply Momentum modifiers', exact: true })
    await toggle.click()
    await expect(toggle).toHaveAttribute('aria-checked', 'true')

    const attributes = hero.locator('.attr-block--flat .attr-box')
    await expect(attributes.first().locator('.attr-box__value')).toHaveText(/\+10\s*\+2/)
    await expect(attributes.last().locator('.attr-box__value')).toHaveText(/-3\s*-2/)
    await hero.scrollIntoViewIfNeeded()
    await expectAttributeReadoutFits(attributes.first())
    await expectAttributeReadoutFits(attributes.last())
    await expectHierarchy(page)
    await hero.screenshot({ path: testInfo.outputPath('hero-active-modifiers.png') })
  })
}

for (const width of [1280, 360]) {
  test(`hero dialogs cover the viewport at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 })
    await createPlayer(page)
    await page.getByRole('tab', { name: 'View', exact: true }).click()
    await resource(page, 'HP').getByRole('button', { name: /Damage \/ Heal/ }).press('Enter')
    const damage = page.locator('.damage-dialog')
    await expectViewportOverlay(page, damage)
    await damage.getByRole('button', { name: 'Close', exact: true }).click()
    await expect(page.locator('.modal-overlay')).toHaveCount(0)

    await page.getByRole('tab', { name: 'Edit', exact: true }).click()
    await page.locator('.hero-section').getByRole('button', { name: 'Add labels', exact: true }).click()
    const labels = page.getByRole('dialog', { name: 'Edit Labels', exact: true })
    await expectViewportOverlay(page, labels)
    await labels.getByRole('button', { name: 'Close', exact: true }).click()
    await expect(page.locator('.modal-overlay')).toHaveCount(0)
  })
}

test('phone sheet actions can be dismissed and launch the export dialog', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await createPlayer(page)
  const hero = page.locator('.hero-section')
  const trigger = hero.getByRole('button', { name: 'Sheet actions' })
  const exportButton = hero.getByRole('button', { name: 'Export' })
  await expect(exportButton).toBeHidden()
  await trigger.click()
  await expect(hero.getByRole('button', { name: 'Level Up' })).toBeVisible()
  await expect(hero.getByRole('button', { name: 'Customize' })).toBeVisible()
  await exportButton.press('Escape')
  await expect(trigger).toBeFocused()
  await expect(exportButton).toBeHidden()
  await trigger.click()
  await hero.locator('.hero-section__portrait').click()
  await expect(exportButton).toBeHidden()
  await trigger.click()
  await exportButton.click()
  await expect(exportButton).toBeHidden()
  await expect(page.locator('.modal-overlay')).toBeVisible()
})

test('keyboard users can spend resources, end a turn and roll an attribute', async ({ page }) => {
  await createPlayer(page)
  await page.getByRole('tab', { name: 'View', exact: true }).click()
  const hero = page.locator('.hero-section')
  const endurance = resource(page, 'Endurance').locator('.resource-bar__value')
  const ap = resource(page, 'Action Points').locator('.resource-bar__value')
  await hero.getByRole('button', { name: 'Spend Endurance' }).press('Space')
  await hero.getByRole('button', { name: 'Spend Action Points' }).press('Space')
  await expect(endurance).toHaveText('9 / 10')
  await expect(ap).toHaveText('2 / 3')
  await hero.getByRole('button', { name: 'End Turn (+1 END)' }).press('Enter')
  await expect(endurance).toHaveText('10 / 10')
  await expect(ap).toHaveText('3 / 3')
  await hero.getByRole('button', { name: /Roll Martial/ }).press('Enter')
  await expect(page.locator('.dice-modal__total')).toBeVisible()
})

test('manual sheet corrections survive reload and export', async ({ page }) => {
  await createPlayer(page)
  const count = (name: string) => page.getByRole('spinbutton', { name, exact: true })
  await page.getByRole('tab', { name: 'Edit', exact: true }).click()
  await count('Milestones').fill('5')
  await count('Ability Slots').fill('8')
  const maxFP = count('Max Fate Points')
  await maxFP.fill('')
  await maxFP.pressSequentially('12')
  await maxFP.press('Enter')
  const fp = resource(page, 'Fate Points').locator('.resource-bar__value')
  await expect(fp).toHaveText('3 / 12')
  await maxFP.fill('0')
  await maxFP.press('Escape')
  await expect(maxFP).toHaveValue('12')
  await page.getByText('Resources and death saves', { exact: true }).click()
  await count('Current Fate Points').fill('9')
  await count('Death save failures').fill('1')
  await page.getByRole('tab', { name: 'View', exact: true }).click()
  await expect(count('Milestones')).toHaveCount(0)
  await expect(fp).toHaveText('9 / 12')
  await expect(page.locator('.stat-token__bonus')).toHaveText('+2')
  await expect(page.locator('.sheet-section--slotted .sheet-section__counter')).toHaveText('0 / 8 slots')

  // Let the debounced sheet autosave flush before reopening from IndexedDB.
  await page.waitForTimeout(800)
  await page.reload()
  await page.getByRole('button', { name: 'Characters' }).first().click()
  await page.getByRole('button', { name: /^Supercalifragilisticexpialidocious Hero/ }).click()
  await expect(fp).toHaveText('9 / 12')
  await page.getByRole('button', { name: 'Level Up' }).click()
  await expect(page.getByText('Level Up — Milestone 6')).toBeVisible()
  await page.keyboard.press('Escape')

  await page.getByRole('button', { name: 'Export', exact: true }).click()
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Export & Snapshot' }).click(),
  ])
  const data = JSON.parse(readFileSync(await download.path(), 'utf8'))
  expect(data).toMatchObject({
    milestones: 5, maxAbilitySlots: 8, maxFP: 12, currentFP: 9,
    deathSaves: { successes: 0, failures: 1 },
  })
})
