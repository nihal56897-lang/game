import type { Save } from './progress'
import type { GameEvent } from './simulation'
export class Audio {
  private context?: AudioContext
  private beat = 0
  private lastStep = -1
  private timer?: number
  constructor(private settings: () => Save['settings']) {}
  start() {
    try {
      this.context ??= new AudioContext()
      void this.context.resume().catch(() => {})
      this.timer ??= window.setInterval(() => {
        const notes = [196, 294, 392, 294, 220, 330, 440, 330, 174.6, 261.6, 349.2, 261.6, 196, 294, 392, 493.9]
        if (this.settings().music) this.tone(notes[this.beat++ % notes.length], .24, .025, 'sine')
      }, 330)
    } catch { /* Audio support is optional. */ }
  }
  suspend() { void this.context?.suspend().catch(() => {}) }
  private tone(freq: number, duration: number, volume: number, type: OscillatorType, end = freq) {
    const context = this.context
    if (!context || context.state !== 'running' || !this.settings().volume) return
    const oscillator = context.createOscillator()
    const gain = context.createGain()
    const now = context.currentTime
    oscillator.type = type
    oscillator.frequency.setValueAtTime(freq, now)
    oscillator.frequency.exponentialRampToValueAtTime(end, now + duration)
    gain.gain.setValueAtTime(Math.max(.001, volume * this.settings().volume), now)
    gain.gain.exponentialRampToValueAtTime(.001, now + duration)
    oscillator.connect(gain).connect(context.destination)
    oscillator.start(now)
    oscillator.stop(now + duration)
  }
  event(name: GameEvent['name'] | 'count') {
    if (!this.settings().effects) return
    switch (name) {
      case 'step':
        if ((this.context?.currentTime ?? 0) - this.lastStep < .12) return
        this.lastStep = this.context?.currentTime ?? 0
        return this.tone(105, .07, .09, 'sine', 52)
      case 'jump': return this.tone(260, .16, .11, 'triangle', 640)
      case 'land': return this.tone(135, .10, .13, 'triangle', 52)
      case 'break': case 'crack': return this.tone(110, .11, .034, 'sawtooth', 48)
      case 'echo': case 'echoStart': return this.tone(412, .29, .07, 'triangle', 730)
      case 'power': return this.tone(525, .23, .11, 'sine', 1010)
      case 'out': return this.tone(380, .37, .13, 'triangle', 85)
      case 'win': return this.tone(440, .58, .13, 'triangle', 880)
      case 'count': return this.tone(360, .13, .14, 'sine')
    }
  }
}
