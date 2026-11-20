# AGENTS.md

Astro 7 static portfolio (Tailwind v4, Astro content collections). Package manager: `bun` (`package.json` + `bun.lock`).

## Commands

- `bun run dev` (localhost:4321), `bun run build`, `bun run preview`.
- Use `bun run build`, not `bun build` — the latter invokes Bun's bundler and fails with "Missing entrypoints".
- Format: `bunx prettier --write .` (no lint, typecheck, or test runner configured; `README.md` is the stale Astro starter).

## Structure and data

- Only route: `src/pages/index.astro` renders the project timeline. `ProjectCard` links to `/projects/<slug>`, but that route does not exist yet.
- `src/components/*.astro` use inline `<script>` for interactivity. No UI framework integration.
- Projects live in `src/content/projects/*.yaml`, validated by `src/content.config.ts` (zod + glob loader). Site settings live in `src/content/settings/index.yaml`, loaded as the `settings` collection. There is no CMS; edit the YAML directly.
- Media entries are relative to `src/assets/<project-slug>/` (e.g. `medias/1.jpg` in `src/assets/boug-world/`) or absolute `http(s)` URLs. `ProjectCard` resolves local files with eager `import.meta.glob`; videos use `?url`.
- `Layout.astro` mounts the global visuals: `Grid.astro` (WebGL via twgl), cursor, boot overlay, SFX, and `GridSnake`/`GridDodge`/`GridEcho`. The games share `GridGameShell.astro` markup and the `src/utils/grid-arena.ts` engine; pointer state is in `src/stores/mouse.ts`, audio in `src/utils/sound.ts` (`play()`).
- Audio is palette-based: `src/utils/sound.ts` is the engine (mute, gaps, palette switch), each complete sound identity lives in `src/utils/sfx/palettes/*.ts`, and the registry is `src/utils/sfx/registry.ts`. Default palette is `signal`. `/sfx` is an audition lab: pick a palette, trigger events, measure levels offline.

## Gotchas

- Tailwind v4 uses the Vite plugin and `@theme`/`@utility` in `src/styles/global.css`; there is no `tailwind.config`.
- Fonts use `fontProviders.fontsource()` (`Space Grotesk`, `--font-space-grotesk`), so builds need network access.
- Node `>=22.12.0` required.
