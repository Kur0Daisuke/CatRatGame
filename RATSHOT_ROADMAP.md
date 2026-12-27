# Rat Shot roadmap

**Next task** — Playtest. Play a full run to Floor 5 or deeper, note every hit that felt unfair and how long each boss took, then tune from those notes.

Phases 1–6 are implemented. The one open item in Phase 6 needs people to play it. A phase is a development milestone. A floor is part of a player's run.

## Current game

| Milestone | Implemented |
| --- | --- |
| Phase 1 | Berserker, Boxer and Scout, one new face a room on Floor 1. Medic from Floor 3. Melee attacks share a limit and stagger their warnings. |
| Phase 2 | Iron Champion, boxing ring, entrance cinematic and Golden Boxing Gloves. |
| Phase 3 | Ninja from Floor 2. Grenadier from Floor 3. Engineer and Juggernaut from Floor 4. Seven elite modifiers, guaranteed supply drops and aim hints. |
| Phase 4 | One boss plan per run. The Summoner and his chamber on Floor 3. |
| Phase 5 | The Visitor and the laboratory on Floor 4. |
| Phase 6 | Shuffled sets of all four bosses from Floor 5, one extra trick for each, first wins and deepest floor saved on the device. |

Retry always starts a new run on Floor 1. Elites are marked by a button with a picture. Rats called in by a Scout, a Duplicating elite or the Summoner drop nothing and count toward no achievement. Boss health grows by about a tenth a floor.

**Elite rules to preserve.** Eligible enemies have a 15% chance on Floor 3, rising by five percentage points per floor to 35%. The officers’ lounge adds 20 percentage points. Promotion stops at two elites that are not yet captured, so a Medic cannot bring back a third. An elite drops supplies once, even if a Medic revives it.

| Modifier | What the player needs to know |
| --- | --- |
| Enraged | Below half health, attack cooldowns shorten. Warning time stays the same. |
| Armored | Armor absorbs part of each hit until it breaks. |
| Volatile | Move away when the rat goes down. The blast is delayed. |
| Vampiric | Successful hits heal the attacker. Dodged hits do not. |
| Electric | Shooting it triggers a delayed shock zone with a cooldown. |
| Commander | Nearby allies attack more often. Multiple auras do not stack. |
| Duplicating | Capturing it releases two small recruits. Both count toward clearing the room. |

### Playtest before adding more enemies

- [ ] Play Floors 3 and 4 with a weak starter and a strong synergy build. Record hits taken, room times and attacks that felt impossible to read.
- [ ] Check the Ninja's offscreen ambush against a wall, the Grenadier behind cover and the Juggernaut charging through a turret lane.
- [ ] Check whether the Commander aura, elite buttons and overlapping blast rings remain readable on a small screen.
- [x] Try a Medic revive when two other elites are alive. A dizzy elite now counts toward the limit.

## Phase 4 — The Summoner

**Goal** — Give Floor 3 a fight about choosing targets. The cat can interrupt reinforcements or take a risk and keep shooting the boss.

### 4.1 — Boss selection

- [x] Add a single floor-to-encounter lookup. Initially map odd floors to the garage and even floors to the ring. Find every use of `ironFloor` and every branch that assumes the only alternative to the Champion is the Tank.
- [x] Use the same selection for the door sign, room setup, spawn, hazards, intro, HUD, finishing pounce, victory film and rewards. Keep combat state in the rules so tests can run without Three.js.
- [x] Test the current first four floors, direct room jumps, retry and Go Deeper. Confirm that weapons, perks, health progression and earned rewards survive transitions as before.
- [x] Boss selection and both encounters shipped together in one update.

### 4.2 — Summoning chamber

- [x] Prototype a circular chamber with three sigil pads around the edge, low cover and two clear escape lanes. Reuse the ritual circle and rising light motif from Zen.
- [x] Open with a short skippable camera sweep from the glowing pad to the Summoner. Show the first interrupt target before combat resumes.
- [x] **Opening third** — Light one pad for three seconds. Shooting its focus cancels the summon and briefly exposes the boss. Ignoring it brings in one recruit.
- [x] **Middle third** — Alternate pad locations and add a Boxer or Pouncer. (A Scout would have called more rats, so a Pouncer took that place.) Give each arrival its normal entry delay. Avoid starting a melee attack during the first interrupt lesson.
- [x] **Final third** — Light two pads in sequence. Let the cat interrupt either one. Leave a damage window after each cast so a low-damage build can finish.
- [x] Limit reinforcements to three living helpers and respect the existing eight-rat room limit. Skip casts at capacity. Exclude Medics, elite modifiers and further summoners from this pool.
- [x] On defeat, cancel pending casts and clear summoned threats. Require a finishing pounce. Trial a ritual hood cosmetic for the first clear.

