import * as THREE from 'three';

/**
 * Authorized port of NSP Motion Engine Class A/B pure-function utilities
 * (originally from antigravity-motion-package: noise, morph/motion, camera/timing, rumble).
 * Pure functions of time `render(t)` — zero hidden state, deterministic, seekable.
 */

// ── 1. Deterministic Hash-Keyed Noise (never Math.random) ────────────────
export const hash = (i, k) => {
  let h = (i * 374761393 + k * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

export const vnoise = (x, k) => {
  const i = Math.floor(x);
  const f = x - i;
  const w = f * f * (3 - 2 * f);
  return hash(i, k) * (1 - w) + hash(i + 1, k) * w;
};

export const fbm = (x, k, oct = 4) => {
  let a = 0, amp = 0.5, f = 1;
  for (let o = 0; o < oct; o++) {
    a += amp * (vnoise(x * f, k + o * 17) - 0.5);
    amp *= 0.5;
    f *= 2.03;
  }
  return a;
};

export const smooth01 = (u) => {
  u = Math.min(1, Math.max(0, u));
  return u * u * (3 - 2 * u);
};

export const seg = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));

// ── 2. Finite-Convolution Damped Spring Follow (morph/motion.ts) ─────────
const DT = 1 / 120;
const TOL = 1e-3;
const kernels = new Map();

export function kernel(s) {
  const key = `${s.freq}|${s.damping}`;
  const hit = kernels.get(key);
  if (hit) return hit;
  const w = 2 * Math.PI * s.freq;
  const z = s.damping;
  const T = -Math.log(TOL) / (Math.min(z, 1) * w);
  const n = Math.ceil(T / DT) + 1;
  const k = new Float64Array(n);
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const t = i * DT;
    k[i] = z < 1
      ? Math.exp(-z * w * t) * Math.sin(Math.sqrt(1 - z * z) * w * t)
      : t * Math.exp(-w * t);
    sum += k[i];
  }
  for (let i = 0; i < n; i++) k[i] /= sum;
  kernels.set(key, k);
  return k;
}

export const settleTime = (s) => (kernel(s).length - 1) * DT;

/** Call once per frame per channel (never per particle). */
export function follow(f, t, s) {
  if (!s) return f(t);
  const k = kernel(s);
  let x = 0;
  for (let i = 0; i < k.length; i++) x += k[i] * f(t - i * DT);
  return x;
}

// ── 3. Timing Models (camera/timing.ts) ──────────────────────────────────
export const trapezoid = (a = 0.25, b = 0.30) => (u) => {
  u = Math.min(1, Math.max(0, u));
  const vm = 1 / (1 - a / 2 - b / 2);
  if (a > 0 && u < a) return (vm * u * u) / (2 * a);
  if (b > 0 && u > 1 - b) return 1 - (vm * (1 - u) ** 2) / (2 * b);
  return vm * (a / 2 + (u - a));
};

export function speedField(interest, o = {}) {
  const N = o.N ?? 1000;
  const st = o.start ?? 0.08;
  const en = o.end ?? 0.12;
  const floor = o.floor ?? 0.22;
  const v = (s) => {
    let k = 1;
    for (const b of interest) k -= b.depth * Math.exp(-(((s - b.s) / b.width) ** 2));
    k = Math.max(floor, k);
    const ramp = Math.min(1, Math.sqrt(Math.max(s, 1e-4) / st), Math.sqrt(Math.max(1 - s, 1e-4) / en));
    return k * ramp;
  };
  const T = new Float64Array(N + 1);
  for (let i = 1; i <= N; i++) {
    const s0 = (i - 1) / N, s1 = i / N;
    T[i] = T[i - 1] + (0.5 / N) * (1 / v(s0) + 1 / v(s1));
  }
  const total = T[N];
  return {
    ease: (u) => {
      const t = Math.min(1, Math.max(0, u)) * total;
      let lo = 0, hi = N;
      while (hi - lo > 1) {
        const m = (lo + hi) >> 1;
        if (T[m] <= t) lo = m; else hi = m;
      }
      const f = T[hi] > T[lo] ? (t - T[lo]) / (T[hi] - T[lo]) : 0;
      return (lo + f) / N;
    },
    speed: v,
  };
}

// ── 4. Closed-Form Event-Driven Camera Rumble (red/kit/rumble.ts) ────────
/**
 * Tracks discrete gameplay impact events (jump landing, gallop hoofbeat, meridian pulse)
 * and evaluates a closed-form damped spring camera offset at game time `t`.
 */
export class EventRumble {
  constructor({ freq = 2.4, damping = 0.34 } = {}) {
    this.w = 2 * Math.PI * freq;
    this.z = damping;
    this.events = [];
  }

  trigger(t, energy = 1.0, kind = 'land') {
    this.events.push({ t, e: energy, kind });
    if (this.events.length > 16) this.events.shift();
  }

  sample(t) {
    let dy = 0, dx = 0, roll = 0;
    const wd = this.w * Math.sqrt(1 - this.z * this.z);
    for (let i = 0; i < this.events.length; i++) {
      const ev = this.events[i];
      const tau = t - ev.t;
      if (tau < 0 || tau > 2.2) continue;
      const env = Math.exp(-this.z * this.w * tau) * Math.sin(wd * tau);
      if (ev.kind === 'land') {
        dy -= 0.22 * ev.e * env;
        roll += 0.012 * ev.e * env;
      } else if (ev.kind === 'pulse') {
        dy += 0.16 * ev.e * env;
        dx += 0.12 * ev.e * Math.cos(wd * tau * 1.4) * Math.exp(-this.z * this.w * tau);
        roll += 0.02 * ev.e * env;
      }
    }
    return { dy, dx, roll };
  }
}

// ── 5. Authored Cinematic Intro Fly-In Camera Sequence (render(t)) ───────
/**
 * Smooth, purposeful NSP-art-directed camera hand-off when pressing START FRONTIER:
 * sweeps gracefully from an elevated desert-horizon establishing shot down to
 * Silas's over-the-shoulder gameplay camera using speedField + trapezoid easing.
 */
const introField = speedField([{ s: 0.35, depth: 0.45, width: 0.18 }], { start: 0.12, end: 0.22, floor: 0.25 });

export function sampleIntroCamera(elapsed, duration, targetCamPos, targetLookAt) {
  const u = Math.min(1, Math.max(0, elapsed / duration));
  const s = introField.ease(u);
  const startPos = new THREE.Vector3(16, 13.5, 42);
  const midPos = new THREE.Vector3(6, 7.5, 34);
  const startLook = new THREE.Vector3(0, 6.2, -6);

  // Quadratic Bezier sweep -> exact landing on gameplay camera with zero dead stop!
  const inv = 1 - s;
  const pos = new THREE.Vector3()
    .addScaledVector(startPos, inv * inv)
    .addScaledVector(midPos, 2 * inv * s)
    .addScaledVector(targetCamPos, s * s);
  const look = new THREE.Vector3().lerpVectors(startLook, targetLookAt, smooth01(s));
  return { pos, look, done: u >= 1 };
}
