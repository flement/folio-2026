# AGENTS.md

Astro 7 static portfolio (Tailwind v4, Astro content collections). Package manager: `bun` (`package.json` + `bun.lock`).

## Commands

- `bun run dev` (localhost:4321), `bun run build`, `bun run preview`.
- Use `bun run build`, not `bun build` — the latter invokes Bun's bundler and fails with "Missing entrypoints".
- Format: `bunx prettier --write .` (no lint, typecheck, or test runner configured; `README.md` is the stale Astro starter).

## Structure and data

- Routes: `src/pages/index.astro` renders the project timeline, `404.astro` is the not-found page, `sfx.astro` is a noindex audio lab, `llms.txt.ts` generates `/llms.txt` from the projects and settings, `projects/[slug].astro` renders one static page per shown project for search engines only (not linked from the UI, discovered through `sitemap.xml.ts`, which `public/robots.txt` points to; their "see it in the timeline" link uses `/#<slug>`, which `ProjectIndex` opens on load), and `social/[file].ts` emits the social preview images fetched at build time by `src/utils/socials.ts` (used by `Header`).
- SEO head tags (description, canonical, Open Graph, JSON-LD `Person`) are in `Layout.astro` and read `src/content/settings/index.yaml`; `site` in `astro.config.mjs` must match the production domain. `public/og.png` is a 1200x630 capture of the site.
- Deploy: Dokploy builds with Railpack on push to `main`. Railpack serves `dist/` with the root `Caddyfile` (no SPA fallback, real 404s, immutable cache on `/_astro/*`). Without that file Railpack's template answers 200 with `index.html` for every unknown URL.
- `src/components/*.astro` use inline `<script>` for interactivity. No UI framework integration.
- Projects live in `src/content/projects/*.yaml`, validated by `src/content.config.ts` (zod + glob loader). Site settings (name, full name, title, description) live in `src/content/settings/index.yaml`, loaded as the `settings` collection. There is no CMS; edit the YAML directly.
- Media entries are relative to `src/assets/<project-slug>/` (e.g. `medias/1.jpg` in `src/assets/boug-world/`) or absolute `http(s)` URLs. `ProjectCard` resolves local files with eager `import.meta.glob`; videos use `?url`.
- After adding videos, run `scripts/optimize-videos.sh` (needs ffmpeg with libsvtav1; pass files or let it scan `src/assets`). It re-encodes to H.264 576p max, 30 fps max, no audio, writes an `N.av1.mp4` sibling that `ProjectCard` serves first (H.264 stays the fallback for Safari without AV1 hardware), and leaves already optimised files alone. Never list `.av1.mp4` files in project YAML. Images are resized at build by `<Picture>` (AVIF, webp fallback, 280px tall at 1x and 2x).
- `Layout.astro` mounts the global visuals: `Grid.astro` (WebGL via twgl), cursor, boot overlay, SFX, `GridEcho`, and every game in `src/games/*.astro` (auto-mounted, see `src/games/README.md`). The games share `GridGameShell.astro` markup and the `src/utils/grid-arena.ts` engine, which also tracks which game is running (`anyGameActive`, `gameWords`); pointer state is in `src/stores/mouse.ts`, audio in `src/utils/sound.ts` (`play()`).
- Audio is palette-based: `src/utils/sound.ts` is the engine (mute, gaps, palette switch), each complete sound identity lives in `src/utils/sfx/palettes/*.ts`, and the registry is `src/utils/sfx/registry.ts`. Default palette is `signal`. `/sfx` is an audition lab: pick a palette, trigger events, measure levels offline.

## Gotchas

- Tailwind v4 uses the Vite plugin and `@theme`/`@utility` in `src/styles/global.css`; there is no `tailwind.config`.
- Fonts use `fontProviders.fontsource()` (`Space Grotesk`, `--font-space-grotesk`), so builds need network access.
- Node `>=22.12.0` required.
- Viewports 3200px and wider get `zoom: 2` on `body` (`--zoom` in `global.css`). Rects, `clientX`, `scrollY` and `innerWidth` come back in screen px; element metrics and px written to styles are layout px, so divide by `pageZoom()` (`src/utils/zoom.ts`) when mixing them. Full-viewport canvases carry `.unzoom` and multiply their cell size by the zoom. `w-screen`/`min-h-screen` are redefined to divide by `--zoom`; use them instead of raw `vw`/`vh`.
