// Unified mobile-first touch + keyboard input manager.
// Supports Left/Right buttons, virtual joystick, tilt steering, auto-accelerate toggle, brake/drift, and nitro.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export class InputManager {
  constructor(save, onPauseToggle) {
    this.save = save;
    this.onPauseToggle = onPauseToggle;

    this.keys = {};
    this.touchLeft = false;
    this.touchRight = false;
    this.touchGas = false;
    this.touchDrift = false;
    this.touchNitro = false;
    this.joySteer = 0;
    this.joyGas = 0;
    this.tiltSteer = 0;
    this.tiltActive = false;
    this.joyPointer = null;
    this.isTouchDevice = matchMedia('(pointer: coarse)').matches;

    this._bindKeyboard();
  }

  _bindKeyboard() {
    const MAP = {
      ArrowUp: 'up',
      KeyW: 'up',
      ArrowDown: 'down',
      KeyS: 'down',
      ArrowLeft: 'left',
      KeyA: 'left',
      ArrowRight: 'right',
      KeyD: 'right',
      Space: 'drift',
      ShiftLeft: 'nitro',
      ShiftRight: 'nitro',
      KeyN: 'nitro',
    };

    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (!e.repeat) this.onPauseToggle?.();
        return;
      }
      const mapped = MAP[e.code];
      if (mapped) {
        this.keys[mapped] = true;
        if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
          e.preventDefault();
        }
      }
    });

    window.addEventListener('keyup', (e) => {
      const mapped = MAP[e.code];
      if (mapped) this.keys[mapped] = false;
    });

    window.addEventListener('blur', () => this.clearAll());
  }

  bindTouchElements({ btnLeft, btnRight, btnGas, btnDrift, btnNitro, joyZone, joyRing, joyNub }) {
    const holdBtn = (el, setter) => {
      if (!el) return;
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        el.setPointerCapture(e.pointerId);
        el.classList.add('active');
        setter(true);
      });
      const release = (e) => {
        el.classList.remove('active');
        setter(false);
        if (e?.pointerId != null && el.hasPointerCapture?.(e.pointerId)) {
          try { el.releasePointerCapture(e.pointerId); } catch {}
        }
      };
      el.addEventListener('pointerup', release);
      el.addEventListener('pointercancel', release);
      el.addEventListener('lostpointercapture', release);
    };

    holdBtn(btnLeft, (v) => { this.touchLeft = v; });
    holdBtn(btnRight, (v) => { this.touchRight = v; });
    holdBtn(btnGas, (v) => { this.touchGas = v; });
    holdBtn(btnDrift, (v) => { this.touchDrift = v; });
    holdBtn(btnNitro, (v) => { this.touchNitro = v; });

    // Virtual steering joystick
    if (joyZone && joyRing && joyNub) {
      joyZone.addEventListener('pointerdown', (e) => {
        if (this.joyPointer !== null) return;
        e.preventDefault();
        joyZone.setPointerCapture(e.pointerId);
        const rect = joyZone.getBoundingClientRect();
        const cx = clamp(e.clientX, rect.left + 64, rect.right - 64);
        const cy = clamp(e.clientY, rect.top + 64, rect.bottom - 64);
        this.joyPointer = { id: e.pointerId, cx, cy };
        joyRing.style.left = `${cx - rect.left - 62}px`;
        joyRing.style.top = `${cy - rect.top - 62}px`;
        joyRing.style.bottom = 'auto';
        this._moveJoystick(e, joyNub);
      });

      joyZone.addEventListener('pointermove', (e) => {
        if (!this.joyPointer || e.pointerId !== this.joyPointer.id) return;
        this._moveJoystick(e, joyNub);
      });

      const dropJoy = (e) => {
        if (!this.joyPointer || e.pointerId !== this.joyPointer.id) return;
        this.joyPointer = null;
        this.joySteer = 0;
        this.joyGas = 0;
        joyNub.style.transform = '';
        joyRing.style.left = '';
        joyRing.style.top = '';
        joyRing.style.bottom = '';
      };

      joyZone.addEventListener('pointerup', dropJoy);
      joyZone.addEventListener('pointercancel', dropJoy);
      joyZone.addEventListener('lostpointercapture', dropJoy);
    }
  }

  _moveJoystick(e, joyNub) {
    const dx = (e.clientX - this.joyPointer.cx) / 48;
    const dy = (e.clientY - this.joyPointer.cy) / 48;
    const d = Math.hypot(dx, dy);
    const nx = d > 1 ? dx / d : dx;
    const ny = d > 1 ? dy / d : dy;
    this.joySteer = Math.abs(nx) < 0.08 ? 0 : -clamp(nx * 1.15, -1, 1);
    this.joyGas = ny > 0.65 ? -0.8 : 1;
    joyNub.style.transform = `translate(${nx * 34}px, ${ny * 34}px)`;
  }

  async enableTilt() {
    if (this.tiltActive) return true;
    try {
      if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
        const res = await DeviceOrientationEvent.requestPermission();
        if (res !== 'granted') return false;
      }
      window.addEventListener('deviceorientation', this._onTilt);
      this.tiltActive = true;
      return true;
    } catch {
      return false;
    }
  }

  _onTilt = (e) => {
    const landscape = window.innerWidth > window.innerHeight;
    const angle = landscape ? (e.beta || 0) : (e.gamma || 0);
    const dead = Math.abs(angle) < 4 ? 0 : (angle - Math.sign(angle) * 4) / 26;
    this.tiltSteer = -clamp(dead, -1, 1);
  };

  clearAll() {
    for (const k of Object.keys(this.keys)) this.keys[k] = false;
    this.touchLeft = false;
    this.touchRight = false;
    this.touchGas = false;
    this.touchDrift = false;
    this.touchNitro = false;
    this.joySteer = 0;
    this.joyGas = 0;
  }

  sample() {
    const kbSteer = (this.keys.left ? 1 : 0) - (this.keys.right ? 1 : 0);
    let touchSteer = 0;
    if (this.save.controlMode === 'buttons') {
      touchSteer = (this.touchLeft ? 1 : 0) - (this.touchRight ? 1 : 0);
    } else if (this.save.controlMode === 'joystick') {
      touchSteer = this.joySteer;
    } else if (this.save.controlMode === 'tilt') {
      touchSteer = this.tiltSteer;
    }

    const steer = kbSteer !== 0 ? kbSteer : touchSteer;
    const drift = !!this.keys.drift || this.touchDrift;
    const nitro = !!this.keys.nitro || this.touchNitro;

    let throttle = 0;
    let brake = 0;
    if (this.keys.up) {
      throttle = 1;
    } else if (this.keys.down) {
      throttle = -1;
      brake = 1;
    } else if (this.save.autoAccel) {
      throttle = drift ? 0.85 : 1;
    } else if (this.touchGas || (this.save.controlMode === 'joystick' && this.joyPointer && this.joyGas > 0)) {
      throttle = 1;
    }

    if (drift) brake = Math.max(brake, 0.45);

    return { steer, throttle, brake, drift, nitro };
  }
}
