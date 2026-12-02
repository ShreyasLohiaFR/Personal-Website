# Experience standard: engineering as an exhibition

This portfolio is an original computational foundry, not a clone of a studio's site. The exhibit should communicate engineering judgment; the visitor must never need to understand WebGL to find the work or resume.

## Research and decisions

- [Igloo Inc — Awwwards](https://www.awwwards.com/sites/igloo-inc): a coherent spatial identity, meaningful project transitions, distinct closing interaction. The published judging weights are design 40%, usability 30%, creativity 20%, content 10%. Apply the principles, not the ice motif or assets.
- [Bruno Simon — CSS Design Awards 2019](https://cssdesignawards.com/blog/website-of-the-year-2019-winners/330/): interactivity as evidence of creative technical ability. Keep a noninteractive reading route.
- [Cartier — Immersive Garden](https://immersive-g.com/projects/cartier-watches-and-wonders-24/): precision product framing and purposeful hotspots. Treat each project as a carefully staged object.
- [Webby judging criteria](https://www.webbyawards.com/judging-criteria/): content, navigation, design, functionality, interactivity, overall experience.
- [NN/g — visual hierarchy](https://www.nngroup.com/articles/visual-hierarchy-ux-definition/), [scanning](https://www.nngroup.com/articles/text-scanning-patterns-eyetracking/) and [progressive disclosure](https://www.nngroup.com/articles/progressive-disclosure/): expose identity, work, evidence and resume first; place deeper technical evidence on case pages.
- [WCAG 2.2](https://www.w3.org/TR/WCAG22/): keyboard operability, contrast, focus visibility, responsive layout, accessible pause and reduced-motion preferences.
- [Rendering performance](https://web.dev/articles/rendering-performance), [WebGL best practices](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices): avoid redundant layout, state mutation and draw submission; prefer nonblocking profiling. Never infer hardware FPS from SwiftShader.
- [Core Web Vitals](https://web.dev/articles/vitals): targets LCP <=2.5s, INP <=200ms, CLS <=0.1 at the 75th percentile of real visits. Lab measurements are not field measurements.

## Quality gates

| Dimension | Required evidence |
|---|---|
| Design | Six chapter stills, five interludes, mobile crops; coherent type, lighting and spacing |
| Interaction | Native forward/reverse wheel, touch, keyboard, anchors, pause, automatic startup, refresh to top |
| Content | Verified metrics with context and source links; no invented achievements or production scale |
| Accessibility | Automated checks plus manual keyboard, reading, reduced motion, and zoom checks |
| Performance | Separate actual frame timings from network and Core Web Vitals; identify CPU vs GPU costs; maintain normal resolution and motion |
| Reliability | All required checks pass on the exact candidate; no claim of live deployment without verifying the deployed commit |

The research does not prove award-worthiness. Independent visual critique and real-device testing are necessary. Do not deploy a candidate with known failures simply because it can merge.
