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

The leaderboard is switched off while it is being reworked. `LEADERBOARD_ON` in `src/systems/highScores.js` turns it back on. With it on, fastest clears and Zen marks are stored in Netlify Blobs. The browser reports elapsed play time and results. Both boards validate scores, but results are still self-reported. Hunt clears and Zen runs confirmed with Save and leave are saved in this browser before upload. Each leaderboard shows the scores waiting on this device. Uploads retry on launch, reconnect and return to the game, with timed retries after temporary errors while the game is open. Keep site data until uploads finish. Run IDs prevent duplicate top-eight entries on retry. Resetting saved data removes pending uploads.

The simulation caps physics steps at 50 ms. The hunt timer uses uncapped elapsed time during active play. Settings freeze gameplay, including timed effects and the Zen day/night cycle.

On HTTPS or localhost, the production build saves the game shell, all music, sound effects and models during the first online load. Wait for “Ready for offline play” before disconnecting. If you select “Play while saving”, stay online until the download finishes. The complete cache is about 85 MB. Offline play uses local progress. Live leaderboard updates and feedback require a connection. Clearing site data or browser storage eviction requires another online visit. The game saves downloaded models in browser Cache Storage when available. Each file is versioned by content at build time or dev server startup. Restart the dev server after changing models. Returning to the menu reuses loaded scenery and prepares a fresh yard in the background. A first visit requires a network connection.

The costume trunk in Casa Gato shows every coat and hat as a poster of the film it borrows from. Titles, years and poster colours are in `src/game/wardrobeFilms.js`, the cat's line is `film.<id>` in the text files, and the photo is `public/wardrobe/<id>.webp`, 300 by 340 pixels with a clear background. A new coat or hat needs all three, and `npm test` checks them. `src/ui/wardrobePanel.js` builds the screen.

Cat variants are standalone GLB models in `public/models/`. Run `node scripts/create-cat-variants.cjs` to regenerate them from `public/models/cat-original.glb`.

## Controllers

Use the D-pad or left stick to navigate, A to select, B to go back and Start to pause. Use left and right to adjust a slider, LB and RB to change tabs, and the right stick to scroll. In play, X pounces, Y climbs or descends, and A handles timing checks.

For a generic USB controller with a different layout, open Settings → Controls → Set up controller. Use the mouse to open setup if necessary. Release the controls between prompts. The browser remembers the layout for that controller model. Reset controller restores the default mapping. The tutorial and HUD follow the saved layout. Choose Button icons in Settings → Controls or during setup. Auto recognizes common Xbox and PlayStation devices and uses circled numbers for unidentified nonstandard pads. Cycle with left/right or click to override the style per controller model. Icons follow browser button order, so a generic pad with unusual wiring may differ from its printed symbols. In Controls, move up or down through each binding to scroll the list.

## The Hunter’s Handbook

Open Tutorial on the main menu. Complete eight chapters in the practice garden or choose “Skip tutorial & unlock Hunt” in the handbook. Skipping preserves chapter progress so you can resume later. Existing browsers with a catch, bite, win or Zen progress keep Hunt access. Completing the final chapter awards Certified Rat Hunter and equips the graduation cap. Zen keeps its usual unlock condition.

The handbook saves each completed chapter in `catrat-training-v1` in local storage. Replay any checked chapter or continue at the next unchecked one. Practice uses scripted encounters and the game's skill checks, with no leaderboard submissions. Prompts follow key bindings, touch controls or a controller.

For local development, `?training=reset` clears the checklist and locks Hunt. `?training=unlock` fills the checklist without granting rewards. Both persist in this browser. Remove the parameter before reloading to keep subsequent progress.

Training loops Tuto.mp3 at 40% of the normal garden music gain and drops to a quarter of that level while paused. The click hint plays once per playable timing window, including each round of a multi-hit catch. The success and failure cues use the effects volume.

