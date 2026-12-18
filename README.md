# Horizon 6 — Open World

A browser-based 3D driving game built around the supplied Low Game. The Low Game remains the foundation: its island layout, cars, vehicle handling, wheel-ground sampling, controls, map, garage, weather, and HUD are preserved.

## Publish the playable game

The repository includes an automatic GitHub Pages deployment workflow. GitHub Pages must be enabled once for this repository:

1. Open **Settings → Pages**.
2. Under **Build and deployment**, set **Source** to **GitHub Actions**.
3. Open the **Actions** tab and run **Deploy Horizon 6 to GitHub Pages**, or push a later update to `main`.

After that first setup, pushes to `main` publish the game automatically.

## Run locally

The game uses JavaScript modules and an import map, so serve the folder over HTTP instead of opening `index.html` directly.

```bash
python -m http.server 8000
```

Open `http://localhost:8000`.

## Controls

- **W / Up:** Accelerate
- **S / Down:** Brake / reverse
- **A / Left, D / Right:** Steering
- **Space:** Handbrake / drift
- **Shift:** Boost
- **M:** Open or close the map
- **C:** Change camera
- **T:** Toggle telemetry
- **G:** Open graphics quality settings
- **R:** Reset to the nearest road and repair the vehicle
- **Q / E:** Shift down / up when manual gearbox is enabled
- **Esc:** Close the map or garage

Touch controls are enabled on devices with a coarse pointer.

## World rendering upgrade

- Higher-resolution island terrain while retaining the same terrain-height sampling used by the vehicle and grass.
- Procedural tiled albedo, roughness, and bump maps for closer terrain detail.
- Slope-aware rock coloring on steep terrain.
- New instanced alpine boulders and low meadow shrubs, kept clear of road shoulders and landmark pads.
- Rebuilt road meshes for all ten existing road splines, including bridge guardrails.
- Three procedural roadside settlements add smaller built-up areas outside downtown, with the downtown building count increased for a denser skyline.
- Thirty traffic cars use all ten island road splines; open routes reverse direction at their endpoints instead of popping back to the start.
- Rotated building footprints and traffic vehicles now resolve physical collisions instead of using only simple axis-aligned building checks.
- The player car has added original supercar details: sloped glass panels, wheel-arch lips, hood vents, side skirts, mirrors, front intake, rear diffuser, twin exhausts, and a full-width tail-light strip.
- Vehicle damage accumulates after impacts, damaged lights and body parts show visible changes, and very high-speed building impacts trigger an arcade-style fireball followed by automatic roadside recovery.
- The chassis follows the four-wheel terrain contact plane more tightly on descents to reduce the old hovering effect.
- Existing Low Game tree species, grass system, cars, and core driving controls remain the baseline.

The visual direction takes inspiration from modern open-world racing games. The new terrain-detail and road-repair code is original procedural work; no proprietary Forza assets are included, and no Strada source assets are bundled.

## Graphics quality

Open **Graphics** in the HUD or press **G** to choose:
- **Ultra Detail:** up to 1.75× device pixel ratio and 2048px shadow maps.
- **Balanced:** up to 1.35× device pixel ratio and 1536px shadow maps.
- **Performance:** up to 1.0× device pixel ratio and 1024px shadow maps.

These profiles adjust rendering resolution and shadow detail together. The game keeps the original vehicle physics and world simulation across all three.

## Verification

Run the source and structure checks with Node.js 22 or newer:

```bash
npm test
```

The GitHub Actions workflow also launches the game in Chromium with software WebGL and checks world boot, rendered frames, all ten roads, traffic, driving input, the map, garage, weather, time-of-day controls, telemetry, vehicle damage, and automatic recovery. It saves a browser screenshot as a workflow artifact.

## GitHub Pages

Open **Settings → Pages** and set **Source** to **GitHub Actions**. Then run **Deploy Horizon 6 to GitHub Pages** from the **Actions** tab. GitHub will provide the published URL after the deployment succeeds.
