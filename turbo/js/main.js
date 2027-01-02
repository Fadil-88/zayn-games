// Entry point for Turbo Horizon: boots persistence, audio, input, HUD, and 3D game engine.

import { loadSave } from './core/config.js';
import { SoundEngine } from './core/audio.js';
import { InputManager } from './core/input.js';
import { HUDController } from './ui/hud.js';
import { TurboGame } from './core/game.js';

const canvas = document.getElementById('view');
const save = loadSave();
const audio = new SoundEngine(save.mute);

let game = null;
const input = new InputManager(save, () => {
  if (game && (game.mode === 'racing' || game.mode === 'countdown')) {
    game.setPaused(!game.paused);
  }
});

const ui = new HUDController(save, audio, input);

try {
  game = new TurboGame(canvas, save, input, audio, ui);
  ui.attachGame(game);
  game.startLoop();

  // Expose lightweight debug/verification handle (zero overhead)
  window.turboHorizon = {
    get state() {
      return {
        mode: game.mode,
        paused: game.paused,
        quality: save.quality,
        track: save.trackId,
        car: save.carId,
        paint: save.paintId,
        player: game.player
          ? {
              x: game.player.x,
              y: game.player.y,
              z: game.player.z,
              speed: game.player.speed,
              lap: game.player.lap,
              rank: game.player.rank,
              nitro: game.player.nitro,
              drifting: game.player.drifting,
            }
          : null,
        rivalsCount: Math.max(0, game.vehicles.length - 1),
      };
    },
    selectCar(id) {
      save.carId = id;
      game.refreshGarageCar();
      ui._renderCarDetails();
    },
    selectTrack(id) {
      save.trackId = id;
      ui._renderTrackCards();
    },
    setQuality(q) {
      game.setQuality(q, true);
      ui.syncSettingsUI();
    },
    startRace() {
      game.startRace();
    },
    skipCountdown() {
      if (game.mode === 'countdown') {
        game.countdown = 0;
        game.mode = 'racing';
      }
    },
    enterGarage() {
      game.enterGarage();
    },
  };
} catch (err) {
  console.error('Turbo Horizon WebGL init failed:', err);
  document.getElementById('garage').hidden = true;
  document.getElementById('webglError').hidden = false;
}
