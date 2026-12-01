# Signal Sculpture — color and interaction direction

This is a coordinated refinement of the verified Native Flow experience, not a replacement of the original world.

## Color

Use separate perceptual color roles for each chapter: low-chroma ink, mineral surface, subtle dividers, accent, signal and reflected metal. Preserve near-neutral ivory for prose and secondary information. The highest-chroma colors identify deliberate interaction and the selected destination. Copper is a material counterpoint rather than a global orange wash.

Cue interpolation is performed in OKLCH with shortest-hue transitions and chroma reduction at fixed lightness and hue if the destination leaves sRGB. Three converts the resulting light colors to Linear-sRGB for physically based shading. Do not interpolate display color directly inside the physically based lighting pipeline. References: https://www.w3.org/TR/css-color-4/ ; https://developer.mozilla.org/en-US/docs/Web/CSS/color_value/oklch .

The independently navigable Nexus and FinTrack project pages and quick overview share the same semantic roles. Check contrast against authored base surfaces and actual composited screenshots, not just hex values. Print remains a neutral reading mode.

## Sculpture

GitHub is an original seated feline sculpture inspired by the recognizable cat in the destination mark: a curved skull, tapered ears, ear bowls, carved eye sockets, paws and a curled tail. It is not a claim to reproduce the official GitHub mascot exactly. A deterministic signed-distance sampler captures three-dimensional surface positions and normals. The LinkedIn block retains the logo's original negative spaces while beveling all boundaries. Resume is a curved, folded page with raised portrait and text marks.

## Motion

Keep native scrolling authoritative. Contact morphing retains the idle sphere and destination selection, including focus. The cursor is a world-space ray transformed into each sculpture's local coordinates. Nearby particles experience radial displacement, tangential swirl, pointer drag, damped springs and stored velocity. Bounded substeps prevent explosions on slow frames. Moving from a link onto the particle object retains that sculpture; exiting both restores idle and all displacements relax to zero.

## Review gate

- Exact cue endpoints, finite colors, gamut mapping and authored contrast.
- Surface depth, normals, cat surface membership, LinkedIn letter cut-outs, resume details.
- Locality, momentum, bounded integration, exact recovery.
- Actual cursor interaction in the WebGL scene; screenshots of each resting sculpture and a disturbed state.
- All six chapters, five cinematic transitions, three reading viewport sizes and native forward/reverse/wheel scrolling.
- Regenerate the startup still from the verified render before publication if its color changes.
