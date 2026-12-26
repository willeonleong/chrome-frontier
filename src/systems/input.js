/**
 * Controller-First Unified Input Manager for Chrome Frontier.
 * Supports BOTH Browser Gamepad API (PlayStation DualSense / DualShock standard layout)
 * and Keyboard + Mouse, with automatic active-device switching for dynamic HUD prompts.
 *
 * PlayStation Mapping:
 *  - Left Stick: Analog movement (walk -> run by deflection)
 *  - Right Stick: Smooth camera orbit
 *  - Cross (0): Jump
 *  - Circle (1): Frontier Dodge / Dash / Cancel
 *  - Square (2): Interact / Talk / Collect
 *  - Triangle (3): Mount / Dismount / Whistle for Argentum
 *  - L1 (4): Summon Guiding Wind (points toward objective)
 *  - R1 (5): Inventory
 *  - L2 (6) / R2 (7) / L3 (10): Sprint / Gallop
 *  - Options (9): Pause
 */
export class InputManager {
  constructor(domElement) {
    this.dom = domElement;
    this.activeDevice = 'keyboard'; // 'keyboard' | 'gamepad'
    this.keys = {};
    this.prevPadButtons = new Array(16).fill(false);

    // One-shot edge-triggered actions consumed each frame
    this.justPressed = {
      jump: false,
      dodge: false,
      crouch: false,
      interact: false,
      horseAction: false,
      guidingWind: false,
      wave: false,
      emote: false,
      attack: false,
      parry: false,
      spin: false,
      ultimate: false,
      arakiShift: false,
      respawnWave: false,
      race: false,
      inventory: false,
      pause: false,
    };

    // Continuous analog axes & held states
    this.moveX = 0;
    this.moveY = 0; // +1 forward, -1 backward
    this.camDeltaX = 0;
    this.camDeltaY = 0;
    this.sprint = false;
    this.aim = false;
    this.mouseRightDown = false;

    this._bindKeyboardMouse();
  }

