# Zayn's Arcade — Repository Handbook (`AGENTS.md`)

> **Owner:** Fadil Ahmed (`Fadil-88/zayn-games`)
> **Live Site:** https://fadil-88.github.io/zayn-games/ (GitHub Pages, served directly from `main`)
> **Single Source of Truth:** This file is the canonical guide for human contributors and all AI assistants (Antigravity/Gemini, Claude, Codex, Cursor, ChatGPT). `CLAUDE.md` and `GEMINI.md` point here — do not duplicate rules across them.

---

## 1. Overview & Audience

**Zayn's Arcade** is a family-friendly collection of browser games built for **Zayn** (`🦊`), **Zahra** (`🦋`), and family (**Daddy** `🦁`, **Human** `🎮`; **Claude** appears as a friendly buddy/opponent in several games).

- Keep tone joyful, encouraging, and easy for young children to read at a glance.
- Keep all arcade games safe, offline-capable, ad-free, and free of external tracking beyond the existing GoatCounter play counter.

---

## 2. Zero-Build Static Architecture

- **100% static HTML, CSS, and vanilla JavaScript.** No npm, no `package.json`, no bundlers, no frameworks, and no build step.
- **Offline PWA:** [sw.js](sw.js) precaches every game on first visit (`CACHE = "zayn-arcade-v17"` at time of writing) alongside [manifest.webmanifest](manifest.webmanifest).
- **Default game structure:** One self-contained `<folder>/index.html` with inline `<style>`, inline `<script>`, inline SVG artwork, and synthesized Web Audio sound effects.
- **Intentional exceptions:**
  - `spelling/words.js` — separate word-list file so school lists can be swapped without editing `spelling/index.html`.
  - `reading/words.js` (+ `reading/audio/*.mp3`) — separate book sections, custom SVG artwork, and Daddy's 40 voice recordings so new book sections and clips can be added cleanly without editing `reading/index.html`. (Shared directly by `racing/index.html` as well!)
  - `party/js/` — modular native ES modules (no bundler) powering the 40-game Party Arena (`config.js`, `engine.js`, `controls.js`, `audio.js`, `main.js`, plus `games/*.js`).

### Active Games (16 Folders — Preserve Unrelated Games Untouched)

| Folder | Game | Structure |
| --- | --- | --- |
| `party/` | Party Arena (1–4 Players, 40 mini-games) | `index.html` + `styles.css` + ES modules under `party/js/` |
| `solar/` | Zayn's Solar System Builder | Single-file `index.html` |
| `flying/` | Sky Flyers | Single-file `index.html` |
| `dino/` | Dino Chase | Single-file `index.html` |
| `nebula/` | Nebula Raiders | Single-file `index.html` |
| `nebula2/` | Nebula Raiders 2 | Single-file `index.html` |
| `chess/` | Zayn's Chess | Single-file `index.html` |
| `times/` | Times Table Rocket | Single-file `index.html` |
| `spelling/` | Spelling Safari | `index.html` + `words.js` |
| `wordsearch/` | Word Detective | Single-file `index.html` |
| `sudoku/` | Sudoku Quest | Single-file `index.html` |
| `balloons/` | Balloon Pop | Single-file `index.html` |
| `nails/` | Glow Nail Salon | Single-file `index.html` |
| `reading/` | Zahra's Reading Book | `index.html` + `words.js` + `audio/*.mp3` |
| `racing/` | Zahra's Racing Game | Single-file `index.html` (shares `../reading/words.js` & `../reading/audio/*.mp3`) |
| `year/` | Feel the Year (for grown-ups: a year tracker, no sound, own calm look and fonts) | Single-file `index.html` |

---

## 3. Child-Friendly Design & Technical Standards

1. **Big, clear, high-contrast visuals:** Use generous typography (`Baloo 2` Google Font with playful rounded system fallbacks), oversized icons/entities, strong figure-ground contrast, and clean spacing so young kids can read and play effortlessly on both tablets and laptops.
2. **Touch-first + keyboard support:** Minimum `44–54px` tap targets, `viewport-fit=cover` with `env(safe-area-inset-*)` padding, `touch-action` tuned so controls never scroll/zoom accidentally, plus keyboard controls where applicable.
3. **Responsive & collision-free layouts:** Verify **zero horizontal overflow** and **zero HUD/button/canvas overlap** at both desktop/tablet (`1280×800`) and mobile landscape (`844×390`), plus phone portrait if the game is playable in portrait.
4. **Standard `<folder>/index.html` boilerplate:**
   - Mobile PWA meta tags (`viewport`, `apple-mobile-web-app-capable`, `mobile-web-app-capable`, `apple-mobile-web-app-title`, `theme-color`).
   - Inline SVG data-URI favicon.
   - Play counter: `<script data-goatcounter="https://zayngames.goatcounter.com/count" async src="https://gc.zgo.at/count.js"></script>`
   - Clear `← Arcade` / `🏠 Arcade` link (`href="../"`) back to the hub.
5. **Audio & persistence:** Use synthesized Web Audio API sound effects with a visible Mute toggle (no external MP3/WAV files). Store progress/trophies in `localStorage` under a descriptive versioned key and migrate older keys safely when changing schemas.
6. **Accessibility basics:** Semantic `<button>` elements, clear `aria-label` / `aria-pressed` / `role="alert"` attributes, visible `:focus-visible` outlines, and `@media (prefers-reduced-motion: reduce)` support.

