import { describe, expect, test } from 'vitest'
import { Arena, LEVEL, STEP, idle, project, state, timings } from '../src/simulation'
import { dailySeed } from '../src/data'

describe('simulation', () => {
  test('walks through the full normal tile lifecycle', () => {
    const arena = new Arena(42, 0, 1, true)
    const tile = arena.actors[0].tile!
    expect(state(tile)).toBe('stable')
    for (const [time, phase] of [[.2, 'activated'], [.5, 'cracked'], [.9, 'critical'], [1.2, 'falling'], [1.52, 'destroyed']] as const) {
      while (arena.clock < time) arena.step(STEP)
      expect(state(tile)).toBe(phase)
    }
  })
  test('records the next four tile entries and accelerates their destruction in order', () => {
    const arena = new Arena(42, 0, 1, true)
    const actor = arena.actors[0]
    const echo = arena.at(52, 0, 0)!
    expect(echo.kind).toBe('echo')
    arena.enter(actor, echo)
    const route = arena.tiles.filter(tile => tile.kind === 'normal' && tile.layer === 0 && tile !== actor.tile).slice(0, 4)
    route.forEach(tile => arena.enter(actor, tile))
    expect(actor.echo).toBe(0)
    expect(route.map(tile => tile.pulse)).toEqual([...route.map(tile => tile.pulse)].sort((a, b) => a - b))
    while (arena.clock < .56) arena.step(STEP)
    expect(route[0].pulse).toBe(-1)
    expect(route[1].pulse).toBeGreaterThan(0)
    while (arena.clock < .72) arena.step(STEP)
    expect(state(route[0])).toBe('falling')
  })
  test('accelerates, jumps, brakes, and validates a landing', () => {
    const arena = new Arena(42, 0, 1, true)
    const actor = arena.actors[0]
    arena.step(STEP, { ...idle, x: 1, jump: true })
    expect(actor.vx).toBeGreaterThan(0)
    expect(actor.z).toBeGreaterThan(LEVEL * 2)
    expect(arena.jump(actor)).toBe(false)
    for (let i = 0; i < 43; i++) arena.step(STEP, { ...idle, x: .5 })
    for (let i = 0; i < 8; i++) arena.step(STEP)
    expect(actor.x).toBeGreaterThan(30)
    expect(Math.abs(actor.vx)).toBeLessThan(10)
    expect(actor.grounded).toBe(true)
    expect(actor.tile?.layer).toBe(0)
  })
  test('passes through missing floors and lands on the bottom layer', () => {
    const arena = new Arena(42, 0, 1, true)
    const actor = arena.actors[0]
    actor.tile!.age = timings.destroyed
    arena.at(0, 0, 1)!.age = timings.destroyed
    for (let i = 0; i < 55; i++) arena.step(STEP)
    expect(actor.alive).toBe(true)
    expect(actor.layer).toBe(2)
    expect(actor.grounded).toBe(true)
    expect(actor.z).toBe(0)
  })
  test('applies abilities, enforces cooldown, and requires airtime for Double Jump', () => {
    const arena = new Arena(42, 0, 1, true)
    const actor = arena.actors[0]
    actor.held = 'Freeze'
    expect(arena.activate(actor)).toBe(true)
    expect(actor.tile?.frozen).toBeGreaterThan(2)
    actor.held = 'Double Jump'
    expect(arena.activate(actor)).toBe(false)
    actor.cooldown = 0
    expect(arena.activate(actor)).toBe(false)
    expect(arena.jump(actor)).toBe(true)
    expect(arena.activate(actor)).toBe(true)
    expect(actor.held).toBeUndefined()
  })
  test('same UTC date yields the same seed and layout', () => {
    const seed = dailySeed(new Date('2026-12-09T23:59:00Z'))
    expect(seed).toBe(20261209)
    expect(new Arena(seed, 2, 2).tiles).toEqual(new Arena(seed, 2, 2).tiles)
    expect(project(1, 0).x).toBe(52)
  })
  test('bots find valid routes and 30 seeded matches finish with distinct placements', () => {
    const durations: number[] = []
    for (let seed = 100; seed < 130; seed++) {
      const arena = new Arena(seed, seed % 5, (seed % 3) + 1)
      expect(arena.actors).toHaveLength(8)
      expect(new Set(arena.actors.map(actor => actor.tile)).size).toBe(8)
      const positions = arena.actors.map(actor => actor.x)
      for (let i = 0; i < 45; i++) arena.step(STEP, idle, true)
      expect(arena.actors.filter((actor, i) => Math.abs(actor.x - positions[i]) > 3).length).toBeGreaterThanOrEqual(6)
      while (!arena.done && arena.clock < 91) {
        arena.step(STEP, idle, true)
        for (const actor of arena.actors) {
          expect(Number.isFinite(actor.x + actor.y + actor.z)).toBe(true)
        }
      }
      durations.push(arena.clock)
      expect(arena.done).toBe(true)
      expect(arena.clock).toBeGreaterThan(5)
      expect(arena.winner).toBeGreaterThanOrEqual(0)
      expect(arena.actors.map(actor => actor.placement).sort()).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
    }
    durations.sort((a, b) => a - b)
    console.info(`Seeded match times: ${durations[0].toFixed(1)}–${durations.at(-1)!.toFixed(1)}s, median ${((durations[14] + durations[15]) / 2).toFixed(1)}s`)
  }, 20000)
})
