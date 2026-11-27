# 🎰 Royale Roulette

> A modern, fully offline-capable **European Single-Zero Roulette** PWA built with pure HTML5 Canvas, Vanilla JS, and Web Audio API — zero external runtime dependencies.

[![Live Demo](https://img.shields.io/badge/▶%20Live%20Demo-Vercel-black?logo=vercel)](https://royale-roulette.vercel.app)
[![PWA Ready](https://img.shields.io/badge/PWA-Ready-5A0FC8?logo=pwa)](https://web.dev/progressive-web-apps/)
[![License](https://img.shields.io/badge/License-MIT-green)](LICENSE)

---

## ✨ Features

| Feature | Detail |
|---|---|
| 🎡 **Canvas Wheel** | Drawn entirely with HTML5 Canvas API — mahogany rim, gold frets, pearl ball with drop physics |
| 🔊 **Web Audio FX** | Synthesized chip click, ball tick, win jingle, lose sting — no audio files needed |
| 🃏 **Full Betting Board** | Straight (35:1) · Column (2:1) · Dozen (2:1) · Low/High · Even/Odd · Red/Black |
| 🪙 **Chip Rack** | 7 chip values: \$5 · \$25 · \$100 · \$500 · \$1K · \$5K · \$25K |
| ↩ **Undo / Rebet / 2×** | Undo last chip, replay previous round bets, or double all current bets |
| 🎲 **Auto Bet Random** | Randomly selects 5–10 numbers at the active chip value |
| 🔄 **Auto Spin** | Continuous spin loop with automatic Rebet between rounds |
| 💾 **Auto-Save** | Balance, history, and recent numbers persisted in `localStorage` |
| 📱 **PWA** | Installable, offline-first via Service Worker, fixed-width landscape layout |

---

## 🗂 Project Structure

```
roulette/
├── index.html          # App shell & roulette table markup
├── manifest.json       # PWA manifest (icons, theme, orientation)
├── sw.js               # Service Worker (cache-first offline strategy)
├── vercel.json         # Vercel deployment config
├── css/
│   └── style.css       # Dark casino theme — Obsidian + Gold palette
├── js/
│   ├── wheel.js        # RouletteWheel — Canvas renderer + ball physics
│   ├── sound.js        # SoundFX — Web Audio API synthesizer
│   └── app.js          # RouletteGame — game state, betting, history
└── icons/              # PWA icons (72 → 512px)
```

---

## 🚀 Getting Started

### Local (plain HTTP server)

```bash
# Any static server works — e.g. Laragon, VS Code Live Server, or:
npx serve .
# Then open http://localhost:3000
```

> **Note:** Service Worker requires HTTPS (or `localhost`). The app works fully without it, but offline caching is only active under a secure origin.

### Deploy to Vercel

```bash
# Install Vercel CLI (once)
npm i -g vercel

# Deploy
vercel --prod
```

Or connect your GitHub repo at [vercel.com/new](https://vercel.com/new) — no build step required, it's pure static.

---

## 🎮 How to Play

1. **Select a chip** value from the rack at the bottom (click to lift).
2. **Left-click** any cell on the felt to place that chip's value.
3. **Right-click** a cell to remove its bet.
4. Use **Undo / Rebet / 2×** as needed.
5. Hit **SPIN** — watch the ball drop and collect winnings automatically.
6. Toggle **AUTO SPIN** to keep spinning with the previous bet each round.

---

## 🏗 Tech Stack

| Layer | Technology |
|---|---|
| Rendering | HTML5 Canvas 2D API |
| Audio | Web Audio API (synthesized, no files) |
| State | Vanilla JS ES2020 classes |
| Styling | CSS Custom Properties + Grid + Flexbox |
| Fonts | Google Fonts — Cinzel · Inter · JetBrains Mono |
| Offline | Service Worker (Cache Storage API) |
| Hosting | Vercel (static) |

---

## 📐 Payout Table

| Bet Type | Coverage | Payout |
|---|---|---|
| Straight Up | 1 number | 35 : 1 |
| Column | 12 numbers | 2 : 1 |
| Dozen | 12 numbers | 2 : 1 |
| Low / High | 18 numbers | 1 : 1 |
| Even / Odd | 18 numbers | 1 : 1 |
| Red / Black | 18 numbers | 1 : 1 |

> European rules: single zero (0). Green pockets lose all even-money bets.

---

## 📄 License

MIT © 2026 [AmirulJusticia0507](https://github.com/AmirulJusticia0507)
