# GatoRato

Three.js stealth hunt in a backyard garden (Vite, Netlify).

## Project layout

```
public/          Models, icons, textures
src/
  main.js        Boot: viewport, touch class, service worker, scene
  game/          Session loop, cat, rats, dog
  world/         Terrain, bushes, fences, flowers, backdrop
  systems/       Pounce, climb, audio, power-ups, hunt session
  ui/            Menu, settings, touch controls, HUD chrome
  core/          Collision, keybinds, gamepad, yard bounds
  scene/         Renderer, lights, sky
  sfx/ music/    Game audio imported by Vite
netlify/
  functions/     Leaderboard API
  database/      Postgres migrations (hunt_scores)
```

## Commands

- `npm run dev` — Vite + Netlify Functions and the local database
- `npm run dev:local` — Vite only, if Netlify dev fails (no local `/api/leaderboard`)
- `npm test` — collision, hearing, vision, skill-check, and score rules
- `npm run build` — production build to `dist/`

If port **5173** is busy, close the other Vite window.

The opening menu overlays the live garden. Choose a cat and read the rat profiles, then start to drop from the sky. Controls unlock after landing. The bottom-left HUD shows stamina, sound, and catches. Escape toggles settings and pauses gameplay, including skill checks. Click the garden after resuming to capture the mouse. In a dev build, H toggles wireframes.

Fastest clears are stored in Netlify Database (`hunt_scores`). The first request copies any scores still sitting in the old Blobs key. Submitted times are range-checked; the browser still reports the result of the hunt.

Cat variants are standalone GLB models in `public/models/`. Run `node scripts/create-cat-variants.cjs` to regenerate them from `public/models/cat-original.glb`.
