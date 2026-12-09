import { abilities, arenas, type Ability } from './data'

export const STEP = 1 / 60
export const LEVEL = 78
export const timings = { cracked: .35, critical: .75, falling: 1.1, destroyed: 1.48 }
export const directions = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]] as const
export type Kind = 'normal' | 'echo' | 'ice' | 'bounce' | 'reinforced' | 'lava' | 'conveyor' | 'regeneration'
export type Tile = {
  q: number; r: number; layer: number; x: number; y: number; kind: Kind
  age: number; frozen: number; regenerated: boolean; hits: number; pulse: number; power?: Ability
}
export type Actor = {
  id: number; x: number; y: number; z: number; vx: number; vy: number; vz: number
  layer: number; tile?: Tile; grounded: boolean; alive: boolean; time: number
  echo: number; echoTimeout: number; held?: Ability; cooldown: number; boost: number; shield: boolean
  target?: Tile; think: number; placement: number; double: boolean; falling: boolean; facing: number
}
export type Input = { x: number; y: number; jump: boolean; ability: boolean }
export type GameEvent = { name: 'step' | 'jump' | 'land' | 'break' | 'crack' | 'echo' | 'echoStart' | 'power' | 'out' | 'win'; x: number; y: number; z: number; id?: number }
export const idle: Input = { x: 0, y: 0, jump: false, ability: false }

export function seeded(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
}
export function state(tile: Tile) {
  if (tile.age < 0) return 'stable'
  if (tile.age < timings.cracked) return 'activated'
  if (tile.age < timings.critical) return 'cracked'
  if (tile.age < timings.falling) return 'critical'
  if (tile.age < timings.destroyed) return 'falling'
  return 'destroyed'
}
export const solid = (tile?: Tile): tile is Tile => !!tile && tile.age < timings.falling
export const project = (q: number, r: number) => ({ x: (q + r / 2) * 52, y: r * 30 })
const key = (q: number, r: number, layer: number) => `${q},${r},${layer}`
const distance = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, (a.y - b.y) * 1.5)
const specials: Kind[] = ['echo', 'ice', 'bounce', 'reinforced', 'lava', 'conveyor', 'regeneration']

export class Arena {
  tiles: Tile[] = []
  actors: Actor[] = []
  events: GameEvent[] = []
  clock = 0
  done = false
  winner = -1
  private tilesByKey = new Map<string, Tile>()
  private random: () => number
  private nextPower = 4
  readonly arena: typeof arenas[number]

  constructor(seed: number, arenaIndex = 0, readonly round = 1, readonly endless = false) {
    this.random = seeded(seed)
    this.arena = arenas[arenaIndex] ?? arenas[0]
    const starts = [[0, 0], [-3, 0], [3, 0], [-2, 3], [1, 3], [-1, -3], [2, -3], [0, -1]]
    for (let layer = 0; layer < 3; layer++) {
      const radius = layer === 0 ? 5 : 6
      for (let q = -radius; q <= radius; q++) {
        for (let r = -radius; r <= radius; r++) {
          if (Math.abs(q + r) > radius) continue
          const start = layer === 0 && starts.some(([x, y]) => x === q && y === r)
          const roll = this.random()
          if (!start && this.round > 1 && layer > 0 && roll < .025 * this.round) continue
          let kind: Kind = 'normal'
          if (!start && roll > .87) kind = this.arena.special
          else if (!start && this.round > 1 && roll > .72) kind = specials[Math.floor(this.random() * specials.length)]
          if (layer === 0 && q === 1 && r === 0) kind = 'echo'
          if (!start && this.arena.special !== 'echo' && roll > .69 && roll < .76) kind = 'echo'
          const tile = { q, r, layer, ...project(q, r), kind, age: -1, frozen: 0, regenerated: false, hits: 0, pulse: -1 }
          this.tiles.push(tile)
          this.tilesByKey.set(key(q, r, layer), tile)
        }
      }
    }
    this.actors = starts.slice(0, endless ? 1 : 8).map(([q, r], id) => ({
      id, ...project(q, r), z: LEVEL * 2, vx: 0, vy: 0, vz: 0, layer: 0,
      tile: this.tilesByKey.get(key(q, r, 0)), grounded: true, alive: true,
      time: 0, echo: 0, echoTimeout: 0, cooldown: 0, boost: 0, shield: false,
      think: id * .025, placement: 0, double: false, falling: false, facing: 1
    }))
    const firstPower = this.tilesByKey.get(key(-1, 1, 0))
    if (firstPower) firstPower.power = 'Double Jump'
  }

