# Horizon 6 — Open World

A browser-based 3D driving game. The original Low Game is the main game and its driving model, cars, HUD, map, and controls are being preserved as the foundation.

## Run locally

Open `index.html` through a local web server (recommended because the game uses JavaScript modules and an import map).

For example, with Python installed:

```bash
python -m http.server 8000
```

Then open `http://localhost:8000`.

## Controls

- **W / Up:** Accelerate
- **S / Down:** Brake / reverse
- **A / Left, D / Right:** Steering
- **Space:** Handbrake / drift
- **Shift:** Boost
- **M:** Open or close the 3D map
- **C:** Change camera
- **T:** Toggle telemetry
- **R:** Reset to the nearest road
- **Q / E:** Shift down / up when manual gearbox is enabled
- **Esc:** Close the map or garage

Touch controls are enabled on devices with a coarse pointer.

## Current baseline

This repository starts with the supplied standalone Low Game in `index.html`. Its existing car models, driving physics, world layout, map, and interface are the baseline. The planned environment/visual upgrade is a separate next stage; this initial commit does not claim that the High Game world has already been transferred.

## GitHub Pages

To publish the game, open **Settings → Pages**, choose **Deploy from a branch**, select **main** and **/(root)**, then save. GitHub will provide the published URL after deployment.
