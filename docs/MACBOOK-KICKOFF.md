# CHROME FRONTIER — MacBook Kickoff Guide & Prompt

**GitHub Repository:** `https://github.com/willeonleong/chrome-frontier` (private)

---

## 1. Clone & Open on MacBook

```bash
mkdir -p ~/Projects && cd ~/Projects
git clone https://github.com/willeonleong/chrome-frontier.git
cd chrome-frontier
npm install
```

Open `~/Projects/chrome-frontier` as your **active workspace** in Antigravity on your MacBook.

---

## 2. Copy-Paste Kickoff Prompt (New Antigravity Session)

```markdown
We are continuing development of **CHROME FRONTIER** (cloned from `https://github.com/willeonleong/chrome-frontier` onto this MacBook).

First, get fully up to speed on the project:
1. Read `@docs/SESSION-HANDOFF.md`, `@docs/FREE-ASSET-CRAFT-CATALOGUE.md`, and `@assets/library/ASSET-MANIFEST.md`.
2. Load the two workspace skills in `.agents/skills/` (`chrome-frontier-art-direction` and `visual-quality-review`).
3. Run `npm install` (if `node_modules` is missing) and start the Vite dev server (`npm run dev` on `http://127.0.0.1:5173/`).
4. Open `http://127.0.0.1:5173/?perf=1` at `1280×720` in the browser to verify the build renders cleanly at 60 FPS with zero console/network errors in default `DARK INDUSTRIAL` mode.

Key constraints to carry forward:
- **Zero expenditure:** only legitimately free, commercial-safe (CC0 / Public Domain / MIT) assets; never bypass login/download gates or use CC BY-NC assets.
- **Visual identity:** Dark Industrial Frontier / Dystopian Spaghetti Western (Organic Desert × Deteriorating Metallic Civilisation × Gothic Frontier Couture × Steel Ball Run eccentricity × Marathon-inspired minimal HUD).
- **Technical rules:** preserve Three.js + Vite + Draco/WebP + static batching pipeline; keep half-res `GTAOPass` clean (never use un-alpha-tested `THREE.Sprite` billboards for soft dust — use `THREE.Points` or `alphaTest >= 0.25`).

Once the dev server is live and verified, report the live FPS/status and wait for my next directive.
```
