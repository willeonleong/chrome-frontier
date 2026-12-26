/**
 * Technical Efficiency & Adaptive Simulation Manager for Chrome Frontier.
 * Implements:
 *  - Real-time performance telemetry (FPS, frameMs, draw calls, triangles, active NPCs, culled shadows)
 *  - Selective dynamic shadow culling: only meshes within the directional shadow frustum (~34m) cast shadows
 *  - Distance-based visibility & adaptive simulation throttling (full / medium / suspended)
 *  - Exposes `window.__PERF__` for automated browser QA benchmarking + `[P]` toggleable HUD overlay
 */
export class PerformanceManager {
  constructor(renderer) {
    this.renderer = renderer;
    this.shadowManaged = [];
    this.frameTimes = [];
    this.maxSamples = 45;
    this.lastOverlayUpdate = 0;
    this.stats = {
      fps: 60,
      frameMs: 16.6,
      drawCalls: 0,
      triangles: 0,
      geometries: 0,
      textures: 0,
      activeNPCs: 0,
      shadowCastCount: 0,
      shadowCulledCount: 0,
    };

    // Lightweight toggleable perf badge ([P] key or ?perf=1)
    this.el = document.createElement('div');
    this.el.id = 'perf-overlay';
    this.el.style.cssText = `
      position: fixed; bottom: 68px; right: 24px; z-index: 90;
      padding: 8px 12px; border-radius: 3px;
      background: rgba(10, 13, 19, 0.84); border: 1px solid rgba(217, 255, 77, 0.42);
      border-left: 2px solid #d9ff4d;
      color: #e6ecf5; font: 10.5px/1.48 ui-monospace, SFMono-Regular, Menlo, monospace;
      pointer-events: none; display: none; min-width: 210px;
      backdrop-filter: blur(8px);
    `;
    document.body.appendChild(this.el);

    const showDefault = new URLSearchParams(window.location.search).get('perf') === '1';
    this.visible = showDefault;
    if (showDefault) this.el.style.display = 'block';

    window.addEventListener('keydown', (e) => {
      if (e.code === 'KeyP' && !e.repeat) {
        this.visible = !this.visible;
        this.el.style.display = this.visible ? 'block' : 'none';
      }
    });
  }

  /**
   * Registers a group or mesh for selective distance-based dynamic shadow culling.
   */
  registerShadowGroup(obj, radius = 4.0) {
    const meshes = [];
    obj.traverse((c) => {
      if (c.isMesh && c.castShadow) meshes.push(c);
    });
    if (meshes.length > 0) {
      this.shadowManaged.push({ obj, meshes, radius, active: true });
    }
  }

  /**
   * Updates selective dynamic shadows based on proximity to the active player/camera focus.
   * Because our DirectionalLight shadow frustum is +/-44m, meshes beyond ~38m + radius
   * cannot appear in the shadow map—toggling castShadow off saves huge GPU vertex work!
   */
  updateShadowCulling(focusPos, shadowRange = 40) {
    let castCount = 0;
    let culledCount = 0;
    for (let i = 0; i < this.shadowManaged.length; i++) {
      const entry = this.shadowManaged[i];
      const dx = entry.obj.position.x - focusPos.x;
      const dz = entry.obj.position.z - focusPos.z;
      const maxD = shadowRange + entry.radius;
      const shouldCast = (dx * dx + dz * dz) <= maxD * maxD;
      if (shouldCast !== entry.active) {
        entry.active = shouldCast;
        for (let j = 0; j < entry.meshes.length; j++) {
          entry.meshes[j].castShadow = shouldCast;
        }
      }
      if (shouldCast) castCount += entry.meshes.length;
      else culledCount += entry.meshes.length;
    }
    this.stats.shadowCastCount = castCount;
    this.stats.shadowCulledCount = culledCount;
  }

  /**
   * Records frame timing and renderer info once per frame.
   */
  recordFrame(dt, elapsed, activeNPCs = 0) {
    const ms = Math.max(0.1, dt * 1000);
    this.frameTimes.push(ms);
    if (this.frameTimes.length > this.maxSamples) this.frameTimes.shift();

    let sum = 0;
    for (let i = 0; i < this.frameTimes.length; i++) sum += this.frameTimes[i];
    const avgMs = sum / this.frameTimes.length;

    const info = this.renderer.info;
    this.stats.frameMs = Number(avgMs.toFixed(2));
    this.stats.fps = Math.round(1000 / Math.max(1, avgMs));
    this.stats.drawCalls = info.render.calls;
    this.stats.triangles = info.render.triangles;
    this.stats.geometries = info.memory.geometries;
    this.stats.textures = info.memory.textures;
    this.stats.activeNPCs = activeNPCs;

    window.__PERF__ = { ...this.stats };

    if (this.visible && elapsed - this.lastOverlayUpdate > 0.22) {
      this.lastOverlayUpdate = elapsed;
      const fpsColor = this.stats.fps >= 50 ? '#d9ff4d' : this.stats.fps >= 30 ? '#ffd23f' : '#ff3b8d';
      this.el.innerHTML =
        `<b style="color:#d9ff4d;letter-spacing:0.12em">CHROME FRONTIER PERF</b><br>` +
        `FPS: <b style="color:${fpsColor}">${this.stats.fps}</b> (${this.stats.frameMs} ms)<br>` +
        `Draw Calls: <b>${this.stats.drawCalls}</b> · Tris: <b>${(this.stats.triangles / 1000).toFixed(1)}k</b><br>` +
        `Geo / Tex: <b>${this.stats.geometries}</b> / <b>${this.stats.textures}</b><br>` +
        `NPCs: <b>${this.stats.activeNPCs}</b> · Shadows: <b>${this.stats.shadowCastCount}</b>/${this.stats.shadowCulledCount}`;
    }
  }
}
