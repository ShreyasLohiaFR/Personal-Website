# Personal engineering portfolio

A static portfolio with a custom Three.js titanium ribbon sculpture, real FinTrack screenshot, and a small interactive Nexus queue illustration. The project and résumé content stay available without JavaScript or WebGL. Motion can be paused and respects the reduced-motion preference.

## Local development

```sh
python -m http.server 8080 --directory public
node scripts/check.mjs
node --check public/relay.mjs
node --test scripts/simulation.test.mjs
```

Use Node.js 22 and Python 3.12. For browser verification, install Playwright 1.51.0 and Chromium, serve public at port 8000, then run scripts/browser_smoke.py.

## Structure

- public/index.html and studio.css — editorial homepage and responsive layout.
- public/relay.mjs — procedural ribbon geometry, studio lighting and motion controls.
- public/scene.mjs and simulation.mjs — independent queue illustration, not live Nexus traffic.
- public/resume.html, styles.css and site.js — printable résumé.
- public/vendor/three/ — unmodified Three.js r180 builds from https://github.com/mrdoob/three.js/tree/r180/build; MIT license alongside them.
- public/images/fintrack-landing.png — actual screenshot from FinTrack docs/screenshots/landing.png, Git blob 31ba5d5c2a2385b7964e707085509ef054fc665c.

The site does not contact a third-party CDN, collect analytics or require a backend. Metrics are limited to verified CI evidence; the 9,000-job Nexus experiment is documented at https://github.com/ShreyasLohiaFR/Nexus-Distributed-Task-Execution-ML-Inference-Platform/actions/runs/45570285078. Do not present CI workloads as production capacity or unverified changes as released.

Render serves public/ directly; no build bundler required. Keep CI, GitHub main and the deployed commit synchronized. Development is AI-assisted; understand the projects and their tradeoffs before discussing them in interviews.
