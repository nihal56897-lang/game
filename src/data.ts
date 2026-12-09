export const arenas = [
  { name: 'Sky Kingdom', icon: '☁', colors: [0x93dc50, 0x6dbb4b, 0x389e95], accent: '#76cce9', special: 'echo', gravity: 1, price: 0 },
  { name: 'Frozen Kingdom', icon: '❄', colors: [0xc6f2ff, 0x85d4ed, 0x5899dc], accent: '#a4dff8', special: 'ice', gravity: 1, price: 55 },
  { name: 'Lava Temple', icon: '♨', colors: [0xf5a14a, 0x9e5360, 0x713c54], accent: '#f28c65', special: 'lava', gravity: 1, price: 90 },
  { name: 'Neon Cyber City', icon: 'ϟ', colors: [0x8b83fb, 0x626ee3, 0x6045ae], accent: '#6d76e7', special: 'conveyor', gravity: 1, price: 125 },
  { name: 'Cosmic Void', icon: '✦', colors: [0xb681f9, 0x8260bb, 0x493876], accent: '#494d92', special: 'bounce', gravity: .65, price: 160 },
] as const

export const skins = [
  ['Jelly', '#64d6a1', '✿', 0], ['Ninja', '#7563b4', '✧', 35],
  ['Astronaut', '#e6e6f7', '◈', 50], ['Robot', '#7cbcea', '▧', 60],
  ['Penguin', '#55769e', '❄', 65], ['Panda', '#f3e8d9', '♣', 70],
  ['Dinosaur', '#a4d85c', '▲', 80], ['Ghost', '#f4c7fb', '☾', 90],
  ['Alien', '#a8e36b', '✦', 100], ['Wizard', '#946fea', '✷', 110],
  ['Fox', '#ff9356', '◆', 120], ['Tiny Dragon', '#f58a9d', '♨', 135],
] as const

export const bots = ['Survivor', 'Aggressor', 'Runner', 'Strategist', 'Trickster', 'Collector', 'Balanced']
export const abilities = ['Freeze', 'Double Jump', 'Tile Repair', 'Shield', 'Speed Boost'] as const
export type Ability = typeof abilities[number]
export type Mode = 'Tournament' | 'Quick Play' | 'Endless' | 'Daily Challenge'
export const points = [10, 7, 5, 4, 3, 2, 1, 0]
export function dailySeed(date = new Date()) {
  return Number(date.toISOString().slice(0, 10).replaceAll('-', ''))
}
