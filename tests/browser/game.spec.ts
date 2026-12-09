import { expect, test, type Page } from '@playwright/test'
import type { Arena } from '../../src/simulation'
type QA = { phase: string; arena: Arena; finish(win?: boolean): void }
declare global { interface Window { floorQA: QA } }

async function enter(page: Page, mode = 'Tournament') {
  await page.goto('/?qa')
  await page.locator(`[data-mode="${mode}"]`).click()
  await page.getByRole('button', { name: 'Play', exact: true }).click()
  await expect.poll(() => page.evaluate(() => window.floorQA.phase)).toBe('live')
}
test('landing screen, desktop controls, tutorial and jump', async ({ page }) => {
  const failures: string[] = []
  page.on('pageerror', error => failures.push(error.message))
  await enter(page)
  await expect(page.getByText('Keep moving!')).toBeVisible()
  await page.keyboard.down('KeyD')
  await expect.poll(() => page.evaluate(() => window.floorQA.arena.actors[0].x)).toBeGreaterThan(26)
  await page.keyboard.up('KeyD')
  await expect(page.getByText('Take the leap')).toBeVisible()
  await page.keyboard.press('Space')
  await expect.poll(() => page.evaluate(() => window.floorQA.arena.actors[0].z)).toBeGreaterThan(158)
  await expect(page.getByText('Make an echo')).toBeVisible()
  await page.evaluate(() => {
    const { arena } = window.floorQA
    const actor = arena.actors[0]
    actor.x = 52
    actor.y = 0
    actor.z = 156
    actor.layer = 0
    actor.grounded = true
    actor.tile = undefined
    const tile = arena.at(52, 0, 0)!
    tile.age = -1
  })
  await expect(page.getByText('Echo recorded!')).toBeVisible()
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('floor-disappearing.v1') ?? '{}').tutorial), { timeout: 7000 }).toBe(true)
  expect(failures).toEqual([])
})
test('elimination, instant retry, victory and three-round standings', async ({ page }) => {
  await enter(page)
  for (let round = 1; round <= 3; round++) {
    await expect(page.getByText(`Round ${round} / 3`)).toBeVisible()
    await page.evaluate(win => window.floorQA.finish(win), round !== 1)
    if (round === 1) {
      await expect(page.getByRole('heading', { name: '#8 place' })).toBeVisible()
      await page.getByRole('button', { name: 'Restart tournament' }).click()
      await expect.poll(() => page.evaluate(() => window.floorQA.phase)).toBe('live')
      await page.evaluate(() => window.floorQA.finish())
    }
    if (round < 3) {
      await page.getByRole('button', { name: 'Next round' }).click()
      await expect.poll(() => page.evaluate(() => window.floorQA.phase)).toBe('live')
    }
  }
  await expect(page.locator('.standings li')).toHaveCount(8)
  await expect(page.getByRole('button', { name: 'Play again' })).toBeVisible()
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('floor-disappearing.v1')!).tournaments)).toBe(1)
})
test('shop purchases and equipped skin survive reload', async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('floor-disappearing.v1')) {
      localStorage.setItem('floor-disappearing.v1', JSON.stringify({ version: 1, coins: 50 }))
    }
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'CHARACTER Jelly' }).click()
  await page.getByRole('button', { name: /Ninja.*35 coins/ }).click()
  await page.getByRole('button', { name: 'Unlock for 35' }).click()
  await expect(page.getByRole('button', { name: 'Ninja Equipped' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('button', { name: 'CHARACTER Ninja' })).toBeVisible()
  await expect(page.locator('#coins')).toHaveText('15')
})
test('keyboard pause, visibility pause and rejected Poki commercial resume correctly', async ({ page }) => {
  await page.addInitScript(() => {
    Object.assign(window, {
      PokiSDK: {
        init: async () => {}, gameLoadingFinished() {}, gameplayStart() {}, gameplayStop() {},
        async commercialBreak() { throw new Error('unavailable') }
      }
    })
  })
  await enter(page, 'Quick Play')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('heading', { name: 'Paused' })).toBeVisible()
  await page.getByRole('button', { name: 'Resume' }).click()
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await expect(page.getByRole('heading', { name: 'Paused' })).toBeVisible()
  const time = await page.evaluate(() => window.floorQA.arena.clock)
  await page.waitForTimeout(120)
  expect(await page.evaluate(() => window.floorQA.arena.clock)).toEqual(time)
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, value: false }) })
  await page.getByRole('button', { name: 'Restart' }).click()
  await expect.poll(() => page.evaluate(() => window.floorQA.phase)).toBe('live')
})
test('mobile joystick and simultaneous touch jump', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
  const page = await context.newPage()
  await enter(page, 'Quick Play')
  const stick = (await page.locator('#joystick').boundingBox())!
  const jump = (await page.getByRole('button', { name: 'Jump', exact: true }).boundingBox())!
  const cdp = await context.newCDPSession(page)
  const move = { x: Math.round(stick.x + stick.width * .8), y: Math.round(stick.y + stick.height / 2), id: 1 }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [move] })
  await expect.poll(() => page.evaluate(() => window.floorQA.arena.actors[0].x)).toBeGreaterThan(10)
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [move, { x: Math.round(jump.x + 30), y: Math.round(jump.y + 30), id: 2 }] })
  await expect.poll(() => page.evaluate(() => window.floorQA.arena.actors[0].z)).toBeGreaterThan(158)
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await context.close()
})
for (const [width, height] of [[320, 568], [430, 932], [768, 1024], [844, 390], [1440, 900]]) {
  test(`cover is playable at ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.goto('/')
    const play = page.getByRole('button', { name: 'Play', exact: true })
    await expect(play).toBeEnabled()
    if (height > 400 || width > 900) await expect(play).toBeInViewport()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    await expect(page.locator('canvas')).toBeVisible()
  })
}

test('daily challenge and endless survival persist separate local records', async ({ page }) => {
  await enter(page, 'Daily Challenge')
  const dailyLayout = await page.evaluate(() => window.floorQA.arena.tiles.slice(0, 20).map(tile => tile.kind))
  await page.evaluate(() => window.floorQA.finish())
  await expect(page.locator('.dialog.results')).toBeVisible()
  const daily = await page.evaluate(() => JSON.parse(localStorage.getItem('floor-disappearing.v1')!).daily)
  expect(Object.values(daily)).toHaveLength(1)
  await page.getByRole('button', { name: 'Play again' }).click()
  await expect.poll(() => page.evaluate(() => window.floorQA.phase)).toBe('live')
  expect(await page.evaluate(() => window.floorQA.arena.tiles.slice(0, 20).map(tile => tile.kind))).toEqual(dailyLayout)
  await page.getByRole('button', { name: /The Floor IS DISAPPEARING/ }).click()
  await page.locator('[data-mode="Endless"]').click()
  await page.getByRole('button', { name: 'Play', exact: true }).click()
  await expect.poll(() => page.evaluate(() => window.floorQA.phase)).toBe('live')
  expect(await page.evaluate(() => window.floorQA.arena.actors.length)).toBe(1)
  await page.evaluate(() => window.floorQA.finish())
  await expect(page.getByRole('heading', { name: 'Survival complete' })).toBeVisible()
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('floor-disappearing.v1')!).bestEndless)).toBeGreaterThan(0)
})
