# The Execution Path

A recruiter-first portfolio with one continuous Three.js gallery. Six connected stations follow the normal document scroll; text and direct navigation are semantic HTML. An independent Quick view and two detailed project pages work without WebGL. The fixed one-page public resume PDF remains unchanged.

## Local development

```sh
python -m http.server 8000 --directory public
node scripts/check.mjs
node --test scripts/*.test.mjs
```

Use Node 22. For the full browser suite, install Python 3.12, Playwright 1.51.0, pypdf 5.4.0 and axe-core 4.10.3. Install Chromium, Firefox and WebKit with Playwright. Run scripts/check_resume.py and scripts/browser_smoke.py from the repository root while the local server is running.

## Design and code

- public/index.html: six narrative chapters, direct project and resume links.
- public/overview.html: compact recruiter view, no 3D dependency.
- public/projects/: independent case studies with evidence and technical limitations.
- public/world.mjs: shared gallery, procedural station geometry, studio materials, adaptive resolution, idle rendering and context-loss handling.
- public/timeline.mjs: pure camera interpolation and chapter progress.
- public/journey.mjs: native-scroll navigation and motion preferences.
- public/lab.mjs and simulation.mjs: independent deterministic queue demo, not live data.
- public/path.css: shared typography, layout, responsive and print styling.
- public/resume.pdf: approved public one-page US Letter resume; private application details omitted.

Assets: original procedural geometry and logo; authentic FinTrack screenshot from its source repository, blob 31ba5d5c2a2385b7964e707085509ef054fc665c. Three.js r180 is vendored with MIT license. Space Grotesk is a compressed local variable WOFF2 font from floriankarsten/space-grotesk with the SIL OFL license included; body copy uses the system UI font. No external CDN or analytics.

Metrics refer to linked recorded CI evidence, not production workload or guarantees. Development is AI-assisted; understand the code and project trade-offs before interviews.

Render serves public/ directly; no bundler or framework migration needed. Existing deployment configuration is preserved. Verify the main CI and actual deployed SHA after release.

The Nexus case study also includes a six-step lease-recovery trace with explicit stale-commit rejection. It is a simplified instructional state sequence, not a second implementation of the real queue.

Refinement: the gallery uses a lightweight contact-shadow shader, capped render pixel count and idle initialization. FinTrack sign-in and registration images come from its repository (blobs 26d92a13dfc171c8f6bc0d954c45df7512603b79 and 1494976bbe90d01f05e12282edf7f5687ffbcecf). Public landing-page structured data uses only existing public profile facts.

CI also records Lighthouse mobile audits for both routes and desktop for the immersive homepage. Reports are synthetic runner measurements, not real-device FPS or field Core Web Vitals; the initial audit establishes a baseline before enforcing score targets.

Startup policy: the initial desktop view uses original SVG artwork, then loads the persistent gallery on scroll or Start 3D. Phones initially use a compact reading layout; the visitor can explicitly enable the full scene. Reduced-motion and data-saving preferences suppress automatic graphics loading. The Lighthouse navigation audit measures actual startup, not the cost or FPS of the active WebGL scene.

Art direction refinement: distinct chapter compositions, varied camera heights, brushed-metal detail, HDR studio reflections, instanced PCB connectors and cooling fins, and a thin-bezel display. Desktop pixel budget adapts to capability rather than guaranteeing native 4K.

Choreography refinement: the project index includes a conceptual Nexus thumbnail and the real FinTrack landing image. The work station branches into a compute stack and interface; the background station is an exploded layered assembly, and contact is a floor-integrated threshold. Chapter-specific camera holds preserve reading time. These procedural assets are illustrative rather than photorealistic hardware photography.

Studio refinement: remove decorative chapter numbering, redundant scene labels and footer overlays; integrate navigation into a single header; shorten homepage copy while retaining evidence and caveats in dedicated case studies. The continuous landscape replaces the rectangular showroom structure. Scene and typography are independently accessible. No claim of photorealistic assets.

Continuous-form direction: one persistent computational sculpture with machined ceramic and metal housing, internal rotor, 192-segment lathed profiles, instanced fins and fasteners, fine procedural bump detail and a continuous optical track. The same coordinate space expands to reveal Nexus and FinTrack, then reassembles; camera and form share a reversible quintic shot timeline. Desktop reading beats use native sticky content, not scroll trapping. Startup uses a matching original SVG illustration. The sculpture is conceptual, not literal hardware or a claim of photorealism.

