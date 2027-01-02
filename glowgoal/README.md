# Glow Goal

3D neon car soccer. The whole game is in `index.html`; change that file directly, with no build needed.

`three-kit.js` is three.js 0.188.0 (only the parts the game uses) packed into one file so the game works offline. Rebuild it only to upgrade three.js or add one of its extras:

```
npm install three@0.188.0 esbuild
npx esbuild kit.src.js --bundle --minify --legal-comments=inline --format=iife --outfile=three-kit.js
```

Run that in a temporary folder that holds a copy of `kit.src.js`, then copy `three-kit.js` back here.

Good places to start changing things: `COLORS`, `CARS`, `TEAMS`, `ARENAS` and `RIVALS` near the top of the script, and `SHAPE` for the car bodies.
