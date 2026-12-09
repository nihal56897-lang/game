import Phaser from 'phaser'
import { Arena, LEVEL, STEP, idle, state, type Input, type Tile, type Actor, type GameEvent } from './simulation'

export const art = (name: string) => new URL(import.meta.env.BASE_URL + 'art/' + name, document.baseURI).href
const points = [[0, -20], [26, -10], [26, 10], [0, 20], [-26, 10], [-26, -10]]
const symbols = { echo: '✦', ice: '❄', bounce: '↑', reinforced: '◉', lava: '♨', conveyor: '›', regeneration: '↻', normal: '' }
const specialColor = { echo: 0xad79ed, ice: 0xa0eafa, bounce: 0xfb8bb5, reinforced: 0xdfb87d, lava: 0xf48e50, conveyor: 0x82bedf, regeneration: 0x7cce9d, normal: 0 }
const shade = (c: number, factor: number) => (
  Math.min(255, ((c >> 16) & 255) * factor) << 16 |
  Math.min(255, ((c >> 8) & 255) * factor) << 8 |
  Math.min(255, (c & 255) * factor)
)

type Particle = { x: number; y: number; vx: number; vy: number; ttl: number; color: number; size: number }
type Callbacks = {
  ready: () => void; input: () => Input; tick: (arena: Arena, events: readonly GameEvent[]) => void
}
export class Board extends Phaser.Scene {
  arena = new Arena(20321)
  running = false
  decorative = true
  reduced = false
  quality = true
  skin = 0
  effect = 'Classic'
  trail = false
  celebration = false
  private accumulator = 0
  private shapes!: Phaser.GameObjects.Graphics
  private sprites: Phaser.GameObjects.Image[] = []
  private marks: Phaser.GameObjects.Text[] = []
  private particles: Particle[] = Array.from({ length: 120 }, () => ({ x: 0, y: 0, vx: 0, vy: 0, ttl: 0, color: 0, size: 0 }))
  private particle = 0
  private frame = 0
  private heldInput = idle
  private drawOrder: Tile[] = []

  constructor(private callbacks: Callbacks) { super('arena') }

  preload() {
    for (let i = 0; i < 19; i++) this.load.svg('skin' + i, art('skin-' + i + '.svg'), { width: 100, height: 100 })
  }

  create() {
    this.shapes = this.add.graphics().setDepth(1)
    this.sprites = this.arena.actors.map((_, i) => this.add.image(0, 0, 'skin' + (i ? i + 11 : 0)).setOrigin(.5, .87))
    this.marks = Array.from({ length: 300 }, () => this.add.text(0, 0, '', {
      fontFamily: 'Arial', fontSize: '17px', fontStyle: 'bold', color: '#fff', stroke: '#293a63', strokeThickness: 2
    }).setOrigin(.5).setDepth(3))
    this.prepareView()
    this.callbacks.ready()
  }

  replace(arena: Arena, decorative = false) {
    this.arena = arena
    this.decorative = decorative
    this.prepareView()
    this.accumulator = 0
    this.heldInput = idle
    for (const particle of this.particles) particle.ttl = 0
  }

  update(_time: number, ms: number) {
    const dt = Math.min(ms / 1000, .05)
    if (this.running && !document.hidden) {
      this.accumulator += dt
      const next = this.callbacks.input()
      this.heldInput = { ...next, jump: next.jump || this.heldInput.jump, ability: next.ability || this.heldInput.ability }
      while (this.accumulator >= STEP && this.running) {
        this.arena.step(STEP, this.heldInput)
        this.heldInput = { ...this.heldInput, jump: false, ability: false }
        this.accumulator -= STEP
        this.callbacks.tick(this.arena, this.arena.events)
        for (const event of this.arena.events) this.sparks(event)
      }
    }
    if (!this.reduced) this.frame += dt
    this.draw(this.running || this.decorative || this.arena.done ? dt : 0)
  }

  private prepareView() {
    this.drawOrder = [...this.arena.tiles].sort((a, b) => b.layer - a.layer || a.r - b.r)
    this.cameras.main.setZoom(this.decorative ? .76 : .92).centerOn(450, this.decorative ? 216 : 300)
  }

  private position(x: number, y: number, z: number) {
    return { x: 450 + x * 1.18, y: 351 + y * 1.18 - z * .94 }
  }

