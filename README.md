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
  functions/     Leaderboard API (Netlify Blobs)
```

## Commands

- `npm run dev` — Vite + Netlify Functions
- `npm run dev:local` — Vite only, if Netlify dev fails (no local `/api/leaderboard`)
- `npm test` — collision, hearing, vision, skill-check, and score rules
- `npm run build` — production build to `dist/`

If port **5173** is busy, close the other Vite window.

The opening menu overlays the live garden. Choose a cat and read the rat profiles, then start to drop from the sky. Controls unlock after landing. The bottom-left HUD shows stamina, sound, and catches. Escape toggles settings and pauses gameplay, including skill checks. Click the garden after resuming to capture the mouse. In a dev build, H toggles wireframes.

Fastest clears and Zen marks are stored in Netlify Blobs. The browser reports elapsed play time and results. Both boards validate scores, but results are still self-reported. Pending scores are stored in this browser and retried on launch or reconnect. Run IDs prevent duplicate top-eight entries on retry. Resetting saved data removes pending uploads.

The simulation caps physics steps at 50 ms. The hunt timer uses uncapped elapsed time during active play. Settings freeze gameplay, including timed effects and the Zen day/night cycle.

Music streams on demand. The service worker precaches sound effects and the game shell. Models are cached as they load. A first visit requires a network connection.

Cat variants are standalone GLB models in `public/models/`. Run `node scripts/create-cat-variants.cjs` to regenerate them from `public/models/cat-original.glb`.

## Rat encounters

- **Fake Stupidity** gives a dumb rat a 12% chance per visible approach to wait for the cat, then dodge sideways. Sneaking behind it avoids the trick.
- **Emergency Whistle** equips 20% of scouts on average. Pin the scout or break sight during the red 1.5-second warning. A completed whistle sends the dog to the last sighting. Each attempt starts a 35-second cooldown.
- **Coordinated Flanking** gives groups of attacking pouncers a 40% chance to split into a lead and circling wings. Windups start at least half a second apart during coordinated attacks.
- Hiding in a bush or starting a tree climb breaks pouncer attacks, even mid-leap. Guards check the last sighting and look around for 3.6 seconds. They can spot you again if you emerge.
- The cat resists new stuns for 1.5 seconds after standing up. A failed skill check gives only the escaped rat three seconds of protection.

Ability settings live in `src/game/ratConfig.js`. The cat's recovery timer lives in `src/game/player.js`.

## The Shiba

A steady **!** above the dog means it sees you or is inspecting a bush. The mark shakes and the dog growls during the final 0.55 seconds before a lunge. Dodge sideways when it shakes. The dog commits to its direction, then slides if it misses. If it saw you enter cover or followed your scent to a bush, you have two seconds to move before it lunges. Climbing a tree is safe. Puddles erase scent but do not hide you from view.

The dog hears sneaking, walking, sprinting, pounces, failed rat skill checks and tree landings at 1.5, 5, 12, 9, 14 and 10 units respectively. Sound leads to an investigation. Sight and scout reports start a chase. A territorial bark scatters nearby dumb rats, alerts scouts and rallies pouncers to the sighting.

Pressure rises every five catches or 1,000 Zen marks. Every two successful dog escapes advance pressure by one stage up to aggressive. The final stage starts at 20 catches or 4,000 marks. The second stage increases patrol frequency, the third enables scent tracking and the fourth adds predictive pursuit. The final stage speeds up music and shortens dash cooldowns. See `src/game/dogPursuit.js` for tuning.
