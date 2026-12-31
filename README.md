# austin-napierski.com

My home page, in three themes: a playable 3D beach, a black and white minimal look and a retro computer desktop. Plain HTML, CSS and JavaScript with no build step.

GitHub Pages serves the `main` branch, so every push goes live.

| Path | What it is |
|---|---|
| `index.html` | The page, with the links for each theme and a flat beach for browsers without 3D |
| `themes/` | The theme switcher, its animations and the Minimal and Retro themes |
| `3d/world.js` | The beach: sea, sky, crab, camera and controls |
| `3d/toys.js` | The 3D toys and props |

The page starts on Minimal. Open another theme directly with `#beach` or `#retro`.

To add an app, add its link to each of the three lists in `index.html` (and the retro Start menu), a toy in `3d/toys.js` and a 40 by 40 icon in `themes/`.
