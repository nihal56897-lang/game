import './style.css'
import { Arena, idle, type GameEvent, type Input } from './simulation'
import { arenas, skins, bots, dailySeed, points, type Mode } from './data'
import { Board, art, mountBoard } from './view'
import { Audio } from './audio'
import { Platform } from './platform'
import { defaults, load, persist, purchase, reward, Tournament } from './progress'

const iconPaths: Record<string, string> = {
  play: '<path d="m8 5 12 7-12 7z" fill="currentColor" stroke-linejoin="round"/>',
  trophy: '<path d="M8 3h8v7a4 4 0 0 1-8 0zM8 5H4v2a4 4 0 0 0 4 4m8-6h4v2a4 4 0 0 1-4 4m-4 3v5m-4 2h8"/>',
  users: '<circle cx="9" cy="7" r="3"/><path d="M2 20v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2m1-16a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 5v2"/>',
  coin: '<circle cx="12" cy="12" r="9"/><path d="m12 7 4 5-4 5-4-5z"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="m10 2-.8 3-2 .9-2.8-1.5-2 2 1.5 2.8-.9 2-3 .8 1 3 3 .2 1.5 1.6-.2 3 3 1 1.9-2.3h2.6l1.9 2.3 3-1-.2-3 1.5-1.6 3-.2 1-3-3-.8-.9-2 1.5-2.8-2-2-2.8 1.5-2-.9-.8-3z" transform="translate(1.4 0) scale(.88 1)"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18m-13 5h2m4 0h2"/>',
  bolt: '<path d="m13 2-9 12h7l-1 8 10-12h-7z" fill="currentColor" stroke-linejoin="round"/>',
  infinity: '<path d="M12 12c-3.5-7-9-6-9 0s5.5 7 9 0c3.5-7 9-6 9 0s-5.5 7-9 0z"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c5 6 5 12 0 18-5-6-5-12 0-18z"/>',
  chevron: '<path d="m9 5 7 7-7 7"/>',
  keys: '<rect x="2" y="5" width="20" height="14" rx="3"/><path d="M6 9h1m4 0h1m4 0h1M6 13h1m4 0h1m4 0h1m-8 3h6"/>',
  echo: '<path d="m12 2 2.7 7.3L22 12l-7.3 2.7L12 22l-2.7-7.3L2 12l7.3-2.7z"/>',
  pause: '<path d="M9 5v14m6-14v14" stroke-width="3"/>',
  close: '<path d="m5 5 14 14m0-14L5 19"/>',
  jump: '<path d="M12 20V4m-7 7 7-7 7 7"/>',
  flag: '<path d="M5 22V3m0 1c5-4 9 4 15 0v11c-6 4-10-4-15 0"/>'
}
const icon = (name: string, size = 22) => `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">${iconPaths[name] ?? ''}</svg>`
const modeData = [
  ['Tournament', 'trophy', '3 rounds · 8 players', 'purple'],
  ['Quick Play', 'bolt', 'One round · Jump right in', 'orange'],
  ['Endless', 'infinity', 'Solo · Beat your record', 'mint'],
  ['Daily Challenge', 'calendar', 'A new arena every day', 'blue']
] as const

