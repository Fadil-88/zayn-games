// Responsive mobile-first Garage & Race HUD controller.
// Renders 4 car class cards with live stat bars, 6 paint swatches, 5 track cards with stars/best times,
// live race telemetry (speedometer, rank, lap, drift bar, nitro SVG ring, 2D mini-map), and native <dialog> modals.

import {
  CAR_CLASSES,
  PAINTS,
  TRACKS,
  DIFFICULTIES,
  getCarClass,
  getPaint,
  writeSave,
} from '../core/config.js';

const ORDINAL = ['', '1ST', '2ND', '3RD', '4TH', '5TH', '6TH'];

export function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const t = Math.floor((sec * 10) % 10);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${t}`;
}

export class HUDController {
  constructor(save, audio, input) {
    this.save = save;
    this.audio = audio;
    this.input = input;
    this.game = null;
    this.bannerTimeout = null;
    this.miniMapBounds = null;
    this.miniMapPath = [];

    this.$ = (id) => document.getElementById(id);
    this._cacheElements();
  }

  attachGame(game) {
    this.game = game;
    this._buildGarageDOM();
    this._bindEvents();
    this.syncSettingsUI();
  }

  _cacheElements() {
    this.elGarage = this.$('garage');
    this.elHud = this.$('hud');
    this.elCarGrid = this.$('carGrid');
    this.elPaintRow = this.$('paintRow');
    this.elTrackList = this.$('trackList');
    this.elStatBars = this.$('statBars');
    this.elCarTitle = this.$('carTitle');
    this.elCarTagline = this.$('carTagline');
    this.elWinsBadge = this.$('winsBadge');

    this.elRank = this.$('hudRank');
    this.elLap = this.$('hudLap');
    this.elTimer = this.$('hudTimer');
    this.elSpeed = this.$('hudSpeed');
    this.elBanner = this.$('hudBanner');
    this.elWrongWay = this.$('wrongWay');
    this.elNitroArc = this.$('nitroArc');
    this.elDriftFill = this.$('driftFill');
    this.elDriftWrap = this.$('driftWrap');
    this.elMiniMap = this.$('miniMap');
    this.mmCtx = this.elMiniMap.getContext('2d');

    this.elSteerButtons = this.$('steerButtons');
    this.elJoyZone = this.$('joyZone');
    this.elTiltIndicator = this.$('tiltIndicator');
    this.elTiltPip = this.$('tiltPip');
    this.elBtnGas = this.$('btnGas');
    this.elKeysHint = this.$('keysHint');

    this.dlgPause = this.$('pauseDialog');
    this.dlgResults = this.$('resultsDialog');
  }

  _buildGarageDOM() {
    // 4 Car Class selector buttons
    this.elCarGrid.innerHTML = CAR_CLASSES.map(
      (c) => `
      <button type="button" class="car-pill" data-car="${c.id}" aria-pressed="${this.save.carId === c.id}">
        <span class="car-cat">${c.category}</span>
        <strong>${c.name}</strong>
      </button>`
    ).join('');

    // 6 Clearcoat Paint swatches
    this.elPaintRow.innerHTML = PAINTS.map(
      (p) => `
      <button type="button" class="swatch" data-paint="${p.id}" aria-label="${p.name}" aria-pressed="${this.save.paintId === p.id}">
        <span style="--sw:${p.hex}"></span>
      </button>`
    ).join('');

    this._renderTrackCards();
    this._renderCarDetails();
  }

  _renderTrackCards() {
    this.elTrackList.innerHTML = TRACKS.map((t) => {
      const stars = this.save.stars[t.id] || 0;
      const starStr = '★'.repeat(stars) + '☆'.repeat(3 - stars);
      const best = this.save.bestTimes[t.id] ? formatTime(this.save.bestTimes[t.id]) : 'New';
      return `
        <button type="button" class="track-card" data-track="${t.id}" aria-pressed="${this.save.trackId === t.id}" style="--t-accent:${t.accent}">
          <span class="t-top">
            <strong>${t.name}</strong>
            <span class="t-stars" aria-label="${stars} of 3 stars">${starStr}</span>
          </span>
          <span class="t-sub">${t.badge} · ${best}</span>
        </button>`;
    }).join('');
  }

  _renderCarDetails() {
    const car = getCarClass(this.save.carId);
    const paint = getPaint(this.save.paintId);
    document.documentElement.style.setProperty('--accent', paint.hex);
    this.elCarTitle.textContent = `${car.name} — ${car.category}`;
    this.elCarTagline.textContent = car.tagline;

    const rows = [
      ['Top Speed', car.stats.topSpeed],
      ['Accel', car.stats.acceleration],
      ['Drift', car.stats.drift],
      ['Handling', car.stats.handling],
    ];
    this.elStatBars.innerHTML = rows
      .map(
        ([label, val]) => `
        <div class="stat-row">
          <span>${label}</span>
          <div class="stat-track"><div class="stat-fill" style="width:${val}%"></div></div>
          <b>${val}</b>
        </div>`
      )
      .join('');

    this.elWinsBadge.textContent = this.save.wins > 0 ? `🏆 ${this.save.wins}` : 'Drag car to spin';
  }

  _bindEvents() {
    // Car selection
    this.elCarGrid.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-car]');
      if (!btn) return;
      this.audio.wake();
      this.audio.playClick();
      this.save.carId = btn.dataset.car;
      writeSave(this.save);
      this.elCarGrid.querySelectorAll('[data-car]').forEach((b) => b.setAttribute('aria-pressed', b === btn));
      this._renderCarDetails();
      this.game.refreshGarageCar();
    });

    // Paint selection
    this.elPaintRow.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-paint]');
      if (!btn) return;
      this.audio.wake();
      this.audio.playClick();
      this.save.paintId = btn.dataset.paint;
      writeSave(this.save);
      this.elPaintRow.querySelectorAll('[data-paint]').forEach((b) => b.setAttribute('aria-pressed', b === btn));
      this._renderCarDetails();
      this.game.refreshGarageCar();
    });

    // Track selection
    this.elTrackList.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-track]');
      if (!btn) return;
      this.audio.wake();
      this.audio.playClick();
      this.save.trackId = btn.dataset.track;
      writeSave(this.save);
      this.elTrackList.querySelectorAll('[data-track]').forEach((b) => b.setAttribute('aria-pressed', b === btn));
    });

    // Difficulty buttons
    document.querySelectorAll('[data-diff]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio.wake();
        this.audio.playClick();
        this.save.difficulty = btn.dataset.diff;
        writeSave(this.save);
        this.syncSettingsUI();
      });
    });

    // Quality preset cycle (Garage & Pause)
    const cycleQuality = () => {
      this.audio.wake();
      this.audio.playClick();
      const order = ['High', 'Medium', 'Low'];
      const next = order[(order.indexOf(this.save.quality) + 1) % order.length];
      this.game.setQuality(next, true);
      this.syncSettingsUI();
    };
    this.$('btnQuality').addEventListener('click', cycleQuality);
    this.$('btnPauseQuality').addEventListener('click', cycleQuality);

    // Control mode cycle (Buttons / Joystick / Tilt)
    const cycleControl = async () => {
      this.audio.wake();
      this.audio.playClick();
      const order = ['buttons', 'joystick', 'tilt'];
      let next = order[(order.indexOf(this.save.controlMode) + 1) % order.length];
      if (next === 'tilt') {
        const ok = await this.input.enableTilt();
        if (!ok) next = 'buttons';
      }
      this.save.controlMode = next;
      writeSave(this.save);
      this.syncSettingsUI();
    };
    this.$('btnControlMode').addEventListener('click', cycleControl);
    this.$('btnPauseControl').addEventListener('click', cycleControl);

    // Auto-Accelerate toggle
    const toggleAutoGas = () => {
      this.audio.wake();
      this.audio.playClick();
      this.save.autoAccel = !this.save.autoAccel;
      writeSave(this.save);
      this.syncSettingsUI();
    };
    this.$('btnAutoGas').addEventListener('click', toggleAutoGas);
    this.$('btnPauseAutoGas').addEventListener('click', toggleAutoGas);

    // Sound mute toggle
    this.$('btnMute').addEventListener('click', () => {
      this.audio.wake();
      this.save.mute = !this.save.mute;
      this.audio.setMuted(this.save.mute);
      writeSave(this.save);
      this.syncSettingsUI();
    });

    // Full screen toggle (stays hidden where the browser does not support Fullscreen API)
    const btnFull = this.$('btnFull');
    const fullIcon = this.$('fullIcon');
    const docEl = document.documentElement;
    const reqFull = docEl.requestFullscreen || docEl.webkitRequestFullscreen;
    const exitFull = document.exitFullscreen || document.webkitExitFullscreen;
    const isFull = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
    if (btnFull && reqFull && (document.fullscreenEnabled || document.webkitFullscreenEnabled)) {
      btnFull.hidden = false;
      btnFull.addEventListener('click', (e) => {
        this.audio.wake();
        this.audio.playClick();
        e.currentTarget.blur();
        try {
          const res = isFull()
            ? exitFull.call(document)
            : (reqFull === docEl.requestFullscreen ? reqFull.call(docEl, { navigationUI: 'hide' }) : reqFull.call(docEl));
          if (res && typeof res.catch === 'function') res.catch(() => {});
        } catch {}
      });
      const syncFullUI = () => {
        const active = isFull();
        btnFull.setAttribute('aria-pressed', String(active));
        btnFull.setAttribute('aria-label', active ? 'Exit full screen' : 'Full screen');
        if (fullIcon) {
          fullIcon.setAttribute(
            'd',
            active
              ? 'M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5'
              : 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5'
          );
        }
        this.game?.onResize();
      };
      document.addEventListener('fullscreenchange', syncFullUI);
      document.addEventListener('webkitfullscreenchange', syncFullUI);
    }

    // Primary RACE button
    this.$('btnRace').addEventListener('click', (e) => {
      e.currentTarget.blur();
      this.game.startRace();
    });

    // Pause controls
    this.$('btnPause').addEventListener('click', () => this.game.setPaused(true));
    this.$('btnResume').addEventListener('click', () => this.game.setPaused(false));
    this.$('btnRestart').addEventListener('click', () => {
      this.dlgPause.close();
      this.game.startRace();
    });
    this.$('btnQuitGarage').addEventListener('click', () => {
      this.dlgPause.close();
      this.game.enterGarage();
    });
    this.dlgPause.addEventListener('cancel', (e) => {
      e.preventDefault();
      this.game.setPaused(false);
    });

    // Results dialog controls
    this.$('btnRaceAgain').addEventListener('click', () => {
      this.dlgResults.close();
      this.game.startRace();
    });
    this.$('btnNextTrack').addEventListener('click', () => {
      const idx = TRACKS.findIndex((t) => t.id === this.save.trackId);
      this.save.trackId = TRACKS[(idx + 1) % TRACKS.length].id;
      writeSave(this.save);
      this.dlgResults.close();
      this.game.startRace();
    });
    this.$('btnResultsGarage').addEventListener('click', () => {
      this.dlgResults.close();
      this.game.enterGarage();
    });
    this.dlgResults.addEventListener('cancel', (e) => {
      e.preventDefault();
      this.dlgResults.close();
      this.game.enterGarage();
    });

    // Bind touch gameplay buttons
    this.input.bindTouchElements({
      btnLeft: this.$('btnLeft'),
      btnRight: this.$('btnRight'),
      btnGas: this.$('btnGas'),
      btnDrift: this.$('btnDrift'),
      btnNitro: this.$('btnNitro'),
      joyZone: this.$('joyZone'),
      joyRing: this.$('joyRing'),
      joyNub: this.$('joyNub'),
    });
  }

  syncSettingsUI() {
    const modeLabel = { buttons: 'Buttons', joystick: 'Joystick', tilt: 'Tilt' }[this.save.controlMode];
    const autoLabel = this.save.autoAccel ? 'Auto-Gas: ON' : 'Auto-Gas: OFF';

    this.$('btnQuality').textContent = `GFX: ${this.save.quality}`;
    this.$('btnPauseQuality').textContent = `Graphics: ${this.save.quality}`;
    this.$('btnControlMode').textContent = `Steer: ${modeLabel}`;
    this.$('btnPauseControl').textContent = `Steering: ${modeLabel}`;
    this.$('btnAutoGas').textContent = autoLabel;
    this.$('btnPauseAutoGas').textContent = autoLabel;

    document.querySelectorAll('[data-diff]').forEach((b) => {
      b.setAttribute('aria-pressed', b.dataset.diff === this.save.difficulty);
    });

    this.$('btnMute').setAttribute('aria-pressed', String(!this.save.mute));
    const waves = this.$('muteWaves');
    if (waves) {
      waves.setAttribute('d', this.save.mute ? 'M17 9l5 6M22 9l-5 6' : 'M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12');
    }

    // Update active race touch layout visibility
    this.elSteerButtons.hidden = this.save.controlMode !== 'buttons';
    this.elJoyZone.hidden = this.save.controlMode !== 'joystick';
    this.elTiltIndicator.hidden = this.save.controlMode !== 'tilt';
    this.elBtnGas.hidden = this.save.autoAccel;
  }

  showGarage() {
    if (this.dlgPause.open) this.dlgPause.close();
    if (this.dlgResults.open) this.dlgResults.close();
    this.elGarage.hidden = false;
    this.elHud.hidden = true;
    this.$('btnHome').hidden = false;
    this.$('btnQuality').hidden = false;
    this.$('btnPause').hidden = true;
    this._renderTrackCards();
    this._renderCarDetails();
    this.syncSettingsUI();
  }

  showRaceHUD(trackSpec, spline) {
    if (this.dlgPause.open) this.dlgPause.close();
    if (this.dlgResults.open) this.dlgResults.close();
    this.elGarage.hidden = true;
    this.elHud.hidden = false;
    this.$('btnHome').hidden = true;
    this.$('btnQuality').hidden = true;
    this.$('btnPause').hidden = false;
    this.elWrongWay.hidden = true;
    this.syncSettingsUI();
    this._prepareMiniMap(spline);
  }

  setPaused(paused) {
    if (paused) {
      if (!this.dlgPause.open) this.dlgPause.showModal();
    } else if (this.dlgPause.open) {
      this.dlgPause.close();
    }
  }

  showBanner(text, color = '#ffffff', durationSec = 0.85) {
    if (this.bannerTimeout) clearTimeout(this.bannerTimeout);
    this.elBanner.textContent = text;
    this.elBanner.style.color = color;
    this.elBanner.hidden = false;
    this.elBanner.classList.remove('pop');
    void this.elBanner.offsetWidth;
    this.elBanner.classList.add('pop');
    this.bannerTimeout = setTimeout(() => {
      this.elBanner.hidden = true;
    }, durationSec * 1000);
  }

  showResults({ rank, stars, raceTime, isNewBest, results, trackSpec }) {
    const titles = ['', '🏆 1ST PLACE!', '🥈 2ND PLACE!', '🥉 3RD PLACE!', '4TH PLACE', '5TH PLACE', '6TH PLACE'];
    this.$('resTitle').textContent = titles[rank] || 'FINISHED!';
    this.$('resStars').textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
    this.$('resSub').textContent = `${trackSpec.name} · ${formatTime(raceTime)}${isNewBest ? ' · NEW BEST!' : ''}`;

    this.$('resTable').innerHTML = results
      .map(
        (r) => `
        <tr class="${r.isPlayer ? 'me-row' : ''}">
          <td>${ORDINAL[r.rank]}</td>
          <td><span class="dot" style="background:${r.paintHex}"></span>${r.emoji} ${r.name}</td>
          <td>${formatTime(r.time)}</td>
        </tr>`
      )
      .join('');

    this.$('btnPause').hidden = true;
    if (!this.dlgResults.open) this.dlgResults.showModal();
  }

  _prepareMiniMap(spline) {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    const pts = [];
    for (let i = 0; i < spline.samplesCount; i += 6) {
      const p = spline.samples[i].pos;
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.z < minZ) minZ = p.z;
      if (p.z > maxZ) maxZ = p.z;
      pts.push({ x: p.x, z: p.z });
    }
    const pad = 28;
    const span = Math.max(maxX - minX + pad * 2, maxZ - minZ + pad * 2, 1);
    const cx = (minX + maxX) * 0.5;
    const cz = (minZ + maxZ) * 0.5;
    this.miniMapBounds = { cx, cz, span };
    this.miniMapPath = pts;
  }

  updateRaceHUD(player, vehicles, raceTime, trackSpec) {
    this.elRank.textContent = `${ORDINAL[player.rank] || '1ST'}`;
    this.elLap.textContent = `LAP ${Math.min(player.lap, trackSpec.laps)}/${trackSpec.laps}`;
    this.elTimer.textContent = formatTime(raceTime);

    const kmh = Math.round(player.speed * 3.15);
    this.elSpeed.textContent = String(kmh);

    // Nitro SVG circular progress ring (circumference ~251)
    const offset = 251.3 * (1 - player.nitro / 100);
    this.elNitroArc.style.strokeDashoffset = offset.toFixed(1);

    // Drift Mini-Turbo charge bar
    const driftPct = Math.min(100, (player.driftCharge / 2.1) * 100);
    this.elDriftWrap.classList.toggle('on', player.drifting && driftPct > 5);
    this.elDriftFill.style.width = `${driftPct.toFixed(1)}%`;
    this.elDriftFill.style.background =
      player.driftCharge >= 2.0 ? '#d65cff' : player.driftCharge >= 1.2 ? '#ff9d2e' : '#00e5ff';

    this.elWrongWay.hidden = !player.wrongWay;

    if (this.save.controlMode === 'tilt' && this.elTiltPip) {
      this.elTiltPip.style.transform = `translateX(${(-this.input.tiltSteer * 38).toFixed(1)}px)`;
    }

    // Draw crisp live 2D mini-map
    const ctx = this.mmCtx;
    const w = this.elMiniMap.width;
    const h = this.elMiniMap.height;
    ctx.clearRect(0, 0, w, h);

    if (this.miniMapBounds) {
      const { cx, cz, span } = this.miniMapBounds;
      const toMap = (x, z) => [
        w * 0.5 + ((x - cx) / span) * (w - 16),
        h * 0.5 + ((z - cz) / span) * (h - 16),
      ];

      ctx.beginPath();
      this.miniMapPath.forEach((p, idx) => {
        const [mx, my] = toMap(p.x, p.z);
        if (idx === 0) ctx.moveTo(mx, my);
        else ctx.lineTo(mx, my);
      });
      ctx.closePath();
      ctx.lineWidth = 6;
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.stroke();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = trackSpec.accent;
      ctx.stroke();

      // Draw 5 AI dots then Player dot on top
      for (const v of vehicles) {
        if (v.isPlayer) continue;
        const [mx, my] = toMap(v.x, v.z);
        ctx.fillStyle = getPaint(v.paintId).hex;
        ctx.beginPath();
        ctx.arc(mx, my, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      const [px, py] = toMap(player.x, player.z);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(px, py, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = getPaint(player.paintId).hex;
      ctx.beginPath();
      ctx.arc(px, py, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