**Done when** a starter weapon can interrupt the first cast, ignoring every cast cannot create an endless wave, and the player can finish the fight after the last helper disappears. Verify that summoned rats cannot be farmed for repeated supplies, achievement credit or marks.

## Phase 5 — Alien laboratory

**Goal** — Give Floor 4 a movement-focused fight. Reuse the game's alien visual language while keeping the encounter local to Rat Shot.

- [x] Prototype a laboratory with a central emitter and two breakable power relays. Give each relay a clear line of fire from more than one position.
- [x] **First attack** — Preview a beam's path, lock it, then sweep across one lane. Always leave an escape route. Show direction with moving light segments and an audio cue.
- [x] **Second attack** — Add a gravity field that pulls loose projectiles inward. Test reflected shots, homing, piercing and time stop before adding more effects.
- [x] **Final attack** — Destroying both relays drops the shield. Alternate short beam sweeps with vulnerable recovery periods. Keep at least one safe lane through the entire sequence.
- [x] Add a skippable reveal, localized hints, a finishing pounce and a proposed first-clear antenna cosmetic. Keep Zen UFO summons, odds and rewards independent.

**Done when** the fight works with keyboard, controller and touch, a player can read the beam without relying on color or sound alone, and retry clears every beam, field and relay.

## Phase 6 — Endless floors and rewards

**Goal** — Keep later floors varied without making extra health the main source of difficulty.

| Floor | Proposed encounter once both new fights are ready |
| --- | --- |
| 1 | Sardine Tank in the garage |
| 2 | Iron Champion in the ring |
| 3 | Summoner in the chamber |
| 4 | Alien boss in the laboratory |
| 5 onward | Draw from a shuffled set of all four. Avoid repeats across set boundaries. |

- [x] The odd/even fallback is gone. Store the selected boss once per floor so reopening the menu or retrying cannot reroll it.
- [x] Introduce one tested variation per encounter, such as a different cover layout or attack order. Keep existing dodge windows and avoid stacking ordinary elite modifiers on bosses by default.
- [x] Track first clears and best floor locally. Check older saves, offline play, duplicate rewards, customization previews and achievement notifications.
- [ ] Compare time to defeat each boss with three builds — starter only, high damage and crowd control. Tune attack patterns before raising health.
- [x] Update the player-facing README after each release. Leave the Rat King and wider Zen progression for separate design work.

**Done when** a seeded run through Floor 12 shows every boss in each full shuffled set, never repeats a boss back to back, and grants each unlock only once.

## Developer handoff

| Area | Where to start |
| --- | --- |
| Floor selection, damage, capture, victory | [ratshotRules.js](src/game/ratshotRules.js) |
| Boss order, health, Summoner and Visitor | [ratshotBosses.js](src/game/ratshotBosses.js), [ratshotBossRooms.js](src/game/ratshotBossRooms.js) |
| Enemy squads, melee limits and boss patterns | [ratshotArenaRules.js](src/game/ratshotArenaRules.js) |
| Elite effects, grenades, turrets and Ninja movement | [ratshotElites.js](src/game/ratshotElites.js) |
| Perk interactions | [ratshotEvolutions.js](src/game/ratshotEvolutions.js) |
| Arenas, props and warnings | [ratshotRoom.js](src/game/ratshotRoom.js), [ratshotSets.js](src/game/ratshotSets.js), [ratshotDevices.js](src/game/ratshotDevices.js) |
| Cinematics, input and sound | [ratshotFilm.js](src/game/ratshotFilm.js), [ratshotRun.js](src/game/ratshotRun.js) |
| HUD and results | [ratshotHud.js](src/ui/ratshotHud.js), [ratshotPanel.js](src/ui/ratshotPanel.js) |
| Translations | [English](src/i18n/en.js), [Japanese](src/i18n/ja.js), [Burmese](src/i18n/my.js) |
| Regression tests | [rules.test.js](test/rules.test.js) |

### Quick checks

Run `npm run dev`, append a query below to the local URL, then choose **Minigames → Ratshot**. The development shortcut skips the intro and adds a second weapon. Use a normal run for progression and starter-only balance checks.

| Query | Current test target |
| --- | --- |
| `?ratshot=2&floor=2` | Ninja |
| `?ratshot=1&floor=3` | Grenadier, then Ninja |
| `?ratshot=2&floor=4` | Engineer and turret placement |
| `?ratshot=3&floor=4` | Juggernaut and destructible cover |
| `?ratshot=4&floor=3` | Summoner and his sigils |
| `?ratshot=4&floor=4` | Visitor, beam, well and batteries |
| `?ratshot=2&floor=4&room=laundry&perks=homing,slam` | Fixed room and perk interactions |

For each phase, run `npm test` and `npm run build`. Test pause, skip, death, retry, Go Deeper, returning to the menu and a Zen burrow exit. Record the floor, room, loadout and input device for any failure. Tick completed items and update the current-game section before starting the next phase.