Cinematic lighting refinement: shot-specific continuous key/fill/rim and exposure cues; real desktop contact and cast shadows with adaptive disablement under sustained slow frame times. Surface detail is procedural, not a photorealistic asset claim. Browser checks record active-frame interval percentiles, draw calls, triangle count, shadow state and effective pixel ratio. CI uses SwiftShader software rendering, so these values diagnose regressions, not hardware FPS or real-device performance.

Polish: a viewport-wide crossfading contrast mask replaces per-section background gradients, eliminating their horizontal boundary during handoffs. Softer, lower-intensity PCF shadows preserve contact detail without the harsh black silhouettes of the initial lighting pass. Intermediate-frame tests check the contrast-mask handoff as well as the model state.

Final reveal polish: preserve the initial illustration until the first completed WebGL frame, then crossfade in 420 ms (instant with reduced motion). The first frame uses the current scroll position, not the arrival shot when loading later in the journey. Clip decorative masks horizontally without creating a sticky scroll container.

Craft and rhythm: replace straight rectangular rotor fins with closed, swept variable-section vane meshes and use individually beveled ceramic sectors over a recessed housing. Keep the matching SVG poster light. Reduce distant terrain tessellation and update the shadow map only when the model or light cue changes, not for moving emissive packets or camera parallax. Long desktop reading beats fade clipped copy fragments during the visual handoff; keyboard focus, mobile and reduced-motion modes remain fully visible. Test the copy curve and all chapter endpoints. These remain original procedural conceptual assets, not photorealistic scanned models.

Storytelling rhythm: stable reading holds occupy 38–49% of each scroll interval, with the project chapters longest. Actual sticky scroll distance matches the reading holds; the outgoing copy fades only afterward, while the form and lighting progress through the separate handoff. Direct navigation, short-screen and mobile reading layouts, and reduced motion remain intact. Test both fully stable project frames and intermediate forward/reverse motion. These are scroll distances, not imposed time delays.

Project asset finish: real layered board construction, etched inactive copper routes, surface-mounted capacitors and solder pads, retaining rails and recessed fasteners. FinTrack uses a slim metal display, accurately placed rear support, discreet vents, and the existing real application screenshot with capability-capped anisotropic filtering. The assets are original illustrative scene geometry, not actual manufactured hardware. Refine text scale and balance without adding visual labels or reducing evidence. Maintain the longer reading holds and independent recruiter route.

Interactive models: desktop geometry raycasting, independent material highlights, subtle ceramic/rotor movement, individual input/queue/worker/result responses and route emphasis. A native optional Explore model inspector supports keyboard and touch; click/tap the screen to cycle genuine repository screenshots (landing, login, registration). No synthetic finance dashboard or live-system behavior is claimed. Scroll and links remain native; reduced-motion and no-WebGL fallback do not expose the 3D controls. Browser tests exercise actual pointer picking and keyboard-accessible selection.

Interaction polish: queue packages separate individually, other packages lift subtly, matching route segments brighten and packets accelerate smoothly without resetting their positions. Highlight interpolation uses elapsed wall time instead of per-frame increments. The mobile inspector is viewport-anchored and tested for left/right containment. These visual flows are conceptual, not live task execution.

Core finish: separately inspectable layered hub with opening cover, recessed optical track, machined collar and copper contacts; recessed sidewall ventilation and mounting detail. Trim geometry uses appropriately lower tessellation for small cross-sections; smoother terrain and more controlled key/rim cues improve silhouette. Geometry is conceptual, not literal hardware. Browser tests exercise the independent hub and existing project interactions.

### Strata art direction

The six-shot sequence now sits within an original procedural mineral amphitheatre, with deterministic fractured terraces, a machined stage, softer generated studio lighting and a separately inspectable segmented suspension frame. The artwork is made from Three.js geometry and generated materials; no downloaded Igloo assets or paid rendering services are used. The lightweight vector poster is aligned with the scene's visual language. The dynamic resolution controller preserves native-resolution resting frames and reduces motion resolution only when sustained slow frames warrant it. The scroll distances, direct native anchors, reduced-motion mode, and recruiter reading route are retained.


### Signal closing sequence and complete responsive polish

The closing scene dissolves the mechanical core into an original 2,600-point signal sculpture. One shader-driven draw call morphs between a sphere, distributed network, intertwined waves and document wireframe; GitHub, LinkedIn and Resume links retain their actual destinations and support keyboard focus as well as pointer hover. Static and reduced-motion visitors retain the semantic contact links. The homepage starts with a locally stored still from the actual WebGL scene, rather than an unrelated illustration. Mobile users have a native keyboard-accessible navigation disclosure and 44px motion controls. The reading pages share the same identity, type and buttons while avoiding WebGL altogether. No external paid assets or runtime service dependencies were introduced.