  at(x: number, y: number, layer: number) {
    const r = y / 30
    const q = x / 52 - r / 2
    let best: Tile | undefined
    let bestDistance = 30
    for (let dr = -1; dr <= 1; dr++) {
      for (let dq = -1; dq <= 1; dq++) {
        const tile = this.tilesByKey.get(key(Math.round(q) + dq, Math.round(r) + dr, layer))
        if (!tile) continue
        const dx = Math.abs(x - tile.x)
        const dy = Math.abs(y - tile.y)
        if (dx > 26 || dy > 20 || dx / 52 + dy / 20 > 1.001) continue
        const metric = distance({ x, y }, tile)
        if (metric >= bestDistance) continue
        best = tile
        bestDistance = metric
      }
    }
    return best
  }

  neighbors(tile: Tile, range = 1) {
    return directions.map(([q, r]) => this.tilesByKey.get(key(tile.q + q * range, tile.r + r * range, tile.layer)))
  }

  private emit(name: GameEvent['name'], source: { x: number; y: number }, z: number, id?: number) {
    this.events.push({ name, x: source.x, y: source.y, z, id })
  }

  enter(actor: Actor, tile: Tile) {
    if (actor.echo > 0) {
      const delay = .52 + (4 - actor.echo) * .105
      tile.pulse = tile.pulse < 0 ? delay : Math.min(delay, tile.pulse)
      actor.echo--
    }
    if (tile.kind === 'echo') {
      actor.echo = 4
      actor.echoTimeout = 3
      this.emit('echoStart', actor, actor.z, actor.id)
    }
    if (tile.age < 0) {
      tile.hits++
      if (tile.kind !== 'reinforced' || tile.hits >= 2) tile.age = 0
    }
    if (tile.power && !actor.held) {
      actor.held = tile.power
      tile.power = undefined
      this.emit('power', actor, actor.z, actor.id)
    }
    this.emit('step', actor, actor.z, actor.id)
    if (tile.kind === 'bounce' && actor.grounded) this.jump(actor, 220)
  }

  jump(actor: Actor, strength = 166) {
    if (!actor.grounded && !actor.double) return false
    if (!actor.grounded) actor.double = false
    actor.grounded = false
    actor.falling = false
    actor.vz = strength
    actor.tile = undefined
    this.emit('jump', actor, actor.z, actor.id)
    return true
  }

  activate(actor: Actor) {
    if (!actor.held || actor.cooldown > 0) return false
    switch (actor.held) {
      case 'Freeze':
        for (const tile of this.tiles) {
          if (tile.layer === actor.layer && solid(tile) && distance(tile, actor) < 105) tile.frozen = 2.3
        }
        break
      case 'Double Jump':
        if (actor.grounded || actor.falling) return false
        actor.double = true
        this.jump(actor, 155)
        break
      case 'Tile Repair': {
        const missing = this.tiles.find(tile => tile.layer === actor.layer && tile.age >= timings.falling && distance(tile, actor) < 76)
        if (!missing) return false
        missing.age = -1
        break
      }
      case 'Shield': actor.shield = true; break
      case 'Speed Boost': actor.boost = 3; break
    }
    this.emit('power', actor, actor.z, actor.id)
    actor.held = undefined
    actor.cooldown = 2
    return true
  }

