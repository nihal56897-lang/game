import { expect, test, vi } from 'vitest'
import { defaults, load, persist, purchase, reward, Tournament } from '../src/progress'
import { Platform } from '../src/platform'

test('persists purchases and falls back or migrates older and broken saves', () => {
  let value: string | null = null
  const storage = { getItem: () => value, setItem: (_: string, next: string) => { value = next } }
  const save = defaults()
  expect(purchase(save, 'skin', 1)).toBe(false)
  save.coins = 38
  expect(purchase(save, 'skin', 1)).toBe(true)
  expect(save.coins).toBe(3)
  expect(purchase(save, 'skin', 1)).toBe(true)
  persist(storage, save)
  expect(load(storage)).toEqual(save)
  value = '{broken'
  expect(load(storage)).toEqual(defaults())
  value = '{"version":0,"coins":6}'
  expect(load(storage).coins).toBe(6)
  expect(load(storage).version).toBe(1)
})
test('rewards survival and ranks a tournament by cumulative points, wins, then last placement', () => {
  const t = new Tournament()
  t.add([1, 2, 3, 4, 5, 6, 7, 8])
  t.add([2, 1, 3, 4, 5, 6, 7, 8])
  expect(t.standings()[0]).toMatchObject({ id: 1, score: 17, wins: 1 })
  expect(reward(24, 1, true)).toBe(37)
})
test('Poki events are deduplicated and failed ads return control', async () => {
  const sdk = {
    init: vi.fn(async () => {}), gameLoadingFinished: vi.fn(), gameplayStart: vi.fn(), gameplayStop: vi.fn(),
    commercialBreak: vi.fn(async () => { throw Error('unavailable') }), rewardedBreak: vi.fn(async () => false)
  }
  const adapter = new Platform(() => sdk)
  adapter.ready()
  await adapter.init()
  adapter.ready()
  adapter.gameplay(true)
  adapter.gameplay(true)
  await adapter.commercial()
  expect(sdk.commercialBreak).toHaveBeenCalledTimes(0)
  adapter.gameplay(false)
  adapter.gameplay(false)
  await adapter.commercial()
  await expect(adapter.rewarded()).resolves.toBe(false)
  expect(sdk.commercialBreak).toHaveBeenCalledTimes(1)
  expect(sdk.gameLoadingFinished).toHaveBeenCalledTimes(1)
  expect(sdk.gameplayStart).toHaveBeenCalledTimes(1)
  expect(sdk.gameplayStop).toHaveBeenCalledTimes(1)
})
