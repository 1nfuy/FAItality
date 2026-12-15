# FAItality

A procedural Three.js campus-defense game built around a photo-accurate recreation of
Humanities Hall (see `reference-photos/`). Everything is generated in code — geometry and
canvas textures — with no external asset files.

## Run

```bash
npm install
npm run dev        # http://127.0.0.1:5173/
# or
npm run build && npm run preview
```

## The game

Humanities students (freshmen, sophomores, grad students, and the Dean of Humanities)
march along three lanes across the plaza toward the main entrance. Every student that
reaches the doors costs Building Integrity; lose all 20 and the semester is suspended.
Survive all 12 waves to secure the campus.

Deploy three AI-themed defenses on the 16 glowing plaza pads, upgrade them between waves,
and spend the Compute you earn from stopping students. Pads near the point where two
lanes converge (the ones closest to the entrance steps) cover the most traffic.

| Defense | Hotkey | Cost | Role |
| --- | --- | --- | --- |
| GPU Server Turret | `1` | 100 | Fires plasma bolts at the leading student; upgrades add fire rate and splash damage. |
| Firewall Barrier | `2` | 75 | Burning aura that slows students by 45% and deals steady damage. |
| Prompt-Injection Trap | `3` | 125 | Periodically pulses, damaging and briefly stunning every student in range. |

All three have three levels. Selecting a placed defense shows its stats plus Upgrade and
Sell (70% refund) buttons.

### Controls

| Input | Action |
| --- | --- |
| Click a defense card, then a glowing pad | Deploy (`1` / `2` / `3` also select the tool) |
| Click a placed defense | Select / inspect |
| `U` / `X` (or panel buttons) | Upgrade / sell selected defense |
| `Space` | Launch the next wave early (+10 Compute bonus) |
| `P` / `F` | Pause / toggle 1×–2× speed |
| `M` | Mute / unmute |
| `Esc` | Cancel placement, selection, or close the help overlay |
| Left-drag / right-drag / scroll | Orbit / pan / zoom the camera |

## Code map

- `src/building.ts` — photo-matched Humanities Hall model (window grid, canopies, cornice, signage, entrance steps).
- `src/environment.ts` — plaza pavers, sidewalks, road, planters, benches, trees, streetlights, and lane chevrons.
- `src/textures.ts` — seeded procedural canvas textures (brick, stone, pavers, glass reflections, signage, holograms, sky…).
- `src/students.ts` — stylized student models, walk cycle, health bars.
- `src/defenses.ts` — defense definitions and models/animations for each level.
- `src/game.ts` — game loop logic: waves, economy, placement, combat, HUD, overlays, input.
- `src/audio.ts` — Web Audio synthesized sound effects.
- `src/layout.ts` — shared world layout: lanes, pads, entrance coordinates.
- `src/main.ts` — renderer, lighting, environment lighting, camera controls, main loop.
- `index.html`, `src/style.css` — HUD markup and styling.
