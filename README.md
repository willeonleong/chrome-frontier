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
- **W / A / S / D** — Move character / steer Chrome Horse
- **Mouse** — Orbit third-person camera (click canvas to lock pointer, or click-drag)
- **Shift** — Sprint (on foot) / Gallop (on horseback)
- **Space** — Jump
- **E** — Talk to NPCs / Collect relics / Mount & Dismount Argentum / Inspect Obelisk
- **I** — Saddlebag Inventory
- **Esc** — Pause / Save / Graphics Quality (High/Low) / Controls

## Documentation
- [Asset & Licence Manifest](./docs/asset-manifest.md)
- [Technical Architecture & Known Limitations](./docs/technical-architecture.md)
