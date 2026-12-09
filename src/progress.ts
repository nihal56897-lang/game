import { arenas, skins, points } from './data'

export const SAVE_KEY = 'floor-disappearing.v1'
export function defaults() {
  return {
    version: 1, coins: 0, owned: [0], skin: 0, arenas: [0], arena: 0, best: 0,
    wins: 0, tournaments: 0, crowns: 0, bestEndless: 0, daily: {} as Record<string, number>,
    achievements: [] as string[], cosmetics: ['Classic'], effect: 'Classic', trail: false, celebration: false, tutorial: false,
    settings: { music: true, effects: true, volume: .55, motion: false, sensitivity: 1, quality: true, language: 'en' }
  }
}
export type Save = ReturnType<typeof defaults>
export function load(storage: Pick<Storage, 'getItem'>) {
  const initial = defaults()
  try {
    const value = JSON.parse(storage.getItem(SAVE_KEY) ?? 'null')
    if (!value || (value.version !== 1 && value.version !== 0)) return initial
    const saved = { ...initial, ...value, version: 1, settings: { ...initial.settings, ...value.settings } } as Save
    if (!Number.isFinite(saved.coins) || saved.coins < 0 || !Array.isArray(saved.owned) || !Array.isArray(saved.arenas) ||
      !Array.isArray(saved.achievements) || !Array.isArray(saved.cosmetics) || !saved.daily || typeof saved.daily !== 'object') return initial
    saved.owned = saved.owned.filter(i => Number.isInteger(i) && !!skins[i])
    saved.arenas = saved.arenas.filter(i => Number.isInteger(i) && !!arenas[i])
    if (!saved.owned.includes(0)) saved.owned.unshift(0)
    if (!saved.arenas.includes(0)) saved.arenas.unshift(0)
    if (!saved.owned.includes(saved.skin)) saved.skin = 0
    if (!saved.arenas.includes(saved.arena)) saved.arena = 0
    for (const key of ['best', 'wins', 'tournaments', 'crowns', 'bestEndless'] as const) {
      if (!Number.isFinite(saved[key]) || saved[key] < 0) saved[key] = 0
    }
    for (const key of ['motion', 'quality', 'music', 'effects'] as const) {
      if (typeof saved.settings[key] !== 'boolean') saved.settings[key] = initial.settings[key]
    }
    if (!Number.isFinite(saved.settings.volume)) saved.settings.volume = initial.settings.volume
    if (!Number.isFinite(saved.settings.sensitivity)) saved.settings.sensitivity = initial.settings.sensitivity
    saved.settings.volume = Math.max(0, Math.min(1, saved.settings.volume))
    saved.settings.sensitivity = Math.max(.65, Math.min(1.4, saved.settings.sensitivity))
    return saved
  } catch { return initial }
}
export function persist(storage: Pick<Storage, 'setItem'>, save: Save) {
  try { storage.setItem(SAVE_KEY, JSON.stringify(save)) } catch { /* The active session retains progress. */ }
}
export function purchase(save: Save, type: 'skin' | 'arena', id: number) {
  const items = type === 'skin' ? save.owned : save.arenas
  const price = type === 'skin' ? skins[id]?.[3] : arenas[id]?.price
  if (price === undefined) return false
  if (!items.includes(id)) {
    if (save.coins < price) return false
    save.coins -= price
    items.push(id)
  }
  save[type] = id
  return true
}
export function reward(seconds: number, place: number, record: boolean) {
  return 8 + Math.floor(seconds / 3) + Math.max(0, 9 - place) + (place === 1 ? 9 : 0) + (record ? 4 : 0)
}
export class Tournament {
  rows = Array.from({ length: 8 }, (_, id) => ({ id, score: 0, wins: 0, last: 8 }))
  add(placements: number[]) {
    placements.forEach((place, id) => {
      const row = this.rows[id]
      row.score += points[place - 1] ?? 0
      row.wins += Number(place === 1)
      row.last = place
    })
  }
  standings() {
    return [...this.rows].sort((a, b) => b.score - a.score || b.wins - a.wins || a.last - b.last || a.id - b.id)
  }
}
