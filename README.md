# austin-napierski.com

My home page, in three themes: a playable 3D beach, a black and white minimal look and a retro computer desktop. Plain HTML, CSS and JavaScript. Only the 3D beach has a build step.

GitHub Pages serves the `main` branch, so every push goes live.

| Path | What it is |
|---|---|
| `index.html` | The page, with the links for each theme and a flat beach for browsers without 3D |
| `themes/` | The theme switcher, its animations and the Minimal and Retro themes |
| `3d/world.js` | The beach: sea, sky, crab, camera and controls |
| `3d/toys.js` | The 3D toys and props |

The page starts on Minimal. Open another theme directly with `#beach` or `#retro`.

To add an app, add its link to each of the three lists in `index.html` (and the retro Start menu), a toy in `3d/toys.js` and a 40 by 40 icon in `themes/`.

## After changing anything

```sh
npm install     # first time only
npm run build
```

This packs `3d/world.js`, `3d/toys.js` and three.js into `3d/beach.js`, the file the page loads. It also stamps file versions into the links so browsers pick up the change right away. Commit the result.