let save = defaults()
try { save = load(window.localStorage) } catch { /* Storage can be disabled. */ }
const store = () => { try { persist(window.localStorage, save) } catch { /* Keep in memory. */ } }
const audio = new Audio(() => save.settings)
const platform = new Platform()
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const app = $<HTMLDivElement>('app')
app.innerHTML = `
<header class="site-header"><div class="nav-inner">
  <button class="wordmark" data-act="home"><span class="brand-icon">${icon('echo', 24)}</span><span>The Floor<span class="wordmark-small">IS DISAPPEARING</span></span></button>
  <div class="header-actions">
    <span class="stat-pill record">${icon('trophy', 19)} <span>Best <b id="best">0s</b></span></span>
    <span class="stat-pill coins">${icon('coin', 20)} <b id="coins">0</b></span>
    <button class="icon-button" aria-label="Settings" data-act="settings">${icon('settings')}</button>
  </div>
</div></header>
<main>
  <div class="lobby" id="lobby">
    <section class="stage" id="stage" aria-label="Game arena">
      <div class="cloud-plate"></div><div id="canvas"></div>
      <div class="lobby-overlay" id="lobbyOverlay">
        <div class="stage-label"><span></span><span id="stage-name">SKY KINGDOM</span></div>
        <div class="logo-lockup">
          <span class="logo-spark star-one">✦</span><span class="logo-spark star-two">✧</span>
          <h1><span class="logo-top">THE FLOOR</span><span class="logo-bottom">IS DISAPPEARING<span class="exclamation">!</span></span></h1>
          <p>Stay above the void.</p>
        </div>
        <div class="cover-actions">
          <button class="primary play" data-act="play" disabled>${icon('play', 24)} <span>Play</span></button>
          <span class="cover-mode" id="cover-mode">TOURNAMENT</span>
        </div>
      </div>
      <div class="hud" id="hud" hidden>
        <div class="hud-stack"><div class="hud-chip" id="hud-mode"></div><div class="hud-chip" id="hud-alive"></div><div class="hud-chip minor" id="hud-time"></div></div>
        <button class="icon-button" data-act="pause" aria-label="Pause">${icon('pause')}</button>
      </div>
      <div class="tutorial" id="tutorial" hidden><strong>${icon('echo', 18)} <span id="tutorial-title"></span></strong><span id="tutorial-copy"></span><button data-act="skip-tutorial" aria-label="Dismiss tutorial">${icon('close', 16)}</button></div>
      <div class="countdown" id="countdown" hidden></div>
      <div class="touch" id="touch" hidden>
        <div class="joystick" id="joystick" role="group" aria-label="Movement joystick"><i></i></div>
        <div class="touch-actions"><button class="ability-button" id="touch-ability" aria-label="Activate ability">${icon('bolt')}</button><button class="jump-button" id="touch-jump" aria-label="Jump">${icon('jump', 30)}</button></div>
      </div>
      <div class="desktop-ability" id="desktop-ability" hidden></div>
      <div class="modal-layer" id="modal" hidden></div>
    </section>
    <aside class="sidebar" id="sidebar">
      <section class="side-card mode-card"><h2>Game modes</h2>
        <div class="mode-list">${modeData.map(([name, symbol, copy, tone]) => `<button class="mode" data-mode="${name}" aria-pressed="false">
          <span class="mode-icon ${tone}">${icon(symbol)}</span><span class="mode-text"><strong>${name === 'Endless' ? 'Endless Survival' : name}</strong><small>${copy}</small></span>
          <span class="mode-check">${icon('chevron', 15)}</span></button>`).join('')}</div>
      </section>
      <section class="side-card loadout-card"><h2>Your loadout</h2>
        <button class="loadout" data-act="shop"><span class="loadout-art avatar"><img id="avatar" alt="" src="${art('skin-0.svg')}"></span>
          <span class="mode-text"><small>CHARACTER</small><strong id="skin-name">Jelly</strong></span>${icon('chevron', 18)}</button>
        <button class="loadout" data-act="arenas"><span class="loadout-art world" id="arena-icon">☁</span>
          <span class="mode-text"><small>ARENA</small><strong id="arena-name">Sky Kingdom</strong></span>${icon('chevron', 18)}</button>
      </section>
    </aside>
  </div>
  <div class="underbar" id="underbar">
    <div class="controls"><span class="key-icon">${icon('keys', 22)}</span><div><strong>Controls</strong><div class="key-list"><span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> Move</span><span><kbd>Space</kbd> Jump</span><span><kbd>E</kbd> Ability</span><span><kbd>Esc</kbd> Pause</span></div></div></div>
    <div class="echo-tip"><span class="tip-icon">${icon('echo', 23)}</span><div><strong>Watch for Echo Tiles!</strong><p>Purple tiles record your steps. The echo comes back to break them.</p></div></div>
  </div>
  <footer><span>THE FLOOR IS DISAPPEARING</span><span>${icon('users', 16)} Single-player · AI opponents</span></footer>
</main>`

