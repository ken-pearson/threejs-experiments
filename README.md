# Three.js Experiments

[Library](https://ken-pearson.github.io/threejs-experiments/) of small Three.js projects. Serve this folder over HTTP to run them locally. Three.js loads from jsDelivr.

## Swish Beach

[Play Swish Beach](https://ken-pearson.github.io/threejs-experiments/swish-beach/) — a Venice Beach free throw game.

Press anywhere on the court, drag up to set power and sideways to aim, then release. Follow the dotted arc and aim for the green zone. Reset clears your stats.

The dots show the flight before contact. Backspin and friction affect rebounds off the rim, glass and court. Clean shots, bank shots and rim-assisted baskets all count as one make.

## Stream Room

[Open Stream Room](https://ken-pearson.github.io/threejs-experiments/stream-room/) — a virtual streamer's studio for testing multi-camera software.

- **Room** view: drag to orbit, click a camera to select it, then drag the gizmo to move it (W) or rotate it (E).
- **Multiview** shows every camera feed. Each feed is its own canvas at the output resolution (360p, 720p or 1080p) and frame rate (30 or 60 fps), and never shows the camera rigs.
- Per camera: name, lens (12–135 mm full-frame equivalent), exposure, and Aim at streamer. Up to six cameras.
- Lighting: daylight through the window, room light, key light and its colour temperature, fill light, RGB glow and colour, plus four presets.
- The second monitor shows a wall-clock readout with milliseconds and colour bars, for latency and colour checks.
- The room is identical on every load. Cameras, lighting and output settings are saved in the browser; Reset studio restores the defaults.

Feeds only render while the tab is visible.