---

## 4. Checklist for Adding a New Game (All 5 Places)

Every new game folder name must be **lowercase with no spaces** (e.g., `races/`). Update all 5 places together in the same commit:

1. **Create the game:** Add `<folder>/index.html` (plus extra JS/CSS files only if genuinely modular).
2. **Update root [index.html](index.html):**
   - Add a cabinet card `<a class="game <class>" href="<folder>/">...</a>` with an inline SVG icon and matching pill button rule (`a.game.<class> i { ... }`).
   - Add `"<folder>/"` to the offline-check array inside the bottom `<script>` (`caches.open(k)...Promise.all([...])`).
3. **Update [sw.js](sw.js):**
   - Add `"<folder>"` to the `GAMES` array.
   - If the game has files beyond `index.html`, add them to `FILES` (or a dedicated array like `PARTY_FILES`).
   - **Bump `CACHE`** by 1 (e.g., `"zayn-arcade-v12"` → `"zayn-arcade-v13"`).
4. **Update [README.md](README.md):** Add a row for the new game to the games table.
5. **Update this file (`AGENTS.md`):** Add the new folder to the Active Games table above (and note any non-single-file exception).

---

## 5. Party Arena (`/party/`) Invariants

If editing **Party Arena**, preserve these behaviors:

- **Pure 1-button controls** per player (`PointerEvent` corner pads + desktop keys `Q`/`Space`, `P`/`Enter`, `Z`, `M`) and `Flip Top` 180° opposite-side tablet mode.
- **Profiles, colors, and corner mapping (do not break):**
  - Slot 0 (`P1`, bottom-left, `Q`/`Space`): **Red** (`#ef4444`) — default **Zayn** (`🦊`)
  - Slot 1 (`P2`, bottom-right, `P`/`Enter`): **Green** (`#10b981`) — default **Zahra** (`🦋`) *(deliberately placed bottom-right)*
  - Slot 2 (`P3`, top-left, `Z`): **Gold** (`#f59e0b`) — default **Daddy** (`🦁`, Bot by default)
  - Slot 3 (`P4`, top-right, `M`): **Blue** (`#2563eb`) — default **Human** (`🎮`, Bot by default)
  - Bots use `🤖`, `🛸`, `🦖`, `🐸`.
- **Save compatibility:** Persist trophies and settings under `localStorage` key `zayn-party-v3` while preserving `v2` and `v1` migrations.
- **Teams Mode (Superheroes `🦸` vs Villains `🦹`):** Support any active combination (`2v2`, `1v3`, `3v1`, `2v1`, `1v2`, `1v1`), `Split Teams`, `Swap Sides`, and the `role="alert"` empty-team launch guard.
- **In-game rendering & fairness:** Render `displayName` + `avatar` (not `P1`/`P2`), keep corner pads clear of `.canvas-frame` / score pills on both `1280×800` and `844×390`, and guarantee every mini-game finishes within its time limit even if a player is idle.
- **Offline cache:** Keep `PARTY_FILES` in `sw.js` synced 1:1 with all `.css` and `.js` files under `party/`.

---

## 6. Git Cleanliness & Maintenance House Rules

1. **Scope tightly:** Change only the files needed for the requested task. Never refactor or alter unrelated games in passing.
2. **Readable commit history:** Make one logical change per commit with a clear, plain-English message (e.g., `Add Rocket Math: ...`, `Party Arena: ...`, `Solar System Builder: ...`). Avoid vague messages like `"update"` or `"fix stuff"`.
3. **Keep git clutter-free:** Never commit OS junk (`.DS_Store`, `Thumbs.db`), editor swaps, `node_modules/`, `.venv/`, temporary logs/screenshots, backup copies, build artifacts, or stray debug `console.log` calls (`.gitignore` enforces baseline hygiene).
4. **Self-documenting code:** Open each game's `<style>` or `<script>` with a short 2–3 line comment explaining its layout and game loop (matching existing games). Delete dead/commented-out code instead of leaving it behind.
5. **Verify before committing:**
   - Run `node --check sw.js` and `node --check` on every added or edited `.js` file.
   - Verify every file path listed in `sw.js` exists on disk.
   - Run a local static server and visually test in a browser at **`1280×800`** and **`844×390`** (plus portrait if applicable): confirm **zero console errors**, **zero uncaught page errors**, **zero horizontal overflow**, and **clean HUD/button clearance**.
   - Inspect `git status --short` and `git diff --stat` before staging.
6. **Service Worker cache rule:** Bump `CACHE` in `sw.js` for every user-visible game or hub change so phones/tablets pull the update immediately. Docs-only commits (`AGENTS.md`, `README.md`, `CLAUDE.md`, `GEMINI.md`, `.gitignore`) do **not** require a `CACHE` bump.
7. **Commit & push discipline:** Because `main` deploys live to GitHub Pages, **do not commit or push until Fadil confirms** (unless explicitly asked to commit and push in the request).
8. **Keep docs accurate in the same commit:** Whenever a game is added, renamed, or removed — or an arcade convention changes — update `README.md` and `AGENTS.md` in the same commit so every human and future AI starts with accurate context.
