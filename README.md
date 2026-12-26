# CHROME FRONTIER

A real-time 3D Chrome Western browser adventure built with **Three.js + Vite**.  
Explore an organic sun-scorched desert inhabited by a mirror-steel frontier civilisation, ride **Argentum** the mechanical chrome horse, talk to 8 eccentric townsfolk, and uncover the mystery of **The Silver Meridian**.

## Local Launch Instructions

```bash
cd /Users/willeonleong/.gemini/antigravity/scratch/chrome-frontier
npm install
npm run dev
```

Or run the launch script:
```bash
chmod +x scripts/launch.sh && ./scripts/launch.sh
```

Then open **http://127.0.0.1:5173** in your browser.

### Static Production Build
```bash
npm run build
npm run preview
```
The self-contained static site is output to `dist/`.

## Controls
- **W / A / S / D** — Move character / steer Chrome Horse (**Argentum**)
- **Mouse / Right Stick** — Orbit third-person camera (click canvas for pointer lock, or drag)
- **Shift / L3** — Sprint (on foot) / Gallop (on horseback)
- **Space / ✕** — Jump
- **LMB / J / □** — 3-Hit Chrome Sabre Combo (foot or mounted)
- **RMB / K / L1** — Phantom Deflect / Perfect Parry
- **Q / R1** — Golden Spin Shot (with 1-Bounce Ricochet, foot or mounted)
- **R** — TUSK: Infinite Rotation Overdrive (65% Golden Spin)
- **C / ○** — Ghoststep Dodge / Spur Dash (on horseback)
- **E / △** — Interact / Talk / Collect / Inspect Anomalies / Play Piano
- **F** — Call, Mount, or Dismount **Argentum**
- **G** — Guiding Wind toward active objective
- **Tab** — Horizon Focus (highlights nearby enemies, relics, and objectives)
- **V / 2 · 1** — Golden Spin Pose (with cinema camera) / Frontier Wave
- **B / M / N / X** — Araki Color Shift / Mood Cycle / Western Score / Standoff Framing
- **I / Esc** — Saddlebag Inventory / Pause & Settings (`High/Low` graphics, `?perf=1`, `?benchmark=pipeline`)

## Documentation
- [Asset & Licence Manifest](./docs/asset-manifest.md)
- [Technical Architecture](./docs/technical-architecture.md)
