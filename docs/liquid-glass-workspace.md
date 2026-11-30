# Liquid Glass workspace material upgrade

The public landing page, palette, fonts, page hierarchy, database, authentication, and feature logic are not changed. The existing React/Tailwind architecture is retained. The two provided navigation references inform a translucent surface, symmetric edge highlights, a moving mobile selection lens, and an optional collapsible desktop rail. Existing workspace search and mobile More menu remain intact. No GSAP, shadcn migration, or demo assets are required.

## Verification checklist
- Desktop at 1024 and 1440px: all ten destinations work; collapse and expand, keyboard focus, accessible names and scrolling.
- Mobile at 320, 390 and 430px: four tabs plus More remain accessible; tap and horizontal drag select the intended tab; cancel a drag without navigating; More Escape restores focus.
- Verify Community, Explore, dashboard, finance, travel, relocation, documents, account, alerts and intelligence cards preserve content, controls and colors.
- Check guest and authenticated sessions, touch, keyboard and browser zoom, safe-area insets, no horizontal overflow.
- Verify reduced motion, reduced transparency, forced colors and browsers without backdrop-filter.
- Run npm ci, lint, test:ci, build, smoke, PWA budget and existing browser regression; confirm landing at all existing viewport widths.
- Do not merge or deploy until CI and visual review pass.
