# Zayn's Arcade

Browser games made by Zayn and Claude. Play them at **https://fadil-88.github.io/zayn-games/**

| Game | Link | For |
| --- | --- | --- |
| Turbo Horizon | [/turbo/](https://fadil-88.github.io/zayn-games/turbo/) | Mobile-first 3D arcade car racing against 5 AI rivals: interactive 3D garage with 4 sculpted car classes (Street Tuner, Muscle Car, Off-Road Rally, Hypercar), 5 worlds (Neon City, Red Rock Canyons, Deep Space, Tropical Beach &amp; Alpine Mountain Pass), HDR shaders, drifting mini-turbos, High/Medium/Low graphics |
| Party Arena (1–4 Players) | [/party/](https://fadil-88.github.io/zayn-games/party/) | 40 pure 1-button party mini-games across Action, Sports, Racing, Party & Skill categories (Tanks, Sumo, Golf, Pinball, Gravity Run, Knife Throw, Racers, Soccer & more) with big kid-friendly visuals, Zayn, Zahra, Daddy & Human profiles, AI bots, Cup Tournaments & Superheroes vs Villains Teams Mode (`2v2` or any combo) |
| Glow Goal | [/glowgoal/](https://fadil-88.github.io/zayn-games/glowgoal/) | 3D neon car soccer against the Robo Rexes: 4 cars (including a pink and purple Princess car with a crown), 3 arenas, 4 levels from Practice to Hard, High and Low graphics |
| Zayn's Solar System Builder | [/solar/](https://fadil-88.github.io/zayn-games/solar/) | Space sandbox & mini-games: spinning 3D lit planets & stars, flyable rocket with upgrades & Stardust, 2D Surface Rover, Slingshot Gravity Golf (8 holes), Asteroid Defense, supernovae, Life Zones, Space Book, wormholes & 20 missions |
| Dino Chase | [/dino/](https://fadil-88.github.io/zayn-games/dino/) | First-person dino adventure, 8 worlds and two bosses |
| Nebula Raiders | [/nebula/](https://fadil-88.github.io/zayn-games/nebula/) | Classic-style arcade space shooter |
| Nebula Raiders 2 | [/nebula2/](https://fadil-88.github.io/zayn-games/nebula2/) | The sequel: drag to fly, auto-fire, power-ups, shields and a boss every 5th wave |
| Zayn's Chess | [/chess/](https://fadil-88.github.io/zayn-games/chess/) | Play Claude, or learn the Halloween Gambit |
| Times Table Rocket | [/times/](https://fadil-88.github.io/zayn-games/times/) | Learn the 1 to 12 times tables with spaced repetition |
| Spelling Safari | [/spelling/](https://fadil-88.github.io/zayn-games/spelling/) | Zayn's 103 spelling words: unscramble, fill the gaps, spot the mistake, with spaced repetition |
| Word Detective | [/wordsearch/](https://fadil-88.github.io/zayn-games/wordsearch/) | Word search with 6 themes plus both spelling lists; easy, medium and hard grids, hints, stars and best times |
| Sudoku Quest | [/sudoku/](https://fadil-88.github.io/zayn-games/sudoku/) | Sudoku from 4×4 to 9×9 in 5 levels, with numbers or pictures, hints that explain the thinking, notes, stars and best times |
| Sky Flyers | [/flying/](https://fadil-88.github.io/zayn-games/flying/) | Flying game with two pilots: letters, numbers, shapes and words for Zahra; a jet shooter with 5 courses, bosses, jets and upgrades for Zayn |
| Balloon Pop | [/balloons/](https://fadil-88.github.io/zayn-games/balloons/) | Tap-to-pop balloons for little ones |
| Glow Nail Salon | [/nails/](https://fadil-88.github.io/zayn-games/nails/) | Letter-sound polish picker, gem counting, and nail decorating for little ones |
| Zahra's Reading Book | [/reading/](https://fadil-88.github.io/zayn-games/reading/) | Picture-to-word reading game from Zahra's book (Pages 5 &amp; 6): 3 similarity levels (easy to tricky), 2–5 choices, optional phonics hyphens, gentle no-fail encouragement, unicorn/dragon/seahorse stickers, and custom voice-recording slots |
| Zahra's Racing Game | [/racing/](https://fadil-88.github.io/zayn-games/racing/) | Head-to-head rainbow racing game for Zahra against 6 fun rivals (Pip, Coral, Sparkle, Claude, Zayn &amp; Daddy) with glittery First-Try Turbo Boosts, Crown Trophy Shelf, smart-paced live track, shared book words &amp; Daddy's 40 voice clips |
| Feel the Year | [/year/](https://fadil-88.github.io/zayn-games/year/) | For grown-ups: see the quarters, months, weeks, days and hours left in the year, with one tap a day for a focused sprint; three looks (Fuse, Level, Rings) |

Most games are a single self-contained `index.html` in their own folder, served by GitHub Pages from the `main` branch. Exceptions: Spelling Safari keeps its word list in `spelling/words.js` so a new school list can be swapped in without touching the game, Zahra's Reading Book keeps its extensible book sections, SVGs, and voice manifest in `reading/words.js`, and Party Arena uses modular ES modules under `party/js/` (shared engine, controls, audio, standalone flagship games, and category packs `pack_*.js`) with no build step.

## Offline play

`sw.js` (a service worker) saves every game (including all Party Arena modules listed in `PARTY_FILES`) on the device the first time the arcade is opened online; after that the arcade works with no internet. When online it always loads the newest version from GitHub and saves it. The home page footer shows "✅ Saved on this device" once everything is stored. **When adding a new game, add its folder name to `GAMES` in `sw.js`** (and to the list in the home page's offline check) so it's saved for offline play too. `manifest.webmanifest` lets the arcade be added to a phone or tablet home screen as an app.

## Maintainers & AI Assistants

See **[AGENTS.md](AGENTS.md)** for the full architecture overview, kid-friendly design standards, the graphics quality bar, 5-place checklist for adding a new game, Party Arena invariants, and git cleanliness house rules. (`CLAUDE.md` and `GEMINI.md` point directly to `AGENTS.md`.)
