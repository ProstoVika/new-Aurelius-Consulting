Rebuild the hero as a faithful recreation of the scroll experience at https://dala.craftedbygc.com — the sticky scroll-driven morphing constellation — but using OUR color palette from hero.css (the CSS custom properties currently defined in .acg-hero), NOT Dala's colors. Read the current --acg / --color-* tokens from hero.css and use those exact values for particles, glow, accents, kicker and CTA. Do not introduce any new colors.

STRUCTURE (sticky scroll, like Dala):
- .acg-hero becomes a tall scroll container: height 300vh.
- Inside, .acg-hero__stage: position sticky, top 0, height 100vh, holding the canvas + text. Canvas and text stay pinned while the user scrolls through the section, then the section releases and the page continues normally.
- Scroll progress p (0→1 across the container), smoothed each frame with lerp (factor ~0.08). Scrub works in BOTH directions.

CONSTELLATION (Dala-grade density):
- 2500-4000 tiny outlined triangle glyphs (1-3px) densely filling each silhouette so it reads as a solid glowing pointillist form with ragged organic edges.
- Color gradient MAPPED ACROSS the shape using our palette: accent color at top flowing through white/silver mids into the secondary accents at the bottom (take the exact hex values from the existing tokens). Local density = brightness; soft glow on brightest particles; ~10% free ambient strays around the figure.
- Constant idle drift (2-4px sine float) + twinkle at all times, including during morphs.
- Figure on the LEFT half, text on the RIGHT (as currently built).

SHAPE SEQUENCE mapped to p:
- 0.00-0.22: Shape 1 held — lightbulb silhouette.
- 0.22-0.42: morph → Shape 2 — sphere/globe, slightly spiraled distribution.
- 0.42-0.58: Shape 2 held.
- 0.58-0.78: morph → Shape 3 — large 'A' monogram silhouette.
- 0.78-1.00: Shape 3 held.
- Per-particle easeInOutCubic between target points + small per-particle phase offsets for organic dissolve/reassembly.

TEXT SYNC (like Dala's copy changes per phase):
- Three text states crossfading in the pinned right column, tied to p:
    1) kicker + heading "Aurelius Consulting Group" + tagline "Lead with humility. Grow with discipline. Build people before reputation."
    2) the paragraph ("We develop ambitious people...").
    3) closing state: tagline repeated large + the CTA button "See what we do".
- Crossfade with opacity + 20px translateY, all states present in DOM, aria-hidden on inactive ones. CTA must remain reachable by keyboard at all times (visually emphasized in state 3 but never display:none).

FALLBACKS:
- prefers-reduced-motion: no sticky, no morph — static 100vh hero with Shape 1 and all text visible.
- Mobile: keep the scrub with ~800 particles, figure above / text below; if perf is bad, reduce to 200vh and two shapes (1→3).

PERFORMANCE: single canvas, rAF, precomputed targets per shape, devicePixelRatio cap 2.

Everything stays scoped in .acg-hero. Verify with scripted-scroll screenshots at p = 0, 0.3, 0.5, 0.7, 1.0 — every shape and both morph midpoints must read clearly, desktop and mobile. Commit and push when done.