  private updateTiles(dt: number) {
    for (const tile of this.tiles) {
      const z = (2 - tile.layer) * LEVEL
      if (tile.pulse >= 0) {
        tile.pulse -= dt
        if (tile.pulse <= 0) {
          tile.pulse = -1
          if (solid(tile) && tile.frozen <= 0) tile.age = Math.max(tile.age, timings.falling - .17)
          this.emit('echo', tile, z)
        }
      }
      if (tile.frozen > 0) tile.frozen -= dt
      else if (tile.age >= 0 && tile.age < timings.destroyed + 2.5) {
        const old = tile.age
        const pressure = this.endless ? Math.min(1.8, 1 + this.clock / 120) : 1 + (this.round - 1) * .10
        tile.age += dt * pressure * (tile.kind === 'lava' ? 1.18 : 1)
        if (old < timings.cracked && tile.age >= timings.cracked) this.emit('crack', tile, z)
        if (old < timings.falling && tile.age >= timings.falling) {
          tile.power = undefined
          this.emit('break', tile, z)
        }
        if (tile.kind === 'regeneration' && !tile.regenerated && tile.age >= timings.destroyed + 1.4) {
          tile.regenerated = true
          tile.age = -1
        }
      }
    }
    if (this.clock >= this.nextPower) {
      const available = this.tiles.filter(tile => solid(tile) && tile.age < 0 && !tile.power &&
        this.actors.some(actor => actor.alive && actor.layer === tile.layer && distance(tile, actor) < 155))
      const tile = available[Math.floor(this.random() * available.length)]
      if (tile) tile.power = abilities[Math.floor(this.random() * abilities.length)]
      this.nextPower += 4.6
    }
  }

  private bot(actor: Actor, dt: number): Input {
    actor.think -= dt
    const current = this.at(actor.x, actor.y, actor.layer)
    if (actor.grounded && current && (actor.think <= 0 || !solid(actor.target) || actor.target === current && distance(actor, current) < 8)) {
      actor.think = .16 + this.random() * .13
      let best = -Infinity
      actor.target = undefined
      const candidates = [...this.neighbors(current), ...this.neighbors(current, 2)]
      for (const [i, tile] of candidates.entries()) {
        if (!solid(tile)) continue
        if (i >= 6 && solid(candidates[i - 6])) continue
        const openings = this.neighbors(tile).filter(option => solid(option) && option !== current && option.age < .5)
        const routeValue = actor.id === 4 ? openings.reduce((sum, option) => sum + this.neighbors(option!).filter(solid).length, 0) * .18 : 0
        const nearest = Math.min(170, ...this.actors.filter(other => other !== actor && other.alive && other.layer === actor.layer).map(other =>
          distance(tile, { x: other.x + other.vx * .25, y: other.y + other.vy * .25 })))
        let score = (tile.age < 0 ? 4 : -tile.age * 6) + openings.length * (actor.id === 1 ? 1.8 : 1.1) + routeValue
        if (tile.pulse >= 0) score -= 6
        if (tile.kind === 'echo' && actor.id === 5) score += 2.2
        if (tile.kind === 'lava') score -= 1.3
        if (tile.power && !actor.held) score += actor.id === 6 ? 7 : 2.2
        if (i >= 6) score -= 1
        score += nearest * (actor.id === 2 ? -.018 : .013)
        score += (tile.x - actor.x) * actor.vx * (actor.id === 3 ? .0006 : .00017)
        score += this.random() * (1.35 - this.round * .23)
        if (score > best) {
          best = score
          actor.target = tile
        }
      }
    }
    const target = actor.target
    if (this.clock > 1.2 && actor.id !== 3 && actor.grounded && current && current.age >= 0 &&
      current.age < .60 && current.pulse < 0 && distance(actor, current) < 19 && solid(target)) {
      return idle
    }
    if (!target) {
      const below = this.at(actor.x, actor.y, actor.layer + 1)
      if (solid(below)) return { ...idle, ability: actor.held === 'Freeze' && actor.layer === 2 }
      return { ...idle, ability: actor.held === 'Tile Repair' || actor.held === 'Freeze' }
    }
    const gap = !!current && Math.max(Math.abs(current.q - target.q), Math.abs(current.r - target.r), Math.abs(current.q + current.r - target.q - target.r)) > 1
    const dx = target.x - actor.x
    const dy = (target.y - actor.y) * 1.5
    const length = Math.hypot(dx, dy)
    return {
      x: dx / Math.max(1, length), y: dy / Math.max(1, length),
      jump: actor.grounded && gap,
      ability: actor.held === 'Shield' || actor.held === 'Speed Boost' ||
        actor.held === 'Double Jump' && !actor.grounded && !actor.falling && actor.vz < -25 && length > 36
    }
  }

  private move(actor: Actor, input: Input, dt: number) {
    actor.time = this.clock
    actor.echoTimeout = Math.max(0, actor.echoTimeout - dt)
    if (!actor.echoTimeout) actor.echo = 0
    actor.cooldown = Math.max(0, actor.cooldown - dt)
    actor.boost = Math.max(0, actor.boost - dt)
    if (input.ability) this.activate(actor)
    if (input.jump && actor.grounded) this.jump(actor)
    const speed = actor.boost > 0 ? 208 : 154
    const blend = 1 - Math.exp(-dt * (actor.tile?.kind === 'ice' ? 3 : 18))
    const scale = Math.max(1, Math.hypot(input.x, input.y))
    const belt = actor.tile?.kind === 'conveyor' ? 52 : 0
    actor.vx += (input.x / scale * speed + belt - actor.vx) * blend
    actor.vy += (input.y / scale * speed / 1.5 - actor.vy) * blend
    if (Math.abs(actor.vx) > 8) actor.facing = Math.sign(actor.vx)
    actor.x += actor.vx * dt
    actor.y += actor.vy * dt
    if (actor.grounded) {
      const tile = this.at(actor.x, actor.y, actor.layer)
      if (solid(tile)) {
        if (tile !== actor.tile) {
          actor.tile = tile
          this.enter(actor, tile)
        }
      } else {
        actor.grounded = false
        actor.falling = true
        actor.tile = undefined
      }
    }
    if (actor.grounded) return
    const previousZ = actor.z
    actor.vz -= 440 * this.arena.gravity * dt
    actor.z += actor.vz * dt
    if (actor.vz < 0) {
      for (let layer = actor.layer; layer < 3; layer++) {
        const height = (2 - layer) * LEVEL
        if (previousZ + .001 < height || actor.z > height) continue
        const tile = this.at(actor.x, actor.y, layer)
        if (!solid(tile)) {
          actor.falling = true
          continue
        }
        actor.layer = layer
        actor.z = height
        actor.vz = 0
        actor.grounded = true
        actor.falling = false
        actor.double = false
        actor.tile = tile
        actor.target = undefined
        this.enter(actor, tile)
        this.emit('land', actor, height, actor.id)
        return
      }
    }
    if (actor.z < -48) {
      actor.placement = this.actors.filter(other => other.alive).length
      actor.alive = false
      this.emit('out', actor, actor.z, actor.id)
    }
  }

  step(dt: number, input = idle, autoPlayer = false) {
    if (this.done) return
    this.events.length = 0
    if (!this.clock) for (const actor of this.actors) if (actor.tile) this.enter(actor, actor.tile)
    this.clock += dt
    this.updateTiles(dt)
    for (const actor of this.actors) {
      if (actor.alive) {
        if (actor.shield && actor.tile && !solid(actor.tile as Tile | undefined) && actor.tile.kind === 'lava') {
          actor.shield = false
          actor.tile.age = timings.critical
        }
        this.move(actor, actor.id === 0 && !autoPlayer ? input : this.bot(actor, dt), dt)
      }
    }
    const alive = this.actors.filter(actor => actor.alive)
    if ((!this.endless && alive.length <= 1) || alive.length === 0) {
      this.done = true
      const winner = alive[0] ?? (!this.endless ? this.actors.find(actor => actor.placement === 1) : undefined)
      if (winner) {
        winner.placement = 1
        this.winner = winner.id
        this.emit('win', winner, winner.z, winner.id)
      }
    } else if (!this.endless && this.clock >= 90) {
      const sorted = [...alive].sort((a, b) => a.layer - b.layer || b.z - a.z || a.id - b.id)
      sorted.forEach((actor, i) => { actor.placement = i + 1 })
      this.winner = sorted[0].id
      this.done = true
    }
  }
}
