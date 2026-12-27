# Underground Grand Prix — Rat Racing

**Status** — Planned sixth burrow minigame for CatRatGame. The first section records the original racing pitch and its connection to Zen progression. The development checklist is a suggested way to build it.

## Original plan

Beneath the backyard, the rats run an illegal racing championship. The cat enters in a homemade miniature vehicle and discovers that the rats have built an entire underground transportation network. A championship cup could eventually appear in the trophy cabinet at the cat’s home.

### Race format

- Six racers, three laps, Easy and Normal difficulty.
- Randomized track selection and championship standings.
- A separate time trial mode with personal best lap records.
- Rival racers with distinct personalities.

Drift through corners to charge boost, slipstream behind rivals on the straights and use ramps to clear obstacles. Randomized shortcuts, breakable obstacles and changing hazards give players a reason to try different lines on familiar tracks.

### Vehicles

| Vehicle | Specialty |
| --- | --- |
| Sardine Express | Balanced handling |
| Shopping Cart | High top speed, difficult steering |
| Cardboard Cruiser | Excellent acceleration |
| Skateboard | Exceptional drifting |
| Roomba | Heavy and resistant to collisions |
| Golden Cheese Mobile | Secret vehicle unlocked by winning every circuit |

### Circuits

1. Underground sewer tunnels
2. Abandoned miniature railway
3. Kitchen pipes and ventilation ducts
4. Rat warehouse
5. Secret UFO laboratory
6. Backyard at night

### Race items

| Item | Effect |
| --- | --- |
| Banana peel | Spins out a racer who drives over it |
| Yarn ball | Slows nearby vehicles |
| Fish boost | Gives a short burst of acceleration |
| Soap bubble | Shields the vehicle |
| Scout whistle | Calls rats onto the track to obstruct the leader |
| Mini UFO | Briefly lifts an opponent off the track |

### Mid-race surprises

**Dog chase.** Halfway through the race, the announcer breaks in.

> “THE DOG IS ON THE TRACK!”

The dog chases the entire field. By the final lap, the player has to outrun the dog while fighting for position.

**Rare UFO encounter.** A UFO lifts sections of the track into the air. Racers must find an alternate route to the next checkpoint.

### Proposed rewards

| Result | Reward |
| --- | --- |
| Podium finish | 750 Zen marks |
| First place | 1,500 Zen marks |
| Win every circuit | Golden Cheese Mobile |
| Milestones to decide | Racing helmet and checkered racing skin |
| Championship victory | Championship cup for the cat’s home |

The original pitch left the payout rules open. A suggested starting point is 1,500 marks total for first, 750 for second or third, and one payout per Zen visit. Decide whether a visit covers one race or a full championship before balancing the amounts.

## Suggested development checklist

### Phase 1 — Make one lap feel good

- [ ] Open a test race from the Minigames menu. Start with the Sardine Express and a short sewer loop with a straight, a hairpin and a ramp.
- [ ] Add acceleration, steering, braking, drift, boost and recovery from getting stuck. Support keyboard, mapped controller buttons and touch prompts.
- [ ] Build a chase camera that shows the next turn. Keep the HUD steady during impacts.
- [ ] Add ordered checkpoints, wrong-way detection, lap timing and a restart option.

**Playtest goal** — A new player can finish three laps without getting lost. An experienced player can beat their own time by drifting and choosing where to spend boost. Reversing over the finish line never awards a lap.

### Phase 2 — Race the rats

- [ ] Add five rivals with different cornering, overtaking and risk-taking habits. Tune Easy and Normal separately.
- [ ] Implement slipstreaming, collisions, destructible obstacles and position tracking across shortcuts.
- [ ] Add the remaining vehicle handling profiles. Keep the Golden Cheese Mobile locked until its progression check is ready.
- [ ] Show position, lap, boost and final results. Offer replay and return to menu.

**Playtest goal** — All six racers can finish, recover from a crash and take different routes without corrupting the standings.

### Phase 3 — Items and live events

- [ ] Introduce Fish Boost and Soap Bubble first, then add the four disruptive items. Test shield interactions and prevent repeated hits from trapping a racer.
- [ ] Add the dog announcement, chase and safe recovery after contact. Warn racers before the dog reaches them.
- [ ] Add the rare UFO event. Open and clearly mark the detour before removing any track segment. Test every AI route and respawn point.
- [ ] Give time trials a fixed layout with no random interventions so lap times remain comparable.

**Playtest goal** — Every event leaves a drivable route. The dog and UFO can change the winner without invalidating a lap or stranding a racer.

### Phase 4 — Championship and Zen integration

- [ ] Build the other five circuits. Choose the championship length, points table and tie-break rule.
- [ ] Save best laps, circuit wins, championship results and unlocks locally. Verify persistence after an offline restart.
- [ ] Add the podium celebration, cosmetic unlocks and home trophy. Track wins by distinct circuit for the Golden Cheese Mobile.
- [ ] Connect the Zen burrow, pause the yard during the race and apply the reward once on return. Test quitting, replaying and losing.
- [ ] Check localized prompts, remapped controls, performance and offline asset loading before release.

**Playtest goal** — Completing a championship produces the correct standings, preserves records and awards each earned unlock once.

## Decisions for the next design session

1. Does a Zen burrow offer one quick race or a full cup?
2. Should drift release trigger boost automatically, or should players store it for a straight?
3. How often should the dog appear, and can the dog and UFO appear in the same race?
4. Which milestones unlock the helmet and skin? Does winning on Easy count toward the golden vehicle?

**First implementation task** — Build the Phase 1 sewer time trial. Use it to tune steering, camera distance and drift timing before building the other five tracks.