  _bindKeyboardMouse() {
    window.addEventListener('mousedown', (e) => {
      if (e.button === 2) { this.mouseRightDown = true; this.activeDevice = 'keyboard'; }
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 2) this.mouseRightDown = false;
    });
    window.addEventListener('contextmenu', (e) => e.preventDefault());

    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      this.activeDevice = 'keyboard';
      const c = e.code;
      this.keys[c] = true;
      if (c === 'Space') this.justPressed.jump = true;
      else if (c === 'KeyC') this.justPressed.dodge = true;
      else if (c === 'KeyZ' || c === 'ControlLeft') this.justPressed.crouch = true;
      else if (c === 'KeyE') this.justPressed.interact = true;
      else if (c === 'KeyF') this.justPressed.horseAction = true;
      else if (c === 'KeyG') this.justPressed.guidingWind = true;
      else if (c === 'Digit1') this.justPressed.wave = true;
      else if (c === 'KeyV' || c === 'Digit2') this.justPressed.emote = true;
      else if (c === 'KeyJ') this.justPressed.attack = true;
      else if (c === 'KeyK') this.justPressed.parry = true;
      else if (c === 'KeyQ') this.justPressed.spin = true;
      else if (c === 'KeyR') this.justPressed.ultimate = true;
      else if (c === 'KeyB') this.justPressed.arakiShift = true;
      else if (c === 'KeyT') this.justPressed.respawnWave = true;
      else if (c === 'KeyL') this.justPressed.race = true;
      else if (c === 'KeyI') this.justPressed.inventory = true;
      else if (c === 'Escape') this.justPressed.pause = true;
    });

    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
    });
  }

  /**
   * Polls keyboard + first connected Gamepad once per frame.
   */
  poll(dt) {
    // 1. Keyboard baseline
    let mx = 0, my = 0;
    if (this.keys['KeyW'] || this.keys['ArrowUp']) my += 1;
    if (this.keys['KeyS'] || this.keys['ArrowDown']) my -= 1;
    if (this.keys['KeyD'] || this.keys['ArrowRight']) mx += 1;
    if (this.keys['KeyA'] || this.keys['ArrowLeft']) mx -= 1;
    const kLen = Math.hypot(mx, my);
    if (kLen > 1) { mx /= kLen; my /= kLen; }

    let sprint = !!(this.keys['ShiftLeft'] || this.keys['ShiftRight']);
    let aim = false;
    let cdx = 0, cdy = 0;

    // 2. Gamepad API (PlayStation DualSense / Standard Gamepad)
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = pads && pads[0] ? pads[0] : null;

    if (pad && pad.connected) {
      const deadzone = 0.16;
      const lx = Math.abs(pad.axes[0] || 0) > deadzone ? pad.axes[0] : 0;
      const ly = Math.abs(pad.axes[1] || 0) > deadzone ? -(pad.axes[1]) : 0;
      const rx = Math.abs(pad.axes[2] || 0) > deadzone ? pad.axes[2] : 0;
      const ry = Math.abs(pad.axes[3] || 0) > deadzone ? pad.axes[3] : 0;

      if (Math.hypot(lx, ly) > 0.01 || Math.hypot(rx, ry) > 0.01) {
        this.activeDevice = 'gamepad';
      }

      if (Math.hypot(lx, ly) > 0.01) {
        mx = lx;
        my = ly;
      }
      if (Math.hypot(rx, ry) > 0.01) {
        cdx = rx * 2.4 * dt;
        cdy = ry * 1.75 * dt;
      }

      const btn = (idx) => !!(pad.buttons[idx] && pad.buttons[idx].pressed);
      const edge = (idx) => btn(idx) && !this.prevPadButtons[idx];

      if (edge(0)) { this.justPressed.jump = true; this.activeDevice = 'gamepad'; }        // Cross
      if (edge(1)) { this.justPressed.dodge = true; this.activeDevice = 'gamepad'; }       // Circle
      if (edge(2)) { this.justPressed.interact = true; this.activeDevice = 'gamepad'; }    // Square
      if (edge(3)) { this.justPressed.horseAction = true; this.activeDevice = 'gamepad'; } // Triangle
      if (edge(4)) { this.justPressed.guidingWind = true; this.activeDevice = 'gamepad'; } // L1
      if (edge(5)) { this.justPressed.inventory = true; this.activeDevice = 'gamepad'; }   // R1
      if (edge(9)) { this.justPressed.pause = true; this.activeDevice = 'gamepad'; }       // Options

      if (btn(6)) { aim = true; this.activeDevice = 'gamepad'; }                           // L2 Aim
      if (btn(7) || btn(10)) { sprint = true; this.activeDevice = 'gamepad'; }             // R2 / L3
      if (edge(11)) { this.justPressed.crouch = true; this.activeDevice = 'gamepad'; }     // R3 Crouch
      if (edge(12)) { this.justPressed.wave = true; this.activeDevice = 'gamepad'; }       // D-Pad Up Wave
      if (edge(13)) { this.justPressed.emote = true; this.activeDevice = 'gamepad'; }      // D-Pad Down Pose

      for (let i = 0; i < 16; i++) this.prevPadButtons[i] = btn(i);
    }

    this.moveX = mx;
    this.moveY = my;
    this.camDeltaX = cdx;
    this.camDeltaY = cdy;
    this.sprint = sprint;
    this.aim = aim;
  }

  consume(action) {
    const v = !!this.justPressed[action];
    this.justPressed[action] = false;
    return v;
  }

  clearEdges() {
    for (const k of Object.keys(this.justPressed)) this.justPressed[k] = false;
  }

  /** Returns device-appropriate button badge for HUD prompts */
  prompt(action) {
    const gp = this.activeDevice === 'gamepad';
    switch (action) {
      case 'interact':    return gp ? '□' : 'E';
      case 'jump':        return gp ? '×' : 'Space';
      case 'dodge':       return gp ? '○' : 'C';
      case 'horse':       return gp ? '△' : 'F';
      case 'wind':        return gp ? 'L1' : 'G';
      case 'inventory':   return gp ? 'R1' : 'I';
      case 'pause':       return gp ? 'OPTIONS' : 'Esc';
      default:            return '';
    }
  }
}
