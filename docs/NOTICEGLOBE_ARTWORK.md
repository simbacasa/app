# NoticeGlobe postcard artwork

- Use the 270 × 90 scene grid and integer pixel edges. Layout geometry from the original grid is projected once, then native details and movement are drawn directly. Set canvas smoothing off and display with nearest-neighbour rendering. The compact member postcard crops 23 native pixels from the top and keeps the foreground path.
- Use the approved 40 × 26 lion atlas cells. Draw them at 60 × 39 native scene pixels with nearest-neighbour sampling to preserve the established relative size. The smaller 52 × 34 option is available in design review. Retain the eye and muzzle pixels. Anchor the sprite to the local path and let the scene edges crop it as it enters and exits.
- Build a distant silhouette, a neighbourhood or terrain layer and a foreground path. Use single-pixel outlines where they carry a silhouette. Anchor vehicles to tracks, streets or water. Vary horizons, landforms and architecture by destination.
- Use muted petrol outlines and locally varied pastel materials. Dawn moves from cooler sage to pale gold. Dusk moves from muted lavender to warm peach. Night keeps silhouettes legible with blue sky, warm practical lights and sparse stars.
- Choose seasons using the destination climate and hemisphere. Put blossoms and foliage into the scenery. Reserve snow for appropriate climates. Use sparse petals, leaves or snow. Use local solar elevation for lighting.
- Render the scene at about 15 frames per second with the existing 18-second cycle. Keep environmental motion sparse and context-specific. Pause offscreen and preserve the still pose for reduced motion.

## Artwork review export

From the repository root, render the 35 featured destinations into a temporary JSON file using the existing TypeScript runner. Then build the PDF with a Python environment that has Pillow installed.

```sh
node --import tsx scripts/render-noticeglobe-artwork.ts > /tmp/simbacasa-noticeglobe-scenes.json
python3 scripts/export-noticeglobe-artwork.py /tmp/simbacasa-noticeglobe-scenes.json ./NoticeGlobe-270x90.pdf
```

The renderer imports the live artwork functions. The PDF uses the approved atlas, an eye-visible walking frame and nearest-neighbour scaling. This is a timed artwork still, with animated motion available in the development review.
