# The Rat King — His Majesty, Reginald the First

**Chapter V · The Last Burrow · Encounter design and production checklist**

The player’s first lesson was how to catch a rat. At the climax of this fight, they use the same skill to save one.

This is the agreed encounter plan for future development. The [main story](GATO_RATO_STORY.md) covers the six operations, the invasion and the ending. The [Royal Seal rules](src/game/royalSeals.js) already track the six seals. The palace, boss battle and rewards below are planned work. Timing and difficulty values are starting points for playtesting.

**First playable milestone** — Build a simple throne room with one charging guard. Let the player bait a collision with the throne, pounce on the exposed King and complete one capture QTE. Establish this loop before building the city or commissioning final animations.

**Status, December 2026** — The gate, the city, its market and the throne room are in the game. The audience film reads out saved records. Phase I is a duel with the Captain of the guard by the rules of the Fight Club, in three stages, instead of three captures on the throne: the King does not lose his dignity before his own fight. Phase II, the sword duel with Reginald, follows on the same rules after a film in which the Captain is kicked into the throne. Both of them call squires. It ends with the crown on the floor and something moving under it. The mechanical knight, rescue, revelation, reunion and alliance preparation are playable. Reginald records readiness for the future invasion. The next story milestone is the backyard defense. Difficulty settings, rewards and achievements are still open. The checklist in section 11 stays open until each step is complete.

## 1. Reginald

Players expect a monster. Give them a small, elderly ruler eating cheese. He is intelligent, dignified, a little arrogant and quite capable of beating the cat in a fair duel. His first concern is the safety of his subjects.

- **Silhouette.** About 1.4 times the size of a normal rat. Silver-grey fur, white whiskers and a small scar across one eye.
- **Regalia.** A gold crown with a red gemstone, a deep crimson cape with embroidered gold trim and a golden walking cane concealing a sword.
- **Performance.** Slightly hunched at rest. When the guards fail, he straightens to his full height, removes his cape and draws the blade. Let the change in posture reveal the fighter before the first attack.
- **Production.** Unique model, expressions, voice, animation set and score. Allow the crown, cape, cane and blade to move independently. Plan for the throne, sword duel, cockpit, hanging rescue, command and tea-drinking poses.

**Two crowns matter.** Reginald loses his own jeweled crown in the collapse. The tiny, old, slightly bent Golden Crown at sunrise once belonged to Portal Cat. It is also distinct from the player’s rank-10 Backyard crown.

## 2. The seventh burrow

