# Game design

The immediate goal is to outlast seven AI rivals. The ground gives way soon after contact, so every move leaves fewer routes behind. The bottom platform is the final chance to recover.

## Tiles and movement

Movement accelerates and brakes continuously. Vertical motion uses gravity and plane-crossing checks so a landing requires a solid tile underneath the character. Layers use different colors. Upper floors fade when the player drops below them.

Normal tile timing is shared across the simulation. Cracks appear after 350 ms, critical warnings begin another 400 ms later, and the tile becomes unsafe after another 350 ms. Tile descent continues briefly after collision ends.

Echo Tiles arm a four-step trail. Each affected tile displays a luminous warning with a shrinking time bar. Warnings are staggered along the route and the wave accelerates each tile into its critical phase. Other special tiles alter friction, bounce height, conveyor force, reinforcement, lava timing or regeneration. All actors use the same collision and ability rules.

Power-ups appear on intact tiles near active characters. Freeze preserves nearby tiles briefly, Double Jump needs airtime, Tile Repair needs an adjacent gap, Shield absorbs one lava collapse, and Speed Boost changes the immediate movement tradeoff. Players and bots hold one ability at a time.

## AI and progression

Bots score nearby routes using durability, predicted opponent positions, same-layer escape routes, Echo warnings and reachable power-ups. Personality weights change the selection and the Strategist looks one step beyond immediate exits. Tournament rounds accelerate floor decay and reduce the randomness in bot choices.

Finishing positions award 10 / 7 / 5 / 4 / 3 / 2 / 1 / 0 points. After elimination, the player can spectate or immediately advance. Advancing simulates the remaining bots with the same physics to establish their placements. The tournament ranks total points, round wins and latest placement in that order.

Coins come from time survived, placement, milestones, records and victories. Cosmetic choices do not alter physics. Daily Challenge uses the date in UTC and stores each day's best locally.

## Implementation

The TypeScript simulation runs a fixed 60 Hz step and is independent of Phaser. The renderer projects axial hexes into a three-layer view and reuses sprite, tile-symbol and particle objects. DOM overlays handle settings, progression, keyboard focus and touch controls. Sound is synthesized through Web Audio after user interaction. Storage and the optional SDK are isolated from the simulation.
