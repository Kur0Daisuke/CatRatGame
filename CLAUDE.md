# House rules for GatoRato

## Minigames
- **Open with a film.** Every minigame starts with a short film in the same style: the cinema bars below, a line of text in the shared `.heist-subtitle`, a moving camera with hard cuts between shots, and a Skip button (`.heist-skip`). Add `heist-film` to the body while it runs and hide the HUD and touch controls. Do not tell the intro in speech bubbles.
- A film sets the mood first and explains the controls or the trick of the game second. Keep it under about 40 seconds. It plays once per page visit, and endings may use the same style. `src/game/casinoFilm.js` is the shortest example; `xenoFilm.js` and `heistDirector.js` are the others.
- **Cinema bars.** Every cutscene in the game runs between a black bar at the top and one at the bottom, never at the sides. The Skip button stands in the top bar and the subtitles in the bottom bar. The bars shrink back to the full screen when it ends. `src/ui/filmFrame.js` does this for the shared camera while `heist-film` is on the body or the phase is `cutscene`. Do not draw bars of your own.
- **One interface.** Reuse the wood signs, `.heist-card` cards, `is-go` / `is-plain` / `is-quit` buttons, cream speech bubbles and the small HUD board. Hints are subtle and characters say little.
- **Give the player time to read.** Anything another character does gets its own beat and is written on screen. A round ends with a clear result, a button for the next round and a button to leave.
- Where the player bets or pays, let them type any amount. Ask once more before half of what they own is at stake.
- **No freeze at the door.** Register a new room in `backyard.js` (`rooms` of the room loader) and call `await backyard.load(name)` before starting it.
- Every minigame works with keyboard, mouse, touch and gamepad.

## Text
- All text shown in the game exists in English, Japanese and Burmese (`src/i18n/en.js`, `ja.js`, `my.js`), with the same keys in each.

## Code
- Rules that need no scene live in their own file and are tested in `test/rules.test.js`. Run `npm test` before finishing.