let mode: Mode = 'Tournament'
let phase: 'home' | 'countdown' | 'live' | 'pause' | 'result' | 'transition' = 'home'
let round = 1
let seed = 0
let selectedArena = 0
let tournament = new Tournament()
let playerResults = false
let finalChampion = false
let earned = 0
let record = false
let spectating = false
let tutorialStep = 0
let forcedTutorial = false
let tutorialAge = 0
let epoch = 0
let pauseFromCountdown = false
let ready = false
let modalReturn: HTMLElement | null = null
const keys = new Set<string>()
const joystick = $<HTMLDivElement>('joystick')
let stick = { x: 0, y: 0 }
let stickPointer: number | undefined
let jump = false
let ability = false
let lastHUD = ''
const qa = import.meta.env.DEV && new URLSearchParams(location.search).has('qa')
const input = (): Input => {
  const pressed = (...codes: string[]) => codes.some(code => keys.has(code))
  const x = Number(pressed('KeyD', 'ArrowRight')) - Number(pressed('KeyA', 'ArrowLeft'))
  const y = Number(pressed('KeyS', 'ArrowDown')) - Number(pressed('KeyW', 'ArrowUp'))
  const result = { x: x + stick.x * save.settings.sensitivity, y: y + stick.y * save.settings.sensitivity, jump, ability }
  jump = ability = false
  return result
}
function clearInput() {
  keys.clear()
  stick = { x: 0, y: 0 }
  stickPointer = undefined
  joystick.style.setProperty('--jx', '0px')
  joystick.style.setProperty('--jy', '0px')
  jump = ability = false
}
const modal = $('modal')
function showModal(content: string, className = '') {
  if (modal.hidden) modalReturn = document.activeElement instanceof HTMLElement ? document.activeElement : null
  modal.innerHTML = `<section class="dialog ${className}" role="dialog" aria-modal="true" aria-labelledby="dialog-title">${content}</section>`
  modal.hidden = false
  modal.querySelector<HTMLElement>('button')?.focus({ preventScroll: true })
}
function closeModal(restoreFocus = true) {
  modal.hidden = true
  modal.innerHTML = ''
  if (restoreFocus && modalReturn?.isConnected && modalReturn.getClientRects().length) {
    modalReturn.focus({ preventScroll: true })
  }
  modalReturn = null
}
const dialogTitle = (title: string, clean = false) => `<header class="dialog-head"><h2 id="dialog-title">${title}</h2>${clean ? '' : `<button class="icon-button" data-act="close" aria-label="Close">${icon('close', 19)}</button>`}</header>`
const button = (label: string, action: string, primary = false) => `<button class="${primary ? 'primary' : 'secondary'}" data-act="${action}">${label}</button>`
const activity = (active: boolean) => {
  board.running = active
  platform.gameplay(active && !spectating)
}
function readyBoard() {
  ready = true
  refresh()
  platform.ready()
  document.querySelector<HTMLButtonElement>('[data-act=play]')!.disabled = false
}
const board = new Board({ ready: readyBoard, input, tick })
mountBoard(board)
void platform.init(import.meta.env.VITE_POKI === 'true')
function updateSettings() {
  board.skin = save.skin
  board.reduced = save.settings.motion || matchMedia('(prefers-reduced-motion: reduce)').matches
  board.quality = save.settings.quality
  board.effect = save.effect
  board.trail = save.trail
  board.celebration = save.celebration
  app.classList.toggle('reduce', board.reduced)
}
function refresh() {
  $('best').textContent = `${Math.floor(save.best)}s`
  $('coins').textContent = String(save.coins)
  $<HTMLImageElement>('avatar').src = art('skin-' + save.skin + '.svg')
  $('skin-name').textContent = skins[save.skin][0]
  $('arena-name').textContent = arenas[save.arena].name
  $('arena-icon').textContent = arenas[save.arena].icon
  $('cover-mode').textContent = mode === 'Endless' ? 'ENDLESS SURVIVAL' : mode.toUpperCase()
  document.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.mode === mode))
  })
  updateSettings()
  if (phase === 'home' && ready) {
    theme(save.arena)
    if (board.arena.arena !== arenas[save.arena]) board.replace(new Arena(20321, save.arena), true)
  }
}
function theme(index: number) {
  const backdrop = ['sky', 'frozen', 'lava', 'neon', 'cosmic'][index]
  $('stage').style.setProperty('--sky', `url('${art(backdrop + '.webp')}')`)
  $('stage').dataset.world = String(index)
  $('stage').style.setProperty('--world', arenas[index].accent)
  $('stage-name').textContent = arenas[index].name.toUpperCase()
}
function home() {
  epoch++
  clearInput()
  spectating = false
  activity(false)
  phase = 'home'
  $('lobby').classList.remove('playing')
  $('stage').classList.remove('in-game')
  $('lobbyOverlay').hidden = false
  for (const id of ['hud', 'tutorial', 'touch', 'desktop-ability', 'countdown']) $(id).hidden = true
  board.replace(new Arena(20321, save.arena), true)
  closeModal()
  refresh()
}
function start(newRun = true) {
  if (!ready) return
  epoch++
  if (newRun) {
    round = 1
    tournament = new Tournament()
    seed = mode === 'Daily Challenge' ? dailySeed() : qa ? 71237 : Math.floor(Math.random() * 0xffffffff)
    selectedArena = mode === 'Daily Challenge' ? seed % arenas.length :
      mode === 'Quick Play' ? save.arenas[seed % save.arenas.length] : save.arena
  }
  const index = mode === 'Tournament' && round > 1 ? (selectedArena + round - 1) % arenas.length : selectedArena
  activity(false)
  clearInput()
  spectating = playerResults = finalChampion = false
  forcedTutorial = !save.tutorial && (mode === 'Tournament' || mode === 'Quick Play')
  tutorialStep = 0
  tutorialAge = 0
  lastHUD = ''
  phase = 'countdown'
  audio.start()
  board.replace(new Arena((seed + round * 12979) >>> 0, index, mode === 'Daily Challenge' ? 2 : round, mode === 'Endless'))
  theme(index)
  $('lobby').classList.add('playing')
  $('stage').classList.add('in-game')
  $('lobbyOverlay').hidden = true
  $('hud').hidden = false
  $('touch').hidden = false
  $('desktop-ability').hidden = false
  closeModal(false)
  updateHUD(board.arena)
  if (forcedTutorial) updateTutorial()
  else $('tutorial').hidden = true
  countdown()
}
function countdown() {
  const current = ++epoch
  const label = $('countdown')
  label.hidden = false
  let count = qa ? 1 : 3
  const next = () => {
    if (current !== epoch || phase !== 'countdown') return
    label.textContent = count > 0 ? String(count) : 'GO!'
    audio.event('count')
    if (count-- > 0) window.setTimeout(next, qa ? 70 : 660)
    else {
      phase = 'live'
      activity(true)
      window.setTimeout(() => { if (current === epoch) label.hidden = true }, qa ? 50 : 420)
    }
  }
  next()
}
function updateTutorial() {
  const steps = [
    ['Keep moving!', 'Use WASD, arrows, or the joystick. Tiles break after you step on them.'],
    ['Take the leap', 'Press Space or tap Jump to cross a gap.'],
    ['Make an echo', 'Step on a purple tile, then keep moving. Your trail will break a moment later.'],
    ['Echo recorded!', 'Follow the glowing trail with your eyes and stay off it when the wave hits.']
  ]
  const [title, copy] = steps[tutorialStep]
  $('tutorial-title').textContent = title
  $('tutorial-copy').textContent = copy
  $('tutorial').hidden = false
}
function finishTutorial() {
  forcedTutorial = false
  save.tutorial = true
  $('tutorial').hidden = true
  store()
}
function updateHUD(arena: Arena) {
  const actor = arena.actors[0]
  const count = arena.actors.filter(actor => actor.alive).length
  const time = Math.floor(arena.clock)
  const label = actor.held ?? 'No ability'
  const next = [count, time, label, Math.ceil(actor.cooldown), Math.ceil(actor.boost)].join('|')
  if (lastHUD === next) return
  lastHUD = next
  $('hud-mode').textContent = mode === 'Tournament' ? `Round ${round} / 3` : mode
  $('hud-alive').textContent = arena.endless ? `Layer ${actor.layer + 1} / 3` : `${count} / 8 alive · ${8 - count} out`
  $('hud-time').textContent = `${time}s · ${actor.alive ? `Top ${count}` : `Place ${actor.placement}`}`
  $('desktop-ability').innerHTML = `<kbd>E</kbd> ${label}${actor.cooldown > 0 ? ` · ${Math.ceil(actor.cooldown)}s` : ''}${actor.boost > 0 ? ` · Boost ${Math.ceil(actor.boost)}s` : ''}`
  $<HTMLButtonElement>('touch-ability').disabled = !actor.held || actor.cooldown > 0
  $('touch-ability').title = label
}
function tick(arena: Arena, events: readonly GameEvent[]) {
  const actor = arena.actors[0]
  if (forcedTutorial && tutorialStep === 3 && arena.clock >= tutorialAge + 1.05) finishTutorial()
  if (forcedTutorial && actor.alive) {
    const old = tutorialStep
    if (tutorialStep === 0 && Math.hypot(actor.x, actor.y) > 24) tutorialStep = 1
    if (tutorialStep === 1 && events.some(e => e.id === 0 && e.name === 'jump')) tutorialStep = 2
    if (tutorialStep === 2 && events.some(e => e.id === 0 && e.name === 'echoStart')) {
      tutorialStep = 3
      tutorialAge = arena.clock
    }
    if (tutorialStep !== old) updateTutorial()
  }
  updateHUD(arena)
  for (const event of events) {
    if (event.id === 0 || ['echo', 'break', 'crack', 'win'].includes(event.name)) audio.event(event.name)
  }
  if ((arena.done || !actor.alive) && !playerResults) {
    playerResults = true
    award(arena)
    if (arena.done) completeRound(arena)
    result()
  } else if (arena.done && spectating) {
    completeRound(arena)
    result()
  }
}
function award(arena: Arena) {
  const actor = arena.actors[0]
  record = actor.time > save.best
  if (record) save.best = actor.time
  if (mode === 'Endless') save.bestEndless = Math.max(actor.time, save.bestEndless)
  if (mode === 'Daily Challenge') save.daily[String(seed)] = Math.max(actor.time, save.daily[String(seed)] ?? 0)
  if (actor.placement === 1 && mode !== 'Endless') save.wins++
  const achievements = [
    ['Still standing', actor.time >= 15], ['Above the clouds', actor.placement === 1 && !arena.endless],
    ['Marathon jumper', arena.endless && actor.time >= 45], ['Daily flight', mode === 'Daily Challenge']
  ] as const
  earned = reward(actor.time, arena.endless ? 8 : actor.placement, record)
  for (const [title, achieved] of achievements) if (achieved && !save.achievements.includes(title)) {
    save.achievements.push(title)
    earned += 5
  }
  if (save.wins && !save.cosmetics.includes('Stardust')) save.cosmetics.push('Stardust')
  save.coins += earned
  store()
  refresh()
}
let recordedRound = 0
function completeRound(arena: Arena) {
  if (mode !== 'Tournament' || recordedRound === epoch) return
  recordedRound = epoch
  tournament.add(arena.actors.map(actor => actor.placement))
  if (round === 3) {
    save.tournaments++
    finalChampion = tournament.standings()[0].id === 0
    if (finalChampion) {
      save.crowns++
      save.coins += 20
      earned += 20
    }
    store()
    refresh()
  }
}
function simulateFinish() {
  const arena = board.arena
  for (let steps = 0; !arena.done && steps < 5401; steps++) arena.step(1 / 60, idle)
  completeRound(arena)
}
function result() {
  phase = 'result'
  activity(false)
  clearInput()
  spectating = false
  $('touch').hidden = true
  $('tutorial').hidden = true
  const arena = board.arena
  const actor = arena.actors[0]
  const win = actor.placement === 1 && !arena.endless
  const headline = arena.endless ? 'Survival complete' : finalChampion ? 'Tournament champion!' : win ? 'You win!' : `#${actor.placement} place`
  const standings = mode === 'Tournament' && arena.done ? `<ol class="standings">${tournament.standings().map(row => `<li class="${row.id === 0 ? 'you' : ''}"><span>${row.id === 0 ? 'You' : bots[row.id - 1]}</span><b>${row.score} pts</b></li>`).join('')}</ol>` : ''
  showModal(`${dialogTitle(headline, true)}
    <div class="result-summary"><img src="${art('skin-' + save.skin + '.svg')}" alt=""><div><strong>${actor.time.toFixed(1)} seconds survived</strong><p>+${earned} coins${record ? ' · New personal best' : ''}${mode === 'Tournament' ? ` · ${points[actor.placement - 1] ?? 0} round points` : ''}</p></div></div>
    ${standings}<div class="dialog-actions">${mode === 'Tournament' && round < 3 ? button('Next round', 'next', true) : mode === 'Tournament' && !arena.done ? button('See final standings', 'finish-tournament', true) : button('Play again', 'retry', true)}
    ${!arena.done ? button('Spectate', 'spectate') : ''}${button('Menu', 'home')}${mode === 'Tournament' && round < 3 ? button('Restart tournament', 'retry') : ''}</div>`, 'results')
}
function pause(hidden = false) {
  if (phase !== 'live' && phase !== 'countdown') return
  pauseFromCountdown = phase === 'countdown'
  phase = 'pause'
  epoch++
  clearInput()
  activity(false)
  if (hidden) audio.suspend()
  $('countdown').hidden = true
  $('touch').hidden = true
  showModal(`${dialogTitle('Paused', true)}<div class="dialog-actions">${button('Resume', 'resume', true)}${button('Restart', 'retry')}${button('Menu', 'home')}</div>`)
}
function resume() {
  closeModal(false)
  audio.start()
  $('touch').hidden = false
  if (pauseFromCountdown) {
    phase = 'countdown'
    countdown()
  } else {
    phase = 'live'
    activity(true)
  }
}
function catalog(type: 'skin' | 'arena') {
  const chars = type === 'skin'
  const choices = chars ? skins.map(([name, color, symbol, price]) => ({ name, color, symbol, price })) :
    arenas.map(({ name, accent, icon, price }) => ({ name, color: accent, symbol: icon, price }))
  const owned = chars ? save.owned : save.arenas
  const equipped = save[type]
  showModal(`${dialogTitle(chars ? 'Characters' : 'Choose an arena')}
    <div class="catalog">${choices.map(({ name, color, symbol, price }, id) => `
    <button class="catalog-choice ${equipped === id ? 'selected' : ''}" data-act="${type}-${id}" style="--item:${color}">
      <span class="item-preview">${chars ? `<img src="${art('skin-' + id + '.svg')}" alt="">` : symbol}</span>
      <strong>${name}</strong><small>${equipped === id ? 'Equipped' : owned.includes(id) ? 'Equip' : `◈ ${price} coins`}</small>
    </button>`).join('')}</div>${chars ? `<div class="cosmetics"><strong>Jump effects</strong>${save.cosmetics.map(effect => button(effect === save.effect ? effect + ' ✓' : effect, 'effect-' + effect)).join('')}</div><div class="cosmetics"><strong>Extras</strong>${save.best >= 15 ? button(save.trail ? 'Petal trail ✓' : 'Petal trail', 'trail') : '<small>Survive 15s to unlock a trail</small>'}${save.wins > 0 ? button(save.celebration ? 'Party confetti ✓' : 'Party confetti', 'celebration') : '<small>Win a match to unlock confetti</small>'}</div>` : ''}`, 'wide')
}
function selectItem(type: 'skin' | 'arena', id: number) {
  const owned = type === 'skin' ? save.owned : save.arenas
  const name = type === 'skin' ? skins[id]?.[0] : arenas[id]?.name
  const price = type === 'skin' ? skins[id]?.[3] : arenas[id]?.price
  if (!name || price === undefined) return
  if (owned.includes(id)) {
    purchase(save, type, id)
    store()
    refresh()
    catalog(type)
    return
  }
  showModal(`${dialogTitle('Unlock ' + name)}
    <p>${save.coins >= price ? `Spend ${price} coins to unlock ${name}?` : `You need ${price - save.coins} more coins. Finish matches to earn coins.`}</p>
    <div class="dialog-actions">${save.coins >= price ? button('Unlock for ' + price, `buy-${type}-${id}`, true) : ''}${button('Back', type === 'skin' ? 'shop' : 'arenas')}</div>`)
}
function settings() {
  const options = save.settings
  showModal(`${dialogTitle('Settings')}
    <div class="settings-list">
    <label>Music <input name="music" type="checkbox" ${options.music ? 'checked' : ''}></label>
    <label>Sound effects <input name="effects" type="checkbox" ${options.effects ? 'checked' : ''}></label>
    <label>Volume <input name="volume" type="range" min="0" max="1" step=".05" value="${options.volume}"></label>
    <label>Reduced motion <input name="motion" type="checkbox" ${options.motion ? 'checked' : ''}></label>
    <label>Joystick sensitivity <input name="sensitivity" type="range" min=".65" max="1.4" step=".05" value="${options.sensitivity}"></label>
    <label>Graphics <select name="quality"><option value="true" ${options.quality ? 'selected' : ''}>High</option><option value="false" ${!options.quality ? 'selected' : ''}>Low</option></select></label>
    <label>Language <select name="language"><option value="en">English</option></select></label>
    </div><div class="dialog-actions">${button('Reset progress', 'confirm-reset')}${button('Done', 'close', true)}</div>`)
}
async function transition() {
  phase = 'transition'
  const token = ++epoch
  clearInput()
  activity(false)
  audio.suspend()
  try { await platform.commercial() } finally {
    if (token === epoch) start()
  }
}
function action(act: string) {
  if (phase === 'transition') return
  if (!modal.hidden && phase === 'result' && !['finish-tournament', 'spectate', 'next', 'retry', 'home'].includes(act)) return
  if (act.startsWith('buy-')) {
    const [, type, id] = act.split('-')
    if ((type === 'skin' || type === 'arena') && purchase(save, type, Number(id))) {
      store()
      refresh()
      catalog(type)
    }
    return
  }
  if (act.startsWith('skin-') || act.startsWith('arena-')) {
    const [type, id] = act.split('-')
    selectItem(type as 'skin' | 'arena', Number(id))
    return
  }
  if (act.startsWith('effect-') && save.cosmetics.includes(act.slice(7))) {
    save.effect = act.slice(7)
    store()
    refresh()
    catalog('skin')
    return
  }
  switch (act) {
    case 'play': if (phase === 'home' && modal.hidden) start(); break
    case 'home': home(); break
    case 'pause': pause(); break
    case 'resume': resume(); break
    case 'shop': catalog('skin'); break
    case 'arenas': catalog('arena'); break
    case 'settings':
      if (phase === 'live' || phase === 'countdown') pause()
      else if (phase === 'home') settings()
      break
    case 'close': closeModal(); break
    case 'trail': save.trail = !save.trail; store(); refresh(); catalog('skin'); break
    case 'celebration': save.celebration = !save.celebration; store(); refresh(); catalog('skin'); break
    case 'confirm-reset':
      showModal(`${dialogTitle('Reset all progress?')}<p>Coins, records and unlocks will be cleared from this browser.</p><div class="dialog-actions">${button('Cancel', 'settings', true)}${button('Reset progress', 'reset')}</div>`)
      break
    case 'reset': save = defaults(); store(); refresh(); settings(); break
    case 'skip-tutorial': finishTutorial(); break
    case 'retry': void transition(); break
    case 'next':
      if (mode === 'Tournament' && round < 3 && phase === 'result') {
        if (!board.arena.done) simulateFinish()
        round++
        start(false)
      }
      break
    case 'finish-tournament': simulateFinish(); result(); break
    case 'spectate':
      spectating = true
      phase = 'live'
      closeModal(false)
      activity(true)
      break
  }
}
app.addEventListener('click', event => {
  if (!(event.target instanceof Element)) return
  const target = event.target.closest<HTMLButtonElement>('button')
  if (!target || target.disabled) return
  if (target.dataset.mode && phase === 'home' && modal.hidden) {
    mode = target.dataset.mode as Mode
    refresh()
  }
  if (target.dataset.act) action(target.dataset.act)
})
app.addEventListener('input', event => {
  const target = event.target
  if (target instanceof HTMLInputElement && target.name in save.settings) {
    if (target.name === 'volume' || target.name === 'sensitivity') save.settings[target.name] = Number(target.value)
    if (target.name === 'motion' || target.name === 'music' || target.name === 'effects') save.settings[target.name] = target.checked
    store()
    updateSettings()
  } else if (target instanceof HTMLSelectElement && target.name === 'quality') {
    save.settings.quality = target.value === 'true'
    store()
    updateSettings()
  }
})
const movement = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight', 'Space', 'KeyE'])
window.addEventListener('keydown', event => {
  if (event.code === 'Tab' && !modal.hidden) {
    const focusable = [...modal.querySelectorAll<HTMLElement>('button:not(:disabled), input, select')]
    const first = focusable[0]
    const last = focusable.at(-1)
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus() }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus() }
    return
  }
  if (event.code === 'Escape' && !event.repeat) {
    if (phase === 'pause') resume()
    else if (phase === 'live' || phase === 'countdown') pause()
    else if (phase === 'home') closeModal()
    return
  }
  if (event.code === 'Enter' && !event.repeat && phase === 'home' && modal.hidden && !(document.activeElement instanceof HTMLButtonElement)) start()
  if ((phase === 'live' || phase === 'countdown') && movement.has(event.code)) {
    event.preventDefault()
    keys.add(event.code)
    if (!event.repeat && event.code === 'Space') jump = true
    if (!event.repeat && event.code === 'KeyE') ability = true
  }
})
window.addEventListener('keyup', event => keys.delete(event.code))
function inactive() {
  clearInput()
  pause(true)
  audio.suspend()
}
window.addEventListener('blur', inactive)
document.addEventListener('visibilitychange', () => { if (document.hidden) inactive() })
function moveStick(event: PointerEvent) {
  const rect = joystick.getBoundingClientRect()
  const x = event.clientX - rect.left - rect.width / 2
  const y = event.clientY - rect.top - rect.height / 2
  const length = Math.max(rect.width * .32, Math.hypot(x, y))
  stick = { x: x / length, y: y / length }
  joystick.style.setProperty('--jx', (stick.x * 27) + 'px')
  joystick.style.setProperty('--jy', (stick.y * 27) + 'px')
}
joystick.addEventListener('pointerdown', event => {
  if (stickPointer !== undefined) return
  stickPointer = event.pointerId
  joystick.setPointerCapture(event.pointerId)
  moveStick(event)
})
joystick.addEventListener('pointermove', event => { if (event.pointerId === stickPointer) moveStick(event) })
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  joystick.addEventListener(type, event => {
    if ((event as PointerEvent).pointerId !== stickPointer) return
    stick = { x: 0, y: 0 }
    stickPointer = undefined
    joystick.style.setProperty('--jx', '0px')
    joystick.style.setProperty('--jy', '0px')
  })
}
$('touch-jump').addEventListener('pointerdown', event => { event.preventDefault(); jump = true })
$('touch-ability').addEventListener('pointerdown', event => { event.preventDefault(); ability = true })

if (qa) {
  Object.assign(window, { floorQA: {
    get arena() { return board.arena },
    get phase() { return phase },
    finish(win = false) {
      const arena = board.arena
      if (win) {
        arena.actors.slice(1).forEach(actor => { actor.z = -50; actor.grounded = false })
      } else {
        arena.actors[0].z = -50
        arena.actors[0].grounded = false
      }
    }
  } })
}
