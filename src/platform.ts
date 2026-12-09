interface PokiSDK {
  init(): Promise<void>
  gameLoadingFinished(): void
  gameplayStart(): void
  gameplayStop(): void
  commercialBreak(): Promise<void>
  rewardedBreak(): Promise<boolean>
}
declare global { interface Window { PokiSDK?: PokiSDK } }

export class Platform {
  private sdk?: PokiSDK
  private playing = false
  private initialized = false
  private loaded = false
  private started = false
  constructor(private readonly source = () => window.PokiSDK) {}
  async init(loadHostedSDK = false) {
    if (this.started) return
    this.started = true
    try {
      if (loadHostedSDK && !this.source()) await this.loadHostedSDK()
      const sdk = this.source()
      if (!sdk) return
      await sdk.init()
      this.sdk = sdk
      this.initialized = true
      if (this.loaded) this.sdk.gameLoadingFinished()
      if (this.playing) this.sdk.gameplayStart()
    } catch { this.sdk = undefined }
  }
  private loadHostedSDK() {
    return new Promise<void>((resolve, reject) => {
      const script = document.createElement('script')
      const timeout = window.setTimeout(() => settle(new Error('Poki SDK timed out')), 5000)
      function settle(error?: Error) {
        window.clearTimeout(timeout)
        script.onload = script.onerror = null
        if (error) {
          script.remove()
          reject(error)
        } else resolve()
      }
      script.async = true
      script.src = 'https://game-cdn.poki.com/scripts/v2/poki-sdk.js'
      script.onload = () => settle()
      script.onerror = () => settle(new Error('Poki SDK could not load'))
      document.head.append(script)
    })
  }
  ready() {
    if (this.loaded) return
    this.loaded = true
    try { this.sdk?.gameLoadingFinished() } catch { /* Optional SDK. */ }
  }
  gameplay(active: boolean) {
    if (active === this.playing) return
    this.playing = active
    try { active ? this.sdk?.gameplayStart() : this.sdk?.gameplayStop() } catch { /* Optional SDK. */ }
  }
  async commercial() {
    if (!this.initialized || this.playing) return
    try { await this.sdk?.commercialBreak() } catch { /* Continue without ads. */ }
  }
  async rewarded() {
    if (!this.initialized || this.playing) return false
    try { return await this.sdk?.rewardedBreak() ?? false } catch { return false }
  }
}