After all six distinct seals, stage the midnight entrance described in [Chapter IV](GATO_RATO_STORY.md#chapter-iv--the-six-seals). Persist it through sunrise and later visits. Let players choose when to descend. A retry must never require collecting the seals again.

Follow the camera down past familiar pipes and rails into a lantern-lit city. Give the player time to explore before the palace. Show families, elderly rats and children alongside the Royal Guards. Keep civilians safe during exploration.

| Location | What the player can do or learn |
| --- | --- |
| Royal Market | Browse rare cosmetics and consumables. |
| Military Barracks | Meet the guards and practice recognizing a charge. |
| Grand Library | Discover the kingdom’s history and clues about its first Protector. |
| Royal Treasury | Attempt an optional treasure challenge. |
| Underground Railway | Recognize [Grand Prix](RACING_ROADMAP.md) routes and see evacuation signs. |
| Memorial Garden | See whom the kingdom has lost. Give the player a quiet moment here. |
| Royal Palace | Save progress, choose difficulty and approach the guards when ready. |

> **Young rat** — “Mum, is that the monster from the posters?”
>
> **Parent** — “Don’t stare at it, darling.”
>
> **Cat** — “Monster?!”

## 3. Cinematic — An Audience with Royalty

1. Two guards cross their spears. The golden doors open. As Portal Cat approaches the threshold, the inscription lights up with *Welcome home, Protector*. Hold the personal reunion until after the rescue.
2. Track down a long red carpet past statues of former kings. Reveal Reginald on the throne, eating cheese. Let the scale of the throne sell the joke.
3. Cut between the cat and the King. He unrolls a scroll that keeps rolling down the palace steps.

> **King** — “So. We finally meet.”
>
> **Cat** — “You’re smaller than I expected.”
>
> **King** — “And you’re considerably rounder than your wanted poster.”

### A very personal list of crimes

Use saved statistics and equipped cosmetics. The following numbers are examples for the script. Only show figures the game actually tracks. If a statistic is unavailable, use the matching general accusation or omit it. Keep the exchange short on repeat visits.

> **King** — “You’ve captured 2,847 of my subjects.”
>
> **King** — “Stolen 136 wheels of cheese.”
>
> **King** — “Destroyed 12 military vehicles.”
>
> **King** — “And somehow lost 48,000 chips at my casino.”
>
> **Cat** — “I’d rather we didn’t discuss that last one.”

- With the Military helmet equipped, interrupt the reading with “IS THAT MY GENERAL’S HELMET?!”
- With a championship victory on record, use “You even took my racing championship.” The cat answers, “To be fair, I won that last one legitimately.”
- Otherwise, have him complain about using an evacuation route as a racetrack. A racing seal alone does not imply a championship win.
- With no reliable totals, use the original accusations about stolen supplies, ruined weapons and humiliated warriors. Never infer lifetime casino losses from the current balance.

Return the camera behind the cat, show the controls and give the player time to move before the first guard attacks.

## 4. The three-phase battle

Target **6–10 minutes** for a successful attempt, excluding exploration and cinematics. Use the same warning language as the rest of the game. Show the direction and danger area, shake the exclamation mark near impact and give an audible cue. Keep the HUD steady. Lock the attack direction once the warning commits.

| Phase | King’s health | Skill being tested | Transition |
| --- | --- | --- | --- |
| I — The King Commands | 100% → 70% | Positioning, baiting and capture timing | Complete three throne openings. |
| II — The King Fights | 70% → 35% | Reading attacks, dodging and countering | Disarm Reginald. |
| III — The Last Crown | 35% → 0% | Redirecting hazards and climbing | Disable the Royal Mechanical Knight. |

Treat zero as the machine’s defeat. Reginald survives. Stop outstanding attacks and restore camera control between phases. Avoid carrying a projectile or input from a cinematic into the next playable beat.

### Phase I — The King Commands

Reginald stays seated. He expects his guards to finish the job.

| Attack | Behavior and response |
| --- | --- |
| Royal Decree | Guards charge together along marked lanes. Line one up with the throne and move aside. |
| Royal Archer | Toothpick volleys cross marked strips of floor. Move into the gaps. |
| Execution Order | Two elite Pouncers coordinate their attacks. Read both landing warnings. |
| Shield Formation | A moving shield wall squeezes the arena. Circle its edge or bait a charge through the formation. |
| Royal Bombardment | Grenadiers lob explosives. Leave the marked blast zones before detonation. |

A guard crashing into the throne exposes the King. Pounce and complete a capture QTE. Each success removes ten percentage points. Repeat three times. A missed QTE returns to the guard cycle. Always provide another charger, even after the player defeats the other guards. Teach the first charge on its own before overlapping hazards.

**Transition cinematic.** Reginald rises, straightens and unfastens his cape. The guards withdraw. Change the music as the cane clicks open.

> **King** — “Must I do everything myself?”

### Phase II — The King Fights

The cane conceals a sword. Reginald is faster and more precise than the guards.

| Attack | Behavior and response |
| --- | --- |
| Royal Dash | A fast straight thrust. Dodge across the committed path. |
| Triple Slash | Three strikes with changing delays. Read the blade between swings. |
| King’s Counter | A visible guard stance punishes careless pounces. Wait for the stance to end. |
| False Retreat | A staged stumble leads into a counterattack. Watch the sword hand. |
| Crown Toss | The crown travels out and returns. Dodge both paths. |
| Royal Judgment | A jumping sword slam creates a spreading shockwave. Time the dodge through it. |

**Perfect dodge.** Build on [Rat Shot’s timing](src/game/ratshotArenaRules.js). Give a brief slow-motion beat, metallic sword cue, restrained camera adjustment and a counterattack opening with a shorter pounce QTE. Include normal recovery windows so players can still progress without perfect timing.

**Adaptive choices.** Track repeated behavior over recent exchanges. Favor a left-side feint against repeated left dodges, ranged attacks against retreating players, counters against pounce spam and combinations at close range. Adapt the next move only. Never redirect a committed strike or read a fresh button press to invalidate a dodge.

**Transition cinematic.** At 35%, the cat knocks the blade away. Reginald looks down at his damaged crown.

> **King** — “Very well.”
>
> **King** — “You’ve earned the privilege of seeing what my kingdom has built.”

The throne room shakes. The floor splits. The throne rises on the chest of a giant mechanical rat.

### Phase III — The Last Crown

**The Royal Mechanical Knight** combines sardine-can plating, kitchen-knife blades, watch gears, vacuum cleaner parts and a glowing alien core. A mechanical crown tops the silhouette. Frame Reginald in the chest cockpit so the player understands which part to reach.

| Attack | Behavior and response |
| --- | --- |
| Royal Stomp | Expanding shockwaves. Bait the foot onto an explosive barrel. |
| Vacuum Breath | Pulls the cat inward. Move across the suction path to break free. |
| Cheese Missiles | Track briefly, then lock direction. Redirect them into the exposed arm. |
| Mechanical Tail | Sweeps the floor. Watch the windup and dodge through the sweep. |
| Alien Laser | Sweeps an energy beam across the arena. Leave a readable escape route. |
| Overload | A burst of faster attacks ends in overheating. Use the cooldown to climb. |

**Component sequence**

1. **Left leg.** Bait a stomp onto explosive barrels. Buckle the leg, change the gait and retire Royal Stomp.
2. **Right arm.** Guide locked missiles into the weapon assembly. Break the arm and disable Cheese Missiles.
3. **Alien core.** Wait for overheating, climb the damaged machine and complete a multi-stage QTE. Shut down the core and all remaining attacks.

Show permanent damage after each break. Collapse parts of the arena in stages. Preserve a safe approach to the next objective. Replace spent barrels until the leg breaks, keep missiles available until the arm breaks and repeat overheating after a missed climb. Test that every objective remains reachable after a failed attempt.

## 5. The final QTE — Save the Rat King

The cockpit bursts open. Reginald tumbles onto a collapsing ledge. His jeweled crown falls into the darkness. The cat approaches. Bring back the familiar capture meter, timing cue and mapped action prompt from the tutorial. Change the instruction to **SAVE THE RAT KING**.

On success, the cat catches the King by his cape and pulls him up. On a miss, he catches a lower ledge. Reframe the camera and offer another rescue attempt, including on Royal Nightmare. The player cannot kill him or lose the whole fight here.

**Animation continuity.** Reginald removed his cape before the duel. Show him retrieving it as he boards the Knight, or establish that it is draped over the pilot’s seat and snags on his shoulders during ejection. Choose the shot before animating the rescue.

## 6. Cinematics — The truth and the alliance

### At the wreck

Lower the music. The King sits beside the broken Knight.

> **King** — “Why?”
>
> **Cat** — “Why what?”
>
> **King** — “Why save me?”
>
> **Cat** — “I don’t know. You looked like you needed help.”

He laughs quietly. Show the six operations again through the workers’ eyes. The vault feeds families, fighters defend them, the laboratory studies alien defenses, the casino funds preparations, the armory supplies soldiers and the railway evacuates the city.

### First contact

Preserve the [Harvester and Pawl continuity](GATO_RATO_STORY.md#the-truth). Reginald banned the ritual after the first contact experiment went wrong. The surface rats kept chanting. The three signal boxes activating together ultimately alerted the fleet.

Nana is the runaway scout vessel searching for her pilot, Pawl. Reginald mistook her for a threat and detained Pawl. Let the King own his mistake.

> **Pawl** — “She is not one of them. She is the only one who ever left.”
>
> **King** — “…I believe I owe you an apology. And a door without a lock.”

### The first Protector returns

Portal Cat steps out of the blue light. The King recognizes his former partner, who sealed the passage from the other side. Give them a quiet close-up.

> **King** — “You said you’d be back before breakfast.”
>
> **Portal Cat** — “I know.”
>
> **King** — “I kept your bowl.”

Hold the silence. Then the ceiling cracks. A Royal Scout rushes in.

> **Scout** — “YOUR MAJESTY! THEY’RE HERE!”
>
> **King** — “I don’t suppose you’d be interested in a temporary alliance?”
>
> **Cat** — “Do I get free cheese?”
>
> **King** — “Unlimited.”
>
> **Cat** — “Deal.”

Cut to the mothership eclipsing the yard. Save a new checkpoint before the [backyard defense](GATO_RATO_STORY.md#finale--the-enemy-of-my-enemy). The King commands the army, Portal Cat holds the gate, Nana saves the cat, Pawl disables the shields and the player delivers the final blow.

Keep the sunrise ending, two bowls, final chase and post-credits scene in the main story. Continue with [The Last Sunrise](ALIEN_INVASION_ROADMAP.md). At sunrise the King calls unlimited cheese “a wartime agreement.”

## 7. Difficulty and checkpoints

| Setting | Easy | Normal | Royal Nightmare |
| --- | --- | --- | --- |
| Starting hearts | 9 | 6 | 4 |
| Attack speed | 80% | 100% | 125% |
| QTE timing | Forgiving | Standard | Difficult |
| Phase retries | Yes | Yes | Restart the duel from Phase I |
| Attack combinations | Simple | Advanced | Advanced and varied |
| Availability | First visit | First visit | After victory |

Save before the audience and after the rescue. Persist phase progress on Easy and Normal across exits. Royal Nightmare is an optional rematch challenge. Its no-checkpoint rule applies only to the fight. Preserve story milestones, equipment, seals and unlocks on all difficulties.

Make cinematics skippable and replayable. A skip must land in the same playable state as watching the scene. Localize dialogue, HUD prompts and achievements in English, Japanese and Burmese. Verify keyboard, remapped controller and touch inputs. Respect reduced motion.

## 8. Rewards

| Reward | Unlock condition |
| --- | --- |
| Golden Crown, the royal story reward | Complete the main story and receive the Protector’s crown at sunrise. |
| Royal Cape | Defeat the Rat King. |
| Royal Guard Helmet | Complete Phase I without taking damage. |
| Clockwork Cat Skin | Destroy the Royal Mechanical Knight. |
| Obsidian Crown | Complete Royal Nightmare. |
| Royal Trophy | Earn all nine Rat King achievements. Display it in the home cabinet. |
| Protector of the Backyard | Save the kingdom and finish the story. |

Keep story completion available on Easy. Royal Nightmare gates the Obsidian Crown, Checkmate and consequently the completionist trophy. Grant each permanent unlock once, even on rematches, interrupted credits or repeated reward screens.

## 9. Achievements

| Achievement | Requirement |
| --- | --- |
| An Audience with Royalty | Meet the Rat King. |
| Off With His Hat | Dodge the returning crown. |
| Long Live the King | Rescue Reginald from the ledge. |
| Royal Humiliation | Complete Phase II without taking damage. |
| Mechanical Failure | Destroy all three Knight components. |
| A Cat of Culture | Enter the palace wearing the Thief Hat. |
| Nine Lives, No Problem | Beat the entire fight without losing a heart. |
| Checkmate | Complete Royal Nightmare. |
| An Unlikely Alliance | Join forces with the Rat Kingdom. |

Track phase damage separately from full-fight damage. Healing cannot erase a hit. Suggested rule for retries — a clean phase retry can earn its phase reward, while a full-fight flawless attempt requires a fresh start. Allow missed optional achievements on later visits.

## 10. Post-game

Reginald becomes a friendly palace NPC. He offers legendary contracts, friendly rematches, rare royal cosmetics and additional lore. Explore a small chess or strategy game later. Let players invite him home. Occasionally find him drinking tea with Portal Cat outside the house.

> **King** — “Remember when you destroyed my entire palace?”
>
> **Cat** — “You’re still talking about that?”

Rematches must leave the peaceful kingdom and completed story intact.

## 11. Development roadmap

- [ ] **1 — Character.** Prototype the King’s scale, posture, expressions, detachable regalia, sword draw and rescue poses. Resolve cape continuity.
- [ ] **2 — Story access.** Reuse the existing seal journal. Add the persistent midnight entrance and save points. Verify older saves and interrupted events.
- [ ] **3 — Kingdom.** Block out the seven locations and the palace approach. Prototype the guard-to-throne loop before final art.
- [ ] **4 — Audience.** Storyboard the door, scroll and reactions. Audit available player statistics and add localized fallback lines.
- [ ] **5 — Royal Guards.** Build the five attacks, stagger warnings, test missed openings and verify exactly three successful pounces advance the fight.
- [ ] **6 — Sword duel.** Add six moves, perfect dodges and adaptive attack selection. Test repeated dodges, pounce spam and ordinary recovery windows.
- [ ] **7 — Mechanical Knight.** Build the six attacks, three component breaks and staged arena collapse. Test depleted barrels, missed missiles and failed climbs.
- [ ] **8 — Rescue and invasion.** Reuse the tutorial QTE, test repeated misses, stage the reunion and save before the mothership encounter.
- [ ] **9 — Rewards and return visits.** Add seven rewards, nine achievements, rematches and home visits. Verify one-time grants, post-game dialogue and save persistence.

### Decisions before final production

- Which lifetime statistics can the scroll quote accurately from existing saves?
- The palace plays recovered signal-box footage if the Harvester story is unfinished. Otherwise, Pawl's location follows the reunion save. The film remembers this choice on replay.
- Which shot restores the cape for the rescue?
- How many counterattacks and component hits keep the fight within the target time for a new player?

For each milestone, add rule tests in [the existing suite](test/rules.test.js), run `npm test` and `npm run build`, then play the relevant sequence in-game. Record difficulty, input device, checkpoint, time spent and any attack the player could not read.
