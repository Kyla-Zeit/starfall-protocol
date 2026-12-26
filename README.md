# Starfall Protocol

**[▶ Play it live](https://kyla-zeit.github.io/starfall-protocol/)** — no install needed. Keyboard and mouse required.

Starfall Protocol is a browser-based arena shooter built with Angular 21 and TypeScript. Survive escalating waves, level up, and choose upgrades between fights.

## Features

- Keyboard movement with mouse aiming
- Click-to-fire combat
- Dash ability with cooldown
- Multiple enemy types: chasers, tanks, shooters, and boss waves
- Experience system with upgrade choices
- Pickups for XP, healing, shields, and instant dash recharge
- Particle effects, floating damage text, wave scaling, and a best score saved in your browser (`localStorage`)

## Controls

| Input | Action |
| --- | --- |
| `WASD` or arrow keys | Move |
| Mouse | Aim |
| Hold left click | Fire |
| `Space` | Dash |
| `Escape` | Pause |

## Run locally

This repository is a complete Angular project; you do not need to create a new app or copy files into one.

```bash
git clone https://github.com/Kyla-Zeit/starfall-protocol.git
cd starfall-protocol
npm install
npm start
```

Then open the local URL Angular prints, normally `http://localhost:4200`.

## Build

```bash
npm run build
```

The GitHub Pages deployment in `.github/workflows/deploy.yml` builds with the `/starfall-protocol/` base path and publishes `dist/starfall-protocol/browser`.

## Scope

A portfolio-scale, single-player browser game. It has no backend, accounts, multiplayer, or online leaderboard; the best score lives only in your browser. The nested `starfall-protocol/` folder is an older source kit kept for reference — the playable app is the project at the repository root.

## Licence

No licence file is included, so no licence to reuse this code is granted.
