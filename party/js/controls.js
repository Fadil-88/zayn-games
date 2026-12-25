import { PLAYERS } from "./config.js";

const RING_CIRCUMFERENCE = 2 * Math.PI * 46; // r = 46 in 100x100 SVG viewBox

/**
 * Shared 1-button edge-tracking state used for both human and bot players.
 */
export class ButtonState {
  constructor() {
    this.held = false;
    this.justPressed = false;
    this.justReleased = false;
    this.holdTime = 0;
  }

  press() {
    if (!this.held) {
      this.held = true;
      this.justPressed = true;
      this.holdTime = 0;
    }
  }

  release() {
    if (this.held) {
      this.held = false;
      this.justReleased = true;
    }
  }

  setHeld(wantHeld, dt = 0) {
    this.justPressed = false;
    this.justReleased = false;
    if (wantHeld && !this.held) {
      this.press();
    } else if (!wantHeld && this.held) {
      this.release();
    }
    if (this.held) this.holdTime += dt;
  }

  tick(dt) {
    if (this.held) this.holdTime += dt;
  }

  endFrame() {
    this.justPressed = false;
    this.justReleased = false;
  }

  snapshot() {
    return {
      held: this.held,
      justPressed: this.justPressed,
      justReleased: this.justReleased,
      holdTime: this.holdTime,
    };
  }

  reset() {
    this.held = false;
    this.justPressed = false;
    this.justReleased = false;
    this.holdTime = 0;
  }
}