  private shape(x: number, y: number, scale: number, color: number, alpha: number, stroke?: number) {
    const g = this.shapes
    g.fillStyle(color, alpha)
    if (stroke !== undefined) g.lineStyle(1.7, stroke, alpha)
    g.beginPath()
    for (const [i, [px, py]] of points.entries()) {
      if (i === 0) g.moveTo(x + px * scale, y + py * scale)
      else g.lineTo(x + px * scale, y + py * scale)
    }
    g.closePath()
    g.fillPath()
    if (stroke !== undefined) g.strokePath()
  }

  private drawTile(tile: Tile, mark: number) {
    const phase = state(tile)
    if (phase === 'destroyed') return mark
    const { x, y } = this.position(tile.x, tile.y, (2 - tile.layer) * LEVEL)
    const falling = phase === 'falling' ? (tile.age - 1.1) * 80 : 0
    const warning = !this.reduced && phase === 'critical' ? Math.sin(this.frame * 35 + tile.q) * 1.8 : 0
    const top = y + falling
    const xx = x + warning
    const g = this.shapes
    let base = tile.kind === 'normal' ? this.arena.arena.colors[tile.layer] : specialColor[tile.kind]
    if (phase === 'activated') base = shade(base, .91)
    if (phase === 'cracked') base = 0xffbb63
    if (phase === 'critical' || phase === 'falling') base = 0xf58065
    if (tile.frozen > 0) base = 0xa6eff8
    const tint = 1 + ((tile.q * 11 + tile.r * 7) % 5) * .025
    const player = this.arena.actors[0]
    const abovePlayer = !this.decorative && player.alive && player.z < (2 - tile.layer) * LEVEL - 10
    const alpha = (1 - falling / 35) * (abovePlayer ? .38 : 1)
    const wall = tile.layer === 0 && this.arena.arena.name === 'Sky Kingdom' ? 0x94724d : shade(base, .55)
    this.shape(xx, top + 12, 1.16, shade(wall, .83), alpha)
    this.shape(xx, top + 8, 1.16, wall, alpha)
    this.shape(xx, top, 1.16, shade(base, tint), alpha, shade(base, .77))
    g.lineStyle(1.7, shade(base, 1.38), alpha * .88)
    g.beginPath()
    g.moveTo(xx - 28, top - 10)
    g.lineTo(xx, top - 21)
    g.lineTo(xx + 28, top - 10)
    g.strokePath()
    if (tile.layer === 0 && !abovePlayer && tile.kind === 'normal' && tile.age < 0 && this.quality) {
      g.fillStyle(shade(base, .7), .38)
      g.fillEllipse(xx + (tile.r % 4) * 4 + 5, top + (tile.q % 3) * 3 - 3, 4, 2)
      g.fillEllipse(xx - 10, top + 7, 5, 2)
    }
    if (phase === 'critical' || phase === 'cracked') {
      g.lineStyle(2, 0x8e4653, alpha)
      g.beginPath()
      g.moveTo(xx - 20, top - 6)
      g.lineTo(xx - 5, top - 1)
      g.lineTo(xx - 9, top + 5)
      g.lineTo(xx + 8, top + 9)
      g.lineTo(xx + 18, top + 4)
      g.moveTo(xx - 5, top - 1)
      g.lineTo(xx + 4, top - 10)
      g.strokePath()
    }
    if (tile.pulse >= 0) {
      this.shape(xx, top, 1.08, 0x7248e6, .43, 0xffe4ff)
      g.fillStyle(0xf8cfff, .96)
      g.fillRect(xx - 14, top + 10, 28 * Math.min(1, tile.pulse / .84), 2)
    }
    const symbol = tile.power ? '◆' : tile.pulse >= 0 ? '»' : symbols[tile.kind]
    if (symbol && mark < this.marks.length && !abovePlayer) {
      this.marks[mark++].setPosition(xx, top - (tile.power ? 11 : 0)).setText(symbol).setAlpha(alpha).setVisible(true)
    }
    return mark
  }

