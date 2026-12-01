# Signal Chroma — visual direction

## Principles
Use value first, hue second. A limited blue/slate analogous family supports the primary mineral environment. Copper and warm ivory provide complementary temperature contrast; neutral surfaces preserve material identity. Use saturation as emphasis, never as a substitute for hierarchy. Treat color meanings as contextual art-direction choices, not universal psychological laws.

## Palette
Obsidian #0e1419, mineral slate #151f27, silver #bdc9d0, warm ivory #f1eee5, glacial blue #b9dce8, copper #d6ac87, sea glass #a7d9ce. Keep the neutral reading plane stable. Small local accent changes distinguish chapters. Do not use color alone to encode state: labels, shape, focus and motion remain meaningful.

## Color script
Arrival: cool mineral darkness and an ivory key. Work: subtle copper highlights. Nexus: clear blue-green signal paths. FinTrack: warm reflected light and muted sea glass. About: mineral tones with amber key. Contact: luminous ice-blue/teal closure. Blend light, fog and grade continuously; keep physical material identities stable.

## Rendering
Author RGB tokens as sRGB; interpolate sRGB colors in linear light. Three.js manages texture color spaces and converts hex colors for physically based lighting. Apply restrained split-toning after tone mapping with luminance compensation, before the display transfer. Avoid global recoloring of project screenshots or UI content. Review all eleven frames (six chapter poses and five interludes) at actual output size, plus startup art. Test token contrast and visually verify real composited backgrounds; WCAG token contrast alone is not a conformance claim.

## Study references
- Getty Research Institute, Bauhaus: Color — https://www.getty.edu/research/exhibitions_events/exhibitions/bauhaus/new_artist/form_color/color/
- Josef Albers, Interaction of Color, Yale University Press — https://yalebooks.yale.edu/book/9780300179354/interaction-of-color/
- Colorado State University, An Introduction to Color Schemes in Video — https://social.colostate.edu/best-practices/an-introduction-to-color-schemes-in-video/
- Three.js Color Management — https://threejs.org/manual/pages/color-management.html
- W3C, Understanding Contrast (Minimum) — https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum
