// Zayn's Arcade offline helper (service worker).
// First visit: saves every game on the device. Online: always loads the newest version (and saves it).
// Offline: plays from the saved copy. When adding a new game, add its folder to GAMES below.
const CACHE = "zayn-arcade-v20";
const GAMES = ["turbo", "party", "glowgoal", "solar", "dino", "nebula", "nebula2", "chess", "times", "spelling", "balloons", "nails", "flying", "wordsearch", "sudoku", "reading", "racing", "year"];
const TURBO_FILES = [
  "turbo/styles.css",
  "turbo/vendor/three-kit.js",
  "turbo/js/main.js",
  "turbo/js/core/config.js",
  "turbo/js/core/audio.js",
  "turbo/js/core/input.js",
  "turbo/js/core/game.js",
  "turbo/js/rendering/pipeline.js",
  "turbo/js/rendering/particles.js",
  "turbo/js/rendering/decals.js",
  "turbo/js/rendering/shaders/roadShader.js",
  "turbo/js/rendering/shaders/waterShader.js",
  "turbo/js/rendering/shaders/foliageShader.js",
  "turbo/js/rendering/shaders/skyShader.js",
  "turbo/js/rendering/shaders/effectsShader.js",
  "turbo/js/physics/spline.js",
  "turbo/js/physics/vehiclePhysics.js",
  "turbo/js/physics/cameraRig.js",
  "turbo/js/garage/carModels.js",
  "turbo/js/garage/garageScene.js",
  "turbo/js/levels/trackData.js",
  "turbo/js/levels/levelBuilder.js",
  "turbo/js/ai/aiController.js",
  "turbo/js/ui/hud.js"
];
const READING_AUDIO_FILES = [
  "reading/audio/welcome.mp3",
  "reading/audio/guide_prompt.mp3",
  "reading/audio/guide_nudge_1.mp3",
  "reading/audio/guide_nudge_2.mp3",
  "reading/audio/guide_nudge_3.mp3",
  "reading/audio/chapter_done.mp3",
  "reading/audio/praise_1.mp3",
  "reading/audio/praise_2.mp3",
  "reading/audio/praise_3.mp3",
  "reading/audio/praise_4.mp3",
  "reading/audio/praise_5.mp3",
  "reading/audio/praise_6.mp3",
  "reading/audio/word_bat.mp3",
  "reading/audio/word_bag.mp3",
  "reading/audio/word_bed.mp3",
  "reading/audio/word_bun.mp3",
  "reading/audio/word_box.mp3",
  "reading/audio/word_cat.mp3",
  "reading/audio/word_cap.mp3",
  "reading/audio/word_can.mp3",
  "reading/audio/word_cup.mp3",
  "reading/audio/word_man.mp3",
  "reading/audio/word_mat.mp3",
  "reading/audio/word_mug.mp3",
  "reading/audio/word_mop.mp3",
  "reading/audio/word_fan.mp3",
  "reading/audio/word_pan.mp3",
  "reading/audio/word_pen.mp3",
  "reading/audio/word_pin.mp3",
  "reading/audio/word_pig.mp3",
  "reading/audio/word_dog.mp3",
  "reading/audio/word_hat.mp3",
  "reading/audio/word_rat.mp3",
  "reading/audio/word_net.mp3",
  "reading/audio/word_jam.mp3",
  "reading/audio/word_hut.mp3",
  "reading/audio/word_van.mp3",
  "reading/audio/word_hen.mp3",
  "reading/audio/word_sun.mp3",
  "reading/audio/word_leg.mp3"
];
const PARTY_FILES = [
  "party/styles.css",
  "party/js/main.js",
  "party/js/config.js",
  "party/js/audio.js",
  "party/js/controls.js",
  "party/js/engine.js",
  "party/js/games/index.js",
  "party/js/games/tanks.js",
  "party/js/games/sumo.js",
  "party/js/games/racers.js",
  "party/js/games/soccer.js",
  "party/js/games/snake.js",
  "party/js/games/bumpers.js",
  "party/js/games/reflex.js",
  "party/js/games/pack_action.js",
  "party/js/games/pack_sports.js",
  "party/js/games/pack_racing.js",
  "party/js/games/pack_party.js",
  "party/js/games/pack_skill.js",
  "party/js/games/pack_tabletop.js"
];
const FILES = ["./", "manifest.webmanifest", "icon-192.png", "icon-512.png", "spelling/words.js", "reading/words.js", "glowgoal/three-kit.js", ...TURBO_FILES, ...READING_AUDIO_FILES, ...PARTY_FILES, ...GAMES.map(g => g + "/")];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(FILES.map(f => c.add(new Request(f, {cache: "reload"})).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("zayn-arcade") && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

function timeout(ms) { return new Promise((_, rej) => setTimeout(() => rej(new Error("slow")), ms)); }

async function fromCache(req) {
  const c = await caches.open(CACHE);
  let hit = await c.match(req, {ignoreSearch: true});
  if (!hit && req.mode === "navigate") {
    const u = new URL(req.url);
    if (u.pathname.endsWith("/index.html")) hit = await c.match(u.pathname.slice(0, -10), {ignoreSearch: true});
    else if (!u.pathname.endsWith("/")) hit = await c.match(u.pathname + "/", {ignoreSearch: true});
    if (!hit) hit = await c.match("./");
  }
  return hit;
}

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.hostname === "gc.zgo.at" || url.hostname.endsWith("goatcounter.com")) return; // play counter: online only

  // Fonts: use the saved copy if there is one
  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    e.respondWith(caches.open(CACHE).then(async c => {
      const hit = await c.match(req);
      const net = fetch(req).then(r => { if (r.ok || r.type === "opaque") c.put(req, r.clone()); return r; });
      return hit || net;
    }).catch(() => new Response("", {status: 503})));
    return;
  }

  if (url.origin !== location.origin) return;

  // Arcade files: newest from the internet (saved for later); saved copy if offline or very slow
  e.respondWith((async () => {
    try {
      // fetch by URL: a page request can't be re-sent with new options, and "no-cache" skips GitHub's 10-minute browser cache
      const r = await Promise.race([fetch(req.url, {cache: "no-cache", credentials: "same-origin"}), timeout(4000)]);
      if (r && r.ok) { const c = await caches.open(CACHE); c.put(req, r.clone()); }
      return r;
    } catch (err) {
      const hit = await fromCache(req);
      if (hit) return hit;
      try { return await fetch(req); } catch (e2) {
        return new Response("<h1 style='font-family:sans-serif;text-align:center;margin-top:30vh'>You're offline 🛰️<br><small>This page wasn't saved yet. Go back to the arcade.</small></h1>", {headers: {"Content-Type": "text/html"}});
      }
    }
  })());
});