  private drawActor(actor: Actor) {
    const sprite = this.sprites[actor.id]
    const visible = actor.alive || (this.arena.done && actor.id === this.arena.winner)
    sprite.setVisible(visible)
    if (!visible) return
    const ground = this.position(actor.x, actor.y, (2 - actor.layer) * LEVEL)
    const pos = this.position(actor.x, actor.y, actor.z)
    const motion = Math.hypot(actor.vx, actor.vy) > 25
    const bob = this.reduced ? 0 : Math.sin(this.frame * (motion ? 17 : 3) + actor.id * 1.3) * (motion ? 4 : 2.4)
    const g = this.shapes
    const onGround = actor.grounded || this.arena.at(actor.x, actor.y, actor.layer)
    if (onGround && !actor.falling) {
      g.fillStyle(0x183b4b, .27)
      g.fillEllipse(ground.x, ground.y + 2, 32, 11)
    }
    if (actor.id === 0) {
      g.lineStyle(2, 0xfffae0, .95)
      g.strokeEllipse(pos.x, pos.y + 1, 35, 12)
      g.fillStyle(0xffee99, 1)
      g.fillTriangle(pos.x, pos.y - 66, pos.x - 7, pos.y - 77, pos.x + 7, pos.y - 77)
    }
    if (actor.shield) {
      g.lineStyle(2.5, 0xc2f9ff, .85)
      g.strokeCircle(pos.x, pos.y - 21, 23)
    }
    sprite.setTexture('skin' + (actor.id ? actor.id + 11 : this.skin))
    sprite.setPosition(pos.x, pos.y + 1 - Math.abs(bob)).setDisplaySize(actor.id === 0 ? 62 : 52, actor.id === 0 ? 62 : 52)
      .setFlipX(actor.facing < 0).setAngle(this.reduced ? 0 : actor.grounded ? bob * .5 : actor.facing * Math.min(14, Math.abs(actor.vz) * .07))
      .setDepth(5 + (pos.y + 240) / 500)
  }

  private sparks(event: GameEvent) {
    if (this.reduced || !this.quality) return
    const palette: Record<string, number> = { break: 0xe8bf79, land: 0xfff4cd, echo: 0xd795ff, power: 0xffef74, win: 0x74e8ab, jump: this.effect === 'Classic' ? 0xffffff : 0xf4a6fa }
    const color = event.name === 'step' && this.trail && event.id === 0 ? 0xfac4ff : palette[event.name]
    if (!color) return
    const count = event.name === 'win' ? 28 : 5
    const pos = this.position(event.x, event.y, event.z)
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.particle++ % this.particles.length]
      p.x = pos.x
      p.y = pos.y
      p.vx = Math.random() * 120 - 60
      p.vy = -Math.random() * 80
      p.ttl = event.name === 'win' ? 1.8 : .45
      p.size = 2 + Math.random() * 5
      p.color = event.name === 'win' && this.celebration && event.id === 0 ? [0xf2cd65, 0xeca3f8, 0x9aefff][i % 3] : color
    }
  }

  private draw(dt: number) {
    const g = this.shapes
    g.clear()
    let mark = 0
    if (this.quality && this.arena.arena.name !== 'Sky Kingdom') {
      for (let i = 0; i < 28; i++) {
        const x = (i * 127 + this.frame * (i % 5 + 2) * 4) % 900
        const y = (i * 53 + this.frame * 12) % 600
        g.fillStyle(this.arena.arena.name === 'Lava Temple' ? 0xffbf79 : 0xffffff, .48)
        g.fillCircle(x, y, 1 + i % 3)
      }
    }
    for (const tile of this.drawOrder) mark = this.drawTile(tile, mark)
    for (let i = mark; i < this.marks.length; i++) this.marks[i].setVisible(false)
    for (let i = 0; i < this.sprites.length; i++) {
      const actor = this.arena.actors[i]
      if (actor) this.drawActor(actor)
      else this.sprites[i].setVisible(false)
    }
    for (const p of this.particles) {
      if (p.ttl <= 0) continue
      p.ttl -= dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.vy += 150 * dt
      g.fillStyle(p.color, Math.min(1, Math.max(0, p.ttl * 3)))
      g.fillRect(p.x, p.y, p.size, p.size)
    }
  }
}

export function mountBoard(board: Board) {
  return new Phaser.Game({
    type: Phaser.AUTO, width: 900, height: 600, parent: 'canvas', transparent: true,
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    render: { antialias: true, powerPreference: 'low-power' }, audio: { noAudio: true }, scene: board
  })
}
