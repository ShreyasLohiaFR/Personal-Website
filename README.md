# Personal engineering portfolio

An editorial, static portfolio with a procedural Three.js hardware model and a deterministic interactive task queue. The typography, blue routing motif, project figures and printable resume share one visual language. Content and native disclosure controls remain usable without JavaScript or WebGL.

## Local development

```sh
python -m http.server 8080 --directory public
node scripts/check.mjs
node --check public/atlas.mjs
node --check public/board.mjs
node --test scripts/simulation.test.mjs
```

Use Node.js 22. To reproduce browser checks, install Python 3.12, Playwright 1.51.0 and Chromium, serve public at port 8000 and run scripts/browser_smoke.py. CI captures screenshots.

## Structure

- public/index.html and atlas.css — homepage, case studies, resume styles and responsive layout.
- public/board.mjs — procedural hardware geometry, lighting and motion controls; decorative illustration, not a live hardware system.
- public/atlas.mjs and simulation.mjs — navigation progress and deterministic shared-queue illustration.
- public/resume.pdf — fixed one-page US Letter public SWE resume, based on the approved November 25 application variant. Public professional links are retained; private email and citizenship are omitted.
- public/resume.html — compatibility page with PDF preview and download. Update the PDF, not an HTML print layout, when a new resume is approved.
- public/vendor/three/ — Three.js r180 from https://github.com/mrdoob/three.js/tree/r180/build; MIT license included.
- public/images/fintrack-landing.png — repository screenshot from FinTrack, blob 31ba5d5c2a2385b7964e707085509ef054fc665c.

No third-party CDN, analytics or backend is required. Project metrics refer to linked, recorded CI runs, not production traffic. Update public claims only when supported by actual evidence. The portfolio is AI-assisted; code, tests and trade-offs should be understood before interviews.

Render serves public/ directly. Verify GitHub main, CI and the live deployed SHA after updates.