The paper animation adapts [React Bits Paper Crumple](https://reactbits.dev/micro/paper-crumple) by David Haz for the game's canvas UI. See the [included license](src/tutorial/ReactBits-LICENSE.md).

## Nine Lives Farm

The yard sits in the middle of a farm. `src/world/farmPlan.js` says where everything stands and `src/world/farm.js` builds it once, then settles it on the new hills each round. The farmhouse, gate, wind pump, corn, scarecrow and set pieces are built in code. Nothing on the farm changes the rules: the set pieces stand between the cat's limit and the fence.

Hunt and the menu use a fixed golden afternoon. Zen keeps its ten-minute day, and the farm lights up after dark.

The farm has a few habits:

- **Scarecrow:** It moves only while it is off screen. It leaves its post on one Zen night in three and in half of all Hunt rounds after the first minute. It then appears near the cat four times, each time closer, with a creak. Seeing it at the last stop, or ignoring it there for 14 seconds, ends in a jump scare. While it is out, every cat statue in the yard glows. Standing within 3.5 metres of one knocks the scarecrow over and ends the haunting for that night or Hunt round. It costs nothing, and it stays away while the dog hunts, a ritual runs or the Harvester is here. The rules live in `src/game/scarecrowHaunt.js`.
- **Attic window:** From three to four in the morning the scarecrow's post is empty and something stands in the attic. The lamp fails twice, and each time it comes back the figure is closer to the glass.
- **Crows:** They circle above the clearing as soon as rats start gathering for a ritual, so they show where it is. The column sinks and speeds up with the chant and scatters when the ritual ends.
- **Sun and moon:** `src/world/skyBodies.js` draws both. They stay low over the farm because the camera never looks higher than about 14 degrees. At night the light comes from the moon.

`public/models/farm.glb` holds the truck, barn, water tower and crow with lighter meshes and 512 to 1024 pixel textures. The four full-size downloads next to it are only its sources. The build leaves them out, and players never fetch them.

`public/farm/skins.jpg` stacks 18 surfaces of 512 pixels: siding, shingles, bark, straw, cloth and so on. `src/world/farmSkins.js` loads them into one layered texture, so the house, the gate and every set piece share a single material. `public/farm/foliage.webp` holds the corn, sunflowers, wildflowers and treeline as pictures on crossed cards.

- Wood, bark and earth photos come from [Poly Haven](https://polyhaven.com) and [ambientCG](https://ambientcg.com) (CC0), by way of [aframe-enviropacks](https://www.npmjs.com/package/aframe-enviropacks). The other surfaces were made for the game or reuse its own textures.
- The treeline and wildflowers were rendered with [EZ-Tree](https://github.com/dgreenheck/ez-tree) by Daniel Greenheck (MIT). The library itself is not shipped.

These models are licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) and were simplified, recolored and repacked for the game:

- [Old pickup truck](https://sketchfab.com/3d-models/an-old-pickup-truck-d52c6ed3b0ee4d9eb562f875b3c448a4) by creosine
- [Crow](https://sketchfab.com/3d-models/crow-d5a9b0df4da3493688b63ce42c8a83e2) by Alexei Ostapenko
- [Old wooden barn](https://sketchfab.com/3d-models/old-wooden-barn-4887c7e3de244a9db3eb5b4974418b1b) by Luthor Gameart
- [Rusted water tower](https://sketchfab.com/3d-models/rusted-water-tower-c3c883f1e4694754809e33761f25aea8) by axemcb

## Hunt results

Catch 25 rats to complete a Hunt. The HUD and results show your catch count and elapsed time. The leaderboard ranks completed hunts by time.

## Rat encounters

- **Fake Stupidity** gives a dumb rat a 12% chance per visible approach to wait for the cat, then dodge sideways. Sneaking behind it avoids the trick.
- **Emergency Whistle** equips 20% of scouts on average. Pin the scout or break sight during the red 1.5-second warning. A completed whistle sends the dog to the last sighting. The whistle loops from the scout’s position until capture. It falls silent while pinned and resumes if the scout escapes. Each attempt starts a 35-second cooldown.
- **Coordinated Flanking** gives groups of attacking pouncers a 40% chance to split into a lead and circling wings. Windups start at least half a second apart during coordinated attacks.
- Hiding in a bush or starting a tree climb breaks pouncer attacks, even mid-leap. Guards check the last sighting and look around for 3.6 seconds. They can spot you again if you emerge.
- The cat resists new stuns for 1.5 seconds after standing up. A failed skill check gives only the escaped rat three seconds of protection.

Ability settings live in `src/game/ratConfig.js`. The cat's recovery timer lives in `src/game/player.js`.

## The Shiba

The yard stays dog-free until the cat catches three rats. Then the Shiba wakes up in its doghouse. A seven-second scene shows it coming out with one of twelve lines, and it can be skipped after 0.75 seconds with Escape, gamepad B or a tap. The scene waits until the cat is free, so it never cuts into a pounce or a boss fight. A cat standing within 16 units of the doghouse gets a dog on the far side of the yard instead. Scout whistles and warnings wait until the dog is out.

A steady **!** above the dog means it sees you or is inspecting a bush. The mark shakes and the dog growls during the final 0.55 seconds before a lunge. Dodge sideways when it shakes. The dog commits to its direction, then slides if it misses. If it saw you enter cover or followed your scent to a bush, you have two seconds to move before it lunges. Climbing a tree is safe. Puddles erase scent but do not hide you from view.

A grab starts a skill check. Only a failed check costs a heart, on the last heart too.

The dog hears sneaking, walking, sprinting, pounces, failed rat skill checks and tree landings at 1.5, 5, 12, 9, 14 and 10 units respectively. Sound leads to an investigation. Sight and scout reports start a chase. A territorial bark scatters nearby dumb rats, alerts scouts and rallies pouncers to the sighting.

Pressure rises every five catches or 1,000 Zen marks. Every two successful dog escapes advance pressure by one stage up to aggressive. The final stage starts at 20 catches or 4,000 marks. The second stage increases patrol frequency, the third enables scent tracking and the fourth adds predictive pursuit. The final stage speeds up music and shortens dash cooldowns. See `src/game/dogPursuit.js` for tuning.

## Casa Gato

The cat's home is a real place in the yard. Open it from the main menu at dusk, or press Use in front of it during a Zen run. Everything in it is a board:

- **Name tag:** name, rank and records.
- **Reputation:** the ten rank tags and the contracts in progress. Every tag shows what that rank brings, earned or not: real notices of the new kind, or the reward itself. The cat tries on the collar, the Moonstone coat and the crown, and the lights go up on the house. Finished contracts can be claimed here between runs. New ones are accepted only at the notice board in the Zen yard.
- **Instincts:** what the cat has learned for good. One is worn at a time, two from rank 6, and they are changed only here.
- **Trophies:** achievements and souvenirs. A souvenir appears in the yard for the first win in each minigame and for finishing each story. The cabinet stands there from the start and holds one trophy for each of the six minigames.
- **Local legends:** the Hunt and Zen leaderboards. Hidden while `LEADERBOARD_ON` in `src/systems/highScores.js` is false.
- **Costumes:** coats and hats.
- **Field journal:** what the cat knows about everybody it has met. A mark on Casa Gato in the main menu means there are unread pages.
- **Biscuit tin:** banked marks, six upgrades and four looks for the house (old barn, western saloon, haunted house, moon base). Choosing a flyer shows it on the house before you pay.
- **Nap:** only during a run. It restores hearts, but with 200 or more unbanked marks a rat may steal some. Catch it within 30 seconds to get them back.

Catches and wins in Hunt and in standalone minigames also earn reputation. The farmer and the suspicious rat each write three letters in a row, and the third brings a souvenir. Visitors depend on the last Zen run. Marks carried when the page closes are banked on the next visit. The wake-up film plays in full once per visit to the site, then in a short version.

Rules live in `src/game/zenProfile.js` and `src/game/zenGuild.js`, the model in `src/game/zenHomeModel.js`, `zenHomeKit.js` and `zenHomeExtras.js`, and the screen in `src/ui/zenHome.js`. Each upgrade and look needs a flyer in `public/casa/<id>.webp`, 320 by 240 pixels. The rewards of the ranks are listed in `REWARDS` in `zenGuild.js` and drawn by `rankPage` in `src/ui/zenJournal.js`.

## Zen nights

Instincts only work in Zen and only while they are worn. Ranks 2, 3, 4, 5 and 7 teach Night Eyes, Soft Paws, Dog Whisperer, Rat Whisperer and Ninth Life. Moonrunner and Lucky Tail are on scrolls.

- **Night Eyes:** rats within 18 metres get a glowing outline after dark, also behind bushes. `src/game/ratGlow.js` draws it with the stencil buffer. Gold is a dumb rat, blue a scout and red a pouncer.
- **Soft Paws:** dogs hear the cat at 60% of the usual distance, and scouts need longer to whistle.
- **Dog Whisperer:** every dog within 45 metres gets an outline, day and night. Violet is calm and red is chasing.
- **Rat Whisperer:** the board at the top points to a ritual as soon as rats gather.
- **Ninth Life:** once a run, the bite that would take the last heart does not count.
- **Moonrunner:** running at night costs half the stamina. **Lucky Tail:** one catch in five pays double.

The night trader comes once a night for 90 seconds and sells one of three things for loose marks. The bank is out of his reach. What he sells goes into the paws and is used with the item control: Q, gamepad B or the round touch button. The cat carries one thing, and it is lost when the run ends.

- Warm milk returns two hearts, and a smoke bubble hides the cat for 6 seconds.
- A cheese wheel draws scouts and dumb rats from 22 metres for 40 seconds, and wakes sleepers. A dog that is up smells it after 12.
- Bacon stops the next dog within 15 metres for 8 seconds of eating.
- The dog repellent sends every summoned dog away. It is only for sale while more than one dog is about.
- The burrow map opens a burrow at once, and the player picks the game. The ritual tip brings the next ritual forward and shows the place.
- The sealed tin holds marks, the golden buff or an angry pouncer.
- Double or nothing works at once: any stake from 100 marks is doubled for five rats before dawn. An old scroll is rare, costs 5,000 and teaches an instinct.

Rules live in `src/game/instincts.js` and `nightTrader.js`, the yard side in `zenNight.js`, the stall and its goods in `traderStall.js`, the stall's board in `src/ui/traderPanel.js`. On the Vite server, `?trader=1` brings the trader at once with full pockets, and `?trader=cheese` puts one of his goods in the paws.

## The field journal

The cat keeps notes about everybody it meets: 58 pages in six chapters, one for each mode. Each page has the cat’s own name for the enemy, names for what it does, a theory and a quote. It lies open on a stump in Casa Gato, from the main menu or during a Zen run.

- A page stays a silhouette until the cat has seen that enemy. In the yard that means nearby and on the screen; in the minigames, when it shows up or the cat comes close.
- A small slip announces a new page, and a red dot marks the pages that have not been read.
- Arrow keys or the stick move between the faces, Page Up and Page Down or LB and RB turn to another chapter.

The chapters are listed in `src/game/bestiary.js`, the texts are in `src/i18n/notes-en.js`, `notes-ja.js` and `notes-my.js`, and the book is `src/ui/fieldJournal.js`. A new enemy needs a page in the list, a line in each language and a portrait in `public/journal/<id>.webp`, 288 by 288 pixels with a transparent background. `test/rules.test.js` checks all three.

## Stamina

Running drains 26 of 100 points a second. They come back at 1.2 a second while walking and 3 while standing still, and at 38 in a pond or within 3.4 metres of Casa Gato. An empty cat has to get back to 20 before it can run again. The numbers are in `src/game/stamina.js`.

## Zen recovery

Every 10 successful rat catches restore one missing heart, up to nine. All rat types count equally. At full health the ten-catch cycle resets without banking a spare heart. Missed skill checks, alien abductions and boss rewards do not advance the counter. Progress starts over each run.

The Zen entrance in Hunt is a stone pool with a moonlit reflection. It keeps the existing interaction and visitor cutscene.

## The Harvester

Casual chats in both modes last 2–5 seconds, with groups of two to four and up to a quarter of the available rats chatting. Some pairs walk together. After chatting, rats head in different directions and wait 15–25 seconds before chatting again. Ordinary conversations cannot summon the UFO.

A scout can start a Zen ritual after 90–150 seconds. Up to 14 rats travel to a clearing. If 11 participants arrive within 35 seconds, the seal burns and charges for 20 seconds. What it calls is decided at the first invitation, see **What the rats call** below. A cat summon pulls your own cat into the circle. The dark Shiba stays for 60 seconds, seeks out the resident dog for a pointing contest, then hunts independently. Both scenes pause gameplay and return the camera to your cat. After 0.75 seconds you can skip with Escape, gamepad B or a tap. Skipping still completes the teleport. Only one dog can initiate a catch at a time. Guards do not count. Pin the central scout to break the ritual immediately, or get the circle below 11 to drain progress at double speed. Scouts whistle when they spot the cat. A failed attempt delays the next invitation by 60–90 seconds.

At 10 catches, invitations come twice as fast. At 20, up to two pouncers patrol the perimeter. At 30, leaders favor remote clearings near cover, shorten the initial wait toward 90 seconds and retry failed attempts after 45–67.5 seconds. Timing and roles live in `src/game/ratRitual.js`.

### What the rats call

Every circle looks the same: a burning seal, candles, standing stones that rise as the chant goes on, a storm above and rats with glowing eyes. Nothing gives away what is coming. The pool grows with the chapters of the ship's story, and one big call a night is the limit. Afterwards only a cat, a dog or smoke answers until sunrise.

| Call | From | What happens |
|---|---|---|
| Ship, cat, dog, smoke | start | As before |
| Great Cheese Rat | start | Three grabs with the pounce key while it is out of breath. Dogs chase it too |
| Scarecrow | chapter 1 | He leaves his post at night and scares rats as well. A cat statue sends him back |
| Champion | chapter 2 | One bout in the Fight Club |
| The Don | chapter 2 | One card each, the cat's on its forehead. He looks worried or pleased and lies one time in four |
| Xenorat | chapter 3 | Hunts rats and the cat for 60 seconds. Bushes, trees, cheese and bacon help |
| Sardine Tank | after the story | Let it miss, then jump on it while it glows. Three hits |
| Race | after the story | Five karts drive through the garden and drop loot |

The cat can meddle: cheese inside the circle turns any call into a feast, where up to 18 rats dance around the cheese for 34 seconds and do not look out for cats, a dog within 4.2 metres ends the meeting, and after catching the leader of a started circle the cat has six seconds to take his place and choose one of three calls. The rules live in `src/game/ritualRules.js`, the guests in `src/game/ritualSummons.js`, the party in `src/game/ratFeast.js` and the look of the circle in `src/game/councilBeam.js`. On the Vite server `?ritual=xenorat` (or any other name, or `seat`) answers a call at once.

A ship visits the Zen yard. It is called Nana, it belongs to Pawl from the laboratory, it flies by itself and it is looking for him. The rats found out how to steer it. The story has four chapters in a fixed order, and a chapter that goes wrong comes again. Progress is saved with the Zen profile.

| Visit | What to do |
|---|---|
| Rescue | Up to six rats float in bubbles. Touch a bubble to free the rat before the ship collects it. Free 60% of them. |
| Sabotage | Three beacons steer the ship. Stand next to one for 3.2 seconds to chew through its cable. Chewing brings the ship. |
| Heist | Step into the light. On the deck, pull three fuses (2.8 seconds each, at random places on both sides), take the box and survive 11 seconds until the hatch is open. Four hits or 100 seconds throw the cat out, and it can go straight back in. |
| Showdown | Break the three boxes on the ship. |

- **When it comes:** at dusk with a chance of 55% while the story goes on, or when a ritual that calls the ship lasts 20 seconds. There are always two nights between visits, counted across runs.
- **The warning:** the lights flicker for 20 seconds first. Stay in the open to face it. A cat that hides in a bush for 20 seconds is left alone, and the ship may try again the next night.
- **Aboard:** beams turn around the engine and get faster with every fuse. Jump them or stand behind a glass tube. The cleaning robot sees what is in front of it and hears running and squeaking fuses; jump on its head to stop it for six seconds. Without the box the beams turn back, a third one joins, the cleaner sees all around, and trapdoors blink red and fall open in front of the cat.
- **The light** of the first two visits only stuns the cat and costs six seconds. Only the showdown can end a run.
- **In the showdown every attack can be used.** Lure a beam onto a rock, a pot or a dog. During a green scan stand next to a cat statue or the scarecrow, and it takes the wrong one. Jump a blue pulse in the first 0.4 seconds of the jump, or pull a rat out of the beam, and the ship falls: pounce on it and strike when the ring closes. It still leaves at sunrise, or when the cat stays hidden for 20 seconds.
- **Items:** cheese, bacon, smoke and milk work during a visit. Cheese and a dog's bacon draw the beam. While the ship is there, running costs half the stamina and breath comes back faster.
- **Rewards:** 1,500 to 2,500 marks and one of three presents: marks, a trader's item, or a help until sunrise. The reunion also teaches a scroll, or pays 5,000 marks if every scroll is known. A showdown still unlocks Alien Green, Nebula and Comet in order and brings 30 seconds of low gravity.
- **Two endings:** if the cat has escaped from the laboratory with Pawl at least once, in Zen or under Minigames, he is there when the ship comes down, and it finds him. If not, nobody comes. The ship leaves one of its pictures behind and keeps looking. Once Pawl is free, the next night on which a visit is due brings the reunion, worth 3,000 marks.
- **After the story** the ship never comes by itself, and the sightings in Zen stop as well. Only a ritual still calls it, and then only for the showdown, with a twist, in turn: two lights, thick fog, a second ship that is a fake, or more speed. It pays 750 marks more. The reunion with Pawl, if it is still open, comes once.

The rules live in `src/game/ufoStory.js`, `src/systems/ufoMissions.js`, `src/systems/ufoDeckRules.js` and `src/systems/harvester.js`, the films in `src/game/ufoFilm.js`, the deck in `src/game/ufoDeck.js`. On the Vite server, `?ufo=rescue`, `sabotage`, `heist`, `showdown` or `reunion` starts that chapter right away, `&pawl=1` or `&pawl=0` picks the ending of the showdown, and `&twist=double`, `fog`, `decoy` or `swift` adds a twist. This moves the saved chapter.

Ordinary UFO sightings have a 10% chance every 120–180 seconds of eligible play. Hunt only has harmless flybys. At night in Zen, half of ordinary sightings are rat collection flights.

## Backyard events

Every minigame that starts from the Zen yard ends there too. When it is over, won or lost, the cat jumps out of the burrow, and the result appears in the yard with a word about what the full game offers under Minigames. In Zen the Fight Club ends after the five rivals, without the Champion, and Ratshot after the first boss, without the deeper floors. The casino stays open until the cat cashes out.

A Golden Rat appears in Hunt and Zen after 30–50 seconds of eligible play. Follow its direction and distance indicator. Pin it within 30 seconds and land five timing checks for 18 seconds of double speed and faster pounce charging, plus a one-hit shield. Missing lets it bolt as usual. Later appearances are spaced farther apart.

In Zen the yard dog starts asleep in its house, gets up after 45 to 70 seconds and patrols the garden for two to three minutes before it lies down again. No noise wakes it, only a scout's whistle. At the last pressure stage it does not go back to bed. The rules are in `src/game/zenPatrol.js`. Dogs summoned by a ritual do not sleep.

In Hunt the dog walks home for a one-minute nap in its doghouse after 70–120 seconds, then every 90–150 seconds, and soon after nightfall. A dog that sees the cat on the way chases it first, and dogs at the last pressure stage do not nap. The turns live in `src/game/dogNaps.js`. Listen for snores and follow the cat’s advice. Sneak past, avoid touching the dog and keep loud actions at a distance.

Zen checks for a burrow after every two minutes above ground. The first check is even odds, and each miss adds 20 points until one opens, so the fourth check always succeeds. Watch for a rat slipping underground. Follow the marker and use the climb control near the hole. Each visit is picked at random from Cheese Heist on Normal, Project Pawl on Normal, the Rat Fight Club, Ratshot and the Underground Grand Prix, never the same one twice in a row. The yard simulation pauses below ground, while Zen elapsed time continues.


While Zen is locked, a blue portal is open in every hunt, 6 to 12 metres in front of the cat when it lands. Walking up to it plays a film and unlocks Zen. Then the portal closes and never comes back. On the Vite server, `?cutscene` starts the film again.

Both settings screens have a Graphics page (`src/core/graphics.js`), and on touch screens a Buttons page for the distance to the edge and the opacity (`src/core/touchLayout.js`).

### The Rat Kingdom

The story is in `GATO_RATO_STORY.md` (spoilers). The first win in each of the six minigames pays a Royal Seal, from the menu or from Zen. The seals hang in the trophy cabinet at home and have their own chapter in the field journal, with three more pages at two, four and six seals. Rats in Zen gossip about what the cat has really done. The rules are in `src/game/royalSeals.js`, the crown in every room comes from `src/game/royalCrest.js`, and `node scripts/draw-seals.mjs` draws the journal pictures. On the Vite server, `?seals=4` hands out the first four.

**Chapter IV — The Six Seals.** After collecting six distinct seals, stay above ground in Zen until midnight. If an encounter has the camera, the opening waits for a safe moment. The Royal Gate remains available across visits and stands in the same clearing of every garden (`KINGDOM_GATE` in `src/world/farmPlan.js`, kept free by `inGateClearing`). Use the climb interaction at the steps to descend, then return via the crowned arch behind the arrival point. The kingdom is a truce zone. Use either interact or catch near a resident to talk. Follow the lanterns past the market to Crown Plaza and the palace guards.

Phase 4 adds 24 residents across 15 roles. Routes, cargo, salutes and sight lines live in `src/game/kingdomPeople.js`. `src/game/kingdomLife.js` directs street conversations and reactions to hats, the Iron Champion, reputation and casino jackpots recorded since this update.

**Phase 5 — Royal Marketplace.** In the city, use M, the journal binding or the purse to see the map. Use either interact or catch at a stall. Select a purchase twice to confirm. Escape, controller B or the close button returns to the street. The tailor and cartographer flank the arrival point. The bakery and curio stall stand before the fountain. Continue past it for the smith and collector. The Midnight Market changes alley and stock according to the UTC date when the city loads.

The first visit grants 12 Royal Tokens. Exchange 250 banked Marks for 5 tokens, win qualifying minigames for 2 tokens plus rank and charm bonuses, or follow the baker’s delivery and the two treasure maps. Every third purchase at the same stall costs one token less. Food and temporary items activate immediately and count down in the Zen yard. Gear applies only there. Find purchased hats in customization and lanterns at home. Balances, discoveries, deliveries, stock ownership and timed effects live in the local Zen profile. The rules are in `src/game/royalMarket.js`, the stalls in `marketStreet.js` and the map and camera in `kingdomCommerce.js`.

On the Vite development server choose Zen with `?kingdom=1` for the midnight film, `?kingdom=city` for the descent and city reveal, or `?kingdom=palace` to start in the throne room. The previews bypass the seal requirement and leave gate progress untouched. Marketplace purchases and rewards still use your local profile. Skip with the skill key, Escape, controller Back or the on-screen skip button. The rules and the gate are in `src/game/kingdomRules.js` and `src/game/kingdom.js`, and both films in `src/game/kingdomFilm.js`. Every shot there has one function for its camera (`cam`) and one for its actors (`act`).

**Chapter V — The Last Burrow.** In Zen press J (or your journal binding) and choose Story. The city map also shows your next objective. The chapter remembers the audience, each defeated opponent, the rescue, the revelation, the alliance and readiness. If you quit during the rescue or the revelation, go back through the Royal Gate to resume. An older save with the Knight beaten starts at the rescue. The checkpoint and Pawl branch are local to this device in `catrat-chapter-five-v1`.

After the rescue, watch The Truth or skip to the alliance. Return to the throne to replay the film, fight again or see what is left to do. The alliance ends guard patrols, gives a market discount and turns the dog into an escort.

**The last evening.** Before the invasion the city needs four things that the cat broke in its raids. The list stands on the screen, the compass and the lights show the way, and the map, the journal and Reginald repeat it.

| Job | What to do | What it gives in the invasion |
| --- | --- | --- |
| Supper for the shelters | Load up at the empty vault and visit three families | Bandages come twice as often |
| Turn the race signs | Turn four signs into arrows to the way out | Families run faster |
| Springs for the cannons | Find three springs and bring them to the mechanic by the tank | Cannons start sooner |
| Pass the Royal Drill | Two sequences, or three honest attempts | 35 more alliance energy |

Then everybody sits down at the fountain, and after that film the defense is open. A save that was ready before keeps the defense open and can still do the jobs. The rules are in `src/game/eveningRules.js`, the streets in `cityEvening.js` and the film in `eveningFilm.js`. `?kingdom=evening` starts there on the Vite server. Residents have lines for before the alliance, for the last evening and for afterwards (`life.mood` in `kingdomLife.js`).

On the Vite server select Zen with `?kingdom=truth` to start the revelation or `?kingdom=rescue` to play the rescue first. Add `&pawl=footage`, `&pawl=apart` or `&pawl=together` to preview a branch. Kingdom shortcuts keep gate, palace and Chapter V milestones in memory. Regular rewards and shopping still affect the local wallet.

**Alien invasion — Defend the backyard.** After the last evening in the city, start from the fountain, the throne or the Royal Gate. It has twenty-two steps in nine parts, and every step has a twist of its own (`STEPS` in `src/game/defenseRules.js`):

1. *The families* — a first rescue, one with shelling on the way back, and two families at once. Families run after the cat, stop in front of a circle and cower when a Crawler is near them.
2. *The cannons* — a guarded cell, a cell that a Crawler runs away with, and one with a Sentinel and many Leeches. A Leech drains the charge until it is hit.
3. *Casa Gato* — three waves. With the last one the King fills the energy for a Royal Decree.

Every finished step is saved in `catrat-defense-v1` (`v: 2`; older saves keep their place). Retry restores full health, returning to Zen keeps the progress, and a replay does not replace the finished record.

- The cat fights by the rules of the Rat Fight Club (`fightRules.js`), with paws instead of the kick. **Strike** (click or Climb, F): right, left, and a heavy third blow. Somebody who is ready only gets a scratch and covers up after two; the third blow goes through. **Pounce** (E) at whoever stands in a green ring. **Dodge** (Skill, Space) costs one of three breaths. When the white ring closes and turns blue, a dodge is perfect: it costs nothing, slows time, makes the attacker stumble and turns the next pounce into a counter. A yellow mark can be a bluff, a red one is real. E also strikes when nobody is open, and F fits a cell when one is at hand.
- **The King's squad** are old opponents from the Fight Club (`squadRules.js` for what they do, `squadMoves.js` for how it looks). The boxer slips under a leap and answers, the ninja throws at Drones and vanishes, the Tank and the Champion catch the hammer of a Sentinel and hold it for the cat, the King uses his sword. They rarely finish anybody.
- **Enemies** warn before they strike, and never more than two at a time. Crawlers leap, Drones dive along a red lane and get stuck, Collectors lift families away, Leeches drain power, and a Sentinel blocks from the front until its slam. Blue means helpless.
4. *The Colossus* — a walking fortress on four legs (`src/game/colossusRules.js`). **Legs:** a foot that misses the cat is stuck, the Champion and the Tank hold it, and the cat tears off its lock, three times. From the second stamp on, a ripple runs through the lawn, and it aims a laser at the cat: a red line follows the cat, locks on and fires, twice once a part is damaged. **Cannons:** strike a shell when it is close, and it flies back. After a perfect dodge it counts twice. **Core:** it overheats, goes down on its knees, and the cat pounces on the core and stops the bar in the green. Artillery and the Royal Decree make an opening. Every part is a checkpoint, and a save that had finished the house continues here. `?invasion=legs`, `guns` or `core` start there on the Vite server. Afterwards a card offers a break.
5. *The mothership* — three harvesting modules hang from the Collector (`Harvest` in `src/game/collectorRules.js`) and can only be reached from the cannons. Climb on (F), aim, hold to fire, and let the barrels cool. Only the lit lamp takes damage: three lamps, and then the heart. Rockets can be shot or struck back with a paw. A strike closes as a red ring around the sight. Jump off (Dodge) before it lands; in the last moment every shot counts twice for a while. That cannon is out for ten seconds, so run to the next one. The second module has a light that follows the cat and lifts it, and enough hits on the lamp put it out. The third sends a pulse that turns all cannons off. On touch the cannon fires by itself when something is in the sight.
6. *The sky falls up* — the ship comes down and the yard loses its weight (`Gravity`). Two machines hold everything up. Grab what floats and throw it (Strike) while a machine stands open, which is after each of its attacks: thrown stones, a gravity well, and with the second one a moment in which everything, the cat as well, goes up and comes down again in marked circles. Then the dog does what it always does, and this time it is no attack. `?invasion=ship`, `ray`, `storm`, `gravity` and `flip` start at these steps.
7. *Nana* — the flight to the hull (`src/game/ascentRules.js`). Steer with the walking keys, the mouse or the stick, Run is faster, Strike fires, Dodge rolls and Use raises her shield. Three lamps hold the shield of the ship. One that was missed comes round again. `?invasion=nana`.
8. *The Archive* — three rings of armour in a round hall (`src/game/archiveRules.js`). **Eye:** stand in front of a yellow lamp and dodge, and it shoots its own lamp. **Arms:** an arm that misses is stuck, and can be torn off. **Reversal:** stand in the green circle while the hall turns over, then tear out the bolt. In between come drones, a cage to break and projections of the pouncer, the dog, the Champion, the King and the Xenorat. `?invasion=archive`, `arms`, `reverse`.
9. *The cages* — four locks with a row of arrows each, and three glass cages behind every lock (`src/game/releaseRules.js`). Walking keys, arrow keys, the stick, the d-pad or the buttons on a touch screen. A wrong arrow starts the row again and costs two seconds, and in the last row the red arrows mean the opposite. Every failed try gives ten more seconds. `?invasion=release`.

Then follow the way home, a morning and the credits, each a film of its own with its own Skip. The first time pays 10,000 marks and the Protector’s crown. A statue stands beside the house from then on (`protectorStatue.js`), and it stays morning. A save from before the flight goes on with Nana.

**The Backyard Cinema.** After the story a sheet and a projector stand beside the house (`src/game/storyCinema.js`). They show every film from the first portal to the last joke, each after a page that tells what happened in between. `storyReels.js` is the programme, `src/i18n/story-*.js` the pages, `src/ui/storyBook.js` the book and `public/story` the pictures. A film is played where it belongs: the portal, the saucer, the posters, a burrow (`playReel` in `backyard.js`) or the kingdom (`replay` in `kingdom.js`, `palace.js` and `invasion.js`), and nothing is saved or paid on the way. Visits of the ship that never happened are left out. A new story film belongs into `storyReels.js`. `?cinema=1` on the Vite server opens it before the story is over.

**How the aliens sound.** Everything from up there goes through `src/systems/alienBass.js`: a lifted low end, a soft clipper and a limiter. Every cue in `SUBS` (`gameSfx.js`) has a falling tone underneath. The Archive and the Commander speak with `alienVoice(id,'deep')`; who says what is listed in `defenseHud.js`.

- **Alliance** (Item, Q): hold, point with the mouse, the arrows, 1–7 or the stick, and let go. Medic, Ambush and Dog are there from the start, Scout and Artillery come with the cannons, Shield and Decree with the house. On touch tap the round button. All objectives work without commands.

The scene is split up: `defenseYard.js` (lawn, friends, signs), `alienModels.js` (the creatures), `defenseFoes.js` (their signs, and all effects), `flakCannon.js`, `collectorShip.js`, `collectorParts.js` (claws, machines and everything that floats), `collectorFilm.js` (the three films around the mothership), `colossus.js`, `warMetal.js` (surfaces, shapes and the welder they are all built with), `invasionFilm.js` (opening and closing film), `defenseHud.js` and `invasion.js`, which joins them. The finale has scenes of its own: `skyStage.js` and `hallStage.js`, and `releaseStage.js` puts the desks and the open cages into the hall. `finale.js` moves the cat, Pawl and Nana (`nanaShip.js`) between them, `finaleFilm.js` holds its films and `releaseHud.js` the clock and the arrows. The room loader prepares everything as `invasion`. The memories in the film of The Truth are small stages in `truthMemories.js`.

On the Vite server choose Zen with `?invasion=1` for the opening, `?invasion=cells` for the cannons or `?invasion=home` for the house. These bypass the story and keep progress in memory. Add `&pawl=together`, `&pawl=apart` or `&pawl=footage` for a branch.

The number of lights in the city must never change, not even by hiding a group with a lamp in it: the graphics card would build every material again, and the game would stop for seconds. `warm` in `kingdomTown.js` and `warmGate` in `kingdom.js` prepare everything before it is seen.

The stairs behind the Royal Gate are in `src/game/gateStairs.js`. The doorway wipes away the lawn behind it with a stencil, and the stairs below ground are drawn only inside it. The Lucky Whisker in the city opens the real casino for 1,000 marks from the pocket, and leaving it leads back to the same street (`gamble` and `comeBack` in `kingdom.js`).

**The throne room.** The palace is a scene of its own (`src/game/palaceRoom.js`), loaded behind the room curtain as `palace`. The audience film is in `palaceFilm.js`, and what the King reads out comes from saved records through `charges` in `throneRules.js`. After the film the hall darkens, grates close the aisles, and the Captain of the Royal Guard fights by the rules of the Fight Club: five hearts, stamina for three dodges, free dodges in the last moment, and counters. `RoyalDuel` in `throneRules.js` extends `Fight`. `CAPTAIN` holds his strength and `STAGES` the moves he adds at two thirds and at one third of his health. A charge that ends at a wall leaves him open for longer, and the lane on the floor turns gold when it will. From the second stage on he calls squires (`SQUIRE`): small knights who appear around the cat, on the part of the floor the camera shows, and dash one after the other. If none of them hits, their caller stands open. `captain.js` moves his body and his spear, `fightMoves.js` holds the steps, the dodge and the spin kick that both arenas share, and `fightMarks.js` the signs on the floor.

When the Captain falls, `royalFilm.js` shows how the cat slips his last charge and kicks him into the throne, and the duel with King Reginald begins. `KING` and `KING_STAGES` hold his moves: thrusts, slashes, a retreat that is a trap, a raised blade that answers whoever strikes first, a crown that comes back, a leap, and squires of his own. `regent.js` moves him and the blade between his teeth. Losing to him does not bring the Captain back, and `palaceRecord` remembers who has been beaten. Later visits begin with a short walk through the doors, and the throne asks whom to face.

**The Royal Mechanical Knight.** The King's defeat leads straight into the last fight. `KnightDuel` in `knightRules.js` has no scene and extends `RoyalDuel`; hearts, stamina and dodges stay the same, but claws do nothing. `PARTS` break one after the other: the left leg when a stomp lands next to a powder keg (after the first hit squires come to carry the kegs away, see `raid()`, and with one hit left the foot pretends once), the right arm when its missiles are kicked back, and the core when the cat pounces on the overheated machine and passes a timing check (`Check`). `ORDERS` lists what it does while each part still works. A new try keeps what is broken. `hint()` says at every moment what to do and which key to press, and until a dodge or a kick has worked once, `teach()` nearly stops time at the right moment. `knightModel.js` builds and moves the machine and draws the marks on the floor, `knightFilm.js` holds the three films and the ledge, and `src/ui/checkBar.js` is the timing bar. At the end the player pulls the King up from the ledge; a miss only makes him slip. The rest of the plan is in `RAT_KING_ROADMAP.md`.

**Street games.** Three games are played in the city itself: The Evening Post (run letters to lit boxes), The Royal Drill (repeat the stones) and Fountain Toss (throw caps into the cup). The rules are in `src/game/fairRules.js`, the scene in `kingdomFair.js`. One to three stars pay as many Royal Tokens, three rounds of each game per UTC day, after that one token per win (`play` in `royalMarket.js`).

**Indicators.** Places in the yard are signs on the strip at the top (`src/ui/compass.js`, rules in `compassRules.js`). A note with a place (`at`) becomes a sign and may name an `icon`, a note without one is still written on the board. Only one sign says its name at a time. Full stamina, a quiet cat and the key hints leave the screen by themselves.

**The purse.** Casa Gato shows every currency and changes Marks and Royal Tokens both ways. `RATE` in `royalMarket.js` holds both prices; selling must stay cheaper than buying.

The city is built in `src/game/kingdomTown.js` from the parts in `kingdomKit.js`, whose materials keep one texture size on every wall. `kingdomHouses.js` holds the houses, among them a boot, a teapot, four books and three sardine tins. The citizens in `kingdomActors.js` are the jointed rats of the Fight Club in new clothes: change `JOBS` to give a role another costume. The doors of the minigames are those of Ratshot, the train is made of karts. Shadows in the city are on from the High graphics level, and with Automatic on a computer.

From the fourth seal on, wanted posters with the player's own cat hang in the Zen yard and the Royal Guard patrols it. The rules are in `src/game/crownRules.js`, the scene and the opening film in `src/game/crownHunt.js` and the uniforms and posters in `src/game/crownGear.js`. `?seals=4&crown=march` skips the film and sends a patrol at once.

### Performance

- Bushes, flowers and garden props are drawn as instances (`src/world/instances.js`). Copies outside the picture are left out, and far flowers and flower shadows use a thinner model. Also, rat hats, chains and glasses are merged per material (`src/core/mergeParts.js`).
- The number of lights in the yard never changes (`src/world/yardLamps.js`), because every change makes the graphics card prepare all materials again. Add a new lamp with `yardLamps(scene).add(…)`, not with a new `PointLight`.
- The code of a minigame is fetched the first time it is opened (`rooms` in `src/game/backyard.js`), and Japanese and Burmese only when somebody plays in them (`src/i18n/index.js`).
- Models with far too many triangles are listed in `src/core/thinModels.js`. The build thins them out, in development it happens after loading. The files in `public/` stay unchanged.
- `src/core/adaptiveResolution.js` lowers the render resolution when frames stay slow, and raises it again when there is room. It gives up if lowering does not help.
- The garden behind the menu and pause screens renders at 30 frames per second.
- `npm run build` resizes model textures to at most 1024 pixels as WebP (`scripts/compact-assets.mjs`). Only `dist/` changes, never `public/`. Without `sharp` the build still works, with full-size textures.

### Finding the minigames

The six minigames are locked in the main menu until the cat has been down their burrow in Zen (`src/game/foundRooms.js`). Burrows the cat has never seen open first. The Lucky Whisker counts from the yard and from the city. A room that was won before this rule stays open. On the Vite server, `?games=all` opens every game in the menu.

### Cheese Heist

Choose Minigames on the main menu, then Cheese Heist, to play Easy or Normal without unlocking Hunt. Aisles, crates, vent pairs and cheese locations are shuffled each run. Walk up to one cheese wheel at a time and bring it back to the blue ring. Carrying a wheel slows the cat. Crates and shelves block sight. Sneak across wooden boards to avoid drawing guards, use bottles to distract them, and use the paired vents to cross the storeroom. Interactions use the mapped climb control.

After three deliveries, use the blue ring to escape or enter the vault. Taking the gold gives you at most 24 seconds to get back. The central shutter closes after 2.6 seconds, so look for a side aisle. Getting spotted with the gold ends the run. A successful Zen escape earns 500 marks, or 1,000 total with the gold. Delivery times exclude the vault cinematic and vent travel. Standalone runs can be retried from the results card and do not submit Hunt or Zen scores.

The skippable opening shows guard patrols and all three cheese locations before the cat drops in. A confirmed sighting triggers a whistle and smoke escape back to the blue ring. Delivered wheels stay banked. A lost alarm budget or getting caught carrying gold still ends the run.

The Thief hat unlocks after a golden escape. Three consecutive unspotted wins unlock the Midnight coat. Either difficulty counts, in standalone or Zen. A confirmed sighting or failed heist resets the streak. The five achievements cover a first delivery, any escape, a golden escape, an unspotted Normal win and the three-win streak.

The storeroom props are built in `src/game/heistProps.js`. The planks, crates and beams use the shared `public/wood texture.jpg`, and stone, iron and sackcloth come from `public/heist/`. Collision comes from `layout()` in `src/game/heistRules.js`, so changing a prop does not change where the cat can walk.

### Project Pawl

Choose Minigames on the main menu, then Project Pawl, for Normal, Hard or Nightmare. The power is out in a rat laboratory, a Xenorat is loose, and an alien called Pawl rides on your back. Restart three consoles, call the lift and survive until it opens. The maze, vents, hiding places and cans change every run.

In Zen, a burrow can lead here on Normal. An escape weakens the rats above ground and awards no marks. The effects take turns: the next ritual comes 2 minutes later, the next Harvester pulls 40% less and takes 50% longer to capture the cat, or it arrives with one core already broken.

The opening film plays once per visit and can be skipped. The cat falls out of a vent onto Pawl, who was escaping too, and he explains the plan. The shots are in `src/game/xenoFilm.js`.

- Climb control: restart a console, hide or call the lift.
- Skill control: Pawl holds his breath and you both turn invisible for a few seconds.
- Pounce control: throw a can to make a noise somewhere else, also from inside a locker or box.
- Hearing: a can or a failed skill check makes the Xenorat lunge at the spot. Running brings it over fast from up to 14 metres of corridor, walking only from 4, sneaking not at all.
- Heart: it beats in the cat's chest within 15 metres of the Xenorat, faster as it gets closer, and glows brighter. Walls do not hide it. On Normal and Hard a red glow at the cat's paws also leans toward the Xenorat.
- The sign at the top points to the nearest dead console, and later the lift, with an arrow and a distance. An amber circle on the floor marks each one, like the cheese in the heist.
- Sound: every noise walks through the corridors to the cat. Close by it is loud and sharp, far away or round a corner it is quiet, dull and full of echo. See `xeno()` and `xenoEars()` in `src/systems/gameSfx.js`.
- Hiding: the Xenorat always sniffs before it opens a locker or box, for 3 seconds on Normal, 2.4 on Hard and 2.2 on Nightmare. Hold your breath until it leaves. That works even if it saw the cat climb in, and it then leaves that spot alone for 25 seconds.
- Skill checks: restarting a console brings up the same timing bar as the yard, on the skill control. A hit saves time. A miss loses time and throws sparks the Xenorat can hear.

The Xenorat starts checking a kind of hiding place once you have used it twice, and stops falling for cans. Normal and Hard restart you at the last console. Nightmare gives you one life. The rules are in `src/game/xenoRules.js`, and each level's numbers are in `huntTiers`. `src/game/xenoCast.js` loads and moves the Xenorat, Pawl and the lockers. Their models (`xenorat.glb`, `pawl.glb` and `locker.glb`) were sculpted for this game. The four achievements cover any escape, one on Hard, one on Nightmare and one without being caught.

The rust and blood pictures are in `public/lab/`, and `src/game/xenoMarks.js` places the stains anew each run. The music is `Jailbreak.mp3`. The creature, alien and machine recordings are in `src/sfx/`.

### Lucky Whisker

Choose Minigames on the main menu, then Lucky Whisker, for a casino evening. A short film opens the first visit: the cat squeezes through a crack in the wall behind a squad at target practice and takes a gun off a crate. Chips are kept for the next visit, and the house tops the purse up to 1,000 when purse and safe together hold less. Chips in the cashier’s safe cannot be bet, fined or stolen. In Zen, a burrow at night can lead there instead, with a buy-in that is exchanged one for one and paid back at the cashier. Walk around with the usual controls and press the climb control beside a table, a machine or a rat.

- Bets: type any amount from one chip up at every table and machine. A bet of half the purse or more asks once more. After a round, choose Next round or Stand up.
- Find the Cheese: follow the cup, then click it or press its number. The dealer sometimes flicks the cheese across to another cup. Swat him while he does it to win at once. Swat an honest shuffle and it gets faster. The cheese now slips across inside an ordinary swap, honest dealers fidget too, and the room keeps distracting you.
- Blackjack: ask the neighbour for advice, or peek at the hidden card.
- Texas Hold’em: rats with good cards sit tall and rats without fidget. Nib gives himself away most, Fang least. One stare per hand always tells the truth, and one hiss per hand can scare weak hands out. Raise by any amount or go all in. Rats never push the price past about a third of your chips. All hands are shown at the end, folded ones too.
- Fat Cat slots: about 95% comes back. One machine per visit is warm for its first 14 spins, and Squint sells its number.
- Snap Roulette: six mousetraps, one live. You and Nicky take turns, and the stake is every chip in your purse. A win pays 1.9 times the stake. Once per visit.
- Limits: 200 chips at the cups, 500 at blackjack, a 100 ante and 1,000 per hand at poker, 100 at the slots and side bets, 10,000 with the Don.
- The Don: the boss of the house. Finish the three dares or hold 10,000 chips and two security rats come and fetch you. Go with them, or refuse and talk to the guard at the red door later. Once per visit.
  - His room has one lamp, one table and a coat on the wall. The game is one of three, never the same twice in a row: Twenty-One, Indian Poker or Heads-Up Hold'em.
  - Both sides start with the same stack (1,000 to 10,000 chips) and play until one has it all. The minimum rises over three phases, and fast after the ninth hand. Walking out costs half of what is left in front of you.
  - Tricks up your sleeve work once per phase, with the risk written on the button: peek at the deck or swap your last card; stare, look in a spoon or switch his card; peek at his hand or rig the next card. Every time he catches you an eye lights up. At the third his guards search you and take a quarter of the stake.
  - He answers by shuffling early, burning aces, doubling the bet, lying with his face, raising the ante or pulling a card from his own sleeve.
  - His music is `src/music/LuckyWhisker.mp3` played slowly. Change `donUrl` in `src/systems/gameMusic.js` to use another song.
  - The ? button opens a short film in which the Don explains the game, also in the middle of a hand. Beating him unlocks his hat.

Peeking, hissing, swiping and wrong swats raise Security. At three, the bouncer takes up to 150 chips. Three quiet rounds, a tip for the band, a round at the bar or a bribe calm it down. Dolly has three random dares per visit worth 150 chips each, Vinnie lends 300 for 400, Moe plays slaps, and a pickpocket goes for full purses. Slick, by the door, sells three coats and three hats for 5,000 to 100,000 chips.

Rules without a scene are in `src/game/casinoRules.js` and the floor plan is in `src/game/casinoLayout.js`. `casinoRoom.js` builds the room, `casinoArt.js` paints its textures, `casinoCast.js` moves the rats, `casinoTable.js` handles cards, chips, cups and reels, `casinoGames.js` runs the games, `casinoFilm.js` the opening film, `casinoSnap.js` the traps, `casinoMischief.js` the distractions, `hatModels.js` the hats, `donRules.js` the boss games without a scene, `donLair.js` the audience, `donRoom.js` his room, `catFinery.js` the patterned coats and `casino.js` the evening around them. The interface is `src/ui/casinoPanel.js`.

Minigame rooms are prepared by `src/game/roomLoader.js`: the first visit builds the room, compiles its shaders and uploads its textures behind a short title card, so that the game does not freeze on the first frame.

### Rat Fight Club

Choose Minigames on the main menu, then Rat Fight Club. It needs no Hunt unlock. Beat the Rookie, Boxer, Ninja, Tank and Twins in one run. Only knockouts advance the tournament. Time survived never does. The cat has five hearts and recovers one after each bout.

- Move with the usual controls. The skill control dodges, left click is a spin kick and the pounce control leaps at a dizzy opponent. On a controller, the kick uses the climb control. Prompts follow the saved mapping.
- Stamina holds three dodges and refills after a short pause. Sprinting drains it too, and an empty bar stops the sprint until one dodge is back. A perfect dodge is free. Kicks and pounces never cost any.
- A red ! appears before an attack and shakes once the opponent commits. A yellow shake is a bluff, with the real strike right behind it. The opponent keeps turning with the cat until the strike, so an early dodge gets followed. A white ring closes on the cat and turns blue just before the hit. Dodge then for a perfect dodge, which slows time and sets up a stronger counterattack.
- Opponents pick their moves at random and never use one three times running. The set covers lunges, jabs, leaps, charges, bluffs, tail sweeps, slams with a shockwave, thrown stars and smoke. The Champion adds more as he loses health.
- From the second bout, one arena event joins in: falling crates, puddles, thrown cheese, blackouts, a collapsing barricade or a rogue spectator. All six appear before any repeats.
- The Aim assist setting works here too. It turns the camera toward the opponent, bends a step that is already heading for them and adds a little reach to kicks and pounces. It never helps with dodging.
- Touch screens show four buttons here: dodge, kick, pounce and run.
- After the Twins, leave as the winner or fight the Champion for the belt. The arena does not mention marks. When it is reached through a Zen burrow, a tournament win still adds 1,000 to the score and beating the Champion adds 2,000. Losing adds nothing.
- The tournament unlocks the Boxer headband. The Champion unlocks the Champion belt, which uses the hat slot. A tournament without a hit unlocks the Battle-scarred coat.
- Five achievements cover a first bout, a counterattack, a tournament without a hit, the Champion and all six bouts without a hit. Bouts skipped with `?fight=` do not count toward the no-hit ones.

The opponents, announcer and heckler come from `public/models/arena-rats.glb`, which is built on the yard rat with fitted gear and a small skeleton. The headband and belt are in `public/models/cat-fight-gear.glb` and the scarred coat is `public/cat-scarred.jpg`.

The intro picks one of seven three-line exchanges and goes through them all before repeating. Opponents taunt before the bell, between attacks and after landing a hit. A crate or barricade that lands on a rat does 3 damage, and one spectator shouts “Caesar....”. Counts live in `src/game/fightChatter.js` and the lines are in the language files.

The contenders sit in the back row beside the announcer and jump into the ring for their bout. The Champion has his own skippable entrance, and beating him brings the announcer down to declare the winner. Bouts play `src/music/FightClub.mp3` and a defeat plays `src/music/Lose.mp3`.

On the Vite development server, `?fight=2` to `?fight=6` skips to a later bout after the intro. Six is the Champion. Rules live in `src/game/fightRules.js`. To list another minigame, add it to `src/ui/minigameMenu.js`.

### Ratshot

Choose Minigames on the main menu, then Ratshot. It needs no Hunt unlock. A short film opens the first visit. Five rooms lead through the Underground Armory: the shooting range, three rooms drawn from a set of six, and a boss. The cat has five hearts for the whole run. Four rooms have a shut side door to another game: the Rat Fight Club, Project Pawl, the Cheese Heist or the Lucky Whisker. The other walls carry posters and props from films the rats have seen.

- Aim with the camera and hold left click to shoot. On a controller that is RT. Touch screens shoot by themselves when a rat is in the sights. The skill control dodges, the climb control or the mouse wheel swaps weapons, and the pounce control leaps at a dizzy rat. Weapons reload by themselves, and R reloads early. There is no sprint or sneak.
- Shots only make rats dizzy, for four seconds. Stars blink during the last one, then the rat wakes up and shoots again, each time with half as many hit points. Only a pounce finishes a rat, and it shakes out ammo for the second weapon and sometimes a heart. A room is clear when every rat has been pounced.
- The first weapon is drawn at random, never the same twice in a row, and never runs out: Rubber Band Pistol, Cork Shotgun, Bottle Cap Launcher, Water Gun or Pea Shooter. The first room offers a second weapon, which can also be the Yarn Grenade or the UFO Blaster.
- Every room pays two cards, drawn three at a time from twenty-six perks, the other weapons and a full set of hearts. The perks a run has collected are listed under the ammo.
- The cards come out of a sardine tin. It knocks once for every step up in rarity, bursts, and the cards spin like reels until they lock, the rarest one last. Any press shows them all at once, a reroll skips the tin, and reduced motion shows the cards right away.
- Specialists join the squads from the second room: a berserker with a dinner fork, a boxer who guards and a scout who whistles for help. The second floor adds a ninja, the third a medic and a grenadier with cherry bombs, and the fourth an engineer who sets up a tin turret and a juggernaut whose shell comes off hoop by hoop. Elites carry a mark over the head and something on the body that says what they do. No more than two elites are up or dizzy in a room, and rats called in during a fight have empty pockets.
- Every floor ends at a boss: the Sardine Tank in the garage, the Iron Champion in the ring, the Summoner in his chamber and the Visitor in the laboratory. From the fifth floor they come in shuffled sets of four, never the same one twice in a row, and each knows one more trick. They gain patterns faster than health.
- The Summoner lights sigils. Shooting the focus over one breaks the call and leaves him open. Three helpers at most answer him, and they vanish when he falls.
- The Visitor marks a lane, locks it and sweeps a beam through it. Furniture casts a safe shadow. A well bends every loose shot, and at the end two batteries hold up a shield. Break both.
- The first win over each boss unlocks something to wear: the Military helmet, the Golden boxing gloves, the Ritual hood and the Foil antenna. The result card shows the deepest floor cleared and how many bosses have been beaten on this device.
- Finding all 13 synergies unlocks The Alchemist, a bubbling still for the back with one vial for every synergy.
- Stamina holds three dodges, as in the Fight Club. It comes back after a short rest, a perfect dodge costs nothing, and an early dodge protects only for a moment.
- Every room between the range and the garage has one hazard, and no hazard repeats on a floor: falling crates, wet floors, mousetraps, blackouts or a rolling Edam. They hurt rats too. A shot or a shoved rat sets off a trap, and the Edam bounces over furniture. Garages below the first floor get one as well.
- Low cover stops shots both ways. No more than eight rats share a room and no more than two take aim at once. A red ! or a laser announces every shot. A shield rat’s raised lid sends the cat’s shots back one at a time: sidestep them, go round the back or wait until it opens the lid to shoot. A perfect dodge works on them too. Water spins it around, and the borrowed alien blaster goes through the lid.
- The third room has two doors. The red one leads to the officers’ lounge, which is harder and pays three cards.
- The tank has three parts. Dodge its charge and shoot the wheels while it is stuck, shoot the soup can back or cork the glowing cannon, then hit the driver while the strainer is open and pounce into the hatch.
- After a boss the run can end or go deeper. Every floor below has three new rooms and the next boss. Rats have more hit points, shoot faster and take aim in larger groups. Weapons, perks and hearts carry over. The prize for the first tank is safe, and later floors only pay the difference for an officers’ lounge that had not been cleared before.
- Through a Zen burrow, a finished run adds 1,000 marks, or 2,000 with the officers’ lounge cleared. Losing adds nothing. Clearing the lounge and beating the tank in one run unlocks the Camouflage coat. Six achievements cover the tank, the lounge, the Summoner, the Visitor, fifteen shaken rats and a returned soup can.
- The Aim assist setting works here too. It turns the camera toward a rat near the sights and bends shots a little.
- In development, `?ratshot=1` to `?ratshot=4` start in a later room without the film, `&floor=3` picks the floor, `&room=laundry` the room and `&perks=homing,slam` adds perks.

Rules without a scene are in `src/game/ratshotRules.js`. The bosses, their order and their health are in `ratshotBosses.js`, and `ratshotBossRooms.js` draws the chamber, the laboratory and what their owners switch on. `ratshotProps.js` builds the cover, weapons and tank, `ratshotGear.js` what the specialists and elites wear, `ratshotDevices.js` the marks, bombs and turrets, `ratshotHazards.js` the hazards, `ratshotPosters.js` the film posters and set pieces, `ratshotSets.js` the crack, the floors and the side doors, `ratshotRoom.js` the burrow and everything in it, `ratshotFilm.js` the films and `ratshotRun.js` runs the game. The interface is `src/ui/ratshotHud.js` and `src/ui/ratshotPanel.js`, with the tin in `perkReveal.js`. `catFollow.js` keeps gear on the paws and back of the cat, which has no bones.

### Underground Grand Prix

Choose Minigames on the main menu, then Underground Grand Prix. It needs no Hunt unlock. A short film opens the first race of a visit. The race office offers a single race, a cup of four races and a time trial, and remembers the vehicle and the difficulty.

- Six karts drive three laps on one of six circuits: the sewer, a lost railway, kitchen pipes, the rat warehouse, the UFO laboratory and the yard at night. The rivals are Pip, Vex, Bruno, Miso and Gouda, each with a vehicle and habits of its own.
- Drive with the movement controls. Hold the skill control in a bend to drift. Letting go on blue sparks fills one can of fish oil, on gold sparks two, and a crash spills the drift. The kart holds three cans and starts with one.
- The pounce control opens a can for a short boost, and so does the run control. The item control (Q) plays an item and the climb control puts the kart back on the road.
- On a controller, RT or A drives, LT brakes, RB or LB drifts, X boosts, B plays the item and Y resets. With the mouse alone, hold left to drive, hold right to drift, move sideways to steer, turn the wheel to boost and press it for the item. On touch screens the kart drives by itself, and pulling the stick right back brakes.
- Boxes hold a banana peel, a yarn ball, a fish boost, a soap bubble, a scout whistle or a mini UFO. Whoever is further behind gets stronger things. The bubble takes one hit, and nobody can be hit again until a while after the last one.
- Staying close behind another kart gives a slipstream. Crates break, puddles slide, and both move to new places every lap.
- Every circuit has a second road. In races it is often open as a narrow shortcut with crates on it.
- In about one race in three the dog joins after half the distance, starting behind the last kart. In about one in ten a UFO opens the second road as a detour and then carries the old one off. The two never share a race.
- Eight gates count a lap in order, so reversing over the line is worth nothing. A kart that falls short of the jump is fished out on the far side after a short wait.
- The cup visits four different circuits and pays 10, 7, 5, 3, 2 and 1 points. Equal points go to more wins, then to the better last race.
- The time trial has no rivals, items or surprises. The best lap and race of every circuit are kept on this device, and each has a gold time.
- The first win unlocks the Racing helmet and a cup the Checkered coat and the Grand Prix cup for the yard. Winning every circuit on Normal unlocks the Golden Cheese Mobile. Five achievements cover a win, a win without a fall, a win with the dog, a win with the UFO and a cup.
- Through a Zen burrow there is one race on Normal on any circuit, in the vehicle driven last. First place adds 1,500 marks, second and third 750.
- In development, `?race=auto` lets a robot drive, and `&event=dog` or `&event=ufo` picks the surprise.

Rules without a scene are in `src/game/racingRules.js` for driving, laps and records, `racingTracks.js` for the circuits as lists of points, and `racingGrandPrix.js` for rivals, items, events and the cup. `racingWorld.js` builds a circuit and its theme, `racingRoom.js` draws the race, `racingKart.js` builds the vehicles, `racingFilm.js` the films and `racingRun.js` runs the race. The interface is `src/ui/racingHud.js` and `src/ui/racingPanel.js`.

## Touch controls

Every mode uses the same squared wood buttons on one grid by the right thumb, 24 to 38 pixels away from the edges plus the safe area of the phone. They are slightly transparent until they are pressed or have something to do. Only `src/styles/touch.css` knows about them: `--c` and `--r` put a button into a column and a row, and `--size`, `--side`, `--floor` and `--calm` set size, margins and transparency for all modes at once.