export class InputManager {
  constructor(padsLayer, sound) {
    this.padsLayer = padsLayer;
    this.sound = sound;
    this.states = PLAYERS.map(() => new ButtonState());
    this.activePointers = new Map(); // pointerId -> playerIdx
    this.activeKeys = new Map(); // code -> playerIdx
    this.activeConfig = []; // array of { id, isBot }
    this.padEls = [];
    this.padTeamEls = [];
    this.padAvatarEls = [];
    this.padNameEls = [];
    this.padRingEls = [];
    this.padActionEls = [];
    this.padKeyEls = [];
    this.enabled = false;

    this._onKeyDown = this._onKeyDown.bind(this);
    this._onKeyUp = this._onKeyUp.bind(this);
    this._onBlur = this._onBlur.bind(this);

    this._buildPads();
    window.addEventListener("keydown", this._onKeyDown, { passive: false });
    window.addEventListener("keyup", this._onKeyUp);
    window.addEventListener("blur", this._onBlur);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) this.reset();
    });
  }

  _buildPads() {
    this.padsLayer.innerHTML = "";
    PLAYERS.forEach((p, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.id = `pad-${idx}`;
      btn.className = `pad ${p.corner} ${p.isTop ? "pad-top" : "pad-bottom"} inactive`;
      btn.style.setProperty("--pad-color", p.color);
      btn.style.setProperty("--pad-dark", p.dark);
      btn.setAttribute("aria-label", `${p.name} player button (${p.keyLabel})`);

      btn.innerHTML = `
        <svg class="pad-ring" viewBox="0 0 100 100" aria-hidden="true">
          <circle class="pad-ring-bg" cx="50" cy="50" r="46"></circle>
          <circle class="pad-ring-fg" cx="50" cy="50" r="46"></circle>
        </svg>
        <div class="pad-face">
          <span class="pad-team hidden" aria-hidden="true"></span>
          <span class="pad-avatar">${p.avatar}</span>
          <span class="pad-name">${p.label}</span>
          <span class="pad-action">TAP</span>
        </div>
        <span class="pad-key">${p.keyLabel}</span>
      `;

      const releasePointer = (e) => {
        const mapped = this.activePointers.get(e.pointerId);
        if (mapped === undefined) return;
        this.activePointers.delete(e.pointerId);
        this._syncHumanButton(mapped);
      };

      btn.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        this.sound?.unlock();
        if (!this.enabled) return;
        const cfg = this.activeConfig.find((c) => c.id === idx);
        if (!cfg || cfg.isBot) return;
        try {
          btn.setPointerCapture(e.pointerId);
        } catch {
          // Ignore synthetic events without capture support.
        }
        this.activePointers.set(e.pointerId, idx);
        this._syncHumanButton(idx);
      });

      btn.addEventListener("pointerup", releasePointer);
      btn.addEventListener("pointercancel", releasePointer);
      btn.addEventListener("lostpointercapture", releasePointer);
      btn.addEventListener("contextmenu", (e) => e.preventDefault());

      this.padsLayer.appendChild(btn);
      this.padEls.push(btn);
      this.padTeamEls.push(btn.querySelector(".pad-team"));
      this.padAvatarEls.push(btn.querySelector(".pad-avatar"));
      this.padNameEls.push(btn.querySelector(".pad-name"));
      this.padRingEls.push(btn.querySelector(".pad-ring-fg"));
      this.padActionEls.push(btn.querySelector(".pad-action"));
      this.padKeyEls.push(btn.querySelector(".pad-key"));
    });
  }

  _resolveKeyToPlayer(code) {
    const humans = this.activeConfig.filter((c) => !c.isBot);
    if (humans.length === 0) return null;
    for (const p of PLAYERS) {
      if (p.keyCode === code) {
        const cfg = this.activeConfig.find((c) => c.id === p.id);
        return cfg && !cfg.isBot ? p.id : null;
      }
    }
    if (code === "Space") {
      // Space always works for the first active human (especially helpful in solo play).
      const first = humans.find((h) => h.id === 0) ?? humans[0];
      return first ? first.id : null;
    }
    if (code === "Enter" && humans.length <= 2) {
      const p2 = humans.find((h) => h.id === 1);
      if (p2) return p2.id;
    }
    return null;
  }

  _onKeyDown(e) {
    if (!this.enabled) return;
    const playerIdx = this._resolveKeyToPlayer(e.code);
    if (playerIdx === null) return;
    if (e.code === "Space" || e.code === "Enter") e.preventDefault();
    if (e.repeat) return;
    this.sound?.unlock();
    this.activeKeys.set(e.code, playerIdx);
    this._syncHumanButton(playerIdx);
  }

  _onKeyUp(e) {
    const playerIdx = this.activeKeys.get(e.code);
    if (playerIdx === undefined) return;
    this.activeKeys.delete(e.code);
    this._syncHumanButton(playerIdx);
  }

  _onBlur() {
    this.reset();
  }

  _syncHumanButton(idx) {
    let anyHeld = false;
    for (const v of this.activePointers.values()) {
      if (v === idx) {
        anyHeld = true;
        break;
      }
    }
    if (!anyHeld) {
      for (const v of this.activeKeys.values()) {
        if (v === idx) {
          anyHeld = true;
          break;
        }
      }
    }
    const st = this.states[idx];
    if (anyHeld) st.press();
    else st.release();
    this.padEls[idx].classList.toggle("pressed", anyHeld);
  }

  setEnabled(flag) {
    this.enabled = Boolean(flag);
    if (!this.enabled) this.reset();
  }

  configurePads(activePlayers, actionLabel = "TAP") {
    this.activeConfig = activePlayers.map((p) => ({ id: p.id, isBot: p.isBot }));
    const humans = activePlayers.filter((p) => !p.isBot);
    PLAYERS.forEach((p, idx) => {
      const entry = activePlayers.find((ap) => ap.id === idx);
      const el = this.padEls[idx];
      const teamEl = this.padTeamEls[idx];
      if (!entry) {
        el.classList.add("inactive");
        el.classList.remove("bot-pad", "eliminated", "pressed", "flash", "team-heroes", "team-villains");
        if (teamEl) teamEl.classList.add("hidden");
        return;
      }
      el.classList.remove("inactive", "eliminated", "pressed", "flash");
      el.classList.toggle("bot-pad", entry.isBot);
      el.classList.toggle("team-heroes", entry.team === "heroes");
      el.classList.toggle("team-villains", entry.team === "villains");
      if (teamEl) {
        if (entry.teamMeta) {
          teamEl.textContent = `${entry.teamMeta.icon} ${entry.teamMeta.shortName}`;
          teamEl.classList.remove("hidden");
        } else {
          teamEl.textContent = "";
          teamEl.classList.add("hidden");
        }
      }
      if (this.padAvatarEls[idx]) this.padAvatarEls[idx].textContent = entry.avatar || p.avatar;
      if (this.padNameEls[idx]) this.padNameEls[idx].textContent = entry.displayName || p.label;
      this.padActionEls[idx].textContent = entry.isBot ? "BOT" : actionLabel;
      const keyDesc = entry.isBot ? "Bot" : p.keyLabel;
      const displayName = entry.displayName || p.name;
      const teamDesc = entry.teamMeta ? ` · ${entry.teamMeta.name}` : "";
      el.setAttribute("aria-label", `${displayName}${teamDesc} button (${keyDesc})`);
      if (entry.isBot) {
        this.padKeyEls[idx].textContent = "AI";
      } else if (idx === 0 && humans.length === 1) {
        this.padKeyEls[idx].textContent = "Q/SPC";
      } else {
        this.padKeyEls[idx].textContent = p.keyLabel;
      }
      this.setPadProgress(idx, 0);
    });
  }

  setPadAction(idx, text) {
    if (this.padActionEls[idx]) this.padActionEls[idx].textContent = text;
  }

  setPadProgress(idx, ratio, color = "#ffffff") {
    const ring = this.padRingEls[idx];
    if (!ring) return;
    const clamped = Math.max(0, Math.min(1, ratio));
    ring.style.strokeDasharray = String(RING_CIRCUMFERENCE);
    ring.style.strokeDashoffset = String(RING_CIRCUMFERENCE * (1 - clamped));
    ring.style.stroke = color;
  }

  setPadEliminated(idx, eliminated) {
    this.padEls[idx]?.classList.toggle("eliminated", Boolean(eliminated));
  }

  pulseBotPad(idx, held) {
    this.padEls[idx]?.classList.toggle("pressed", Boolean(held));
  }

  tick(dt) {
    for (const st of this.states) st.tick(dt);
  }

  getSnapshot(idx) {
    return this.states[idx].snapshot();
  }

  endFrame() {
    for (const st of this.states) st.endFrame();
  }

  reset() {
    this.activePointers.clear();
    this.activeKeys.clear();
    this.states.forEach((st, idx) => {
      st.reset();
      this.padEls[idx]?.classList.remove("pressed", "flash");
      this.setPadProgress(idx, 0);
    });
  }

  destroy() {
    window.removeEventListener("keydown", this._onKeyDown);
    window.removeEventListener("keyup", this._onKeyUp);
    window.removeEventListener("blur", this._onBlur);
  }
}
