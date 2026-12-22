# Ping Panic!

An arcade game about the document you meant to finish before you opened the group chat. Built for [Larpathon](https://larpathon1.devpost.com/) on December 22, 2026.

## Play

**[Play Ping Panic](https://ping-panic.netlify.app/)** · [Today’s challenge](https://ping-panic.netlify.app/#daily) · [Overtime](https://ping-panic.netlify.app/#overtime)

[Download the game](https://github.com/netxspider/LARPATHON/archive/refs/heads/main.zip), unzip it and open `public/index.html` in a modern browser. All artwork, sounds and game logic work offline. No sign-in or build required.

| Mode | Goal | Twist |
| --- | --- | --- |
| Classic | Submit before midnight across 15 levels | Explore three worlds and defeat a boss every fifth level. |
| Daily | Collect 15 pages in 30 seconds | One heart. Everyone gets the same sequence of page locations until midnight in India. |
| Overtime | Keep going for as long as possible | Each page adds one second, up to 18 seconds on the clock. |

### Classic campaign

Select **Classic → Play** to open the [level map](https://ping-panic.netlify.app/#map). Follow the route from Sunset District through Moonlit Pines to Starfall Summit. Inspect a stop to see its goal, time limit and speed star target. Clear a level to unlock the next. Each level has three stars for finishing, beating the time target and keeping all three hearts. Replays let you earn missing stars. Your browser remembers unlocks, best scores and fastest times.

| Level | Goal | New mechanic |
| --- | --- | --- |
| 1 · First draft | 5 pages in 35s | Move onto the gold pages. Dodge the pink alerts. |
| 2 · Loose sheets | 6 pages in 34s | Catch wandering pages as they bounce off the edges. |
| 3 · Group project | 8 pages in 34s | Slip through the mint gap in each wall of messages. |
| 4 · Deep work | 7 pages in 31s | Stay on each page for half a second to fill its ring. |
| 5 · **King Spam** | 10 pages in 36s | Break the crown with gold pages. Dodge its volleys and chat walls. |
| 6 · Paper trail | 9 pages in 34s | Collect pages in number order. The next one glows gold. |
| 7 · Pop quiz | 9 pages in 31s | Move out of the red circles before they burst. |
| 8 · Borrowed time | 10 pages in 12s | Beat the short clock. Each blue page adds four seconds. |
| 9 · Crossfire | 10 pages in 35s | Catch drifting pages while paired alerts close in from both sides. |
| 10 · **Night Owl** | 12 pages in 40s | The owl marks your trail for blasts. Avoid backtracking when its eyes flash. |
| 11 · Signal relay | 6 pages in 42s | Touch gold, then mint within three seconds. Each linked pair scores one page. |
| 12 · Side channels | 11 pages in 37s | Chat walls now sweep from all four sides. Look for the mint gaps. |
| 13 · Still point | 8 pages in 36s | Fill each focus ring between blasts. Use Do Not Disturb to make space. |
| 14 · Final edits | 12 pages in 42s | Chase numbered pages in order while they drift through chat walls. |
| 15 · **The Feed** | 15 pages in 45s | Break 15 shields. Dodge the Feed’s predictions, trail blasts and triple shots. |

### Controls and challenges

Move onto gold pages to collect them. A ring shows how soon a new page will turn gold. In Daily and Overtime a new wave begins every five pages. Find the green gap in a group chat or dodge autoplay alerts that approach the same target from opposite edges. Use **How to play** to see the three stars available in each mode. **Copy challenge** copies your result and a mode link. Daily links always open the current day’s route.

### Race your ghost

Play Daily and collect at least one page. On retry, the purple ghost replays your best local run. The winner takes more pages, with time to the last page as the tiebreaker. The counter below the board shows your opponent’s page count and how far ahead or behind you are.

**Copy race link with page times** packs your page times into a URL fragment. A friend who opens it before midnight IST can race your pace on the same route. After midnight the link opens the new Daily without the expired rival. These are friendly challenges, with no server-side verification.

| Action | Controls |
| --- | --- |
| Move | Mouse, arrows, WASD or drag on the board |
| Silence notifications | Press Space or tap Do Not Disturb when full |
| Pause | Esc, P or the pause button |
| Toggle sound | M or the sound button |

Before the AI has enough examples, pings aim at your current position. Watch the dotted pink line and change direction when the AI starts to anticipate your route.

## Two sentences for Devpost

When I sit down to finish an assignment, one group chat alert can pull me away long enough to miss my deadline. In Ping Panic, I dodge chat walls, hold my focus on each page and face three bosses that learn how I move, timing bursts of Do Not Disturb to submit before midnight.

## How it works

A page is worth 100 points. Pick up the next one within 2.4 seconds to raise the multiplier, up to 5×. A hit breaks the streak. Finishing adds 20 points per remaining second rounded up and 100 per remaining heart.

Do Not Disturb starts at 70% in First draft and 40% elsewhere. Each page adds 15 percentage points outside quiet time. A near miss earns 50 points and adds 25 percentage points. Spend a full meter to clear every pending alert for 30 points each and prevent new ones for three seconds (1.6 in Overtime). Wait for a crowd to score more, or clear early to protect a streak.

### Technical summary

Plain JavaScript runs a fixed 120 Hz simulation. Canvas 2D draws sprites, warning lines and effects. HTML and CSS handle the responsive menus, and Web Audio generates the sound effects. No remote inference, account or API key is needed.

The opponent trains a **weighted five-nearest-neighbors regression model** in the browser during each run. Roughly every 140 milliseconds it records normalized cursor position, velocity and the offset to the nearest page. After 1.1 seconds it pairs that observation with the actual displacement. Once it has five examples, each aimed attack uses the five most similar states among the last 180 examples to forecast a target. Closer matches have more weight. An alert follows a straight line after its warning, so a last-second turn can fool it.

The recap plots the last completed forecast. The dashed pink line ends at the predicted location and the mint line ends at the actual location. The “Fooled AI” counter counts forecasts that missed by at least 90 game units at the 1.1-second mark. This measures prediction error independently of when an alert crosses the target. Classic keeps the last 100 normalized examples from cleared non-boss levels in this browser. Each level after First draft loads them at the new board size. Each boss shows how many of its five matches came from earlier levels. Daily and Overtime start fresh on each attempt.

The device stores best scores, stars, sound preference and one Daily ghost in local storage. The ghost records only in-game coordinates at 20 Hz, stays on this device and is replaced by the next personal best. Race links exclude cursor coordinates. The notifications are fictional and the game never reads or silences your phone.

The mouse uses a native pixel-art cursor. Pointer samples move the player immediately, checking collisions along the path in increments of at most eight game units. The AI smooths its estimate of velocity separately. Keyboard movement stays speed-limited.

## Run and test

To serve the game locally, run `python3 -m http.server 8080 --directory public` and open [localhost:8080](http://localhost:8080). Run `node --test` with a current Node.js version. The tests cover player movement, scoring, damage, the deadline, near misses, quiet windows, warning geometry and learning from opposite movement histories. They also cover fast swipes, the daily reset, Overtime, wave patterns and the prediction recap. Campaign tests play through all 15 levels, check saved progress and older save migration, verify the bosses and exercise drifting pages, hazards, relays and timed pickups.

For Netlify, use the repository root and the committed `netlify.toml`. The publish directory is `public` and the build command is empty. For a manual release, upload just the contents of `public` to the target site.

## Credits

Built with coding assistance from OpenAI Codex. The title illustration was generated with OpenAI image generation for this game. The pixel lettering, sprites and icons are drawn in code or SVG. DM Sans is bundled under the [SIL Open Font License](public/OFL.txt).
